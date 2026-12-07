import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DeleteItemError, permanentlyDeleteContentItem } from "@/lib/approval/cleanup";
import { resolveChannelConnection } from "@/lib/connections/sharedConnections";
import { serverEnv } from "@/lib/env";
import { invalidateWorkspacePlanFeedCache } from "@/lib/platform-feed/cache";
import { fetchInstagramMediaPermalink } from "@/lib/platform-feed/instagram";
import { sanitizePlatformPermalink } from "@/lib/platform-feed/permalink";
import { decryptToken } from "@/lib/supabase/crypto";
import type { ChannelType, Membership, PublishDeleteStatus } from "@/lib/types/db";
import { deleteFacebookPost, type MetaFetchDeps } from "./facebook";

export const MANUAL_DELETE_INSTRUCTIONS: Record<"instagram" | "tiktok", string> = {
  instagram:
    'Instagram Graph API không hỗ trợ xóa bài tự động. Hãy mở bài trên ứng dụng Instagram → chọn ⋯ → Xóa, sau đó bấm "Tôi đã xóa tay".',
  tiktok:
    'TikTok Content Posting API không có endpoint xóa video. Hãy mở ứng dụng TikTok → Hồ sơ → chọn video → ⋯ → Xóa, sau đó bấm "Tôi đã xóa tay".',
};

export interface ChannelDeleteOutcome {
  channel: ChannelType;
  status: "deleted" | "already_deleted" | "manual_required" | "failed";
  permalink?: string | null;
  message?: string;
}

export interface DeletePublishedItemResult {
  fullyDeleted: boolean;
  channels: ChannelDeleteOutcome[];
  deletedFiles: number;
  warning?: string;
}

export interface DeletePublishedDeps extends MetaFetchDeps {
  graphVersion?: string;
}

interface PublishRecordRow {
  id: string;
  variant_id: string;
  channel: ChannelType;
  status: string;
  platform_post_id: string | null;
  privacy_level?: string | null;
  delete_status?: PublishDeleteStatus | null;
}

interface ChannelConnectionRow {
  channel: ChannelType;
  token_encrypted: string;
  token_expires_at: string | null;
  status: string;
}

const CHANNEL_LABELS: Record<ChannelType, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

function resolveTikTokPermalink(postId: string | null, privacyLevel?: string | null): string | null {
  if (!postId) return null;
  const cleaned = postId.trim();
  if ((privacyLevel ?? "").trim().toUpperCase() === "SELF_ONLY") return null;
  if (!/^\d+$/.test(cleaned)) return null;
  return sanitizePlatformPermalink(`https://www.tiktok.com/@/video/${cleaned}`);
}

async function loadActiveConnection(
  db: SupabaseClient,
  workspaceId: string,
  channel: ChannelType,
): Promise<ChannelConnectionRow | null> {
  const resolved = await resolveChannelConnection(db, workspaceId, channel);
  if (!resolved) return null;
  const conn = resolved.connection;
  return {
    channel: conn.channel,
    token_encrypted: conn.token_encrypted,
    token_expires_at: conn.token_expires_at,
    status: conn.status,
  };
}

function resolveValidToken(conn: ChannelConnectionRow | null, channel: ChannelType): {
  token: string | null;
  error: string | null;
} {
  if (!conn) {
    return {
      token: null,
      error: `Chưa kết nối kênh ${CHANNEL_LABELS[channel]} hoặc kết nối đã bị ngắt.`,
    };
  }
  if (conn.token_expires_at) {
    const exp = Date.parse(conn.token_expires_at);
    if (!Number.isFinite(exp) || exp <= Date.now()) {
      return {
        token: null,
        error: `Token ${CHANNEL_LABELS[channel]} đã hết hạn. Hãy kết nối lại kênh rồi thử lại.`,
      };
    }
  }
  try {
    return { token: decryptToken(conn.token_encrypted), error: null };
  } catch {
    return {
      token: null,
      error: `Token ${CHANNEL_LABELS[channel]} không dùng được. Hãy kết nối lại kênh rồi thử lại.`,
    };
  }
}

