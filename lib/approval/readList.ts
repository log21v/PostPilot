import "server-only";
import type { Membership } from "@/lib/types/db";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { formatVnDateTime } from "@/lib/scheduler/time";
import { createAdminClient } from "@/lib/supabase/server";
import {
  classifyDraftTab,
  type DraftContentKind,
  type DraftListItem,
} from "./draftsListLogic";
import {
  canCancelItem,
  canEditItem,
  canPermanentlyDeleteItem,
  canRestoreItem,
} from "./status";

const CHANNEL_ORDER = ["facebook", "instagram", "tiktok", "email", "message"] as const;

const DRAFTS_LIST_STATUSES = [
  "pending_review",
  "changes_requested",
  "approved",
  "scheduled",
  "publishing",
  "error",
  "cancelled",
] as const;

interface ContentItemListRow {
  id: string;
  title: string;
  status: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  canceled_at?: string | null;
  cancel_reason?: string | null;
}

interface VariantSummaryRow {
  id: string;
  content_item_id: string;
  channel: string;
  asset_ids: string[] | null;
}

interface AssetThumbRow {
  id: string;
  kind: string | null;
  mime_type: string | null;
  thumbnail_asset_id: string | null;
}

interface ScheduleJobRow {
  content_item_id: string;
  scheduled_at: string;
  status: string;
}

interface SubmitEventRow {
  content_item_id: string;
  created_at: string;
}

