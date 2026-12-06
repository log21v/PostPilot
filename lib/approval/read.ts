import "server-only";
import type { Membership, PublishDeleteStatus } from "@/lib/types/db";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { fetchInstagramMediaPermalink } from "@/lib/platform-feed/instagram";
import { deriveFacebookPermalink, sanitizePlatformPermalink } from "@/lib/platform-feed/permalink";
import { getItemScheduleSummary } from "@/lib/scheduler/schedule";
import { decryptToken } from "@/lib/supabase/crypto";
import { createAdminClient } from "@/lib/supabase/server";
import {
  canCancelItem,
  canDeletePublishedItem,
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

const LEGACY_REVIEWABLE_STATUSES = REVIEWABLE_STATUSES.filter((s) => s !== "cancelled");

export type ReadReviewErrorCode =
  | "DETAIL_LIST_QUERY_FAILED"
  | "DETAIL_ITEM_QUERY_FAILED"
  | "DETAIL_VARIANTS_QUERY_FAILED"
  | "DETAIL_HISTORY_QUERY_FAILED"
  | "DETAIL_PUBLICATIONS_QUERY_FAILED"
  | "DETAIL_CHECKS_QUERY_FAILED"
  | "DETAIL_MEDIA_FAILED";

export class ReadReviewError extends Error {
  readonly code: ReadReviewErrorCode;
  readonly detail?: string;

  constructor(code: ReadReviewErrorCode, message: string, detail?: string) {
    super(message);
    this.name = "ReadReviewError";
    this.code = code;
    this.detail = detail;
  }
}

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

  // Tương thích ngược nếu DB chưa chạy migration 0016 (chưa có cột canceled_at/cancel_reason hoặc enum cancelled)
  let reviewableItems: ContentItemRow[] = [];
  let supportsCancelFields = true;

  const listFullRes = await db
    .from("content_items")
    .select("id,title,status,created_by,canceled_at,cancel_reason")
    .eq("workspace_id", workspace_id)
    .in("status", [...REVIEWABLE_STATUSES])
    .order("updated_at", { ascending: false })
    .limit(20);

  if (listFullRes.error) {
    supportsCancelFields = false;
    const listFallbackRes = await db
      .from("content_items")
      .select("id,title,status,created_by")
      .eq("workspace_id", workspace_id)
      .in("status", [...LEGACY_REVIEWABLE_STATUSES])
      .order("updated_at", { ascending: false })
      .limit(20);
    if (listFallbackRes.error) {
      throw new ReadReviewError(
        "DETAIL_LIST_QUERY_FAILED",
        "Không tải được danh sách bài cần duyệt.",
        listFallbackRes.error.message,
      );
    }
    reviewableItems = (listFallbackRes.data ?? []) as ContentItemRow[];
  } else {
    reviewableItems = (listFullRes.data ?? []) as ContentItemRow[];
  }

  const itemSelectColumns = supportsCancelFields
    ? "id,title,status,created_by,canceled_at,cancel_reason"
    : "id,title,status,created_by";

  let item: ContentItemRow | null = null;

  if (requestedItemId) {
    if (!UUID_RE.test(requestedItemId)) return null;
    item = reviewableItems.find((row) => row.id === requestedItemId) ?? null;
    if (!item) {
      const { data, error } = await db
        .from("content_items")
        .select(itemSelectColumns)
        .eq("workspace_id", workspace_id)
        .eq("id", requestedItemId)
        .maybeSingle();
      if (error) {
        throw new ReadReviewError(
          "DETAIL_ITEM_QUERY_FAILED",
          "Không tải được thông tin bài viết.",
          error.message,
        );
      }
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
        .select(itemSelectColumns)
        .eq("workspace_id", workspace_id)
        .eq("id", DEMO_ITEM_ID)
        .maybeSingle();
      if (error) {
        throw new ReadReviewError(
          "DETAIL_ITEM_QUERY_FAILED",
          "Không tải được thông tin bài viết.",
          error.message,
        );
      }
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
  if (versions.error) {
    throw new ReadReviewError(
      "DETAIL_VARIANTS_QUERY_FAILED",
      "Không tải được nội dung các kênh của bài viết.",
      versions.error.message,
    );
  }
  if (history.error) {
    throw new ReadReviewError(
      "DETAIL_HISTORY_QUERY_FAILED",
      "Không tải được lịch sử duyệt bài viết.",
      history.error.message,
    );
  }

  const variantIds = versions.data.map((row) => String(row.id));
  const publicationsPromise = variantIds.length
    ? (async () => {
        const fullPub = await db
          .from("publish_records")
          .select(
            "id,variant_id,channel,status,platform_post_id,publish_id,privacy_level,error,published_at,delete_status,deleted_at,delete_error",
          )
          .eq("workspace_id", workspace_id)
          .in("variant_id", variantIds);
        if (!fullPub.error) return fullPub;
        // Fallback nếu DB chưa chạy migration 0017
        return db
          .from("publish_records")
          .select("variant_id,channel,status,platform_post_id,publish_id,privacy_level,error")
          .eq("workspace_id", workspace_id)
          .in("variant_id", variantIds);
      })()
    : Promise.resolve({ data: [], error: null });

  const [publications, checksRes, scheduleSummary] = await Promise.all([
    publicationsPromise,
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
  if (publications.error) {
    throw new ReadReviewError(
      "DETAIL_PUBLICATIONS_QUERY_FAILED",
      "Không tải được kết quả đăng bài.",
      publications.error.message,
    );
  }
  if (checksRes.error) {
    throw new ReadReviewError(
      "DETAIL_CHECKS_QUERY_FAILED",
      "Không tải được cảnh báo kiểm tra.",
      checksRes.error.message,
    );
  }

  const checkRows = (checksRes.data ?? []) as CheckRow[];
  const dismissedRows = checkRows.filter((row) => Boolean(row.overridden_at));
  const openReviewRows = checkRows.filter(
    (row) => row.severity === "review" && row.overridable && !row.overridden_at,
  );

  const assetIds = [
    ...new Set(
      versions.data.flatMap((row) =>
        Array.isArray(row.asset_ids)
          ? (row.asset_ids as unknown[]).filter(
              (id): id is string => typeof id === "string" && id.length > 0,
            )
          : [],
      ),
    ),
  ];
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
    ? await getSignedMediaUrls(user_id, workspace_id, allSignIds).catch((err: unknown) => {
        console.warn(
          "[duyet/readReview] Không tạo được URL ký media:",
          err instanceof Error ? err.message : "unknown",
        );
        return new Map<string, string>();
      })
    : new Map<string, string>();

  const names = new Map<string, string>();
  const actors = new Set<string>(
    history.data
      .map((event) => (event.actor_id ? String(event.actor_id) : ""))
      .filter(Boolean),
  );
  if (item.created_by) actors.add(item.created_by);
  for (const row of dismissedRows) {
    if (row.overridden_by) actors.add(row.overridden_by);
  }
  await Promise.all(
    [...actors].map(async (id) => {
      try {
        const { data } = await db.auth.admin.getUserById(id);
        names.set(id, String(data?.user?.user_metadata?.name ?? "Thành viên"));
      } catch {
        names.set(id, "Thành viên");
      }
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

  type RawPubRow = {
    id?: string;
    variant_id: string;
    channel: string;
    status: string;
    platform_post_id: string | null;
    publish_id?: string | null;
    privacy_level?: string | null;
    error: string | null;
    published_at?: string | null;
    delete_status?: string | null;
    deleted_at?: string | null;
    delete_error?: string | null;
  };
  const pubRows = (publications.data ?? []) as RawPubRow[];
  const hasPublishedChannel = pubRows.some((row) => row.status === "success");
  const isPublished = String(item.status) === "published" || hasPublishedChannel;

  // Tra cứu permalink Instagram (nếu có bài IG đã đăng thành công và còn kết nối active)
  const igSuccessRows = pubRows.filter(
    (row) => row.channel === "instagram" && row.status === "success" && row.platform_post_id,
  );
  const igPermalinkByPostId = new Map<string, string>();
  if (igSuccessRows.length > 0) {
    try {
      const { data: igConn } = await db
        .from("channel_connections")
        .select("token_encrypted,token_expires_at,status")
        .eq("workspace_id", workspace_id)
        .eq("channel", "instagram")
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      if (igConn?.token_encrypted) {
        const exp = igConn.token_expires_at ? Date.parse(String(igConn.token_expires_at)) : null;
        if (!exp || (Number.isFinite(exp) && exp > Date.now())) {
          const igToken = decryptToken(String(igConn.token_encrypted));
          await Promise.all(
            igSuccessRows.map(async (row) => {
              const postId = String(row.platform_post_id);
              const link = await fetchInstagramMediaPermalink({
                mediaId: postId,
                accessToken: igToken,
              }).catch(() => null);
              if (link) igPermalinkByPostId.set(postId, link);
            }),
          );
        }
      }
    } catch {
      // Không chặn mở chi tiết nếu không lấy được permalink IG
    }
  }

  const videoVariantIds = new Set<string>();
  for (const row of versions.data) {
    const ids = Array.isArray(row.asset_ids) ? (row.asset_ids as string[]) : [];
    const hasVideo = ids.some((id) => {
      const meta = assetMetaById.get(id);
      return meta?.kind === "video" || Boolean(meta?.mime_type?.startsWith("video/"));
    });
    if (hasVideo) videoVariantIds.add(String(row.id));
  }

  function normalizeDeleteStatus(raw: string | null | undefined): PublishDeleteStatus | null {
    if (raw === "pending" || raw === "deleted" || raw === "manual_required" || raw === "failed") {
      return raw;
    }
    return null;
  }

  function resolvePermalink(row: RawPubRow): string | null {
    if (row.status !== "success" || !row.platform_post_id) return null;
    const postId = String(row.platform_post_id).trim();
    if (!postId) return null;
    if (row.channel === "facebook") {
      return deriveFacebookPermalink(
        postId,
        videoVariantIds.has(String(row.variant_id)) ? "video" : "image",
      );
    }
    if (row.channel === "instagram") {
      return sanitizePlatformPermalink(igPermalinkByPostId.get(postId) ?? null);
    }
    if (row.channel === "tiktok") {
      const privacy = (row.privacy_level ?? "").trim().toUpperCase();
      if (privacy === "SELF_ONLY" || !/^\d+$/.test(postId)) return null;
      return sanitizePlatformPermalink(`https://www.tiktok.com/@/video/${postId}`);
    }
    return null;
  }

  return {
    id: String(item.id),
    title: String(item.title || "Bài viết chưa đặt tiêu đề"),
    status: String(item.status),
    isPublished,
    createdBy: item.created_by ? String(item.created_by) : null,
    author: item.created_by ? (names.get(item.created_by) ?? "Thành viên") : "Thành viên",
    canceledAt: item.canceled_at ? String(item.canceled_at) : null,
    cancelReason: item.cancel_reason ? String(item.cancel_reason) : null,
    canEdit: canEdit(membership.role),
    canEditItem: isPublished ? false : canEditItem(membership.role, String(item.status), isOwner),
    canCancelItem: isPublished ? false : canCancelItem(membership.role, String(item.status), isOwner),
    canRestoreItem: canRestoreItem(membership.role, String(item.status)),
    canDeleteItem: canPermanentlyDeleteItem(membership.role, String(item.status)),
    canDeletePublishedItem: isPublished && canDeletePublishedItem(membership.role, String(item.status)),
    items: items.map((row) => ({
      id: String(row.id),
      title: String(row.title || "Bài viết chưa đặt tiêu đề"),
      status: String(row.status),
    })),
    variants: versions.data.map((row) => {
      const ids = Array.isArray(row.asset_ids)
        ? (row.asset_ids as unknown[]).filter(
            (id): id is string => typeof id === "string" && id.length > 0,
          )
        : [];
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
        body: String(row.body ?? ""),
        hash: String(row.content_hash ?? ""),
        status: String(row.status),
        hashtags: Array.isArray(row.hashtags) ? (row.hashtags as string[]) : [],
        images: videoUrl
          ? []
          : ids
              .map((id) => links.get(id))
              .filter((url): url is string => typeof url === "string" && url.length > 0),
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
    publishResults: pubRows.map((row) => ({
      channel: String(row.channel),
      status: String(row.status),
      postId: row.platform_post_id ? String(row.platform_post_id) : null,
      publishId: row.publish_id ? String(row.publish_id) : null,
      privacyLevel: row.privacy_level ? String(row.privacy_level) : null,
      error: row.error ? String(row.error) : null,
      publishedAt: row.published_at ? String(row.published_at) : null,
      permalink: resolvePermalink(row),
      deleteStatus: normalizeDeleteStatus(row.delete_status),
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
      deleteError: row.delete_error ? String(row.delete_error) : null,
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
