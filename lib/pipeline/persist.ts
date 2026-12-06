// Người giữ: Thùy (T3, T4, T6, T7). Lưu Source, Fact (bước 1), ContentItem + Variant (bước 3), Check (bước 4) vào DB (bảng của C04, cột thêm ở migration 0004).
// Gọi SAU khi đã kiểm Membership (D33): mọi dòng ghi đều mang workspace_id của Membership, không lấy từ trình duyệt.
// Dùng client service role (`createAdminClient`, D17: RLS bật, không policy) do hàm gọi truyền vào.
import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isSelfResponsibilityReason,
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
import type { CheckFlag } from "@/lib/checks/types";
import { canTransition } from "@/lib/approval/status";
import type {
  Check as CheckRow,
  ContentStatus,
  Fact as FactRow,
  Membership,
  Source as SourceRow,
  SourceType,
  Variant as VariantRow,
} from "@/lib/types/db";
import type { Fact, FactFlag } from "./extractFacts";
import type { VariantDraft } from "./generateVariants";

export interface SourceInput {
  /** Văn bản đã làm sạch đưa vào bước 1. */
  text: string;
  /** Link bài gốc; rỗng là người dùng dán văn bản. */
  url: string;
  /** Thông tin nguồn Gemini đọc được ở bước 1. */
  title: string;
  publisher: string;
  published_date: string;
}

type SourceInsert = Pick<
  SourceRow,
  "workspace_id" | "type" | "url" | "raw_text" | "cleaned_text" | "title" | "publisher" | "published_date" | "created_by"
>;
type FactInsert = Pick<
  FactRow,
  "workspace_id" | "source_id" | "fact_code" | "claim" | "quote" | "type" | "qualifiers" | "confidence"
>;

/** Cột `published_date` kiểu `date`: chỉ nhận YYYY-MM-DD là ngày có thật, còn lại để null (không đoán). */
export function toDateOrNull(value: string): string | null {
  const v = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : null;
}

export function toSourceRow(membership: Membership, input: SourceInput): SourceInsert {
  const url = input.url.trim();
  const type: SourceType = url ? "url" : "text";
  return {
    workspace_id: membership.workspace_id,
    type,
    url: url || null,
    // Bước 1 chỉ nhận văn bản đã làm sạch (fetchSource bỏ thẻ HTML); giữ cả hai cột bằng cùng nội dung.
    raw_text: input.text,
    cleaned_text: input.text,
    title: input.title.trim().slice(0, 500),
    publisher: input.publisher.trim().slice(0, 200),
    published_date: toDateOrNull(input.published_date),
    created_by: membership.user_id,
  };
}

/**
 * Q-AG-5: `FactFlag` không có bảng riêng ở C04. Dữ kiện bị cờ (trích dẫn không có trong nguồn, trống, trùng ID)
 * lưu `confidence = 'low'`, còn lại `'high'`; danh sách cờ vẫn trả về màn hình như cũ.
 */
export function toFactRows(
  membership: Membership,
  sourceId: string,
  facts: readonly Fact[],
  flags: readonly FactFlag[],
): FactInsert[] {
  const flagged = new Set(flags.map((f) => f.fact_id));
  return facts.map((f) => ({
    workspace_id: membership.workspace_id,
    source_id: sourceId,
    fact_code: f.id,
    claim: f.statement_vi,
    quote: f.quote,
    type: f.type,
    qualifiers: f.qualifiers,
    confidence: flagged.has(f.id) ? "low" : "high",
  }));
}

/**
 * Lưu 1 Source và các Fact của nó. Trả id của Source. Lỗi ghi Fact thì xóa Source vừa tạo
 * (bảng facts xóa theo, ON DELETE CASCADE) để không để lại nguồn thiếu dữ kiện.
 */
export async function saveSourceAndFacts(
  db: SupabaseClient,
  membership: Membership,
  source: SourceInput,
  facts: readonly Fact[],
  flags: readonly FactFlag[],
): Promise<string> {
  const { data, error } = await db.from("sources").insert(toSourceRow(membership, source)).select("id").single();
  if (error || !data) throw new Error(`Không lưu được nguồn: ${error?.message ?? "không có id"}`);
  const sourceId = (data as { id: string }).id;

  if (facts.length === 0) return sourceId;
  const { error: factError } = await db.from("facts").insert(toFactRows(membership, sourceId, facts, flags));
  if (factError) {
    await db.from("sources").delete().eq("id", sourceId).eq("workspace_id", membership.workspace_id);
    throw new Error(`Không lưu được dữ kiện: ${factError.message}`);
  }
  return sourceId;
}

