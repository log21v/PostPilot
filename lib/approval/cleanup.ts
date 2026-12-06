import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MEDIA_BUCKET } from "@/lib/media/signed";
import { createAdminClient } from "@/lib/supabase/server";
import type { Membership } from "@/lib/types/db";
import { DRAFT_RETENTION_DAYS } from "./draftsListLogic";

export const CLEANUP_JOB_KEY = "cancelled_items_cleanup";
export const CLEANUP_INTERVAL_MINUTES = 60;
export const CLEANUP_BATCH_LIMIT = 20;

export class DeleteItemError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "DeleteItemError";
    this.status = status;
  }
}

export interface PermanentDeleteResult {
  deletedPaths: string[];
  storageWarning?: string;
}

/**
 * Xóa vĩnh viễn 1 bài (và các bảng con + asset không dùng chung với bài khác) thông qua RPC
 * `permanently_delete_content_item`, sau đó xóa file tương ứng khỏi Supabase Storage bucket `media`.
 */
export async function permanentlyDeleteContentItem(
  db: SupabaseClient,
  membership: Membership,
  itemId: string,
): Promise<PermanentDeleteResult> {
  if (membership.role !== "reviewer" && membership.role !== "admin") {
    throw new DeleteItemError("Chỉ người duyệt hoặc quản trị viên mới được xóa vĩnh viễn bài.", 403);
  }

  const { data, error } = await db.rpc("permanently_delete_content_item", {
    p_workspace_id: membership.workspace_id,
    p_item_id: itemId,
    p_actor_id: membership.user_id,
  });

  if (error) {
    if (error.code === "42501") {
      throw new DeleteItemError("Bạn không có quyền xóa vĩnh viễn bài này.", 403);
    }
    if (error.code === "40001") {
      throw new DeleteItemError(
        error.message || "Bài đã từng đăng hoặc đang xử lý nên không thể xóa vĩnh viễn.",
        409,
      );
    }
    throw new DeleteItemError("Chưa xóa được bài viết. Vui lòng thử lại sau.", 500);
  }

  const rows = (Array.isArray(data) ? data : []) as Array<{ storage_path?: string | null }>;
  const paths = [...new Set(rows.map((r) => r.storage_path?.trim()).filter((p): p is string => Boolean(p)))];

  if (paths.length === 0) {
    return { deletedPaths: [] };
  }

  const { error: storageErr } = await db.storage.from(MEDIA_BUCKET).remove(paths);
  if (storageErr) {
    console.warn("[cleanup] Không xóa được một số tệp trong storage:", storageErr.message);
    return {
      deletedPaths: [],
      storageWarning: "Đã xóa bài khỏi hệ thống nhưng một số tệp media chưa xóa kịp khỏi kho lưu trữ.",
    };
  }

  return { deletedPaths: paths };
}

export interface CleanupExpiredResult {
  skipped: boolean;
  deletedItems: number;
  deletedFiles: number;
}

/**
 * Dọn tự động các bài ở mục Đã hủy quá 20 ngày (mặc định).
 * Gọi từ runner cron hiện có (/api/cron/publish) và giới hạn tần suất tối đa 1 lần / 60 phút
 * thông qua RPC `try_acquire_cleanup_slot` để không tốn tải DB mỗi phút.
 */
export async function runExpiredCancelledCleanup(options?: {
  retentionDays?: number;
  limit?: number;
  intervalMinutes?: number;
  force?: boolean;
  createDb?: typeof createAdminClient;
}): Promise<CleanupExpiredResult> {
  const createDb = options?.createDb ?? createAdminClient;
  const db = createDb();
  const retentionDays = options?.retentionDays ?? DRAFT_RETENTION_DAYS;
  const limit = options?.limit ?? CLEANUP_BATCH_LIMIT;
  const intervalMinutes = options?.intervalMinutes ?? CLEANUP_INTERVAL_MINUTES;

  if (!options?.force) {
    const { data: acquired, error: slotErr } = await db.rpc("try_acquire_cleanup_slot", {
      p_job_key: CLEANUP_JOB_KEY,
      p_min_interval_minutes: intervalMinutes,
    });
    if (slotErr || acquired !== true) {
      return { skipped: true, deletedItems: 0, deletedFiles: 0 };
    }
  }

  const { data, error } = await db.rpc("cleanup_expired_cancelled_items", {
    p_retention_days: retentionDays,
    p_limit: limit,
  });

  if (error) {
    throw new Error(`Không dọn được bài đã hủy quá hạn: ${error.message}`);
  }

  const rows = (Array.isArray(data) ? data : []) as Array<{
    deleted_item_id?: string | null;
    storage_path?: string | null;
  }>;

  const itemIds = new Set<string>();
  const paths = new Set<string>();
  for (const row of rows) {
    if (row.deleted_item_id) itemIds.add(row.deleted_item_id);
    if (row.storage_path?.trim()) paths.add(row.storage_path.trim());
  }

  const pathList = [...paths];
  let deletedFiles = 0;
  if (pathList.length > 0) {
    const { error: storageErr } = await db.storage.from(MEDIA_BUCKET).remove(pathList);
    if (storageErr) {
      console.warn("[cleanup] Không xóa được một số tệp storage khi dọn 20 ngày:", storageErr.message);
    } else {
      deletedFiles = pathList.length;
    }
  }

  return {
    skipped: false,
    deletedItems: itemIds.size,
    deletedFiles,
  };
}
