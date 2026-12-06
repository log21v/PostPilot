import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Membership } from "@/lib/types/db";
import { DeleteItemError, permanentlyDeleteContentItem } from "./cleanup";

export const BULK_ACTION_MAX_ITEMS = 50;

export type BulkDraftAction = "cancel" | "delete";

export interface BulkItemOutcome {
  id: string;
  ok: boolean;
  message?: string;
  warning?: string;
}

export interface BulkActionResult {
  action: BulkDraftAction;
  total: number;
  succeeded: number;
  failed: number;
  results: BulkItemOutcome[];
}

export class BulkActionError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "BulkActionError";
    this.status = status;
  }
}

async function cancelSingleItem(
  db: SupabaseClient,
  membership: Membership,
  itemId: string,
  reason?: string,
): Promise<BulkItemOutcome> {
  const { error } = await db.rpc("cancel_content_item", {
    p_workspace_id: membership.workspace_id,
    p_item_id: itemId,
    p_actor_id: membership.user_id,
    p_reason: reason?.trim() || null,
  });

  if (!error) {
    return { id: itemId, ok: true };
  }

  switch (error.code) {
    case "42501":
      return { id: itemId, ok: false, message: "Bạn không có quyền hủy bài viết này." };
    case "40001":
      return {
        id: itemId,
        ok: false,
        message: error.message || "Bài không thể hủy ở trạng thái hiện tại.",
      };
    default:
      return {
        id: itemId,
        ok: false,
        message: "Chưa hủy được bài viết. Vui lòng thử lại sau.",
      };
  }
}

async function deleteSingleItem(
  db: SupabaseClient,
  membership: Membership,
  itemId: string,
): Promise<BulkItemOutcome> {
  try {
    const res = await permanentlyDeleteContentItem(db, membership, itemId);
    return {
      id: itemId,
      ok: true,
      ...(res.storageWarning ? { warning: res.storageWarning } : {}),
    };
  } catch (error) {
    if (error instanceof DeleteItemError) {
      return { id: itemId, ok: false, message: error.message };
    }
    return {
      id: itemId,
      ok: false,
      message: "Chưa xóa được bài viết. Vui lòng thử lại sau.",
    };
  }
}

/**
 * Thực hiện thao tác hàng loạt (hủy bài hoặc xóa vĩnh viễn) trên tối đa 50 bài mỗi lần,
 * dùng lại logic kiểm quyền và RPC an toàn của từng bài, trả kết quả chi tiết từng bài.
 */
export async function runBulkDraftAction(
  db: SupabaseClient,
  membership: Membership,
  input: {
    action: BulkDraftAction;
    itemIds: string[];
    reason?: string;
  },
): Promise<BulkActionResult> {
  const uniqueIds = [...new Set(input.itemIds.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) {
    throw new BulkActionError("Chưa chọn bài viết nào.", 400);
  }
  if (uniqueIds.length > BULK_ACTION_MAX_ITEMS) {
    throw new BulkActionError(
      `Chỉ thao tác tối đa ${BULK_ACTION_MAX_ITEMS} bài viết mỗi lần.`,
      400,
    );
  }

  if (input.action === "delete") {
    if (membership.role !== "reviewer" && membership.role !== "admin") {
      throw new BulkActionError(
        "Chỉ người duyệt hoặc quản trị viên mới được xóa vĩnh viễn bài.",
        403,
      );
    }
  } else if (
    membership.role !== "editor" &&
    membership.role !== "reviewer" &&
    membership.role !== "admin"
  ) {
    throw new BulkActionError("Bạn không có quyền hủy bài viết.", 403);
  }

  const results: BulkItemOutcome[] = [];
  for (const itemId of uniqueIds) {
    const outcome =
      input.action === "delete"
        ? await deleteSingleItem(db, membership, itemId)
        : await cancelSingleItem(db, membership, itemId, input.reason);
    results.push(outcome);
  }

  const succeeded = results.filter((r) => r.ok).length;
  return {
    action: input.action,
    total: uniqueIds.length,
    succeeded,
    failed: uniqueIds.length - succeeded,
    results,
  };
}