// ---------------------------------------------------------------------------------------------------------------
// T6 (phần lưu Variant) + T7 (lưu Check).

/**
 * Khớp `contentHash()` của C13 (lib/approval/hash.ts, Ngân) và hàm SQL `approval_hash` (migration 0005):
 * sha256 của JSON [body, asset_ids, hashtags]. Duyệt (RPC `approve_content_item`) so cột này với hash tính lại,
 * nên phải tính đúng công thức này khi tạo Variant.
 */
export function variantContentHash(body: string, assetIds: readonly string[], hashtags: readonly string[]): string {
  return createHash("sha256").update(JSON.stringify([body, assetIds, hashtags]), "utf8").digest("hex");
}

export interface DraftItemInput {
  /** Source của bước 1 (T3); chỉ gắn nếu thuộc đúng workspace. */
  sourceId: string | null;
  title: string;
  /** Danh sách assetId bản Instagram theo thứ tự (nhiều ảnh); email/tin nhắn không gắn ảnh. */
  socialAssetIds?: readonly string[];
  /** Danh sách assetId bản Facebook theo thứ tự (tỷ lệ gốc); nếu thiếu ở vị trí i thì fallback sang socialAssetIds[i]. */
  fbAssetIds?: readonly string[];
  /** Tương thích ngược (1 ảnh): quy về mảng 1 phần tử nếu không truyền socialAssetIds. */
  socialAssetId?: string | null;
  /** Tương thích ngược (1 ảnh): quy về mảng 1 phần tử nếu không truyền fbAssetIds. */
  fbAssetId?: string | null;
}

export const MISSING_SOCIAL_IMAGE_ERROR =
  "Bài Facebook/Instagram cần 1 ảnh hoặc 1 video. Bấm Thêm ảnh/video ở cột trái.";

export const MIXED_IMAGE_VIDEO_ERROR =
  "Không thể trộn ảnh và video trong cùng một bài. Hãy chỉ chọn ảnh hoặc chỉ chọn 1 video.";

export const MULTIPLE_VIDEO_ERROR =
  "Mỗi bài chỉ được đính kèm đúng 1 video.";

export interface AssetKindMeta {
  id: string;
  kind?: string | null;
  mime_type?: string | null;
}

export function isVideoAssetMeta(asset: AssetKindMeta | undefined): boolean {
  if (!asset) return false;
  if (asset.kind === "video") return true;
  if (typeof asset.mime_type === "string" && asset.mime_type.startsWith("video/")) return true;
  return false;
}

/**
 * Kiểm tra tập asset đính kèm cho bài mạng xã hội:
 * - Nếu có video thì bài chỉ được có đúng 1 video, không trộn với ảnh.
 * - Trả chuỗi lỗi tiếng Việt nếu vi phạm, `null` nếu hợp lệ.
 */
export function validateSocialAssetKinds(assets: readonly AssetKindMeta[]): string | null {
  if (assets.length <= 1) return null;
  let videoCount = 0;
  for (const a of assets) {
    if (isVideoAssetMeta(a)) videoCount += 1;
  }
  if (videoCount === 0) return null;
  if (videoCount === assets.length) return MULTIPLE_VIDEO_ERROR;
  return MIXED_IMAGE_VIDEO_ERROR;
}

function isSocialChannel(channel?: string): channel is "facebook" | "instagram" | "tiktok" {
  return channel === "facebook" || channel === "instagram" || channel === "tiktok";
}

function toRawAssetArray(value: readonly string[] | string | null | undefined): string[] {
  if (Array.isArray(value)) return value.map((id) => (typeof id === "string" ? id.trim() : ""));
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  return [];
}

