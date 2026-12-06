import "server-only";
import type { Membership } from "@/lib/types/db";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { getItemScheduleSummary } from "@/lib/scheduler/schedule";
import { createAdminClient } from "@/lib/supabase/server";
import {
  canCancelItem,
  canEdit,
  canEditItem,
  canPermanentlyDeleteItem,
  canRestoreItem,
} from "./status";

// N3 seeds one item. Giữ làm fallback tương thích ngược cho C13/C15 khi chưa có bài gửi duyệt mới.
export const DEMO_ITEM_ID = "05988da8-b6a5-4680-b937-a4fb00d932fa";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REVIEWABLE_STATUSES = [
  "pending_review",
  "approved",
  "changes_requested",
  "scheduled",
  "publishing",
  "published",
  "error",
  "cancelled",
] as const;

interface ContentItemRow {
  id: string;
  title: string;
  status: string;
  created_by: string | null;
  canceled_at?: string | null;
  cancel_reason?: string | null;
}

interface CheckRow {
  id: string;
  variant_id: string;
  rule_id?: string | null;
  severity: string;
  evidence: string;
  explanation: string;
  overridable: boolean;
  overridden_by: string | null;
  overridden_at: string | null;
  override_reason: string | null;
}

export async function readReview(membership: Membership, requestedItemId?: string) {
  const db = createAdminClient();
  const { workspace_id, user_id } = membership;

  const listRes = await db
    .from("content_items")
    .select("id,title,status,created_by")
    .eq("workspace_id", workspace_id)
    .in("status", [...REVIEWABLE_STATUSES])
    .order("updated_at", { ascending: false })
    .limit(20);
  if (listRes.error) throw new Error("Không tải được danh sách bài cần duyệt.");

  const reviewableItems = (listRes.data ?? []) as ContentItemRow[];
  let item: ContentItemRow | null = null;

  if (requestedItemId) {
    if (!UUID_RE.test(requestedItemId)) return null;
    item = reviewableItems.find((row) => row.id === requestedItemId) ?? null;
    if (!item) {
      const { data, error } = await db
        .from("content_items")
        .select("id,title,status,created_by")
        .eq("workspace_id", workspace_id)
        .eq("id", requestedItemId)
        .maybeSingle();
      if (error) throw new Error("Không tải được bài cần duyệt.");
      item = (data as ContentItemRow | null) ?? null;
    }
  } else {
    item =
      reviewableItems.find((row) => row.status === "pending_review") ??
      reviewableItems[0] ??
      null;
    if (!item) {
      const { data, error } = await db
        .from("content_items")
        .select("id,title,status,created_by")
        .eq("workspace_id", workspace_id)
        .eq("id", DEMO_ITEM_ID)
        .maybeSingle();
      if (error) throw new Error("Không tải được bài cần duyệt.");
      item = (data as ContentItemRow | null) ?? null;
    }
  }

  if (!item) return null;

  const [versions, history] = await Promise.all([
    db
      .from("variants")
      .select("id,channel,body,status,content_hash,asset_ids,hashtags")
      .eq("workspace_id", workspace_id)
      .eq("content_item_id", item.id)
      .order("channel")
      .order("id"),
    db
      .from("approval_events")
      .select("id,actor_id,variant_id,created_at,action,comment")
      .eq("workspace_id", workspace_id)
      .eq("content_item_id", item.id)
      .order("created_at", { ascending: false }),
  ]);
  if (versions.error || history.error) throw new Error("Không tải được phiên bản hoặc lịch sử duyệt.");

  const variantIds = versions.data.map((row) => String(row.id));
  const [publications, checksRes, scheduleSummary] = await Promise.all([
    variantIds.length
      ? db
          .from("publish_records")
          .select("variant_id,channel,status,platform_post_id,publish_id,privacy_level,error")
          .eq("workspace_id", workspace_id)
          .in("variant_id", variantIds)
      : Promise.resolve({ data: [], error: null }),
    variantIds.length
      ? db
          .from("checks")
          .select("id,variant_id,rule_id,severity,evidence,explanation,overridable,overridden_by,overridden_at,override_reason")
          .eq("workspace_id", workspace_id)
          .in("variant_id", variantIds)
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    getItemScheduleSummary(workspace_id, item.id).catch(() => null),
  ]);
  if (publications.error) throw new Error("Không tải được kết quả đăng.");
  if (checksRes.error) throw new Error("Không tải được cảnh báo kiểm tra.");

  const checkRows = (checksRes.data ?? []) as CheckRow[];
  const dismissedRows = checkRows.filter((row) => Boolean(row.overridden_at));
  const openReviewRows = checkRows.filter(
    (row) => row.severity === "review" && row.overridable && !row.overridden_at,
  );

  const assetIds = [...new Set(versions.data.flatMap((row) => row.asset_ids as string[]))];
  type AssetMetaRow = {
    id: string;
    kind: string | null;
    mime_type: string | null;
    width: number | null;
    height: number | null;
    duration_seconds: number | null;
    thumbnail_asset_id: string | null;
  };
  const assetMetaById = new Map<string, AssetMetaRow>();
  const thumbnailIds: string[] = [];
  if (assetIds.length > 0) {
    const { data: assetMetaRows } = await db
      .from("assets")
      .select("id,kind,mime_type,width,height,duration_seconds,thumbnail_asset_id")
      .eq("workspace_id", workspace_id)
      .in("id", assetIds);
    for (const r of (assetMetaRows ?? []) as AssetMetaRow[]) {
      assetMetaById.set(String(r.id), r);
      if (r.thumbnail_asset_id) thumbnailIds.push(String(r.thumbnail_asset_id));
    }
  }
  const allSignIds = [...new Set([...assetIds, ...thumbnailIds])];
  const links = allSignIds.length
    ? await getSignedMediaUrls(user_id, workspace_id, allSignIds)
    : new Map<string, string>();
  if (assetIds.some((id) => !links.has(id))) {
    throw new Error("Không đọc được ảnh hoặc video của bài.");
  }

  const names = new Map<string, string>();
  const actors = new Set<string>(history.data.map((event) => String(event.actor_id)));
  if (item.created_by) actors.add(item.created_by);
  for (const row of dismissedRows) {
    if (row.overridden_by) actors.add(row.overridden_by);
  }
  await Promise.all(
    [...actors].map(async (id) => {
      const { data } = await db.auth.admin.getUserById(id);
      names.set(id, String(data.user?.user_metadata?.name ?? "Thành viên"));
    }),
  );

  const variantById = new Map(versions.data.map((row) => [String(row.id), row]));
  const items = reviewableItems.some((row) => row.id === item.id)
    ? reviewableItems
    : [item, ...reviewableItems];

  const dismissedChecks = dismissedRows.map((row) => {
    const variant = variantById.get(String(row.variant_id));
    return {
      id: String(row.id),
      variantId: String(row.variant_id),
      channel: variant ? String(variant.channel) : "",
      severity: String(row.severity),
      evidence: String(row.evidence ?? ""),
      explanation: String(row.explanation ?? ""),
      actor: row.overridden_by ? (names.get(String(row.overridden_by)) ?? "Thành viên") : "Thành viên",
      reason: row.override_reason ? String(row.override_reason) : null,
      time: new Date(String(row.overridden_at)).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
    };
  });

  const openReviewChecks = openReviewRows.map((row) => {
    const variant = variantById.get(String(row.variant_id));
    const message = String(row.explanation ?? "").trim() || "Điểm cần người duyệt xem lại trước khi duyệt.";
    const evidence = String(row.evidence ?? "").trim();
    return {
      id: String(row.id),
      variantId: String(row.variant_id),
      channel: variant ? String(variant.channel) : "",
      ruleId: String(row.rule_id ?? ""),
      message,
      evidence: evidence || null,
    };
  });

  const isOwner = Boolean(item.created_by && item.created_by === user_id);

  return {
    id: String(item.id),
    title: String(item.title || "Bài viết chưa đặt tiêu đề"),
    status: String(item.status),
    createdBy: item.created_by ? String(item.created_by) : null,
    author: item.created_by ? (names.get(item.created_by) ?? "Thành viên") : "Thành viên",
    canceledAt: item.canceled_at ? String(item.canceled_at) : null,
    cancelReason: item.cancel_reason ? String(item.cancel_reason) : null,
    canEdit: canEdit(membership.role),
    canEditItem: canEditItem(membership.role, String(item.status), isOwner),
    canCancelItem: canCancelItem(membership.role, String(item.status), isOwner),
    canRestoreItem: canRestoreItem(membership.role, String(item.status)),
    canDeleteItem: canPermanentlyDeleteItem(membership.role, String(item.status)),
    items: items.map((row) => ({
      id: String(row.id),
      title: String(row.title || "Bài viết chưa đặt tiêu đề"),
      status: String(row.status),
    })),
    variants: versions.data.map((row) => {
      const ids = row.asset_ids as string[];
      const videoId = ids.find((id) => {
        const meta = assetMetaById.get(id);
        return meta?.kind === "video" || Boolean(meta?.mime_type?.startsWith("video/"));
      });
      const videoMeta = videoId ? assetMetaById.get(videoId) : undefined;
      const videoUrl = videoId ? (links.get(videoId) ?? null) : null;
      const posterUrl = videoMeta?.thumbnail_asset_id
        ? (links.get(videoMeta.thumbnail_asset_id) ?? null)
        : null;
      return {
        id: String(row.id),
        channel: String(row.channel),
        body: String(row.body),
        hash: String(row.content_hash),
        status: String(row.status),
        hashtags: row.hashtags as string[],
        images: videoUrl ? [] : ids.map((id) => links.get(id)!),
        video: videoUrl
          ? {
              url: videoUrl,
              posterUrl,
              mimeType: videoMeta?.mime_type ?? "video/mp4",
              width: videoMeta?.width ?? null,
              height: videoMeta?.height ?? null,
              durationSeconds: videoMeta?.duration_seconds ?? null,
            }
          : null,
      };
    }),
    dismissedCount: dismissedChecks.length,
    dismissedChecks,
    openReviewChecks,
    schedule: scheduleSummary,
    publishResults: publications.data.map((row) => ({
      channel: String(row.channel),
      status: String(row.status),
      postId: row.platform_post_id ? String(row.platform_post_id) : null,
      publishId: (row as { publish_id?: string | null }).publish_id
        ? String((row as { publish_id?: string | null }).publish_id)
        : null,
      privacyLevel: (row as { privacy_level?: string | null }).privacy_level
        ? String((row as { privacy_level?: string | null }).privacy_level)
        : null,
      error: row.error ? String(row.error) : null,
    })),
    history: history.data.map((row) => ({
      id: String(row.id),
      actor: names.get(String(row.actor_id)) ?? "Thành viên",
      action: String(row.action),
      comment: (row as { comment?: string | null }).comment
        ? String((row as { comment?: string | null }).comment)
        : null,
      channel: versions.data.find((v) => v.id === row.variant_id)?.channel as string | undefined,
      time: new Date(row.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
    })),
  };
}
export type Review = NonNullable<Awaited<ReturnType<typeof readReview>>>;

export async function countPendingApprovals(membership: Membership): Promise<number> {
  const db = createAdminClient();
  const { count, error } = await db
    .from("content_items")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", membership.workspace_id)
    .eq("status", "pending_review");
  if (error || typeof count !== "number") return 0;
  return count;
}