async function updatePublishRecordDeleteState(
  db: SupabaseClient,
  workspaceId: string,
  recordId: string,
  patch: {
    delete_status: PublishDeleteStatus;
    deleted_at?: string | null;
    delete_error?: string | null;
    deleted_by?: string | null;
  },
): Promise<void> {
  const { error } = await db
    .from("publish_records")
    .update(patch)
    .eq("id", recordId)
    .eq("workspace_id", workspaceId);
  if (error) {
    throw new DeleteItemError(
      "Không cập nhật được trạng thái xóa bài. Hãy chắc chắn đã chạy migration 0017_xoa_bai_da_dang.sql.",
      500,
    );
  }
}

async function logRemoteDeleteEvent(
  db: SupabaseClient,
  membership: Membership,
  itemId: string,
  comment: string,
): Promise<void> {
  await db.from("approval_events").insert({
    workspace_id: membership.workspace_id,
    content_item_id: itemId,
    variant_id: null,
    actor_id: membership.user_id,
    action: "deleted_remote",
    comment,
    content_hash_snapshot: null,
  });
}

function summarizeOutcomes(outcomes: readonly ChannelDeleteOutcome[]): string {
  const parts: string[] = [];
  for (const ch of outcomes) {
    const name = CHANNEL_LABELS[ch.channel];
    if (ch.status === "deleted") parts.push(`${name}: đã xóa`);
    else if (ch.status === "already_deleted") parts.push(`${name}: đã xóa trước đó`);
    else if (ch.status === "manual_required") parts.push(`${name}: cần xóa thủ công`);
    else parts.push(`${name}: lỗi (${ch.message ?? "không rõ"})`);
  }
  return parts.join("; ");
}

/**
 * Xóa bài đã đăng:
 * - Chỉ admin được xóa (giống quyền đăng, Long 07/12).
 * - Facebook: gọi DELETE /{version}/{post-id} bằng Page access token; coi lỗi "không tồn tại" là đã xóa.
 * - Instagram & TikTok: không giả vờ xóa, đánh dấu `manual_required`, trả permalink + hướng dẫn.
 * - Nếu tất cả các kênh đã đăng thành công đều đã ở trạng thái `deleted`: xóa hẳn bản ghi DB bằng RPC
 *   `permanently_delete_content_item` và dọn Supabase Storage, đồng thời xóa cache Kế hoạch.
 */