function dedupeAssetIds(ids: readonly string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const raw of ids) {
    const id = raw.trim();
    if (id && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

function pairFacebookAssetIds(fbIds: readonly string[], socialIds: readonly string[]): string[] {
  const maxLen = Math.max(fbIds.length, socialIds.length);
  const merged: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < maxLen; i += 1) {
    const candidate = (fbIds[i] ?? "").trim() || (socialIds[i] ?? "").trim();
    if (candidate && !seen.has(candidate)) {
      seen.add(candidate);
      merged.push(candidate);
    }
  }
  return merged;
}

type VariantInsert = Pick<
  VariantRow,
  | "workspace_id"
  | "content_item_id"
  | "channel"
  | "segment_id"
  | "body"
  | "subject"
  | "cta"
  | "fact_ids_used"
  | "hashtags"
  | "asset_ids"
  | "evidence"
  | "content_hash"
  | "status"
>;

/**
 * Map bản nháp bước 3 thành dòng `variants`. `segment_id` của DB là uuid của `audience_segments`; bản nháp dùng mã
 * S1…S5 → tra theo `code` của workspace (bảng đang trống tới khi có C06 thì để null).
 */
export function toVariantRows(
  membership: Membership,
  contentItemId: string,
  variants: readonly VariantDraft[],
  segmentIdByCode: ReadonlyMap<string, string>,
  socialAssetIds: readonly string[] | string | null = null,
  fbAssetIds: readonly string[] | string | null = null,
): VariantInsert[] {
  const rawSocial = toRawAssetArray(socialAssetIds);
  const rawFb = toRawAssetArray(fbAssetIds);
  const igList = dedupeAssetIds(rawSocial);
  const fbList = pairFacebookAssetIds(rawFb, rawSocial);

  return variants.map((v) => {
    const assetIds =
      v.channel === "facebook"
        ? fbList
        : v.channel === "instagram" || v.channel === "tiktok"
          ? igList
          : [];
    return {
      workspace_id: membership.workspace_id,
      content_item_id: contentItemId,
      channel: v.channel,
      segment_id: v.segment_id ? (segmentIdByCode.get(v.segment_id) ?? null) : null,
      body: v.text,
      subject: v.subject,
      cta: v.cta,
      fact_ids_used: v.fact_ids_used,
      hashtags: v.hashtags,
      asset_ids: assetIds,
      // Kiểu DB (`lib/types/db.ts`) dùng trường tùy chọn thay cho null: bỏ trường null, không sửa kiểu dùng chung.
      evidence: v.evidence.map((e) => ({
        claim: e.claim,
        ...(e.fact_id ? { fact_id: e.fact_id } : {}),
        ...(e.chunk_id ? { chunk_id: e.chunk_id } : {}),
      })),
      content_hash: variantContentHash(v.text, assetIds, v.hashtags),
      status: "draft",
    };
  });
}

/**
 * Tạo 1 ContentItem (trạng thái draft) và các Variant của lần viết bài này. Trả id theo đúng thứ tự `variants`.
 * Ghi Variant lỗi thì xóa ContentItem vừa tạo (variants xóa theo, ON DELETE CASCADE).
 */
export async function saveDraftItem(
  db: SupabaseClient,
  membership: Membership,
  item: DraftItemInput,
  variants: readonly VariantDraft[],
): Promise<{ contentItemId: string; variantIds: string[] }> {
  const ws = membership.workspace_id;

  let sourceId: string | null = null;
  if (item.sourceId) {
    const { data } = await db.from("sources").select("id").eq("id", item.sourceId).eq("workspace_id", ws).maybeSingle();
    sourceId = data ? item.sourceId : null;
  }

  const rawSocial =
    item.socialAssetIds !== undefined
      ? toRawAssetArray(item.socialAssetIds)
      : toRawAssetArray(item.socialAssetId);
  const rawFb =
    item.fbAssetIds !== undefined
      ? toRawAssetArray(item.fbAssetIds)
      : toRawAssetArray(item.fbAssetId);
  const candidateAssetIds = dedupeAssetIds([...rawSocial, ...rawFb]);
  let verifiedSocialIds: string[] = [];
  let verifiedFbIds: string[] = [];
  if (candidateAssetIds.length > 0) {
    const { data } = await db
      .from("assets")
      .select("id, kind, mime_type")
      .in("id", candidateAssetIds)
      .eq("workspace_id", ws);
    const assetRows = (data ?? []) as AssetKindMeta[];
    const byId = new Map(assetRows.map((row) => [row.id, row]));
    const found = new Set(byId.keys());
    const ownedSocial = rawSocial.map((id) => (found.has(id) ? id : ""));
    const ownedFb = rawFb.map((id) => (found.has(id) ? id : ""));
    verifiedSocialIds = dedupeAssetIds(ownedSocial);
    verifiedFbIds = pairFacebookAssetIds(ownedFb, ownedSocial);

    const socialKindErr = validateSocialAssetKinds(
      verifiedSocialIds.map((id) => byId.get(id)!).filter(Boolean),
    );
    if (socialKindErr) throw new SubmitValidationError(socialKindErr);
    const fbKindErr = validateSocialAssetKinds(
      verifiedFbIds.map((id) => byId.get(id)!).filter(Boolean),
    );
    if (fbKindErr) throw new SubmitValidationError(fbKindErr);
  }

  const codes = [...new Set(variants.map((v) => v.segment_id).filter((c): c is string => !!c))];
  const segmentIdByCode = new Map<string, string>();
  if (codes.length) {
    const { data } = await db.from("audience_segments").select("id, code").eq("workspace_id", ws).in("code", codes);
    for (const row of (data ?? []) as { id: string; code: string }[]) segmentIdByCode.set(row.code, row.id);
  }

  const { data: created, error } = await db
    .from("content_items")
    .insert({ workspace_id: ws, source_id: sourceId, mode: "update", title: item.title.trim().slice(0, 500), status: "draft", created_by: membership.user_id })
    .select("id")
    .single();
  if (error || !created) throw new Error(`Không lưu được bài: ${error?.message ?? "không có id"}`);
  const contentItemId = (created as { id: string }).id;

  if (variants.length === 0) return { contentItemId, variantIds: [] };
  const rows = toVariantRows(membership, contentItemId, variants, segmentIdByCode, verifiedSocialIds, verifiedFbIds);
  // RETURNING của một lệnh INSERT nhiều dòng trả theo thứ tự VALUES; vẫn kiểm số dòng để chắc.
  const { data: inserted, error: vErr } = await db.from("variants").insert(rows).select("id");
  const ids = ((inserted ?? []) as { id: string }[]).map((r) => r.id);
  if (vErr || ids.length !== rows.length) {
    await db.from("content_items").delete().eq("id", contentItemId).eq("workspace_id", ws);
    throw new Error(`Không lưu được bản nháp: ${vErr?.message ?? "thiếu dòng"}`);
  }
  return { contentItemId, variantIds: ids };
}

type CheckInsert = Pick<
  CheckRow,
  "workspace_id" | "variant_id" | "rule_id" | "category" | "detected_by" | "severity" | "evidence" | "explanation" | "suggestion" | "overridable"
>;

export function toCheckRows(membership: Membership, variantId: string, flags: readonly CheckFlag[]): CheckInsert[] {
  return flags.map((f) => ({
    workspace_id: membership.workspace_id,
    variant_id: variantId,
    rule_id: f.rule_id,
    category: f.category,
    detected_by: f.detected_by ?? "code",
    severity: f.severity,
    evidence: f.evidence,
    explanation: f.explanation,
    suggestion: f.suggestion,
    overridable: isHardPlatformSpecFlag(f) ? false : f.overridable,
  }));
}

/**
 * T7: lưu cờ bước 4 cho các Variant đã lưu. Chỉ nhận Variant thuộc đúng workspace (id gửi từ trình duyệt không tin).
 * Kiểm lại cùng bản → thay toàn bộ cờ cũ của các Variant đó (chưa có bỏ qua cờ nào để giữ: nút bỏ qua thuộc C13).
 * Trả số cờ đã lưu.
 */
export async function saveChecks(
  db: SupabaseClient,
  membership: Membership,
  items: readonly { variantId: string; flags: readonly CheckFlag[] }[],
): Promise<number> {
  const ws = membership.workspace_id;
  const ids = items.map((i) => i.variantId);
  if (ids.length === 0) return 0;
  const { data, error } = await db.from("variants").select("id").eq("workspace_id", ws).in("id", ids);
  if (error) throw new Error(`Không đọc được bản nháp: ${error.message}`);
  const owned = new Set(((data ?? []) as { id: string }[]).map((r) => r.id));
  if (ids.some((id) => !owned.has(id))) throw new Error("Bản nháp không thuộc thương hiệu này.");

  const { error: delErr } = await db.from("checks").delete().eq("workspace_id", ws).in("variant_id", ids);
  if (delErr) throw new Error(`Không xóa được cờ cũ: ${delErr.message}`);
  const rows = items.flatMap((i) => toCheckRows(membership, i.variantId, i.flags));
  if (rows.length === 0) return 0;
  const { error: insErr } = await db.from("checks").insert(rows);
  if (insErr) throw new Error(`Không lưu được cờ: ${insErr.message}`);
  return rows.length;
}

/**
 * MT-P3: cập nhật riêng cờ ảnh (`detected_by = 'image'`) khi người dùng thêm/đổi/gỡ ảnh sau bước 4
 * mà không xóa hay chạy lại cờ kiểm chữ.
 */
export async function replaceImageChecks(
  db: SupabaseClient,
  membership: Membership,
  items: readonly { variantId: string; flags: readonly CheckFlag[] }[],
): Promise<number> {
  const ws = membership.workspace_id;
  const ids = items.map((i) => i.variantId);
  if (ids.length === 0) return 0;
  const { data, error } = await db.from("variants").select("id").eq("workspace_id", ws).in("id", ids);
  if (error) throw new Error(`Không đọc được bản nháp: ${error.message}`);
  const owned = new Set(((data ?? []) as { id: string }[]).map((r) => r.id));
  if (ids.some((id) => !owned.has(id))) throw new Error("Bản nháp không thuộc thương hiệu này.");

  const { error: delErr } = await db
    .from("checks")
    .delete()
    .eq("workspace_id", ws)
    .in("variant_id", ids)
    .eq("detected_by", "image");
  if (delErr) throw new Error(`Không xóa được cờ ảnh cũ: ${delErr.message}`);

  const rows = items.flatMap((i) =>
    toCheckRows(
      membership,
      i.variantId,
      i.flags.map((f) => ({ ...f, detected_by: "image" })),
    ),
  );
  if (rows.length === 0) return 0;
  const { error: insErr } = await db.from("checks").insert(rows);
  if (insErr) throw new Error(`Không lưu được cờ ảnh: ${insErr.message}`);
  return rows.length;
}

// ---------------------------------------------------------------------------------------------------------------
// C13 bổ sung: Gửi duyệt thật — lưu nội dung đã sửa, lưu cảnh báo người viết bỏ qua, chuyển trạng thái chờ duyệt.

export const DEFAULT_DISMISS_REASON = "Người viết bỏ qua khi gửi duyệt";

/** Lỗi nghiệp vụ/quyền an toàn để hiển thị trực tiếp cho người dùng (không lộ chi tiết DB). */
export class SubmitValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SubmitValidationError";
  }
}

