import "server-only";
import { createHash } from "node:crypto";
import { contentHash } from "@/lib/approval/hash";
import { requireMembership } from "@/lib/auth/membership";
import { createAdminClient } from "@/lib/supabase/server";
import { decryptToken } from "@/lib/supabase/crypto";
import { serverEnv } from "@/lib/env";
import {
  signedImageForPublish,
  signedMediaForPublish,
  validateInstagramImage,
  PublishImageError,
} from "./image";
import {
  MetaInputError,
  MetaRejectionError,
  publishFacebookMultiPhoto,
  publishFacebookPhoto,
  publishFacebookVideo,
} from "./facebook";
import {
  publishInstagramCarousel,
  publishInstagramPhoto,
  publishInstagramReel,
} from "./instagram";
import {
  publishTikTokPhotos,
  publishTikTokVideo,
  TikTokInputError,
  TikTokRejectionError,
  type TikTokPhotoPublishResult,
  type TikTokVideoPublishResult,
} from "./tiktok";
import { buildTikTokMediaProxyUrl, signTikTokMediaToken } from "./tiktokMediaToken";
import { ensureValidTikTokAccessToken, TikTokOAuthError } from "./tiktokOAuth";
import { MAX_FACEBOOK_IMAGES, MAX_INSTAGRAM_IMAGES, MAX_TIKTOK_IMAGES } from "./limits";
import {
  MAX_VIDEO_BYTES,
  MAX_VIDEO_DURATION_SECONDS,
  MIN_VIDEO_DURATION_SECONDS,
} from "@/lib/media/upload";

type Channel = "facebook" | "instagram" | "tiktok";
export interface ChannelResult {
  channel: Channel;
  status: "success" | "failed" | "busy";
  postId?: string;
  publishId?: string;
  privacyLevel?: string;
  message?: string;
  overridable?: false;
}

export interface PublishItemOptions {
  tiktokPrivacyLevel?: string;
  scheduleJobId?: string;
}

export class PublishGateError extends Error {
  readonly status = 409;
  readonly overridable = false;
  constructor(message = "Bài chưa được duyệt hoặc đã thay đổi. Vui lòng tải lại trang.") {
    super(message);
    this.name = "PublishGateError";
  }
}

class PublishPreflightError extends Error {
  readonly overridable = false;
  constructor(readonly reason: "token" | "connection" | "asset", message: string) {
    super(message);
    this.name = "PublishPreflightError";
  }
}

export type PublishVariantRow = {
  id: string; workspace_id: string; content_item_id: string;
  channel: Channel; status: string; content_hash: string; body: string;
  asset_ids: string[]; hashtags: string[];
};

function keyFor(variant: PublishVariantRow): string {
  return createHash("sha256").update(
    `${variant.id}:${variant.content_hash}:${variant.channel}`, "utf8"
  ).digest("hex");
}

function fail(message: string, channel: Channel, overridable?: false): ChannelResult {
  return { channel, status: "failed", message, ...(overridable === false ? { overridable } : {}) };
}

