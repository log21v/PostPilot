import "server-only";
import type { Membership, PublishDeleteStatus } from "@/lib/types/db";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { formatVnDateTime } from "@/lib/scheduler/time";
import { createAdminClient } from "@/lib/supabase/server";
import {
  buildDraftScheduleStatus,
  classifyDraftTab,
  type DraftChannelPublishStatus,
  type DraftContentKind,
  type DraftListItem,
  type DraftScheduleJobInput,
} from "./draftsListLogic";
import {
  canCancelItem,
  canDeletePublishedItem,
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
  "published",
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

interface PublishRecordSummaryRow {
  variant_id: string;
  channel: string;
  status: string;
  platform_post_id: string | null;
  published_at: string | null;
  created_at: string;
  delete_status?: string | null;
  delete_error?: string | null;
}

interface AssetThumbRow {
  id: string;
  kind: string | null;
  mime_type: string | null;
  thumbnail_asset_id: string | null;
}

interface ScheduleJobRow {
  content_item_id: string;
  variant_id: string;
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

function normalizeDeleteStatus(raw: string | null | undefined): PublishDeleteStatus | null {
  if (raw === "pending" || raw === "deleted" || raw === "manual_required" || raw === "failed") {
    return raw;
  }
  return null;
}

/**
 * Đọc toàn bộ danh sách bài cho màn Quản lý nội dung (Chờ duyệt | Đã duyệt | Đã đăng | Đã hủy),
 * gồm thumbnail 56px (signed URL batch), kênh, ngày gửi duyệt / ngày đăng / ngày hủy,
 * trạng thái đăng theo kênh, lịch hẹn, và quyền theo vai trò.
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
      throw new Error("Không tải được danh sách Quản lý nội dung.");
    }
    itemsData = (fallbackRes.data ?? []) as ContentItemListRow[];
  } else {
    itemsData = (fullRes.data ?? []) as ContentItemListRow[];
  }

  if (itemsData.length === 0) return [];

  const itemIds = itemsData.map((row) => row.id);
  const approvedCandidateIds = itemsData
    .filter((row) => classifyDraftTab(row.status, false) === "approved")
    .map((row) => row.id);

  const [variantsRes, schedulesRes, submitEventsRes] = await Promise.all([
    db
      .from("variants")
      .select("id,content_item_id,channel,asset_ids")
      .eq("workspace_id", workspace_id)
      .in("content_item_id", itemIds),
    approvedCandidateIds.length > 0
      ? db
          .from("schedule_jobs")
          .select("content_item_id,variant_id,scheduled_at,status")
          .eq("workspace_id", workspace_id)
          .in("content_item_id", approvedCandidateIds)
          .neq("status", "cancelled")
          .order("scheduled_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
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

  const variantIds = variants.map((v) => v.id);
  const variantToItemId = new Map(variants.map((v) => [v.id, v.content_item_id]));

  // Đọc kết quả publish_records (tương thích ngược nếu DB chưa chạy migration 0017)
  let publishRows: PublishRecordSummaryRow[] = [];
  if (variantIds.length > 0) {
    const pubFullRes = await db
      .from("publish_records")
      .select("variant_id,channel,status,platform_post_id,published_at,created_at,delete_status,delete_error")
      .eq("workspace_id", workspace_id)
      .in("variant_id", variantIds);

    if (pubFullRes.error) {
      const pubFallbackRes = await db
        .from("publish_records")
        .select("variant_id,channel,status,platform_post_id,published_at,created_at")
        .eq("workspace_id", workspace_id)
        .in("variant_id", variantIds);
      publishRows = (pubFallbackRes.data ?? []) as PublishRecordSummaryRow[];
    } else {
      publishRows = (pubFullRes.data ?? []) as PublishRecordSummaryRow[];
    }
  }

  const variantsByItem = new Map<string, VariantSummaryRow[]>();
  for (const v of variants) {
    const list = variantsByItem.get(v.content_item_id) ?? [];
    list.push(v);
    variantsByItem.set(v.content_item_id, list);
  }

  const publishByItem = new Map<string, PublishRecordSummaryRow[]>();
  for (const pr of publishRows) {
    const itemId = variantToItemId.get(pr.variant_id);
    if (!itemId) continue;
    const list = publishByItem.get(itemId) ?? [];
    list.push(pr);
    publishByItem.set(itemId, list);
  }

  const variantChannelById = new Map(variants.map((v) => [v.id, v.channel]));
  const scheduleByItem = new Map<string, string>();
  const scheduleJobsByItem = new Map<string, DraftScheduleJobInput[]>();
  for (const sj of schedules) {
    const list = scheduleJobsByItem.get(sj.content_item_id) ?? [];
    list.push({
      scheduledAt: sj.scheduled_at,
      status: sj.status,
      channel: variantChannelById.get(sj.variant_id) ?? null,
    });
    scheduleJobsByItem.set(sj.content_item_id, list);

    if (
      (sj.status === "pending" || sj.status === "running") &&
      !scheduleByItem.has(sj.content_item_id)
    ) {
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

  const now = new Date();
  const result: DraftListItem[] = [];
  for (const row of itemsData) {
    const itemPubs = publishByItem.get(row.id) ?? [];
    const hasPublishedChannel = itemPubs.some((pr) => pr.status === "success");
    const tab = classifyDraftTab(row.status, hasPublishedChannel);
    if (!tab) continue;

    // Gom trạng thái mới nhất theo từng kênh (ưu tiên success)
    const latestByChannel = new Map<string, PublishRecordSummaryRow>();
    for (const pr of itemPubs) {
      const prev = latestByChannel.get(pr.channel);
      if (!prev || prev.status !== "success") {
        latestByChannel.set(pr.channel, pr);
      }
    }
    const channelStatuses: DraftChannelPublishStatus[] = sortChannels(latestByChannel.keys()).map(
      (ch) => {
        const pr = latestByChannel.get(ch)!;
        const status: "success" | "failed" | "publishing" =
          pr.status === "success"
            ? "success"
            : pr.status === "publishing"
              ? "publishing"
              : "failed";
        return {
          channel: ch,
          status,
          postId: pr.platform_post_id ? String(pr.platform_post_id) : null,
          deleteStatus: normalizeDeleteStatus(pr.delete_status),
          deleteError: pr.delete_error ? String(pr.delete_error) : null,
        };
      },
    );

    // Thời điểm đăng mới nhất trong các kênh đã đăng thành công
    let publishedAt: string | null = null;
    let publishedMs = -1;
    for (const pr of itemPubs) {
      if (pr.status !== "success") continue;
      const iso = pr.published_at || pr.created_at;
      const ts = iso ? Date.parse(iso) : NaN;
      if (!Number.isNaN(ts) && ts > publishedMs) {
        publishedMs = ts;
        publishedAt = iso;
      }
    }
    if (!publishedAt && tab === "published") {
      publishedAt = row.updated_at ?? row.created_at;
    }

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

    const scheduledAt =
      tab !== "published" && row.status === "scheduled" ? (scheduleByItem.get(row.id) ?? null) : null;
    const scheduledAtLabel = scheduledAt ? formatVnDateTime(new Date(scheduledAt)) : null;
    const scheduleStatus =
      tab === "approved"
        ? buildDraftScheduleStatus(scheduleJobsByItem.get(row.id) ?? [], now)
        : null;
    const isOwner = Boolean(row.created_by && row.created_by === user_id);
    const isPublished = tab === "published";

    result.push({
      id: row.id,
      title: row.title?.trim() || "Bài viết chưa đặt tiêu đề",
      status: isPublished ? "published" : row.status,
      tab,
      contentKind,
      mediaCount,
      thumbnailUrl,
      channels,
      authorId: row.created_by,
      authorName: row.created_by ? (authorNames.get(row.created_by) ?? "Thành viên") : "Thành viên",
      submittedAt: submittedAtByItem.get(row.id) ?? row.updated_at ?? row.created_at,
      publishedAt,
      channelStatuses,
      scheduledAt,
      scheduledAtLabel,
      scheduleStatus,
      canceledAt: row.canceled_at ?? null,
      cancelReason: row.cancel_reason ?? null,
      canEdit: isPublished ? false : canEditItem(role, row.status, isOwner),
      canCancel: isPublished ? false : canCancelItem(role, row.status, isOwner),
      canRestore: canRestoreItem(role, row.status),
      canDelete: isPublished
        ? canDeletePublishedItem(role, row.status)
        : canPermanentlyDeleteItem(role, row.status),
    });
  }

  return result;
}