export interface SubmitVariantInput {
  variantId: string;
  body: string;
  hashtags: readonly string[];
  subject?: string;
  cta?: string;
  /** MT-P3: danh sách assetId mới nếu người dùng thêm/đổi/gỡ ảnh sau bước 3. */
  assetIds?: readonly string[];
}

export interface SubmitDismissedFlagInput {
  variantId: string;
  rule_id: string;
  evidence: string;
  explanation: string;
  reason?: string;
  circumventionAcknowledged?: boolean;
  selfResponsibilityAcknowledged?: boolean;
}

export interface SubmitDraftInput {
  contentItemId: string;
  variants: readonly SubmitVariantInput[];
  dismissedFlags: readonly SubmitDismissedFlagInput[];
}

export interface SubmitDraftResult {
  contentItemId: string;
  status: "pending_review";
  alreadySubmitted: boolean;
  updatedVariants: number;
  dismissedCount: number;
}

interface ExistingVariantRow {
  id: string;
  channel?: string;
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

function checkMatchKey(variantId: string, ruleId: string, evidence: string, explanation: string): string {
  return `${variantId}::${ruleId}::${(evidence ?? "").trim()}::${(explanation ?? "").trim()}`;
}

function sameStringArray(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((item, idx) => item === b[idx]);
}

function sameIdSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((id) => setB.has(id));
}