export async function runChannel(
  variant: PublishVariantRow,
  actorId: string,
  options: PublishItemOptions = {},
): Promise<ChannelResult> {
  const db = createAdminClient();
  const channel = variant.channel;
  const claimParams: Record<string, unknown> = {
    p_workspace_id: variant.workspace_id,
    p_variant_id: variant.id,
    p_actor_id: actorId,
    p_key: keyFor(variant),
  };
  if (options.scheduleJobId) {
    claimParams.p_schedule_job_id = options.scheduleJobId;
  }
  const { data: claims, error: claimError } = await db.rpc("claim_publish", claimParams);
  if (claimError) {
    if (claimError.code === "40001" || claimError.code === "22023") {
      if (typeof claimError.message === "string" && claimError.message.toLowerCase().includes("unresolved checks")) {
        throw new PublishGateError("Bài còn điểm cần xem chưa được xác nhận. Hãy duyệt lại bài.");
      }
      throw new PublishGateError();
    }
    throw new Error("Không giữ được lượt đăng. Vui lòng thử lại.");
  }
  const claim = (claims as { claim: string; record_id: string; previous_post_id: string | null }[] | null)?.[0];
  if (!claim) throw new Error("Không giữ được lượt đăng. Vui lòng thử lại.");
  if (claim.claim === "success") {
    if (!claim.previous_post_id) {
      return { channel, status: "busy", message: "Thiếu mã bài đã đăng. Cần đối soát trước khi thử lại." };
    }
    return { channel, status: "success", postId: claim.previous_post_id ?? undefined };
  }
  if (claim.claim === "busy") {
    return { channel, status: "busy", message: "Bài đang được đăng hoặc cần đối soát trước khi thử lại." };
  }
  if (claim.claim !== "claimed") throw new Error("Không giữ được lượt đăng. Vui lòng thử lại.");

  let externalCallStarted = false;
  try {
    const { data: connection, error: connectionError } = await db.from("channel_connections")
      .select("id,page_id,ig_id,open_id,token_encrypted,token_expires_at,refresh_token_encrypted,refresh_token_expires_at,status")
      .eq("workspace_id", variant.workspace_id).eq("channel", channel).eq("status", "active")
      .limit(1).maybeSingle();
    if (connectionError || !connection) {
      if (channel === "tiktok") {
        console.warn("[tiktok][publish] connection_missing", {
          workspaceId: variant.workspace_id,
          hasDbError: Boolean(connectionError),
        });
      }
      throw new PublishPreflightError(
        "connection",
        channel === "tiktok"
          ? "Chưa kết nối tài khoản TikTok cho thương hiệu này. Hãy bấm Kết nối TikTok để kết nối."
          : "Chưa kết nối kênh đăng hoặc cần cập nhật token.",
      );
    }
    let token: string;
    if (channel === "tiktok") {
      try {
        const ensured = await ensureValidTikTokAccessToken(db, variant.workspace_id, connection);
        token = ensured.accessToken;
      } catch (err) {
        console.warn("[tiktok][publish] ensure_token_failed", {
          workspaceId: variant.workspace_id,
          code: err instanceof TikTokOAuthError ? err.code : "unknown",
          apiCode: err instanceof TikTokOAuthError ? err.apiErrorCode ?? null : null,
        });
        const msg =
          err instanceof TikTokOAuthError
            ? err.message
            : "Kết nối TikTok đã hết hạn hoặc thiếu quyền. Hãy bấm Kết nối TikTok để kết nối lại.";
        throw new PublishPreflightError("token", msg);
      }
    } else {
      if (connection.token_expires_at) {
        const expiresAt = Date.parse(connection.token_expires_at);
        if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
          throw new PublishPreflightError("token", "Token đã hết hạn hoặc ngày hết hạn không hợp lệ. Cần kết nối lại kênh.");
        }
      }
      try {
        token = decryptToken(connection.token_encrypted);
      } catch {
        throw new PublishPreflightError("token", "Token không dùng được. Cần kết nối lại kênh.");
      }
    }
    const assetIds = Array.isArray(variant.asset_ids) ? variant.asset_ids : [];
    const maxImages =
      channel === "instagram"
        ? MAX_INSTAGRAM_IMAGES
        : channel === "tiktok"
          ? MAX_TIKTOK_IMAGES
          : MAX_FACEBOOK_IMAGES;
    if (assetIds.length < 1) {
      throw new PublishPreflightError(
        "asset",
        channel === "tiktok"
          ? "Bài đăng TikTok cần ít nhất 1 ảnh hoặc 1 video trong kho riêng."
          : "Bài đăng cần ít nhất 1 ảnh trong kho riêng.",
      );
    }
    if (assetIds.length > maxImages) {
      throw new PublishPreflightError(
        "asset",
        channel === "instagram"
          ? `Instagram chỉ nhận tối đa ${MAX_INSTAGRAM_IMAGES} ảnh. Hãy bớt ảnh hoặc bỏ kênh Instagram.`
          : channel === "tiktok"
            ? `TikTok chỉ nhận tối đa ${MAX_TIKTOK_IMAGES} ảnh mỗi bài.`
            : `Facebook chỉ nhận tối đa ${MAX_FACEBOOK_IMAGES} ảnh.`,
      );
    }
    if (new Set(assetIds).size !== assetIds.length) {
      throw new PublishPreflightError("asset", "Danh sách ảnh của bài bị trùng lặp.");
    }
    const { data: assetRows, error: assetError } = await db
      .from("assets")
      .select("id,storage_path,kind,mime_type,duration_seconds,size_bytes")
      .eq("workspace_id", variant.workspace_id)
      .in("id", assetIds);
    if (assetError || !assetRows) {
      throw new PublishPreflightError("asset", "Không tìm thấy ảnh hoặc video của bài trong kho riêng.");
    }
    type PublishAssetRow = {
      id: string;
      storage_path: string;
      kind?: string | null;
      mime_type?: string | null;
      duration_seconds?: number | null;
      size_bytes?: number | null;
    };
    const assetById = new Map(
      (assetRows as PublishAssetRow[]).map((row) => [row.id, row]),
    );
    const orderedAssets: PublishAssetRow[] = [];
    for (const assetId of assetIds) {
      const row = assetById.get(assetId);
      if (!row?.storage_path) {
        throw new PublishPreflightError("asset", "Không tìm thấy ảnh hoặc video của bài trong kho riêng.");
      }
      orderedAssets.push(row);
    }
    const isVideoAsset = (row: PublishAssetRow) =>
      row.kind === "video" || (typeof row.mime_type === "string" && row.mime_type.startsWith("video/"));
    const videoCount = orderedAssets.filter(isVideoAsset).length;
    const isVideoPost = videoCount > 0;
    if (isVideoPost && orderedAssets.length > 1) {
      throw new PublishPreflightError(
        "asset",
        videoCount === orderedAssets.length
          ? "Mỗi bài chỉ được đăng đúng 1 video."
          : "Không thể trộn ảnh và video trong cùng một bài đăng.",
      );
    }
    if ((channel === "facebook" && !connection.page_id) ||
        (channel === "instagram" && !connection.ig_id)) {
      throw new PublishPreflightError("connection", "Kênh chưa có mã trang để đăng.");
    }
    const version = channel === "tiktok" ? "" : serverEnv().META_GRAPH_VERSION;
    let published: { platformPostId: string };
    let tiktokMeta: { publishId: string; privacyLevel: string } | null = null;
    if (isVideoPost) {
      const videoAsset = orderedAssets[0];
      if (
        typeof videoAsset.size_bytes === "number" &&
        videoAsset.size_bytes > MAX_VIDEO_BYTES
      ) {
        throw new PublishPreflightError("asset", "Video vượt quá giới hạn 45 MB.");
      }
      if (
        typeof videoAsset.duration_seconds === "number" &&
        (videoAsset.duration_seconds < MIN_VIDEO_DURATION_SECONDS ||
          videoAsset.duration_seconds > MAX_VIDEO_DURATION_SECONDS)
      ) {
        throw new PublishPreflightError(
          "asset",
          `Video cần dài từ ${MIN_VIDEO_DURATION_SECONDS} đến ${MAX_VIDEO_DURATION_SECONDS} giây.`,
        );
      }
      const videoUrl = await signedMediaForPublish(videoAsset.storage_path, variant.workspace_id);
      if (channel === "tiktok") {
        const tiktokResult: TikTokVideoPublishResult = await publishTikTokVideo({
          accessToken: token,
          videoUrl,
          caption: variant.body,
          requestedPrivacyLevel: options.tiktokPrivacyLevel,
          durationSeconds: videoAsset.duration_seconds ?? null,
          onPublishInitiated: () => {
            externalCallStarted = true;
          },
        });
        if (tiktokResult.outcome === "processing") {
          // Hết thời gian thăm dò mà TikTok vẫn đang xử lý: giữ status='publishing' kèm publish_id,
          // KHÔNG đánh dấu thất bại và KHÔNG cho đăng lặp.
          await db
            .from("publish_records")
            .update({
              publish_id: tiktokResult.publishId,
              privacy_level: tiktokResult.privacyLevel,
              error: null,
            })
            .eq("id", claim.record_id)
            .eq("workspace_id", variant.workspace_id)
            .eq("status", "publishing");
          return {
            channel: "tiktok",
            status: "busy",
            publishId: tiktokResult.publishId,
            privacyLevel: tiktokResult.privacyLevel,
            message:
              "TikTok đang xử lý video. Hãy kiểm tra trong ứng dụng TikTok trước khi thử lại.",
          };
        }
        tiktokMeta = {
          publishId: tiktokResult.publishId,
          privacyLevel: tiktokResult.privacyLevel,
        };
        published = { platformPostId: tiktokResult.platformPostId };
      } else if (channel === "facebook") {
        externalCallStarted = true;
        published = await publishFacebookVideo({
          pageId: connection.page_id!,
          accessToken: token,
          videoUrl,
          caption: variant.body,
          version,
        });
      } else {
        const onFinalPublishStart = () => {
          externalCallStarted = true;
        };
        published = await publishInstagramReel({
          igId: connection.ig_id!,
          accessToken: token,
          videoUrl,
          caption: variant.body,
          version,
          onFinalPublishStart,
        });
      }
    } else if (channel === "tiktok") {
      for (const asset of orderedAssets) {
        if (!asset.storage_path.startsWith(`${variant.workspace_id}/`)) {
          throw new PublishImageError("Ảnh không thuộc thương hiệu này.");
        }
      }
      const mediaToken = signTikTokMediaToken({
        workspaceId: variant.workspace_id,
        publishRecordId: claim.record_id,
      });
      const photoUrls = orderedAssets.map((_, idx) =>
        buildTikTokMediaProxyUrl(mediaToken, idx),
      );
      const tiktokResult: TikTokPhotoPublishResult = await publishTikTokPhotos({
        accessToken: token,
        photoUrls,
        caption: variant.body,
        requestedPrivacyLevel: options.tiktokPrivacyLevel,
        onPublishInitiated: () => {
          externalCallStarted = true;
        },
      });
      if (tiktokResult.outcome === "processing") {
        await db
          .from("publish_records")
          .update({
            publish_id: tiktokResult.publishId,
            privacy_level: tiktokResult.privacyLevel,
            error: null,
          })
          .eq("id", claim.record_id)
          .eq("workspace_id", variant.workspace_id)
          .eq("status", "publishing");
        return {
          channel: "tiktok",
          status: "busy",
          publishId: tiktokResult.publishId,
          privacyLevel: tiktokResult.privacyLevel,
          message:
            "TikTok đang xử lý bài ảnh. Hãy kiểm tra trong ứng dụng TikTok trước khi thử lại.",
        };
      }
      tiktokMeta = {
        publishId: tiktokResult.publishId,
        privacyLevel: tiktokResult.privacyLevel,
      };
      published = { platformPostId: tiktokResult.platformPostId };
    } else {
      const storagePaths = orderedAssets.map((a) => a.storage_path);
      const isMulti = storagePaths.length >= 2;
      if (channel === "instagram") {
        for (let i = 0; i < storagePaths.length; i += 1) {
          try {
            await validateInstagramImage(storagePaths[i], variant.workspace_id);
          } catch (err) {
            if (isMulti && err instanceof PublishImageError) {
              throw new PublishImageError(`Ảnh ${i + 1}: ${err.message}`);
            }
            throw err;
          }
        }
      }
      const imageUrls: string[] = [];
      for (let i = 0; i < storagePaths.length; i += 1) {
        try {
          imageUrls.push(await signedImageForPublish(storagePaths[i], variant.workspace_id));
        } catch (err) {
          if (isMulti && err instanceof PublishImageError) {
            throw new PublishImageError(`Ảnh ${i + 1}: ${err.message}`);
          }
          throw err;
        }
      }
      if (!isMulti) {
        // A timed-out request may already have created a post. Never retry it blindly.
        externalCallStarted = true;
        published = channel === "facebook"
          ? await publishFacebookPhoto({
              pageId: connection.page_id!, accessToken: token, imageUrl: imageUrls[0], caption: variant.body, version,
            })
          : await publishInstagramPhoto({
              igId: connection.ig_id!, accessToken: token, imageUrl: imageUrls[0], caption: variant.body, version,
            });
      } else {
        // Nhiều ảnh: chỉ bật externalCallStarted ngay trước bước công khai cuối (/feed hoặc /media_publish).
        const onFinalPublishStart = () => {
          externalCallStarted = true;
        };
        published = channel === "facebook"
          ? await publishFacebookMultiPhoto({
              pageId: connection.page_id!,
              accessToken: token,
              imageUrls,
              caption: variant.body,
              version,
              onFinalPublishStart,
            })
          : await publishInstagramCarousel({
              igId: connection.ig_id!,
              accessToken: token,
              imageUrls,
              caption: variant.body,
              version,
              onFinalPublishStart,
            });
      }
    }
    const postId = published.platformPostId;
    const saved = await db.from("publish_records")
      .update({
        status: "success",
        platform_post_id: postId,
        ...(tiktokMeta ? { publish_id: tiktokMeta.publishId, privacy_level: tiktokMeta.privacyLevel } : {}),
        error: null,
        published_at: new Date().toISOString(),
      })
      .eq("id", claim.record_id).eq("workspace_id", variant.workspace_id)
      .eq("status", "publishing").select("id").single();
    if (saved.error || !saved.data) {
      return {
        channel,
        status: "busy",
        message:
          channel === "tiktok"
            ? "TikTok đã nhận bài nhưng chưa lưu được kết quả. Cần đối soát trước khi thử lại."
            : "Meta đã nhận bài nhưng chưa lưu được kết quả. Cần đối soát trước khi thử lại.",
      };
    }
    return {
      channel,
      status: "success",
      postId,
      ...(tiktokMeta ? { publishId: tiktokMeta.publishId, privacyLevel: tiktokMeta.privacyLevel } : {}),
    };
  } catch (error) {
    if (channel === "tiktok") {
      console.warn("[tiktok][publish] channel_failed", {
        workspaceId: variant.workspace_id,
        actorId,
        errorName: error instanceof Error ? error.name : "unknown",
        reason: error instanceof PublishPreflightError ? error.reason : undefined,
        status: error instanceof TikTokRejectionError ? error.status : undefined,
        apiCode: error instanceof TikTokRejectionError ? error.apiErrorCode ?? null : undefined,
        apiMessage: error instanceof TikTokRejectionError ? error.apiErrorMessage ?? null : undefined,
        logId: error instanceof TikTokRejectionError ? error.logId ?? null : undefined,
        externalCallStarted,
      });
    }
    // Before external API is contacted we know it is safe to try again after correction.
    // Once contacted, a timeout/parse error is ambiguous: leave the record blocked.
    const safe = !externalCallStarted ||
      error instanceof MetaInputError || error instanceof MetaRejectionError ||
      error instanceof TikTokInputError || error instanceof TikTokRejectionError;
    const message = error instanceof PublishPreflightError ||
      error instanceof PublishImageError ||
      error instanceof MetaInputError || error instanceof MetaRejectionError ||
      error instanceof TikTokInputError || error instanceof TikTokRejectionError ? error.message
      : "Không đăng được lên kênh. Kiểm tra kết nối và thử lại.";
    const needsReconnect = error instanceof PublishPreflightError &&
      (error.reason === "token" || error.reason === "connection");
    const tokenRejected =
      (error instanceof MetaRejectionError || error instanceof TikTokRejectionError) &&
      (error.status === 401 || error.status === 403);
    const displayMessage = needsReconnect || tokenRejected
      ? `Lỗi – cần xử lý: ${message}` : message;
    await db.from("publish_records")
      .update({ status: "failed", error: safe ? displayMessage : "unknown" })
      .eq("id", claim.record_id).eq("workspace_id", variant.workspace_id)
      .eq("status", "publishing");
    return fail(safe
      ? displayMessage
      : channel === "tiktok"
        ? "Không rõ TikTok đã nhận bài chưa. Cần kiểm tra trong ứng dụng TikTok trước khi thử lại."
        : "Không rõ Meta đã nhận bài chưa. Cần đối soát trước khi thử lại.", channel,
      error instanceof PublishImageError || error instanceof PublishPreflightError ? false : undefined);
  }
}