export async function deletePublishedContentItem(
  db: SupabaseClient,
  membership: Membership,
  itemId: string,
  deps: DeletePublishedDeps = {},
): Promise<DeletePublishedItemResult> {
  if (membership.role !== "admin") {
    throw new DeleteItemError("Chỉ người duyệt hoặc quản trị viên mới được xóa bài đã đăng.", 403);
  }

  const ws = membership.workspace_id;
  const { data: item, error: itemErr } = await db
    .from("content_items")
    .select("id,status")
    .eq("workspace_id", ws)
    .eq("id", itemId)
    .maybeSingle();

  if (itemErr) {
    throw new DeleteItemError("Không đọc được thông tin bài viết.", 500);
  }
  if (!item) {
    throw new DeleteItemError("Không tìm thấy bài viết.", 404);
  }
  if (item.status === "publishing") {
    throw new DeleteItemError("Bài đang trong quá trình đăng, không thể xóa lúc này.", 409);
  }

  const { data: runningJobs } = await db
    .from("schedule_jobs")
    .select("id")
    .eq("workspace_id", ws)
    .eq("content_item_id", itemId)
    .eq("status", "running")
    .limit(1);
  if (Array.isArray(runningJobs) && runningJobs.length > 0) {
    throw new DeleteItemError("Bài đang trong quá trình đăng theo lịch, không thể xóa lúc này.", 409);
  }

  const { data: variantsData, error: varErr } = await db
    .from("variants")
    .select("id")
    .eq("workspace_id", ws)
    .eq("content_item_id", itemId);
  if (varErr) {
    throw new DeleteItemError("Không đọc được danh sách kênh của bài viết.", 500);
  }

  const variantIds = ((variantsData ?? []) as { id: string }[]).map((v) => v.id);
  let publishRows: PublishRecordRow[] = [];
  if (variantIds.length > 0) {
    const pubFull = await db
      .from("publish_records")
      .select("id,variant_id,channel,status,platform_post_id,privacy_level,delete_status")
      .eq("workspace_id", ws)
      .in("variant_id", variantIds);

    if (pubFull.error) {
      throw new DeleteItemError(
        "Không đọc được kết quả đăng bài. Hãy chắc chắn đã chạy migration 0017_xoa_bai_da_dang.sql.",
        500,
      );
    }
    publishRows = (pubFull.data ?? []) as PublishRecordRow[];
  }

  if (publishRows.some((r) => r.status === "publishing")) {
    throw new DeleteItemError("Bài đang trong quá trình đăng, không thể xóa lúc này.", 409);
  }

  const successRecords = publishRows.filter((r) => r.status === "success");

  // Nếu chưa từng đăng thành công lên kênh nào -> xóa trực tiếp trong DB
  if (successRecords.length === 0) {
    const perm = await permanentlyDeleteContentItem(db, membership, itemId);
    invalidateWorkspacePlanFeedCache(ws);
    return {
      fullyDeleted: true,
      channels: [],
      deletedFiles: perm.deletedPaths.length,
      ...(perm.storageWarning ? { warning: perm.storageWarning } : {}),
    };
  }

  const nowIso = new Date().toISOString();
  const version = deps.graphVersion ?? serverEnv().META_GRAPH_VERSION;
  const outcomes: ChannelDeleteOutcome[] = [];

  for (const rec of successRecords) {
    if (rec.delete_status === "deleted") {
      outcomes.push({ channel: rec.channel, status: "deleted" });
      continue;
    }

    if (rec.channel === "facebook") {
      const postId = rec.platform_post_id?.trim() ?? "";
      if (!postId) {
        await updatePublishRecordDeleteState(db, ws, rec.id, {
          delete_status: "deleted",
          deleted_at: nowIso,
          delete_error: null,
          deleted_by: membership.user_id,
        });
        outcomes.push({ channel: "facebook", status: "already_deleted" });
        continue;
      }

      const conn = await loadActiveConnection(db, ws, "facebook");
      const { token, error: tokenErr } = resolveValidToken(conn, "facebook");
      if (!token) {
        const msg = tokenErr ?? "Token Facebook không hợp lệ.";
        await updatePublishRecordDeleteState(db, ws, rec.id, {
          delete_status: "failed",
          delete_error: msg,
        });
        outcomes.push({ channel: "facebook", status: "failed", message: msg });
        continue;
      }

      const fbResult = await deleteFacebookPost(
        { postId, accessToken: token, version },
        { fetch: deps.fetch },
      );

      if (fbResult.outcome === "deleted" || fbResult.outcome === "already_deleted") {
        await updatePublishRecordDeleteState(db, ws, rec.id, {
          delete_status: "deleted",
          deleted_at: nowIso,
          delete_error: null,
          deleted_by: membership.user_id,
        });
        outcomes.push({ channel: "facebook", status: fbResult.outcome });
      } else {
        await updatePublishRecordDeleteState(db, ws, rec.id, {
          delete_status: "failed",
          delete_error: fbResult.message,
        });
        outcomes.push({
          channel: "facebook",
          status: "failed",
          message: fbResult.message,
        });
      }
      continue;
    }

    if (rec.channel === "instagram") {
      let permalink: string | null = null;
      if (rec.platform_post_id) {
        const conn = await loadActiveConnection(db, ws, "instagram");
        const { token } = resolveValidToken(conn, "instagram");
        if (token) {
          permalink = await fetchInstagramMediaPermalink(
            {
              mediaId: rec.platform_post_id,
              accessToken: token,
              version,
            },
            { fetch: deps.fetch },
          ).catch(() => null);
        }
      }
      await updatePublishRecordDeleteState(db, ws, rec.id, {
        delete_status: "manual_required",
        delete_error: null,
      });
      outcomes.push({
        channel: "instagram",
        status: "manual_required",
        permalink,
        message: MANUAL_DELETE_INSTRUCTIONS.instagram,
      });
      continue;
    }

    // TikTok
    const permalink = resolveTikTokPermalink(rec.platform_post_id, rec.privacy_level);
    await updatePublishRecordDeleteState(db, ws, rec.id, {
      delete_status: "manual_required",
      delete_error: null,
    });
    outcomes.push({
      channel: "tiktok",
      status: "manual_required",
      permalink,
      message: MANUAL_DELETE_INSTRUCTIONS.tiktok,
    });
  }

  const allDeleted = outcomes.every(
    (o) => o.status === "deleted" || o.status === "already_deleted",
  );

  // Ghi nhận sự kiện xóa nền tảng trước khi xóa hẳn (nếu còn giữ lại bài thì lưu lịch sử)
  if (!allDeleted) {
    await logRemoteDeleteEvent(db, membership, itemId, summarizeOutcomes(outcomes));
    invalidateWorkspacePlanFeedCache(ws);
    return {
      fullyDeleted: false,
      channels: outcomes,
      deletedFiles: 0,
    };
  }

  const perm = await permanentlyDeleteContentItem(db, membership, itemId);
  invalidateWorkspacePlanFeedCache(ws);
  return {
    fullyDeleted: true,
    channels: outcomes,
    deletedFiles: perm.deletedPaths.length,
    ...(perm.storageWarning ? { warning: perm.storageWarning } : {}),
  };
}