const HARD_SPEC_DISMISS_ERROR =
  "Cảnh báo quy cách nền tảng (ảnh, độ dài caption, hashtag…) không thể bỏ qua. Cần sửa bài mới gửi duyệt được.";

const NON_OVERRIDABLE_DISMISS_ERROR =
  "Cảnh báo bắt buộc phải sửa (như nội dung tự hại hoặc quy cách bắt buộc) không thể bỏ qua. Cần sửa bài mới gửi duyệt được.";

/**
 * Gom toàn bộ logic ghi/gỡ cờ bị người viết bỏ qua vào 1 hàm duy nhất (quyết định C13 bổ sung #1)
 * để dễ chuyển từ `overridden_*` sang cột `dismissed_*` nếu có migration sau này.
 * Từ chối ghi nhận bỏ qua với lỗi quy cách API cứng và mọi cờ có `overridable === false`.
 */
async function persistDismissedChecks(
  db: SupabaseClient,
  membership: Membership,
  variantIds: readonly string[],
  dismissedChecks: readonly Pick<ExistingCheckRow, "id" | "rule_id" | "evidence" | "overridable">[],
  reasonByCheckId: ReadonlyMap<string, string>,
  acknowledgedCheckIds: ReadonlySet<string>,
  previouslyDismissedIds: readonly string[],
  nowIso: string,
): Promise<void> {
  if (dismissedChecks.some((c) => isHardPlatformSpecFlag(c))) {
    throw new SubmitValidationError(HARD_SPEC_DISMISS_ERROR);
  }
  if (dismissedChecks.some((c) => c.overridable === false)) {
    throw new SubmitValidationError(NON_OVERRIDABLE_DISMISS_ERROR);
  }
  for (const c of dismissedChecks) {
    if (requiresSelfResponsibility(c)) {
      const reason = reasonByCheckId.get(c.id);
      if (!acknowledgedCheckIds.has(c.id) || !isSelfResponsibilityReason(reason)) {
        throw new SubmitValidationError(
          selfResponsibilityErrorFor(c) ??
            "Cảnh báo này cần người viết tích xác nhận tự chịu trách nhiệm trước khi bỏ qua.",
        );
      }
    }
  }

  const ws = membership.workspace_id;
  const dismissedCheckIds = dismissedChecks.map((c) => c.id);
  const dismissedSet = new Set(dismissedCheckIds);
  const toRestore = previouslyDismissedIds.filter((id) => !dismissedSet.has(id));

  if (toRestore.length > 0 && variantIds.length > 0) {
    const { error } = await db
      .from("checks")
      .update({ overridden_by: null, overridden_at: null, override_reason: null })
      .eq("workspace_id", ws)
      .in("variant_id", variantIds)
      .in("id", toRestore);
    if (error) throw new Error(`Không khôi phục được cảnh báo: ${error.message}`);
  }

  for (const checkId of dismissedCheckIds) {
    const reason = reasonByCheckId.get(checkId) || DEFAULT_DISMISS_REASON;
    const { error } = await db
      .from("checks")
      .update({
        overridden_by: membership.user_id,
        overridden_at: nowIso,
        override_reason: reason,
      })
      .eq("workspace_id", ws)
      .eq("id", checkId);
    if (error) throw new Error(`Không lưu được cảnh báo bị bỏ qua: ${error.message}`);
  }
}

