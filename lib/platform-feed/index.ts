import "server-only";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { mapWithConcurrency } from "@/lib/publish/facebook";
import { ensureValidTikTokAccessToken, TikTokOAuthError } from "@/lib/publish/tiktokOAuth";
import { getVnDateKeyFromIso } from "@/lib/scheduler/calendar";
import {
  formatVnDateTime,
  formatVnTime,
  utcIsoToVnLocalInput,
  VN_TIMEZONE,
} from "@/lib/scheduler/time";
import { decryptToken } from "@/lib/supabase/crypto";
import { createAdminClient } from "@/lib/supabase/server";
import type { ChannelType, ScheduleJobStatus } from "@/lib/types/db";
import {
  buildPlanFeedCacheKey,
  getCachedPlanFeed,
  setCachedPlanFeed,
} from "./cache";
import { fetchFacebookPageFeed } from "./facebook";
import { fetchInstagramMediaFeed, fetchInstagramMediaPermalink } from "./instagram";
import { mergeAndDeduplicatePlanItems, truncateCaption } from "./merge";
import { fetchTikTokVideoFeed } from "./tiktok";
import type {
  PlanFeedResponse,
  PlanItem,
  PlanItemPreviewData,
  PlanItemStatus,
  PlatformFeedItem,
  PlatformFeedKind,
  PlatformFeedPermissionIssue,
} from "./types";

export * from "./types";
export * from "./merge";
export * from "./permalink";
export { invalidateWorkspacePlanFeedCache } from "./cache";

type ConnectionRow = {
  id: string;
  channel: ChannelType;
  page_id: string | null;
  ig_id: string | null;
  open_id: string | null;
  account_name: string | null;
  token_encrypted: string;
  token_expires_at: string | null;
  refresh_token_encrypted?: string | null;
  refresh_token_expires_at?: string | null;
  granted_scope?: string | null;
  status: string;
};

type ScheduleJobRow = {
  id: string;
  content_item_id: string;
  variant_id: string;
  scheduled_at: string;
  status: ScheduleJobStatus;
  last_error: string | null;
  created_by: string | null;
  scheduled_by: string | null;
  tiktok_privacy_level: string | null;
};

type PublishRecordRow = {
  id: string;
  variant_id: string;
  schedule_job_id: string | null;
  channel: ChannelType;
  platform_post_id: string | null;
  publish_id?: string | null;
  privacy_level?: string | null;
  status: "publishing" | "success" | "failed";
  error: string | null;
  published_at: string | null;
  created_at: string;
};

type VariantRow = {
  id: string;
  content_item_id: string;
  channel: string;
  body: string | null;
  hashtags: string[] | null;
  asset_ids: string[] | null;
  status: string;
};

type AssetRow = {
  id: string;
  kind: string;
  mime_type: string;
  width: number | null;
  height: number | null;
  thumbnail_asset_id?: string | null;
};

function isSocialChannel(channel: string): channel is ChannelType {
  return channel === "facebook" || channel === "instagram" || channel === "tiktok";
}