/**
 * Người dùng xác nhận đã tự xóa bài trên kênh không có API xóa (Instagram / TikTok).
 * Nếu mọi kênh đã đăng thành công đều đã có delete_status = 'deleted', xóa hẳn bài khỏi DB và Storage.
 */
export async function confirmManualDeleteChannel(
  db: SupabaseClient,
  membership: Membership,
  itemId: string,
  channel: "instagram" | "tiktok",
): Promise<{
  fullyDeleted: boolean;
  deletedFiles: number;
  warning?: string;
}> {
  if (membership.role !== "admin") {
    throw new DeleteItemError("Chỉ người duyệt hoặc quản trị viên mới được xác nhận xóa bài.", 403);
  }

  const ws = membership.workspace_id;
  const { data: variantsData, error: varErr } = await db
    .from("variants")
    .select("id")
    .eq("workspace_id", ws)
    .eq("content_item_id", itemId);
  if (varErr) {
    throw new DeleteItemError("Không đọc được thông tin bài viết.", 500);
  }
  const variantIds = ((variantsData ?? []) as { id: string }[]).map((v) => v.id);
  if (variantIds.length === 0) {
    throw new DeleteItemError("Không tìm thấy bài viết.", 404);
  }

  const { data: pubData, error: pubErr } = await db
    .from("publish_records")
    .select("id,channel,status,delete_status")
    .eq("workspace_id", ws)
    .in("variant_id", variantIds);
  if (pubErr) {
    throw new DeleteItemError("Không đọc được kết quả đăng bài.", 500);
  }

  const rows = (pubData ?? []) as Array<{
    id: string;
    channel: ChannelType;
    status: string;
    delete_status?: PublishDeleteStatus | null;
  }>;

  const targetRows = rows.filter((r) => r.channel === channel && r.status === "success");
  if (targetRows.length === 0) {
    throw new DeleteItemError(`Bài viết không có bản đăng trên ${CHANNEL_LABELS[channel]}.`, 404);
  }

  const nowIso = new Date().toISOString();
  for (const row of targetRows) {
    await updatePublishRecordDeleteState(db, ws, row.id, {
      delete_status: "deleted",
      deleted_at: nowIso,
      delete_error: null,
      deleted_by: membership.user_id,
    });
  }

  const remainingUndone = rows.filter(
    (r) =>
      r.status === "success" &&
      r.channel !== channel &&
      r.delete_status !== "deleted",
  );

  if (remainingUndone.length > 0) {
    await logRemoteDeleteEvent(
      db,
      membership,
      itemId,
      `Xác nhận đã xóa thủ công trên ${CHANNEL_LABELS[channel]}.`,
    );
    invalidateWorkspacePlanFeedCache(ws);
    return { fullyDeleted: false, deletedFiles: 0 };
  }

  const perm = await permanentlyDeleteContentItem(db, membership, itemId);
  invalidateWorkspacePlanFeedCache(ws);
  return {
    fullyDeleted: true,
    deletedFiles: perm.deletedPaths.length,
    ...(perm.storageWarning ? { warning: perm.storageWarning } : {}),
  };
}
