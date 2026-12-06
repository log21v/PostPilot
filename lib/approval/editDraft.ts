import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  requiresSelfResponsibility,
  selfResponsibilityErrorFor,
  selfResponsibilityReasonFor,
} from "@/lib/checks/circumvention";
import {
  checkChannelImageCount,
  checkHardCaptionLengthError,
  isHardPlatformSpecFlag,
  isHardPlatformSpecRuleId,
} from "@/lib/checks/platform";
import { getSignedMediaUrls } from "@/lib/media/signed";
import {
  DEFAULT_DISMISS_REASON,
  isVideoAssetMeta,
  MISSING_SOCIAL_IMAGE_ERROR,
  SubmitValidationError,
  validateSocialAssetKinds,
  variantContentHash,
  type AssetKindMeta,
  type SubmitDismissedFlagInput,
} from "@/lib/pipeline/persist";
import { getItemScheduleSummary } from "@/lib/scheduler/schedule";
import { createAdminClient } from "@/lib/supabase/server";
import type { ContentStatus, Membership, VariantChannel } from "@/lib/types/db";
import { canEditItem } from "./status";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EditableAttachedMedia {
  id: string;
  mediaKind: "image" | "video";
  originalAssetId: string;
  fbAssetId: string;
  igAssetId: string;
  fileName: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
  durationSeconds: number | null;
  previewUrl: string | null;
  fbPreviewUrl: string | null;
  posterUrl: string | null;
  thumbnailAssetId: string | null;
  hasIdentifiablePeople: boolean;
}

export interface EditableVariantPayload {
  variantId: string;
  channel: VariantChannel;
  segment_id: string | null;
  text: string;
  subject: string;
  cta: string;
  hashtags: string[];
  fact_ids_used: string[];
  evidence: Array<{ claim: string; fact_id: string | null; chunk_id: string | null }>;
}

export interface EditableCheckPayload {
  variantId: string;
  rule_id: string;
  category: string;
  severity: "block" | "review" | "info";
  evidence: string;
  explanation: string;
  suggestion: string;
  overridable: boolean;
  overridden: boolean;
  overrideReason: string | null;
}

export interface EditableDraftPayload {
  contentItemId: string;
  title: string;
  status: string;
  scheduledAtLabel: string | null;
  mode: "update" | "evergreen" | "campaign";
  sourceText: string;
  sourceInfo: {
    title: string;
    publisher: string;
    published_date: string;
    url: string;
    text: string;
  } | null;
  channels: {
    facebook: boolean;
    instagram: boolean;
    tiktok: boolean;
    email: boolean;
    message: boolean;
  };
  variants: EditableVariantPayload[];
  attachedMedia: EditableAttachedMedia[];
  checks: EditableCheckPayload[];
}

export type LoadEditDraftResult =
  | { ok: true; draft: EditableDraftPayload }
  | { ok: false; error: string };

interface AssetMetaRow {
  id: string;
  kind: string | null;
  mime_type: string | null;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  duration_seconds: number | null;
  thumbnail_asset_id: string | null;
  original_asset_id: string | null;
  has_identifiable_people: boolean | null;
}

function isSocialChannel(channel: string): channel is "facebook" | "instagram" | "tiktok" {
  return channel === "facebook" || channel === "instagram" || channel === "tiktok";
}

function normalizeMode(raw: string | null | undefined): "update" | "evergreen" | "campaign" {
  if (raw === "evergreen" || raw === "campaign") return raw;
  return "update";
}

/**
 * Nạp đầy đủ dữ liệu một bài viết để mở lại trong giao diện Tạo bài mới (`?edit={itemId}`).
 */