function sortChannels(channels: Iterable<string>): string[] {
  const unique = [...new Set(channels)];
  return unique.sort((a, b) => {
    const ia = CHANNEL_ORDER.indexOf(a as (typeof CHANNEL_ORDER)[number]);
    const ib = CHANNEL_ORDER.indexOf(b as (typeof CHANNEL_ORDER)[number]);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

/**
 * Đọc toàn bộ danh sách bài cho màn Bản nháp (Chờ duyệt | Đã duyệt | Đã hủy),
 * gồm thumbnail 56px (signed URL batch), kênh, ngày gửi duyệt, lịch hẹn, và quyền theo vai trò.
 */
export async function readDraftsList(membership: Membership): Promise<DraftListItem[]> {
  const db = createAdminClient();
  const { workspace_id, user_id, role } = membership;

  // Tương thích ngược nếu DB chưa chạy migration 0016 (chưa có cột canceled_at/cancel_reason hoặc enum cancelled)
  let itemsData: ContentItemListRow[] = [];
  const fullRes = await db
    .from("content_items")
    .select("id,title,status,created_by,created_at,updated_at,canceled_at,cancel_reason")
    .eq("workspace_id", workspace_id)
    .in("status", [...DRAFTS_LIST_STATUSES])
    .order("updated_at", { ascending: false })
    .limit(500);

  if (fullRes.error) {
    // Fallback cho DB chưa chạy migration 0016
    const fallbackStatuses = DRAFTS_LIST_STATUSES.filter((s) => s !== "cancelled");
    const fallbackRes = await db
      .from("content_items")
      .select("id,title,status,created_by,created_at,updated_at")
      .eq("workspace_id", workspace_id)
      .in("status", [...fallbackStatuses])
      .order("updated_at", { ascending: false })
      .limit(500);
    if (fallbackRes.error) {
      throw new Error("Không tải được danh sách Bản nháp.");
    }
    itemsData = (fallbackRes.data ?? []) as ContentItemListRow[];
  } else {
    itemsData = (fullRes.data ?? []) as ContentItemListRow[];
  }

  if (itemsData.length === 0) return [];

  const itemIds = itemsData.map((row) => row.id);

  const [variantsRes, schedulesRes, submitEventsRes] = await Promise.all([
    db
      .from("variants")
      .select("id,content_item_id,channel,asset_ids")
      .eq("workspace_id", workspace_id)
      .in("content_item_id", itemIds),
    db
      .from("schedule_jobs")
      .select("content_item_id,scheduled_at,status")
      .eq("workspace_id", workspace_id)
      .in("content_item_id", itemIds)
      .in("status", ["pending", "running"])
      .order("scheduled_at", { ascending: true }),
    db
      .from("approval_events")
      .select("content_item_id,created_at")
      .eq("workspace_id", workspace_id)
      .in("content_item_id", itemIds)
      .in("action", ["submit", "edited", "restore"])
      .order("created_at", { ascending: false }),
  ]);

  const variants = (variantsRes.data ?? []) as VariantSummaryRow[];
  const schedules = (schedulesRes.data ?? []) as ScheduleJobRow[];
  const submitEvents = (submitEventsRes.data ?? []) as SubmitEventRow[];

  const variantsByItem = new Map<string, VariantSummaryRow[]>();
  for (const v of variants) {
    const list = variantsByItem.get(v.content_item_id) ?? [];
    list.push(v);
    variantsByItem.set(v.content_item_id, list);
  }

  const scheduleByItem = new Map<string, string>();
  for (const sj of schedules) {
    if (!scheduleByItem.has(sj.content_item_id)) {
      scheduleByItem.set(sj.content_item_id, sj.scheduled_at);
    }
  }

  const submittedAtByItem = new Map<string, string>();
  for (const ev of submitEvents) {
    if (!submittedAtByItem.has(ev.content_item_id)) {
      submittedAtByItem.set(ev.content_item_id, ev.created_at);
    }
  }

  // Lấy asset đầu tiên của mỗi bài để hiển thị thumbnail 56px + nhận diện ảnh/video
  const firstAssetByItem = new Map<string, string>();
  const mediaCountByItem = new Map<string, number>();
  for (const item of itemsData) {
    const itemVariants = variantsByItem.get(item.id) ?? [];
    let firstAsset: string | null = null;
    let maxAssets = 0;
    for (const v of itemVariants) {
      const ids = Array.isArray(v.asset_ids) ? v.asset_ids.filter(Boolean) : [];
      if (ids.length > maxAssets) maxAssets = ids.length;
      if (!firstAsset && ids.length > 0) firstAsset = ids[0];
    }
    if (firstAsset) firstAssetByItem.set(item.id, firstAsset);
    mediaCountByItem.set(item.id, maxAssets);
  }

  const firstAssetIds = [...new Set(firstAssetByItem.values())];
  const assetMetaById = new Map<string, AssetThumbRow>();
  const signIds: string[] = [];

  if (firstAssetIds.length > 0) {
    const { data: assetRows } = await db
      .from("assets")
      .select("id,kind,mime_type,thumbnail_asset_id")
      .eq("workspace_id", workspace_id)
      .in("id", firstAssetIds);
    for (const row of (assetRows ?? []) as AssetThumbRow[]) {
      assetMetaById.set(row.id, row);
      if (row.thumbnail_asset_id) {
        signIds.push(row.thumbnail_asset_id);
      } else if (row.kind !== "video" && !row.mime_type?.startsWith("video/")) {
        signIds.push(row.id);
      }
    }
  }

  const signedUrls =
    signIds.length > 0
      ? await getSignedMediaUrls(user_id, workspace_id, signIds).catch(() => new Map<string, string>())
      : new Map<string, string>();

  // Tra tên người soạn
  const authorIds = [...new Set(itemsData.map((r) => r.created_by).filter((id): id is string => Boolean(id)))];
  const authorNames = new Map<string, string>();
  await Promise.all(
    authorIds.map(async (id) => {
      try {
        const { data } = await db.auth.admin.getUserById(id);
        authorNames.set(id, String(data.user?.user_metadata?.name ?? "Thành viên"));
      } catch {
        authorNames.set(id, "Thành viên");
      }
    }),
  );

  const result: DraftListItem[] = [];
  for (const row of itemsData) {
    const tab = classifyDraftTab(row.status);
    if (!tab) continue;

    const itemVariants = variantsByItem.get(row.id) ?? [];
    const channels = sortChannels(itemVariants.map((v) => v.channel));
    const firstAssetId = firstAssetByItem.get(row.id) ?? null;
    const firstMeta = firstAssetId ? assetMetaById.get(firstAssetId) : undefined;
    const isVideo =
      firstMeta?.kind === "video" || Boolean(firstMeta?.mime_type?.startsWith("video/"));
    const mediaCount = mediaCountByItem.get(row.id) ?? 0;
    const contentKind: DraftContentKind = isVideo
      ? "video"
      : mediaCount > 0
        ? "image"
        : "text";

    let thumbnailUrl: string | null = null;
    if (firstAssetId) {
      if (isVideo) {
        thumbnailUrl = firstMeta?.thumbnail_asset_id
          ? (signedUrls.get(firstMeta.thumbnail_asset_id) ?? null)
          : null;
      } else {
        thumbnailUrl = signedUrls.get(firstAssetId) ?? null;
      }
    }

    const scheduledAt = row.status === "scheduled" ? (scheduleByItem.get(row.id) ?? null) : null;
    const scheduledAtLabel = scheduledAt ? formatVnDateTime(new Date(scheduledAt)) : null;
    const isOwner = Boolean(row.created_by && row.created_by === user_id);

    result.push({
      id: row.id,
      title: row.title?.trim() || "Bài viết chưa đặt tiêu đề",
      status: row.status,
      tab,
      contentKind,
      mediaCount,
      thumbnailUrl,
      channels,
      authorId: row.created_by,
      authorName: row.created_by ? (authorNames.get(row.created_by) ?? "Thành viên") : "Thành viên",
      submittedAt: submittedAtByItem.get(row.id) ?? row.updated_at ?? row.created_at,
      scheduledAt,
      scheduledAtLabel,
      canceledAt: row.canceled_at ?? null,
      cancelReason: row.cancel_reason ?? null,
      canEdit: canEditItem(role, row.status, isOwner),
      canCancel: canCancelItem(role, row.status, isOwner),
      canRestore: canRestoreItem(role, row.status),
      canDelete: canPermanentlyDeleteItem(role, row.status),
    });
  }

  return result;
}