function buildCaptionWithHashtags(body: string | null, hashtags: string[] | null): string {
  const main = (body ?? "").trim();
  const tags = (hashtags ?? [])
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`));
  if (tags.length === 0) return main;
  const missingTags = tags.filter((tag) => !main.includes(tag));
  if (missingTags.length === 0) return main;
  return main ? `${main}\n\n${missingTags.join(" ")}` : missingTags.join(" ");
}

function resolveMediaForVariant(
  assetIds: string[] | null,
  assetById: Map<string, AssetRow>,
  signedUrlById: Map<string, string>,
): {
  kind: PlatformFeedKind;
  thumbnailUrl: string | null;
  imageUrls: string[];
  videoUrl: string | null;
  videoPosterUrl: string | null;
  videoWidth: number | null;
  videoHeight: number | null;
} {
  const ids = Array.isArray(assetIds) ? assetIds.filter(Boolean) : [];
  const videoAsset = ids
    .map((id) => assetById.get(id))
    .find((asset) => asset && (asset.kind === "video" || asset.mime_type.startsWith("video/")));

  if (videoAsset) {
    const videoUrl = signedUrlById.get(videoAsset.id) ?? null;
    const posterUrl = videoAsset.thumbnail_asset_id
      ? (signedUrlById.get(videoAsset.thumbnail_asset_id) ?? null)
      : null;
    return {
      kind: "video",
      thumbnailUrl: posterUrl,
      imageUrls: [],
      videoUrl,
      videoPosterUrl: posterUrl,
      videoWidth: videoAsset.width ?? null,
      videoHeight: videoAsset.height ?? null,
    };
  }

  const imageUrls = ids
    .map((id) => signedUrlById.get(id))
    .filter((url): url is string => Boolean(url));

  return {
    kind: imageUrls.length > 1 ? "carousel" : "image",
    thumbnailUrl: imageUrls[0] ?? null,
    imageUrls,
    videoUrl: null,
    videoPosterUrl: null,
    videoWidth: null,
    videoHeight: null,
  };
}

function mapJobStatusToPlanStatus(status: ScheduleJobStatus): PlanItemStatus {
  switch (status) {
    case "completed":
      return "published";
    case "running":
      return "running";
    case "failed":
    case "needs_review":
      return "failed";
    default:
      return "scheduled";
  }
}

async function fetchActiveConnections(
  db: ReturnType<typeof createAdminClient>,
  workspaceId: string,
): Promise<ConnectionRow[]> {
  const baseSelect =
    "id,channel,page_id,ig_id,open_id,account_name,token_encrypted,token_expires_at,refresh_token_encrypted,refresh_token_expires_at,status";

  const first = await db
    .from("channel_connections")
    .select(`${baseSelect},granted_scope`)
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  if (
    first.error &&
    (first.error.code === "42703" || first.error.message?.includes("granted_scope"))
  ) {
    const fallback = await db
      .from("channel_connections")
      .select(baseSelect)
      .eq("workspace_id", workspaceId)
      .eq("status", "active");
    return ((fallback.data ?? []) as ConnectionRow[]).filter((row) => isSocialChannel(row.channel));
  }

  return ((first.data ?? []) as ConnectionRow[]).filter((row) => isSocialChannel(row.channel));
}

async function fetchExternalPlatformFeeds(
  db: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  connections: ConnectionRow[],
  startUtcIso: string,
  endUtcIso: string,
): Promise<{ items: PlatformFeedItem[]; issues: PlatformFeedPermissionIssue[] }> {
  const byChannel = new Map<ChannelType, ConnectionRow>();
  for (const conn of connections) {
    if (!byChannel.has(conn.channel)) {
      byChannel.set(conn.channel, conn);
    }
  }

  const tasks: Array<Promise<{ items: PlatformFeedItem[]; issue: PlatformFeedPermissionIssue | null }>> = [];

  const fbConn = byChannel.get("facebook");
  if (fbConn && fbConn.page_id) {
    tasks.push(
      (async () => {
        if (fbConn.token_expires_at) {
          const exp = Date.parse(fbConn.token_expires_at);
          if (!Number.isFinite(exp) || exp <= Date.now()) {
            return {
              items: [],
              issue: {
                platform: "facebook" as const,
                reason: "token_expired" as const,
                message:
                  "Chưa đọc được bài trên Facebook: phiên kết nối đã hết hạn. Kết nối lại để cập nhật quyền đọc bài.",
                canReconnectViaOAuth: false,
              },
            };
          }
        }
        let accessToken: string;
        try {
          accessToken = decryptToken(fbConn.token_encrypted);
        } catch {
          return {
            items: [],
            issue: {
              platform: "facebook" as const,
              reason: "token_expired" as const,
              message:
                "Chưa đọc được bài trên Facebook: không đọc được mã kết nối. Hãy cập nhật lại kết nối.",
              canReconnectViaOAuth: false,
            },
          };
        }
        return fetchFacebookPageFeed({
          pageId: fbConn.page_id as string,
          accessToken,
          startUtcIso,
          endUtcIso,
        });
      })(),
    );
  }

  const igConn = byChannel.get("instagram");
  if (igConn && igConn.ig_id) {
    tasks.push(
      (async () => {
        if (igConn.token_expires_at) {
          const exp = Date.parse(igConn.token_expires_at);
          if (!Number.isFinite(exp) || exp <= Date.now()) {
            return {
              items: [],
              issue: {
                platform: "instagram" as const,
                reason: "token_expired" as const,
                message:
                  "Chưa đọc được bài trên Instagram: phiên kết nối đã hết hạn. Kết nối lại để cập nhật quyền đọc bài.",
                canReconnectViaOAuth: false,
              },
            };
          }
        }
        let accessToken: string;
        try {
          accessToken = decryptToken(igConn.token_encrypted);
        } catch {
          return {
            items: [],
            issue: {
              platform: "instagram" as const,
              reason: "token_expired" as const,
              message:
                "Chưa đọc được bài trên Instagram: không đọc được mã kết nối. Hãy cập nhật lại kết nối.",
              canReconnectViaOAuth: false,
            },
          };
        }
        return fetchInstagramMediaFeed({
          igId: igConn.ig_id as string,
          accessToken,
          startUtcIso,
          endUtcIso,
        });
      })(),
    );
  }

  const ttConn = byChannel.get("tiktok");
  if (ttConn) {
    tasks.push(
      (async () => {
        let accessToken: string;
        try {
          const ensured = await ensureValidTikTokAccessToken(db, workspaceId, ttConn);
          accessToken = ensured.accessToken;
        } catch (err) {
          return {
            items: [],
            issue: {
              platform: "tiktok" as const,
              reason:
                err instanceof TikTokOAuthError && (err.code === "expired" || err.code === "refresh")
                  ? ("token_expired" as const)
                  : ("error" as const),
              message:
                "Chưa đọc được bài trên TikTok: phiên kết nối đã hết hạn. Kết nối lại để cấp quyền.",
              canReconnectViaOAuth: true,
            },
          };
        }
        return fetchTikTokVideoFeed({
          accessToken,
          grantedScope: ttConn.granted_scope ?? null,
          startUtcIso,
          endUtcIso,
        });
      })(),
    );
  }

  const settled = await Promise.allSettled(tasks);
  const items: PlatformFeedItem[] = [];
  const issues: PlatformFeedPermissionIssue[] = [];

  for (const result of settled) {
    if (result.status === "fulfilled") {
      items.push(...result.value.items);
      if (result.value.issue) {
        issues.push(result.value.issue);
      }
    }
  }

  return { items, issues };
}

/**
 * Tải toàn bộ dữ liệu Kế hoạch cho một thương hiệu trong khoảng `[startUtcIso, endUtcIso)`:
 * - Bài từ PostPilot (`schedule_jobs` + `publish_records` đã đăng ngay/lỗi) kèm URL media ký tạm để xem trước.
 * - Bài thật đọc từ Facebook Page, Instagram, TikTok (timeout 8 giây mỗi kênh, không phá trang).
 * - Gộp và khử trùng bằng `publish_records.platform_post_id`.
 * - Cache ngắn phía server 60 giây theo `workspaceId + khoảng thời gian`.
 */
export async function loadWorkspacePlanFeed(params: {
  workspaceId: string;
  workspaceSlug: string;
  workspaceName: string;
  userId: string;
  startUtcIso: string;
  endUtcIso: string;
  bypassCache?: boolean;
}): Promise<PlanFeedResponse> {
  const cacheKey = buildPlanFeedCacheKey(
    params.workspaceId,
    params.startUtcIso,
    params.endUtcIso,
  );

  if (!params.bypassCache) {
    const cached = getCachedPlanFeed<PlanFeedResponse>(cacheKey);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  const db = createAdminClient();

  const [jobsRes, recordsRes, connections] = await Promise.all([
    db
      .from("schedule_jobs")
      .select(
        "id,content_item_id,variant_id,scheduled_at,status,last_error,created_by,scheduled_by,tiktok_privacy_level",
      )
      .eq("workspace_id", params.workspaceId)
      .neq("status", "cancelled")
      .gte("scheduled_at", params.startUtcIso)
      .lt("scheduled_at", params.endUtcIso)
      .order("scheduled_at", { ascending: true }),
    db
      .from("publish_records")
      .select(
        "id,variant_id,schedule_job_id,channel,platform_post_id,publish_id,privacy_level,status,error,published_at,created_at",
      )
      .eq("workspace_id", params.workspaceId)
      .in("status", ["success", "failed"])
      .or(
        `and(published_at.gte.${params.startUtcIso},published_at.lt.${params.endUtcIso}),and(published_at.is.null,created_at.gte.${params.startUtcIso},created_at.lt.${params.endUtcIso})`,
      )
      .order("created_at", { ascending: true }),
    fetchActiveConnections(db, params.workspaceId),
  ]);

  const jobs = (jobsRes.data ?? []) as ScheduleJobRow[];
  const rangePublishRecords = (recordsRes.data ?? []) as PublishRecordRow[];

  const accountNameByChannel = new Map<ChannelType, string>();
  for (const conn of connections) {
    if (conn.account_name?.trim() && !accountNameByChannel.has(conn.channel)) {
      accountNameByChannel.set(conn.channel, conn.account_name.trim());
    }
  }

  // Bắt đầu đọc feed nền tảng song song với việc bổ sung dữ liệu DB nội bộ
  const externalFeedPromise = fetchExternalPlatformFeeds(
    db,
    params.workspaceId,
    connections,
    params.startUtcIso,
    params.endUtcIso,
  );

  const variantIds = [
    ...new Set([
      ...jobs.map((j) => j.variant_id),
      ...rangePublishRecords.map((r) => r.variant_id),
    ]),
  ];

  let variants: VariantRow[] = [];
  let linkedPublishRecords: PublishRecordRow[] = [];

  if (variantIds.length > 0) {
    const [variantsRes, linkedPubRes] = await Promise.all([
      db
        .from("variants")
        .select("id,content_item_id,channel,body,hashtags,asset_ids,status")
        .eq("workspace_id", params.workspaceId)
        .in("id", variantIds),
      db
        .from("publish_records")
        .select(
          "id,variant_id,schedule_job_id,channel,platform_post_id,publish_id,privacy_level,status,error,published_at,created_at",
        )
        .eq("workspace_id", params.workspaceId)
        .in("variant_id", variantIds),
    ]);
    variants = (variantsRes.data ?? []) as VariantRow[];
    linkedPublishRecords = (linkedPubRes.data ?? []) as PublishRecordRow[];
  }

  const variantById = new Map(variants.map((v) => [v.id, v]));
  const contentItemIds = [
    ...new Set([
      ...jobs.map((j) => j.content_item_id),
      ...variants.map((v) => v.content_item_id),
    ]),
  ];

  const rawAssetIds = [
    ...new Set(
      variants.flatMap((v) => (Array.isArray(v.asset_ids) ? v.asset_ids.filter(Boolean) : [])),
    ),
  ];

  const actorIds = [
    ...new Set(
      jobs
        .map((j) => j.scheduled_by ?? j.created_by)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const [itemsRes, assetsRes, actorNames] = await Promise.all([
    contentItemIds.length > 0
      ? db
          .from("content_items")
          .select("id,title,status")
          .eq("workspace_id", params.workspaceId)
          .in("id", contentItemIds)
      : Promise.resolve({ data: [] }),
    rawAssetIds.length > 0
      ? db
          .from("assets")
          .select("id,kind,mime_type,width,height,thumbnail_asset_id")
          .eq("workspace_id", params.workspaceId)
          .in("id", rawAssetIds)
      : Promise.resolve({ data: [] }),
    (async () => {
      const names = new Map<string, string>();
      await Promise.all(
        actorIds.map(async (id) => {
          try {
            const { data } = await db.auth.admin.getUserById(id);
            names.set(id, String(data.user?.user_metadata?.name ?? "Thành viên"));
          } catch {
            names.set(id, "Thành viên");
          }
        }),
      );
      return names;
    })(),
  ]);

  const itemById = new Map(
    ((itemsRes.data ?? []) as { id: string; title: string; status: string }[]).map((row) => [
      row.id,
      row,
    ]),
  );

  const assetRows = (assetsRes.data ?? []) as AssetRow[];
  const assetById = new Map(assetRows.map((a) => [a.id, a]));
  const allSignAssetIds = [
    ...new Set([
      ...rawAssetIds,
      ...assetRows
        .map((a) => a.thumbnail_asset_id)
        .filter((id): id is string => Boolean(id)),
    ]),
  ];

  let signedUrlById = new Map<string, string>();
  if (allSignAssetIds.length > 0) {
    try {
      signedUrlById = await getSignedMediaUrls(
        params.userId,
        params.workspaceId,
        allSignAssetIds,
        3600,
      );
    } catch {
      signedUrlById = new Map();
    }
  }

  const publishByJobOrVariant = new Map<string, PublishRecordRow>();
  for (const row of [...linkedPublishRecords, ...rangePublishRecords]) {
    if (row.schedule_job_id) {
      publishByJobOrVariant.set(`job:${row.schedule_job_id}`, row);
    }
    const existing = publishByJobOrVariant.get(`variant:${row.variant_id}`);
    if (!existing || existing.status !== "success") {
      publishByJobOrVariant.set(`variant:${row.variant_id}`, row);
    }
  }

  // Đếm số kênh cùng lịch cho mỗi (content_item_id, scheduled_at)
  const siblingCountByGroup = new Map<string, number>();
  for (const job of jobs) {
    const groupKey = `${job.content_item_id}:${job.scheduled_at}`;
    siblingCountByGroup.set(groupKey, (siblingCountByGroup.get(groupKey) ?? 0) + 1);
  }

  const postPilotItems: PlanItem[] = [];
  const coveredJobIds = new Set<string>();
  const coveredVariantIdsFromJobs = new Set<string>();

  for (const job of jobs) {
    const variant = variantById.get(job.variant_id);
    if (!variant || !isSocialChannel(variant.channel)) continue;

    coveredJobIds.add(job.id);
    if (job.status === "completed") {
      coveredVariantIdsFromJobs.add(job.variant_id);
    }

    const pub =
      publishByJobOrVariant.get(`job:${job.id}`) ??
      publishByJobOrVariant.get(`variant:${job.variant_id}`);
    const item = itemById.get(job.content_item_id);
    const fullCaption = buildCaptionWithHashtags(variant.body, variant.hashtags);
    const media = resolveMediaForVariant(variant.asset_ids, assetById, signedUrlById);
    const accountName = accountNameByChannel.get(variant.channel) ?? params.workspaceName;
    const actorId = job.scheduled_by ?? job.created_by;
    const status = mapJobStatusToPlanStatus(job.status);

    const preview: PlanItemPreviewData = {
      accountName,
      caption: fullCaption,
      imageUrls: media.imageUrls,
      videoUrl: media.videoUrl,
      videoPosterUrl: media.videoPosterUrl,
      videoWidth: media.videoWidth,
      videoHeight: media.videoHeight,
      tiktokPrivacyLevel: job.tiktok_privacy_level ?? pub?.privacy_level ?? null,
    };

    const groupKey = `${job.content_item_id}:${job.scheduled_at}`;
    postPilotItems.push({
      id: `pp:job:${job.id}`,
      source: "postpilot",
      platform: variant.channel,
      status,
      timestampIso: job.scheduled_at,
      dateKey: getVnDateKeyFromIso(job.scheduled_at),
      timeLabel: formatVnTime(job.scheduled_at),
      dateTimeLabel: formatVnDateTime(job.scheduled_at),
      vnInputValue: utcIsoToVnLocalInput(job.scheduled_at),
      kind: media.kind,
      title: item?.title || truncateCaption(fullCaption, 72) || "Bài viết PostPilot",
      captionExcerpt: truncateCaption(fullCaption),
      fullCaption,
      thumbnailUrl: media.thumbnailUrl,
      permalink: null,
      externalId: pub?.status === "success" ? pub.platform_post_id : null,
      publishId: pub?.status === "success" ? (pub.publish_id ?? null) : null,
      contentItemId: job.content_item_id,
      variantId: job.variant_id,
      actorName: actorId ? (actorNames.get(actorId) ?? "Thành viên") : "Thành viên",
      lastError: job.last_error ?? (pub?.status === "failed" ? pub.error : null),
      canModifySchedule: job.status === "pending",
      tiktokPrivacyLevel: job.tiktok_privacy_level ?? pub?.privacy_level ?? null,
      siblingChannelCount: siblingCountByGroup.get(groupKey) ?? 1,
      preview,
    });
  }

  // Bổ sung các bài đăng ngay (publish_records không đi qua schedule_job hoặc nằm ngoài job đã tạo)
  const seenStandaloneVariant = new Set<string>();
  for (const record of rangePublishRecords) {
    if (record.schedule_job_id && coveredJobIds.has(record.schedule_job_id)) continue;
    if (coveredVariantIdsFromJobs.has(record.variant_id)) continue;
    if (seenStandaloneVariant.has(record.variant_id)) continue;

    const variant = variantById.get(record.variant_id);
    if (!variant || !isSocialChannel(variant.channel)) continue;
    seenStandaloneVariant.add(record.variant_id);

    const timestampIso = record.published_at ?? record.created_at;
    const item = itemById.get(variant.content_item_id);
    const fullCaption = buildCaptionWithHashtags(variant.body, variant.hashtags);
    const media = resolveMediaForVariant(variant.asset_ids, assetById, signedUrlById);
    const accountName = accountNameByChannel.get(variant.channel) ?? params.workspaceName;

    const preview: PlanItemPreviewData = {
      accountName,
      caption: fullCaption,
      imageUrls: media.imageUrls,
      videoUrl: media.videoUrl,
      videoPosterUrl: media.videoPosterUrl,
      videoWidth: media.videoWidth,
      videoHeight: media.videoHeight,
      tiktokPrivacyLevel: record.privacy_level ?? null,
    };

    postPilotItems.push({
      id: `pp:pub:${record.id}`,
      source: "postpilot",
      platform: variant.channel,
      status: record.status === "success" ? "published" : "failed",
      timestampIso,
      dateKey: getVnDateKeyFromIso(timestampIso),
      timeLabel: formatVnTime(timestampIso),
      dateTimeLabel: formatVnDateTime(timestampIso),
      vnInputValue: utcIsoToVnLocalInput(timestampIso),
      kind: media.kind,
      title: item?.title || truncateCaption(fullCaption, 72) || "Bài viết PostPilot",
      captionExcerpt: truncateCaption(fullCaption),
      fullCaption,
      thumbnailUrl: media.thumbnailUrl,
      permalink: null,
      externalId: record.status === "success" ? record.platform_post_id : null,
      publishId: record.status === "success" ? (record.publish_id ?? null) : null,
      contentItemId: variant.content_item_id,
      variantId: variant.id,
      actorName: null,
      lastError: record.status === "failed" ? record.error : null,
      canModifySchedule: false,
      tiktokPrivacyLevel: record.privacy_level ?? null,
      siblingChannelCount: 1,
      preview,
    });
  }

  const externalFeed = await externalFeedPromise;
  const mergedItems = mergeAndDeduplicatePlanItems(postPilotItems, externalFeed.items);

  // Bổ sung permalink cho các bài Instagram đăng từ PostPilot chưa khớp được từ danh sách media nền tảng
  const missingIgPermalinkItems = mergedItems
    .filter(
      (item) =>
        item.source === "postpilot" &&
        item.platform === "instagram" &&
        item.status === "published" &&
        !item.permalink &&
        Boolean(item.externalId),
    )
    .slice(0, 20);

  if (missingIgPermalinkItems.length > 0) {
    const igConn = connections.find((c) => c.channel === "instagram");
    if (igConn) {
      const notExpired =
        !igConn.token_expires_at ||
        (Number.isFinite(Date.parse(igConn.token_expires_at)) &&
          Date.parse(igConn.token_expires_at) > Date.now());
      if (notExpired) {
        let igAccessToken: string | null = null;
        try {
          igAccessToken = decryptToken(igConn.token_encrypted);
        } catch {
          igAccessToken = null;
        }
        if (igAccessToken) {
          const token = igAccessToken;
          await mapWithConcurrency(missingIgPermalinkItems, 4, async (item) => {
            const permalink = await fetchInstagramMediaPermalink({
              mediaId: item.externalId as string,
              accessToken: token,
            });
            if (permalink) {
              item.permalink = permalink;
            }
          });
        }
      }
    }
  }

  const response: PlanFeedResponse = {
    workspaceSlug: params.workspaceSlug,
    workspaceName: params.workspaceName,
    timezone: VN_TIMEZONE,
    startUtcIso: params.startUtcIso,
    endUtcIso: params.endUtcIso,
    items: mergedItems,
    issues: externalFeed.issues,
    connectedPlatforms: [...new Set(connections.map((c) => c.channel))],
    fetchedAt: new Date().toISOString(),
    fromCache: false,
  };

  setCachedPlanFeed(cacheKey, response);
  return response;
}