/**
 * C13 bổ sung + D53: lưu nội dung bản nháp đã chỉnh sửa, lưu danh sách cờ người viết bỏ qua
 * (cho phép bỏ qua mọi cảnh báo trừ lỗi quy cách API nền tảng chắc chắn bị từ chối, và luôn ghi nhận override),
 * chuyển `content_items` và `variants` sang `pending_review`, ghi `approval_events`.
 * Idempotent khi gọi lặp với cùng nội dung và cờ đã gửi duyệt.
 */
export async function submitDraftForApproval(
  db: SupabaseClient,
  membership: Membership,
  input: SubmitDraftInput,
): Promise<SubmitDraftResult> {
  const ws = membership.workspace_id;

  const { data: itemRow, error: itemErr } = await db
    .from("content_items")
    .select("id, status")
    .eq("workspace_id", ws)
    .eq("id", input.contentItemId)
    .maybeSingle();
  if (itemErr) throw new Error(`Không đọc được bài viết: ${itemErr.message}`);
  if (!itemRow) throw new SubmitValidationError("Không tìm thấy bài viết trong thương hiệu này.");

  const itemStatus = String((itemRow as { status: string }).status) as ContentStatus;

  const { data: existingVariantsData, error: variantsErr } = await db
    .from("variants")
    .select("id, channel, body, hashtags, subject, cta, asset_ids, content_hash, status, version")
    .eq("workspace_id", ws)
    .eq("content_item_id", input.contentItemId);
  if (variantsErr) throw new Error(`Không đọc được phiên bản của bài: ${variantsErr.message}`);

  const existingVariants = (existingVariantsData ?? []) as ExistingVariantRow[];
  const existingById = new Map(existingVariants.map((v) => [v.id, v]));

  const seenInputIds = new Set<string>();
  for (const v of input.variants) {
    if (seenInputIds.has(v.variantId) || !existingById.has(v.variantId)) {
      throw new SubmitValidationError("Phiên bản gửi lên không thuộc bài viết này.");
    }
    seenInputIds.add(v.variantId);
  }

  const submittedVariantIds = [...seenInputIds];
  const checksRes =
    submittedVariantIds.length > 0
      ? await db
          .from("checks")
          .select("id, variant_id, rule_id, severity, evidence, explanation, overridable, overridden_at")
          .eq("workspace_id", ws)
          .in("variant_id", submittedVariantIds)
      : { data: [], error: null };
  if (checksRes.error) throw new Error(`Không đọc được danh sách cảnh báo: ${checksRes.error.message}`);

  const existingChecks = (checksRes.data ?? []) as ExistingCheckRow[];
  const dismissedByKey = new Map<string, { reason: string; selfResponsibilityAcknowledged: boolean }>();
  for (const d of input.dismissedFlags) {
    if (!existingById.has(d.variantId)) {
      throw new SubmitValidationError("Cảnh báo gửi lên không thuộc bài viết này.");
    }
    if (isHardPlatformSpecRuleId(d.rule_id)) {
      throw new SubmitValidationError(HARD_SPEC_DISMISS_ERROR);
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
    const requiredReason = selfResponsibilityReasonFor(d);
    dismissedByKey.set(checkMatchKey(d.variantId, d.rule_id, d.evidence, d.explanation), {
      reason: requiredReason ?? (d.reason?.trim() || DEFAULT_DISMISS_REASON),
      selfResponsibilityAcknowledged: acknowledged,
    });
  }

  const dismissedCheckIds: string[] = [];
  const dismissedCheckRows: ExistingCheckRow[] = [];
  const reasonByCheckId = new Map<string, string>();
  const acknowledgedCheckIds = new Set<string>();
  const previouslyDismissedIds: string[] = [];

  for (const check of existingChecks) {
    if (check.overridden_at) previouslyDismissedIds.push(check.id);
    const key = checkMatchKey(check.variant_id, check.rule_id, check.evidence, check.explanation);
    const dismissEntry = dismissedByKey.get(key);
    if (dismissEntry !== undefined) {
      if (isHardPlatformSpecFlag(check)) {
        throw new SubmitValidationError(HARD_SPEC_DISMISS_ERROR);
      }
      if (check.overridable === false) {
        throw new SubmitValidationError(NON_OVERRIDABLE_DISMISS_ERROR);
      }
      if (requiresSelfResponsibility(check) && !dismissEntry.selfResponsibilityAcknowledged) {
        throw new SubmitValidationError(
          selfResponsibilityErrorFor(check) ??
            "Cảnh báo này cần người viết tích xác nhận tự chịu trách nhiệm trước khi bỏ qua.",
        );
      }
      dismissedCheckIds.push(check.id);
      dismissedCheckRows.push(check);
      reasonByCheckId.set(
        check.id,
        selfResponsibilityReasonFor(check) ?? dismissEntry.reason,
      );
      if (dismissEntry.selfResponsibilityAcknowledged) {
        acknowledgedCheckIds.add(check.id);
      }
    } else if (check.severity === "block" || isHardPlatformSpecFlag(check) || check.overridable === false) {
      throw new SubmitValidationError("Vẫn còn cảnh báo chặn chưa được xử lý. Hãy sửa bài trước khi gửi duyệt.");
    }
  }

  const requestedAssetIds = [
    ...new Set(
      input.variants.flatMap((v) => {
        const existing = existingById.get(v.variantId);
        if (existing?.channel && !isSocialChannel(existing.channel)) return [];
        const ids = v.assetIds !== undefined ? v.assetIds : (existing?.asset_ids ?? []);
        return ids;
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
    const rows = (ownedAssets ?? []) as AssetKindMeta[];
    for (const r of rows) assetMetaById.set(r.id, r);
    const explicitAssetIds = new Set(
      input.variants.flatMap((v) => {
        const existing = existingById.get(v.variantId);
        if (!v.assetIds || (existing?.channel && !isSocialChannel(existing.channel))) return [];
        return v.assetIds;
      }),
    );
    for (const id of explicitAssetIds) {
      if (!assetMetaById.has(id)) {
        throw new SubmitValidationError("Ảnh hoặc video đính kèm không thuộc thương hiệu này. Hãy tải lại.");
      }
    }
  }

  const preparedVariants = input.variants.map((v) => {
    const existing = existingById.get(v.variantId)!;
    const socialChannel = isSocialChannel(existing.channel) ? existing.channel : null;
    const nextAssetIds =
      v.assetIds !== undefined
        ? existing.channel && !socialChannel
          ? []
          : [...v.assetIds]
        : [...(existing.asset_ids ?? [])];
    if (socialChannel) {
      if (nextAssetIds.length === 0) {
        throw new SubmitValidationError(MISSING_SOCIAL_IMAGE_ERROR);
      }
      if (new Set(nextAssetIds).size !== nextAssetIds.length) {
        throw new SubmitValidationError("Danh sách tệp đính kèm bị trùng lặp. Hãy kiểm tra lại.");
      }
      const kindErr = validateSocialAssetKinds(
        nextAssetIds.map((id) => assetMetaById.get(id)).filter((a): a is AssetKindMeta => Boolean(a)),
      );
      if (kindErr) {
        throw new SubmitValidationError(kindErr);
      }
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
      const captionLengthErr = checkHardCaptionLengthError(socialChannel, v.body, v.hashtags);
      if (captionLengthErr) {
        throw new SubmitValidationError(captionLengthErr);
      }
    }
    const nextHashtags = [...v.hashtags];
    const nextSubject = v.subject !== undefined ? v.subject : existing.subject;
    const nextCta = v.cta !== undefined ? v.cta : existing.cta;
    const nextHash = variantContentHash(v.body, nextAssetIds, nextHashtags);
    const changed =
      v.body !== existing.body ||
      !sameStringArray(nextAssetIds, existing.asset_ids ?? []) ||
      !sameStringArray(nextHashtags, existing.hashtags ?? []) ||
      nextSubject !== existing.subject ||
      nextCta !== existing.cta;
    return {
      existing,
      body: v.body,
      hashtags: nextHashtags,
      subject: nextSubject,
      cta: nextCta,
      assetIds: nextAssetIds,
      nextHash,
      changed,
    };
  });

  if (itemStatus === "pending_review") {
    const unchanged =
      preparedVariants.every((v) => !v.changed && v.existing.status === "pending_review") &&
      sameIdSet(dismissedCheckIds, previouslyDismissedIds);
    if (unchanged) {
      return {
        contentItemId: input.contentItemId,
        status: "pending_review",
        alreadySubmitted: true,
        updatedVariants: 0,
        dismissedCount: dismissedCheckIds.length,
      };
    }
    throw new SubmitValidationError("Bài đã được gửi duyệt trước đó. Hãy mở mục Quản lý nội dung để xem hoặc chỉnh sửa.");
  }

  if (!canTransition(itemStatus, "pending_review")) {
    throw new SubmitValidationError("Bài không ở trạng thái nháp nên không thể gửi duyệt từ đây.");
  }

  const nowIso = new Date().toISOString();
  let updatedVariants = 0;

  for (const v of preparedVariants) {
    const { error: uErr } = await db
      .from("variants")
      .update({
        body: v.body,
        hashtags: v.hashtags,
        subject: v.subject,
        cta: v.cta,
        asset_ids: v.assetIds,
        content_hash: v.nextHash,
        status: "pending_review",
        version: v.changed ? v.existing.version + 1 : v.existing.version,
        updated_at: nowIso,
      })
      .eq("workspace_id", ws)
      .eq("id", v.existing.id);
    if (uErr) throw new Error(`Không lưu được nội dung bản nháp: ${uErr.message}`);
    updatedVariants += 1;
  }

  await persistDismissedChecks(
    db,
    membership,
    submittedVariantIds,
    dismissedCheckRows,
    reasonByCheckId,
    acknowledgedCheckIds,
    previouslyDismissedIds,
    nowIso,
  );

  const { error: itemUpdErr } = await db
    .from("content_items")
    .update({ status: "pending_review", updated_at: nowIso })
    .eq("workspace_id", ws)
    .eq("id", input.contentItemId);
  if (itemUpdErr) throw new Error(`Không chuyển được trạng thái chờ duyệt: ${itemUpdErr.message}`);

  const events: {
    workspace_id: string;
    content_item_id: string;
    variant_id: string | null;
    actor_id: string;
    action: "submit" | "override_check";
    comment: string | null;
    content_hash_snapshot: string | null;
  }[] = [
    {
      workspace_id: ws,
      content_item_id: input.contentItemId,
      variant_id: null,
      actor_id: membership.user_id,
      action: "submit",
      comment:
        dismissedCheckIds.length > 0 ? `Người viết đã bỏ qua ${dismissedCheckIds.length} cảnh báo.` : null,
      content_hash_snapshot: null,
    },
    ...dismissedCheckRows.map((c) => ({
      workspace_id: ws,
      content_item_id: input.contentItemId,
      variant_id: c.variant_id,
      actor_id: membership.user_id,
      action: "override_check" as const,
      comment: reasonByCheckId.get(c.id) || DEFAULT_DISMISS_REASON,
      content_hash_snapshot: null,
    })),
  ];

  const { error: evErr } = await db.from("approval_events").insert(events);
  if (evErr) throw new Error(`Không ghi được lịch sử gửi duyệt: ${evErr.message}`);

  return {
    contentItemId: input.contentItemId,
    status: "pending_review",
    alreadySubmitted: false,
    updatedVariants,
    dismissedCount: dismissedCheckIds.length,
  };
}