/** Đồng bộ trạng thái `variants` và `content_items` sau khi đăng ngay (từ `approved` hoặc `scheduled`). */
async function syncPublishResultStatuses(
  db: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  itemId: string,
  variants: readonly PublishVariantRow[],
  channels: readonly ChannelResult[],
  overall: "success" | "partial" | "failed",
): Promise<void> {
  const nowIso = new Date().toISOString();
  for (let i = 0; i < variants.length; i += 1) {
    const outcome = channels[i];
    if (!outcome) continue;
    const nextVariantStatus =
      outcome.status === "success"
        ? "published"
        : outcome.status === "busy"
          ? "publishing"
          : "error";
    await db
      .from("variants")
      .update({ status: nextVariantStatus, updated_at: nowIso })
      .eq("id", variants[i].id)
      .eq("workspace_id", workspaceId);
  }
  const nextItemStatus =
    overall === "success"
      ? "published"
      : channels.some((c) => c.status === "busy")
        ? "publishing"
        : "error";
  await db
    .from("content_items")
    .update({ status: nextItemStatus, updated_at: nowIso })
    .eq("id", itemId)
    .eq("workspace_id", workspaceId);
}

/** Caller must have authenticated membership and pass its server-derived actor/workspace IDs. */
export async function publishApprovedItem(
  workspaceId: string,
  itemId: string,
  actorId: string,
  options: PublishItemOptions = {},
): Promise<{ status: "success" | "partial" | "failed"; channels: ChannelResult[] }> {
  await requireMembership(actorId, workspaceId, ["admin"]);
  const db = createAdminClient();
  const { data: item, error: itemError } = await db.from("content_items")
    .select("id,status").eq("id", itemId).eq("workspace_id", workspaceId).maybeSingle();
  if (itemError || !item) throw new PublishGateError();
  if (item.status === "published") {
    throw new PublishGateError("Bài đã được đăng, không thể đăng lại.");
  }
  if (item.status !== "approved" && item.status !== "scheduled") throw new PublishGateError();
  const { data: rows, error: variantError } = await db.from("variants")
    .select("id,workspace_id,content_item_id,channel,status,content_hash,body,asset_ids,hashtags")
    .eq("workspace_id", workspaceId).eq("content_item_id", itemId)
    .in("channel", ["facebook", "instagram", "tiktok"]);
  if (variantError || !rows || !rows.length) throw new PublishGateError();
  const variants = rows as PublishVariantRow[];
  const { data: existingSuccessPubs } = await db
    .from("publish_records")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("status", "success")
    .in("variant_id", variants.map((v) => v.id));
  if (Array.isArray(existingSuccessPubs) && existingSuccessPubs.length > 0) {
    throw new PublishGateError("Bài đã được đăng, không thể đăng lại.");
  }
  // Validate the entire group before posting either channel.
  if (variants.some(v => (v.status !== "approved" && v.status !== "scheduled") ||
    v.content_hash !== contentHash(v.body, v.asset_ids, v.hashtags)) ||
    new Set(variants.map(v => v.channel)).size !== variants.length) throw new PublishGateError();
  for (const variant of variants) {
    const { data: event, error } = await db.from("approval_events")
      .select("content_hash_snapshot").eq("workspace_id", workspaceId)
      .eq("variant_id", variant.id).eq("action", "approve")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error || event?.content_hash_snapshot !== variant.content_hash) throw new PublishGateError();
  }
  const wasScheduled = item.status === "scheduled";
  if (wasScheduled) {
    await db
      .from("schedule_jobs")
      .update({
        status: "cancelled",
        locked_at: null,
        next_retry_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("workspace_id", workspaceId)
      .eq("content_item_id", itemId)
      .eq("status", "pending");
  }
  const channels: ChannelResult[] = [];
  for (const variant of variants) {
    try {
      channels.push(await runChannel(variant, actorId, options));
    } catch (error) {
      if (error instanceof PublishGateError && !channels.some(result => result.status === "success")) {
        throw error;
      }
      channels.push(fail(error instanceof PublishGateError ? error.message
        : "Chưa đăng được. Vui lòng thử lại sau.", variant.channel));
    }
  }
  const successes = channels.filter(result => result.status === "success").length;
  const overall = successes === channels.length ? "success" : successes ? "partial" : "failed";
  await syncPublishResultStatuses(db, workspaceId, itemId, variants, channels, overall);
  return { status: overall, channels };
}