export async function loadDraftForEdit(
  membership: Membership,
  itemId: string,
): Promise<LoadEditDraftResult> {
  if (!UUID_RE.test(itemId)) {
    return { ok: false, error: "Mã bài viết cần sửa không hợp lệ." };
  }

  const db = createAdminClient();
  const { workspace_id, user_id, role } = membership;

  const { data: item, error: itemErr } = await db
    .from("content_items")
    .select("id,title,status,mode,source_id,created_by")
    .eq("workspace_id", workspace_id)
    .eq("id", itemId)
    .maybeSingle();

  if (itemErr) {
    return { ok: false, error: "Không tải được bài viết cần sửa." };
  }
  if (!item) {
    return { ok: false, error: "Không tìm thấy bài viết trong thương hiệu này." };
  }

  const isOwner = Boolean(item.created_by && item.created_by === user_id);
  if (!canEditItem(role, String(item.status), isOwner)) {
    if (item.status === "published" || item.status === "publishing") {
      return { ok: false, error: "Bài đã đăng không thể chỉnh sửa." };
    }
    if (item.status === "cancelled") {
      return { ok: false, error: "Bài đã hủy. Hãy khôi phục về Chờ duyệt trước khi sửa." };
    }
    return { ok: false, error: "Bạn không có quyền sửa bài viết này." };
  }

  const [variantsRes, sourceRes, segmentsRes, scheduleSummary] = await Promise.all([
    db
      .from("variants")
      .select("id,channel,segment_id,body,subject,cta,hashtags,asset_ids,evidence,fact_ids_used")
      .eq("workspace_id", workspace_id)
      .eq("content_item_id", itemId)
      .order("channel")
      .order("id"),
    item.source_id
      ? db
          .from("sources")
          .select("id,title,publisher,published_date,url,raw_text,cleaned_text")
          .eq("workspace_id", workspace_id)
          .eq("id", item.source_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    db
      .from("audience_segments")
      .select("id,code")
      .eq("workspace_id", workspace_id),
    item.status === "scheduled"
      ? getItemScheduleSummary(workspace_id, itemId).catch(() => null)
      : Promise.resolve(null),
  ]);

  if (variantsRes.error) {
    return { ok: false, error: "Không tải được các phiên bản của bài viết." };
  }

  const rawVariants = (variantsRes.data ?? []) as Array<{
    id: string;
    channel: VariantChannel;
    segment_id: string | null;
    body: string;
    subject: string | null;
    cta: string | null;
    hashtags: string[] | null;
    asset_ids: string[] | null;
    evidence: Array<{ claim?: string; fact_id?: string; chunk_id?: string }> | null;
    fact_ids_used: string[] | null;
  }>;

  const variantIds = rawVariants.map((v) => v.id);

  // Kiểm tra chưa từng đăng thành công hoặc đang đăng
  if (variantIds.length > 0) {
    const { data: pubRows } = await db
      .from("publish_records")
      .select("id,status")
      .eq("workspace_id", workspace_id)
      .in("variant_id", variantIds)
      .in("status", ["success", "publishing"])
      .limit(1);
    if (Array.isArray(pubRows) && pubRows.length > 0) {
      return { ok: false, error: "Bài đã từng đăng hoặc đang đăng nên không thể chỉnh sửa." };
    }
  }

  const checksRes =
    variantIds.length > 0
      ? await db
          .from("checks")
          .select(
            "variant_id,rule_id,category,severity,evidence,explanation,suggestion,overridable,overridden_at,override_reason",
          )
          .eq("workspace_id", workspace_id)
          .in("variant_id", variantIds)
          .order("created_at", { ascending: true })
      : { data: [], error: null };

  const segmentCodeById = new Map<string, string>();
  for (const seg of (segmentsRes.data ?? []) as Array<{ id: string; code?: string | null }>) {
    if (seg.code) segmentCodeById.set(seg.id, seg.code);
  }

  // Tập hợp asset_ids theo kênh để dựng lại danh sách attachedMedia đúng thứ tự
  const fbVariant = rawVariants.find((v) => v.channel === "facebook");
  const igVariant = rawVariants.find((v) => v.channel === "instagram");
  const ttVariant = rawVariants.find((v) => v.channel === "tiktok");
  const fbAssetIds = Array.isArray(fbVariant?.asset_ids) ? fbVariant.asset_ids.filter(Boolean) : [];
  const igAssetIds = Array.isArray(igVariant?.asset_ids) ? igVariant.asset_ids.filter(Boolean) : [];
  const ttAssetIds = Array.isArray(ttVariant?.asset_ids) ? ttVariant.asset_ids.filter(Boolean) : [];

  const allReferencedAssetIds = [
    ...new Set([...fbAssetIds, ...igAssetIds, ...ttAssetIds]),
  ];
  const assetMetaById = new Map<string, AssetMetaRow>();
  const thumbnailIds: string[] = [];

  if (allReferencedAssetIds.length > 0) {
    const { data: assetRows } = await db
      .from("assets")
      .select(
        "id,kind,mime_type,width,height,size_bytes,duration_seconds,thumbnail_asset_id,original_asset_id,has_identifiable_people",
      )
      .eq("workspace_id", workspace_id)
      .in("id", allReferencedAssetIds);
    for (const row of (assetRows ?? []) as AssetMetaRow[]) {
      assetMetaById.set(row.id, row);
      if (row.thumbnail_asset_id) thumbnailIds.push(row.thumbnail_asset_id);
    }
  }

  const signIds = [...new Set([...allReferencedAssetIds, ...thumbnailIds])];
  const signedUrls =
    signIds.length > 0
      ? await getSignedMediaUrls(user_id, workspace_id, signIds).catch(() => new Map<string, string>())
      : new Map<string, string>();

  const attachedMedia: EditableAttachedMedia[] = [];
  const maxMediaCount = Math.max(fbAssetIds.length, igAssetIds.length, ttAssetIds.length);
  for (let i = 0; i < maxMediaCount; i += 1) {
    const igId = igAssetIds[i] ?? ttAssetIds[i] ?? fbAssetIds[i];
    const fbId = fbAssetIds[i] ?? igAssetIds[i] ?? ttAssetIds[i];
    if (!igId && !fbId) continue;
    const primaryId = igId ?? fbId;
    const meta = assetMetaById.get(primaryId) ?? assetMetaById.get(fbId);
    const isVideo =
      meta?.kind === "video" || Boolean(meta?.mime_type?.startsWith("video/"));
    const originalId = meta?.original_asset_id ?? primaryId;
    const thumbId = meta?.thumbnail_asset_id ?? null;

    attachedMedia.push({
      id: `existing-${primaryId}-${i}`,
      mediaKind: isVideo ? "video" : "image",
      originalAssetId: originalId,
      fbAssetId: fbId ?? primaryId,
      igAssetId: igId ?? primaryId,
      fileName: isVideo ? `video-${i + 1}.mp4` : `anh-${i + 1}.jpg`,
      mimeType: meta?.mime_type ?? (isVideo ? "video/mp4" : "image/jpeg"),
      width: meta?.width ?? null,
      height: meta?.height ?? null,
      sizeBytes: meta?.size_bytes ?? null,
      durationSeconds: meta?.duration_seconds ?? null,
      previewUrl: signedUrls.get(igId ?? primaryId) ?? null,
      fbPreviewUrl: signedUrls.get(fbId ?? primaryId) ?? null,
      posterUrl: thumbId ? (signedUrls.get(thumbId) ?? null) : null,
      thumbnailAssetId: thumbId,
      hasIdentifiablePeople: Boolean(meta?.has_identifiable_people),
    });
  }

  const channels = {
    facebook: rawVariants.some((v) => v.channel === "facebook"),
    instagram: rawVariants.some((v) => v.channel === "instagram"),
    tiktok: rawVariants.some((v) => v.channel === "tiktok"),
    email: rawVariants.some((v) => v.channel === "email"),
    message: rawVariants.some((v) => v.channel === "message"),
  };

  const sourceRow = sourceRes.data as {
    title?: string | null;
    publisher?: string | null;
    published_date?: string | null;
    url?: string | null;
    raw_text?: string | null;
    cleaned_text?: string | null;
  } | null;

  const sourceText = sourceRow?.raw_text?.trim() || sourceRow?.cleaned_text?.trim() || "";
  const sourceInfo = sourceRow
    ? {
        title: String(sourceRow.title ?? item.title ?? ""),
        publisher: String(sourceRow.publisher ?? ""),
        published_date: String(sourceRow.published_date ?? ""),
        url: String(sourceRow.url ?? ""),
        text: String(sourceRow.cleaned_text ?? sourceRow.raw_text ?? ""),
      }
    : null;

  const variants: EditableVariantPayload[] = rawVariants.map((v) => ({
    variantId: v.id,
    channel: v.channel,
    segment_id: v.segment_id ? (segmentCodeById.get(v.segment_id) ?? null) : null,
    text: String(v.body ?? ""),
    subject: String(v.subject ?? ""),
    cta: String(v.cta ?? ""),
    hashtags: Array.isArray(v.hashtags) ? v.hashtags.map(String) : [],
    fact_ids_used: Array.isArray(v.fact_ids_used) ? v.fact_ids_used.map(String) : [],
    evidence: Array.isArray(v.evidence)
      ? v.evidence.map((e) => ({
          claim: String(e?.claim ?? ""),
          fact_id: e?.fact_id ? String(e.fact_id) : null,
          chunk_id: e?.chunk_id ? String(e.chunk_id) : null,
        }))
      : [],
  }));

  const checks: EditableCheckPayload[] = (
    (checksRes.data ?? []) as Array<{
      variant_id: string;
      rule_id: string;
      category: string;
      severity: "block" | "review" | "info";
      evidence: string;
      explanation: string;
      suggestion: string;
      overridable: boolean;
      overridden_at: string | null;
      override_reason: string | null;
    }>
  ).map((c) => ({
    variantId: c.variant_id,
    rule_id: c.rule_id,
    category: c.category,
    severity: c.severity,
    evidence: String(c.evidence ?? ""),
    explanation: String(c.explanation ?? ""),
    suggestion: String(c.suggestion ?? ""),
    overridable: Boolean(c.overridable),
    overridden: Boolean(c.overridden_at),
    overrideReason: c.override_reason ? String(c.override_reason) : null,
  }));

  return {
    ok: true,
    draft: {
      contentItemId: String(item.id),
      title: String(item.title || "Bài viết chưa đặt tiêu đề"),
      status: String(item.status),
      scheduledAtLabel: scheduleSummary?.scheduledAtLabel ?? null,
      mode: normalizeMode(item.mode),
      sourceText,
      sourceInfo,
      channels,
      variants,
      attachedMedia,
      checks,
    },
  };
}

export interface UpdateVariantInput {
  /** Nếu có variantId thuộc bài hiện tại -> cập nhật tại chỗ; nếu bỏ trống -> thêm kênh mới cho chính bài đó. */
  variantId?: string;
  channel: VariantChannel;
  body: string;
  hashtags: readonly string[];
  subject?: string;
  cta?: string;
  assetIds?: readonly string[];
}

export interface UpdateAndResubmitInput {
  contentItemId: string;
  title?: string;
  variants: readonly UpdateVariantInput[];
  dismissedFlags: readonly SubmitDismissedFlagInput[];
}

export interface UpdateAndResubmitResult {
  contentItemId: string;
  status: "pending_review";
  updatedVariants: number;
  cancelledScheduleCount: number;
  dismissedCount: number;
}

interface ExistingVariantRow {
  id: string;
  channel: VariantChannel;
  body: string;
  hashtags: string[];
  subject: string;
  cta: string;
  asset_ids: string[];
  content_hash: string;
  status: ContentStatus;
  version: number;
}

interface ExistingCheckRow {
  id: string;
  variant_id: string;
  rule_id: string;
  severity: "block" | "review" | "info";
  evidence: string;
  explanation: string;
  overridable: boolean;
  overridden_at: string | null;
}

function checkMatchKey(
  variantId: string,
  ruleId: string,
  evidence: string,
  explanation: string,
): string {
  return `${variantId}::${ruleId}::${(evidence ?? "").trim()}::${(explanation ?? "").trim()}`;
}

/**
 * Cập nhật CHÍNH bài viết hiện có khi bấm "Gửi duyệt lại" ở màn Tạo bài mới (`?edit={itemId}`):
 * - Không tạo content_item mới.
 * - Kiểm tra quyền theo vai trò & chủ sở hữu; từ chối bài đã đăng/đang đăng.
 * - Nếu bài đang approved/scheduled: hủy mọi schedule_jobs pending và đưa về pending_review.
 * - Tính lại content_hash, cập nhật/thêm/xóa variants theo kênh đã chọn, ghi approval_events 'edited'.
 */
export async function updateAndResubmitItem(
  db: SupabaseClient,
  membership: Membership,
  input: UpdateAndResubmitInput,
): Promise<UpdateAndResubmitResult> {
  const ws = membership.workspace_id;

  const { data: itemRow, error: itemErr } = await db
    .from("content_items")
    .select("id, title, status, created_by")
    .eq("workspace_id", ws)
    .eq("id", input.contentItemId)
    .maybeSingle();

  if (itemErr) throw new Error(`Không đọc được bài viết: ${itemErr.message}`);
  if (!itemRow) throw new SubmitValidationError("Không tìm thấy bài viết trong thương hiệu này.");

  const itemStatus = String(itemRow.status) as ContentStatus;
  const isOwner = Boolean(itemRow.created_by && itemRow.created_by === membership.user_id);

  if (!canEditItem(membership.role, itemStatus, isOwner)) {
    if (itemStatus === "published" || itemStatus === "publishing") {
      throw new SubmitValidationError("Bài đã đăng không thể chỉnh sửa.");
    }
    throw new SubmitValidationError("Bạn không có quyền sửa bài viết này.");
  }

  if (input.variants.length === 0) {
    throw new SubmitValidationError("Cần ít nhất một kênh nội dung để gửi duyệt lại.");
  }

  const { data: existingVariantsData, error: variantsErr } = await db
    .from("variants")
    .select("id, channel, body, hashtags, subject, cta, asset_ids, content_hash, status, version")
    .eq("workspace_id", ws)
    .eq("content_item_id", input.contentItemId);
  if (variantsErr) throw new Error(`Không đọc được phiên bản của bài: ${variantsErr.message}`);

  const existingVariants = (existingVariantsData ?? []) as ExistingVariantRow[];
  const existingById = new Map(existingVariants.map((v) => [v.id, v]));
  const existingVariantIds = existingVariants.map((v) => v.id);

  // Chặn nếu bài từng đăng hoặc đang đăng
  if (existingVariantIds.length > 0) {
    const { data: pubRows, error: pubErr } = await db
      .from("publish_records")
      .select("id, status")
      .eq("workspace_id", ws)
      .in("variant_id", existingVariantIds)
      .in("status", ["success", "publishing"])
      .limit(1);
    if (pubErr) throw new Error(`Không kiểm tra được lịch sử đăng: ${pubErr.message}`);
    if (Array.isArray(pubRows) && pubRows.length > 0) {
      throw new SubmitValidationError("Bài đã từng đăng hoặc đang đăng nên không thể chỉnh sửa.");
    }
  }

  // Chặn nếu có lịch hẹn đang chạy
  const { data: runningJobs, error: runningErr } = await db
    .from("schedule_jobs")
    .select("id")
    .eq("workspace_id", ws)
    .eq("content_item_id", input.contentItemId)
    .eq("status", "running")
    .limit(1);
  if (runningErr) throw new Error(`Không kiểm tra được lịch đăng: ${runningErr.message}`);
  if (Array.isArray(runningJobs) && runningJobs.length > 0) {
    throw new SubmitValidationError("Bài đang trong quá trình tự động đăng, không thể sửa lúc này.");
  }

  // Kiểm tra asset thuộc workspace và hợp lệ cho từng kênh mạng xã hội
  const requestedAssetIds = [
    ...new Set(
      input.variants.flatMap((v) => {
        if (!isSocialChannel(v.channel)) return [];
        if (v.assetIds !== undefined) return v.assetIds;
        const existing = v.variantId ? existingById.get(v.variantId) : undefined;
        return existing?.asset_ids ?? [];
      }),
    ),
  ];

  const assetMetaById = new Map<string, AssetKindMeta>();
  if (requestedAssetIds.length > 0) {
    const { data: ownedAssets, error: assetsErr } = await db
      .from("assets")
      .select("id, kind, mime_type")
      .eq("workspace_id", ws)
      .in("id", requestedAssetIds);
    if (assetsErr) throw new Error(`Không kiểm tra được tệp đính kèm: ${assetsErr.message}`);
    for (const r of (ownedAssets ?? []) as AssetKindMeta[]) {
      assetMetaById.set(r.id, r);
    }
    for (const id of requestedAssetIds) {
      if (!assetMetaById.has(id)) {
        throw new SubmitValidationError("Ảnh hoặc video đính kèm không thuộc thương hiệu này.");
      }
    }
  }

  // Validate từng variant
  const prepared = input.variants.map((v) => {
    const existing = v.variantId ? existingById.get(v.variantId) : undefined;
    if (v.variantId && !existing) {
      throw new SubmitValidationError("Phiên bản gửi lên không thuộc bài viết này.");
    }
    const body = v.body.trim();
    if (!body) {
      throw new SubmitValidationError("Nội dung bài viết không được để trống.");
    }
    const socialChannel = isSocialChannel(v.channel) ? v.channel : null;
    const nextAssetIds = socialChannel
      ? [...(v.assetIds !== undefined ? v.assetIds : (existing?.asset_ids ?? []))]
      : [];

    if (socialChannel) {
      if (nextAssetIds.length === 0) {
        throw new SubmitValidationError(MISSING_SOCIAL_IMAGE_ERROR);
      }
      if (new Set(nextAssetIds).size !== nextAssetIds.length) {
        throw new SubmitValidationError("Danh sách tệp đính kèm bị trùng lặp.");
      }
      const kindErr = validateSocialAssetKinds(
        nextAssetIds.map((id) => assetMetaById.get(id)).filter((a): a is AssetKindMeta => Boolean(a)),
      );
      if (kindErr) throw new SubmitValidationError(kindErr);
      if (socialChannel === "tiktok") {
        const assets = nextAssetIds
          .map((id) => assetMetaById.get(id))
          .filter((a): a is AssetKindMeta => Boolean(a));
        if (assets.length !== 1 || !isVideoAssetMeta(assets[0])) {
          throw new SubmitValidationError("TikTok chỉ đăng video.");
        }
      }
      const countFlags = checkChannelImageCount(socialChannel, nextAssetIds.length);
      if (countFlags.length > 0) {
        throw new SubmitValidationError(countFlags[0].explanation);
      }
      const captionLengthErr = checkHardCaptionLengthError(socialChannel, body, v.hashtags);
      if (captionLengthErr) {
        throw new SubmitValidationError(captionLengthErr);
      }
    }

    const hashtags = [...v.hashtags];
    const nextHash = variantContentHash(body, nextAssetIds, hashtags);
    return {
      existing,
      channel: v.channel,
      body,
      hashtags,
      subject: v.subject ?? existing?.subject ?? "",
      cta: v.cta ?? existing?.cta ?? "",
      assetIds: nextAssetIds,
      nextHash,
    };
  });

  // Kiểm tra dismissedFlags với checks hiện có của các variant giữ lại
  const keptVariantIds = prepared
    .map((p) => p.existing?.id)
    .filter((id): id is string => Boolean(id));

  const checksRes =
    keptVariantIds.length > 0
      ? await db
          .from("checks")
          .select("id, variant_id, rule_id, severity, evidence, explanation, overridable, overridden_at")
          .eq("workspace_id", ws)
          .in("variant_id", keptVariantIds)
      : { data: [], error: null };
  if (checksRes.error) {
    throw new Error(`Không đọc được danh sách cảnh báo: ${checksRes.error.message}`);
  }
  const existingChecks = (checksRes.data ?? []) as ExistingCheckRow[];

  const dismissedByKey = new Map<string, { reason: string; selfResponsibilityAcknowledged: boolean }>();
  for (const d of input.dismissedFlags) {
    if (isHardPlatformSpecRuleId(d.rule_id)) {
      throw new SubmitValidationError(
        "Cảnh báo quy cách nền tảng không thể bỏ qua. Cần sửa bài mới gửi duyệt được.",
      );
    }
    const needsSelfResp = requiresSelfResponsibility(d);
    const acknowledged =
      d.selfResponsibilityAcknowledged === true || d.circumventionAcknowledged === true;
    if (needsSelfResp && !acknowledged) {
      throw new SubmitValidationError(
        selfResponsibilityErrorFor(d) ??
          "Cảnh báo này cần người viết tích xác nhận tự chịu trách nhiệm trước khi bỏ qua.",
      );
    }
    dismissedByKey.set(checkMatchKey(d.variantId, d.rule_id, d.evidence, d.explanation), {
      reason: selfResponsibilityReasonFor(d) ?? (d.reason?.trim() || DEFAULT_DISMISS_REASON),
      selfResponsibilityAcknowledged: acknowledged,
    });
  }

  const nowIso = new Date().toISOString();

  // 1. Hủy các lịch hẹn pending nếu bài đang approved/scheduled
  let cancelledScheduleCount = 0;
  const { data: cancelledJobs, error: cancelSchedErr } = await db
    .from("schedule_jobs")
    .update({
      status: "cancelled",
      locked_at: null,
      next_retry_at: null,
      last_error: "Nội dung bài đã được sửa và đưa về Chờ duyệt.",
      updated_at: nowIso,
    })
    .eq("workspace_id", ws)
    .eq("content_item_id", input.contentItemId)
    .eq("status", "pending")
    .select("id");
  if (cancelSchedErr) {
    throw new Error(`Không hủy được lịch hẹn cũ: ${cancelSchedErr.message}`);
  }
  cancelledScheduleCount = Array.isArray(cancelledJobs) ? cancelledJobs.length : 0;

  // 2. Xóa các variant của kênh bị bỏ chọn
  const keptSet = new Set(keptVariantIds);
  const removedVariantIds = existingVariantIds.filter((id) => !keptSet.has(id));
  if (removedVariantIds.length > 0) {
    const { error: delVarErr } = await db
      .from("variants")
      .delete()
      .eq("workspace_id", ws)
      .in("id", removedVariantIds);
    if (delVarErr) {
      throw new Error(`Không gỡ được kênh đã bỏ chọn: ${delVarErr.message}`);
    }
  }

  // 3. Cập nhật variant cũ / thêm variant mới trên CÙNG content_item_id
  let updatedVariants = 0;
  for (const p of prepared) {
    if (p.existing) {
      const { error: uErr } = await db
        .from("variants")
        .update({
          body: p.body,
          hashtags: p.hashtags,
          subject: p.subject,
          cta: p.cta,
          asset_ids: p.assetIds,
          content_hash: p.nextHash,
          status: "pending_review",
          version: p.existing.version + 1,
          updated_at: nowIso,
        })
        .eq("workspace_id", ws)
        .eq("id", p.existing.id);
      if (uErr) throw new Error(`Không cập nhật được nội dung phiên bản: ${uErr.message}`);
    } else {
      const { error: insErr } = await db.from("variants").insert({
        workspace_id: ws,
        content_item_id: input.contentItemId,
        channel: p.channel,
        segment_id: null,
        body: p.body,
        subject: p.subject,
        cta: p.cta,
        fact_ids_used: [],
        hashtags: p.hashtags,
        asset_ids: p.assetIds,
        evidence: [],
        content_hash: p.nextHash,
        status: "pending_review",
      });
      if (insErr) throw new Error(`Không thêm được kênh mới cho bài viết: ${insErr.message}`);
    }
    updatedVariants += 1;
  }

  // 4. Lưu trạng thái bỏ qua cảnh báo (nếu có)
  let dismissedCount = 0;
  for (const check of existingChecks) {
    const key = checkMatchKey(check.variant_id, check.rule_id, check.evidence, check.explanation);
    const entry = dismissedByKey.get(key);
    if (entry && !isHardPlatformSpecFlag(check) && check.overridable !== false) {
      const { error: chkErr } = await db
        .from("checks")
        .update({
          overridden_by: membership.user_id,
          overridden_at: nowIso,
          override_reason: entry.reason,
        })
        .eq("workspace_id", ws)
        .eq("id", check.id);
      if (chkErr) throw new Error(`Không lưu được cảnh báo bỏ qua: ${chkErr.message}`);
      dismissedCount += 1;
    }
  }

  // 5. Cập nhật content_items về pending_review
  const nextTitle = input.title?.trim() || String(itemRow.title || "Bài viết chưa đặt tiêu đề");
  const { error: itemUpdErr } = await db
    .from("content_items")
    .update({
      title: nextTitle,
      status: "pending_review",
      updated_at: nowIso,
    })
    .eq("workspace_id", ws)
    .eq("id", input.contentItemId);
  if (itemUpdErr) {
    throw new Error(`Không cập nhật được trạng thái bài viết: ${itemUpdErr.message}`);
  }

  // 6. Ghi lịch sử approval_events 'edited'
  const editComment =
    cancelledScheduleCount > 0
      ? "Đã sửa bài, hủy lịch hẹn cũ và gửi duyệt lại."
      : itemStatus === "approved"
        ? "Đã sửa bài đã duyệt và đưa về Chờ duyệt."
        : "Đã sửa bài và gửi duyệt lại.";

  const { error: evErr } = await db.from("approval_events").insert({
    workspace_id: ws,
    content_item_id: input.contentItemId,
    variant_id: null,
    actor_id: membership.user_id,
    action: "edited",
    comment: editComment,
    content_hash_snapshot: null,
  });
  if (evErr) {
    // Fallback nếu DB chưa chạy migration 0016 (constraint chưa có 'edited'): ghi 'reopen'
    await db.from("approval_events").insert({
      workspace_id: ws,
      content_item_id: input.contentItemId,
      variant_id: null,
      actor_id: membership.user_id,
      action: "reopen",
      comment: editComment,
      content_hash_snapshot: null,
    });
  }

  return {
    contentItemId: input.contentItemId,
    status: "pending_review",
    updatedVariants,
    cancelledScheduleCount,
    dismissedCount,
  };
}
