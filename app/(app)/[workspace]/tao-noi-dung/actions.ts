"use server";
// Người giữ: Thùy (C07, C08, C10, C11, C12). Server Function cho màn Tạo nội dung.
//
// D33 (C05 đã gộp): CẢ 5 Server Function kiểm đăng nhập + Membership của workspace (`requireWorkspace` của Ngân)
// TRƯỚC mọi việc khác — Server Function gọi được bằng POST trực tiếp, không chỉ qua giao diện. Chưa đăng nhập →
// chuyển về /dang-nhap; không phải thành viên → báo lỗi, không tải link, không gọi Gemini.
// T13: bước 3 và bước 4 là 2 Server Function riêng, màn hình gọi lần lượt — mỗi bước có thể chờ ~189 giây
// khi 429/503 liên tục, gộp chung có thể vượt maxDuration 300 giây của trang.
// Vẫn giữ các giới hạn: chỉ tải link công khai (chặn địa chỉ nội bộ), giới hạn thời gian, dung lượng, độ dài nguồn.
// T3/T4: bước 1 lưu Source + Fact; T6: bước 3 lưu ContentItem + Variant; T7: bước 4 lưu Check. workspace_id lấy từ
// Membership. Lưu lỗi thì vẫn trả kết quả Gemini, kèm cảnh báo. Chưa lưu SegmentAssessment (T5).
// T20: mỗi action có ngân sách thời gian tính từ lúc bắt đầu (ACTION_BUDGET_MS trong gemini.ts, dưới maxDuration 300 giây)
// và trả `timings` (thời gian từng lần gọi Gemini) về màn hình, kể cả khi lỗi.
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { isGeminiPaidKey, serverEnv } from "@/lib/env";
import { PAID_KEY_IMAGE_WARNING } from "@/lib/image/process";
import {
  getSignedMediaUrl,
  MEDIA_BUCKET,
  MediaNotFoundError,
  MediaValidationError,
} from "@/lib/media/signed";
import { MAX_ORIGINAL_BYTES } from "@/lib/media/upload";
import { analyzeImage } from "@/lib/pipeline/analyzeImage";
import { createAdminClient } from "@/lib/supabase/server";
import type { Membership, MembershipRole } from "@/lib/types/db";
import {
  updateAndResubmitItem,
} from "@/lib/approval/editDraft";
import {
  replaceImageChecks,
  saveChecks,
  saveDraftItem,
  saveSourceAndFacts,
  submitDraftForApproval,
  SubmitValidationError,
} from "@/lib/pipeline/persist";
import { reviewDraftsDetailed, type DraftReview } from "@/lib/checks/reviewDrafts";
import { loadKnowledge, type LoadedKnowledge } from "@/lib/knowledge/fromDb";
import { assessSegments, SEGMENT_STATUSES, type AssessSegmentsResult } from "@/lib/pipeline/assessSegments";
import {
  aiEditDraft,
  MAX_DRAFT_TEXT_LENGTH,
  MAX_EDIT_INSTRUCTION_LENGTH,
  MAX_SELECTION_LENGTH,
  sanitizeEditInstruction,
} from "@/lib/pipeline/aiEditDraft";
import { loadAssetImageFlags, resolveImageFlagsByRef } from "@/lib/pipeline/assetImageFlags";
import { generateVariants, sanitizeTopic, type GenerateVariantsResult } from "@/lib/pipeline/generateVariants";
import { CHANNELS, buildVariantMatrix, slotRef, type VariantMatrix } from "@/lib/pipeline/variantMatrix";
import {
  extractFacts,
  FactListSchema,
  INPUT_MODES,
  MAX_USER_BRIEF_LENGTH,
  normalizeImageContext,
  normalizeImageRelevance,
  normalizeInputMode,
  normalizeTopicOptions,
  sanitizeImageDescription,
  sanitizeUserBrief,
  type ExtractFactsResult,
  type ImageRelevance,
  type InputMode,
  type SuggestedMode,
} from "@/lib/pipeline/extractFacts";
import { logUsage, toStepError, type StepError } from "@/lib/pipeline/errors";
import { startStepTimer } from "@/lib/pipeline/gemini";
import type { StepTiming } from "@/lib/pipeline/timing";
import { demoWorkspaceBrand, loadWorkspaceBrand, type WorkspaceBrand } from "@/lib/pipeline/workspaceBrand";
import {
  addFlagsToReviews,
  checkCrossPlatformVideo,
  checkInstagramCarouselRatios,
  loadDraftMedia,
} from "@/lib/checks/crossPlatformVideo";
import {
  appendPostFooter,
  channelHasPostFooter,
  fixedTailFor,
  hasPostFooter,
  normalizePostFooter,
  stripPostFooter,
  withEmailSignature,
  withPostFooter,
} from "@/lib/pipeline/postFooter";
import { STEP1_THINKING_LEVEL, STEP2_THINKING_LEVEL, STEP3_THINKING_LEVEL } from "@/lib/pipeline/thinking";
import { fetchSource, fetchSources, type FetchSourceResult } from "@/lib/sources/fetchSource";
import { MAX_INPUT_URLS } from "@/lib/sources/parseInput";
import { MAX_SOCIAL_IMAGES_HARD } from "@/lib/publish/limits";
import { z } from "zod";

/** Bỏ trùng ID ảnh nhưng giữ nguyên thứ tự xuất hiện đầu tiên. */
function dedupePreserveOrder(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/** Giới hạn độ dài nguồn gửi Gemini (ký tự), tránh tốn token vì dán nhầm cả trang dài. */
const MAX_SOURCE_CHARS = 30_000;

/** Kiểm mối nối chú thích màn hình gửi lên (không tin dữ liệu từ trình duyệt). */
const FootnotesSchema = z
  .array(z.object({ marker: z.number().int().min(1).max(99), excerpt: z.string().max(300), note: z.string().max(300) }))
  .max(30);

const FORBIDDEN_MESSAGE = "Bạn không có quyền với thương hiệu này. Hãy đăng nhập đúng tài khoản rồi thử lại.";

/** Tên model Gemini đang cấu hình (đọc qua serverEnv, dự phòng an toàn khi test mock env trống). */
function configuredGeminiModel(): string {
  try {
    return serverEnv().GEMINI_MODEL || process.env.GEMINI_MODEL || "gemini-3.8-flash";
  } catch {
    return process.env.GEMINI_MODEL || "gemini-3.8-flash";
  }
}

/** Tóm tắt tài liệu tri thức đã tra để hiển thị trong Báo cáo cách làm bài (MT-P1). */
export interface KnowledgeReference {
  chunk_id: string;
  doc_title: string;
  doc_type: "brand_guide" | "brief" | "sample_post" | "faq";
  section: string;
  role: "evidence" | "voice_example";
}

/** Phương án chủ đề đăng bài AI gợi ý sau bước trích ý (kiểu cục bộ trong tao-noi-dung, không đổi lib/types). */
export interface TopicOptionItem {
  title: string;
  hint: string;
  mode?: SuggestedMode;
}

/**
 * D33: kiểm đăng nhập + Membership của workspace (slug trên URL). Long 07/12: chỉ Admin và Biên tập viên dùng được màn
 * Tạo nội dung. Chưa đăng nhập: `requireWorkspace` gọi `redirect("/dang-nhap")` — lỗi điều hướng đó được ném
 * tiếp để Next.js chuyển trang. Trả Membership nếu được phép (T3/T4 dùng `workspace_id`, `user_id` để lưu),
 * trả chuỗi lỗi nếu bị từ chối.
 */
const WRITER_ROLES: MembershipRole[] = ["admin", "editor"];

async function guard(workspace: unknown, roles?: MembershipRole[]): Promise<Membership | string> {
  if (typeof workspace !== "string" || !/^[a-z0-9-]{1,100}$/.test(workspace)) return FORBIDDEN_MESSAGE;
  try {
    // Long 07/12: chỉ Admin và Biên tập viên được viết bài (vai trò khác chỉ xem).
    return await requireWorkspace(workspace, roles ?? WRITER_ROLES);
  } catch (err) {
    if (err instanceof ForbiddenError) return FORBIDDEN_MESSAGE;
    throw err;
  }
}

export async function fetchSourceAction(workspace: string, url: string): Promise<FetchSourceResult> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  if (typeof url !== "string" || url.length > 2048) {
    return { ok: false, error: "Link không hợp lệ. Hãy dán nội dung bài vào ô bên dưới." };
  }
  return fetchSource(url);
}

/** Tải tối đa 3 link công khai từ ô nhập, giữ danh sách URL cho dòng "Nguồn:". */
export async function fetchSourcesAction(workspace: string, urls: string[]): Promise<FetchSourceResult> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  if (!Array.isArray(urls) || urls.length === 0) {
    return { ok: false, error: "Chưa có link hợp lệ để tải. Hãy dán nội dung bài vào ô bên dưới." };
  }
  const safeUrls = urls
    .filter((u): u is string => typeof u === "string" && u.trim().length > 0 && u.length <= 2048)
    .slice(0, MAX_INPUT_URLS);
  if (safeUrls.length === 0) {
    return { ok: false, error: "Link không hợp lệ. Hãy dán nội dung bài vào ô bên dưới." };
  }
  return fetchSources(safeUrls);
}

export type ExtractFactsActionResult =
  | ({
      ok: true;
      /** T3: id của Source đã lưu; `null` nếu lưu DB lỗi (dữ kiện vẫn dùng được ở các bước sau). */
      sourceId: string | null;
      /** Thông báo cho người dùng khi lưu DB lỗi (không kèm chi tiết kỹ thuật). */
      saveWarning?: string;
      /** Model Gemini dùng cho bước này (MT-P1). */
      model: string;
      /** Chế độ AI gợi ý gộp trong bước 1; undefined nếu kết quả cũ/mock thiếu để giao diện dùng luật dự phòng. */
      suggestedMode?: SuggestedMode;
      modeReason?: string;
      /** Tối đa 3 phương án chủ đề đăng bài AI gợi ý từ dữ kiện đã trích (MT-P1). */
      topicOptions: TopicOptionItem[];
      /** Mức liên quan giữa ảnh đính kèm và mô tả/nguồn (tùy chọn cho tương thích mock cũ). */
      imageRelevance?: ImageRelevance;
      imageRelevanceReason?: string;
      imageContext?: string[];
      timings: StepTiming[];
    } & Omit<
      ExtractFactsResult,
      "suggestedMode" | "modeReason" | "topicOptions" | "imageRelevance" | "imageRelevanceReason" | "imageContext"
    >)
  | StepError;

/** Bước 1 (C08): trích dữ kiện từ văn bản nguồn đã làm sạch. */
export async function extractFactsAction(input: {
  workspace: string;
  text: string;
  url?: string;
  footnotes?: unknown;
  userBrief?: string;
  hasExternalSource?: boolean;
  imageDescription?: string;
}): Promise<ExtractFactsActionResult> {
  const timer = startStepTimer("step1");
  const member = await guard(input?.workspace);
  if (typeof member === "string") return { ok: false, retryable: false, error: member };
  const text = typeof input?.text === "string" ? input.text.trim() : "";
  if (!text) return { ok: false, retryable: false, error: "Chưa có nội dung nguồn để trích dữ kiện." };
  if (text.length > MAX_SOURCE_CHARS) {
    return {
      ok: false,
      retryable: false,
      error: `Nguồn dài quá ${MAX_SOURCE_CHARS.toLocaleString("vi-VN")} ký tự. Hãy chỉ giữ phần nội dung chính của bài.`,
    };
  }
  const url = typeof input.url === "string" ? input.url.slice(0, 2048) : "";
  const notes = FootnotesSchema.safeParse(input.footnotes ?? []);
  const footnotes = notes.success ? notes.data : [];
  const userBrief = sanitizeUserBrief(input.userBrief) || undefined;
  const hasExternalSource = Boolean(input.hasExternalSource);
  const imageDescription = sanitizeImageDescription(input.imageDescription) || undefined;
  try {
    const result = await extractFacts(
      text,
      {
        sourceUrl: url,
        thinkingLevel: STEP1_THINKING_LEVEL,
        footnotes,
        userBrief,
        hasExternalSource,
        ...(imageDescription ? { imageDescription } : {}),
      },
      { onUsage: (u) => logUsage("step1", u), budget: timer.budget, onAttempt: timer.onAttempt },
    );
    const saved = await saveStep1(member, { ...result.source, text, url }, result); // URL lấy từ người dùng, không lấy URL Gemini trả
    const suggestedMode =
      result.suggestedMode === "campaign" || result.suggestedMode === "update"
        ? result.suggestedMode
        : undefined;
    const modeReason = typeof result.modeReason === "string" ? result.modeReason.trim() : undefined;
    const topicOptions = normalizeTopicOptions(result.topicOptions);
    const imageRelevance = normalizeImageRelevance(result.imageRelevance, Boolean(imageDescription));
    const imageRelevanceReason =
      imageRelevance === "unrelated" && typeof result.imageRelevanceReason === "string"
        ? result.imageRelevanceReason.trim()
        : "";
    const imageContext =
      Boolean(imageDescription) && imageRelevance !== "unrelated"
        ? normalizeImageContext(result.imageContext)
        : [];
    return {
      ok: true,
      ...result,
      ...saved,
      suggestedMode,
      modeReason,
      topicOptions,
      imageRelevance,
      imageRelevanceReason,
      imageContext,
      model: configuredGeminiModel(),
      timings: timer.timings,
    };
  } catch (err) {
    console.error("[gemini] step1 lỗi", err instanceof Error ? err.message : err);
    return { ...toStepError(err), timings: timer.timings };
  }
}

/** T3/T4: lưu Source + Fact. Lỗi DB không làm hỏng bước 1 — người dùng vẫn đi tiếp, chỉ thấy cảnh báo. */
async function saveStep1(
  member: Membership,
  source: { text: string; url: string; title: string; publisher: string; published_date: string },
  result: ExtractFactsResult,
): Promise<{ sourceId: string | null; saveWarning?: string }> {
  try {
    const sourceId = await saveSourceAndFacts(createAdminClient(), member, source, result.facts, result.flags);
    return { sourceId };
  } catch (err) {
    console.error("[db] lưu nguồn/dữ kiện lỗi", err instanceof Error ? err.message : err);
    return { sourceId: null, saveWarning: "Chưa lưu được nguồn và dữ kiện vào hệ thống. Bạn vẫn đi tiếp được." };
  }
}

export type AssessSegmentsActionResult =
  | ({ ok: true; model: string; timings: StepTiming[]; segmentNames?: { id: string; name: string }[] } & AssessSegmentsResult)
  | StepError;

/**
 * Bước 2 (C10): đánh giá từng tệp khách theo các dữ kiện người dùng đã chọn.
 * Danh sách tệp lấy ở server (tạm từ GIC_02 cho tới khi có C06), không nhận từ trình duyệt.
 */
/**
 * Hồ sơ doanh nghiệp (Long 06/12/2026): hồ sơ đã xác nhận của workspace (đọc theo workspace_id của Membership);
 * chưa có thì hồ sơ mẫu. Lỗi đọc DB (vd chưa chạy migration 0014) cũng rơi về hồ sơ mẫu.
 */
async function brandFor(member: Membership, workspace: string): Promise<WorkspaceBrand | null> {
  try {
    return await loadWorkspaceBrand(createAdminClient(), member.workspace_id, workspace);
  } catch {
    return demoWorkspaceBrand(workspace);
  }
}

const NO_BRAND = {
  ok: false as const,
  retryable: false,
  error: "Chưa có hồ sơ doanh nghiệp. Vào Cài đặt → Hồ sơ doanh nghiệp để tạo và xác nhận hồ sơ trước khi viết bài.",
};

export async function assessSegmentsAction(input: {
  workspace: string;
  facts: unknown;
  source?: { title?: unknown; url?: unknown };
  inputMode?: unknown;
  userBrief?: unknown;
}): Promise<AssessSegmentsActionResult> {
  const timer = startStepTimer("step2");
  const member = await guard(input?.workspace);
  if (typeof member === "string") return { ok: false, retryable: false, error: member };
  const parsed = FactListSchema.safeParse(input?.facts);
  if (!parsed.success) return { ok: false, retryable: false, error: "Danh sách dữ kiện không hợp lệ. Hãy rút ý chính lại." };
  const inputMode: InputMode = normalizeInputMode(input?.inputMode);
  const userBrief = sanitizeUserBrief(input?.userBrief) || undefined;
  if (parsed.data.length === 0 && inputMode !== "idea") {
    return { ok: false, retryable: false, error: "Hãy chọn ít nhất một ý chính trước khi đánh giá nhóm khách." };
  }
  const ws = await brandFor(member, input.workspace);
  if (!ws) return { ...NO_BRAND, timings: timer.timings };
  // Hồ sơ không có nhóm khách → bỏ bước này (không gọi Gemini); màn hình viết bài chung.
  if (ws.segments.length === 0) {
    return { ok: true, segments: [], flags: [], model: "", segmentNames: [], timings: timer.timings };
  }
  try {
    const result = await assessSegments(
      parsed.data,
      ws.segments,
      {
        thinkingLevel: STEP2_THINKING_LEVEL,
        // T11: tiêu đề + URL để bước 2 biết sản phẩm chính (applies vs other_product).
        source: {
          title: typeof input.source?.title === "string" ? input.source.title.slice(0, 500) : undefined,
          url: typeof input.source?.url === "string" ? input.source.url.slice(0, 2048) : undefined,
          userBrief,
          inputMode,
        },
      },
      { onUsage: (u) => logUsage("step2", u), budget: timer.budget, onAttempt: timer.onAttempt },
    );
    return {
      ok: true,
      ...result,
      model: configuredGeminiModel(),
      segmentNames: ws.segments.map((s) => ({ id: s.id, name: s.name })),
      timings: timer.timings,
    };
  } catch (err) {
    console.error("[gemini] step2 lỗi", err instanceof Error ? err.message : err);
    return { ...toStepError(err), timings: timer.timings };
  }
}

// ---------------------------------------------------------------------------------------------
// T13 (D37 ý 12): bước 3 viết bài, bước 4 kiểm tra. Dữ liệu từ trình duyệt đều kiểm bằng zod.

const SegmentRowsSchema = z
  .array(
    z.object({
      segment_id: z.string().max(20),
      status: z.enum(SEGMENT_STATUSES),
      reason: z.string().max(2000),
      fact_ids: z.array(z.string().max(20)).max(60),
      conditions: z.array(z.string().max(500)).max(20),
      open_questions: z.array(z.string().max(500)).max(20),
    }),
  )
  .max(20);

const SourceInfoSchema = z.object({
  title: z.string().max(500),
  publisher: z.string().max(200),
  published_date: z.string().max(10),
  url: z.string().max(2048),
});

const WriteInputSchema = z.object({
  workspace: z.string().max(100),
  mode: z.enum(["update", "campaign"]).optional(),
  facts: FactListSchema,
  segments: SegmentRowsSchema,
  channels: z.array(z.enum(["facebook", "instagram", "tiktok", "email"])).max(4),
  source: SourceInfoSchema,
  sourceText: z.string().max(MAX_SOURCE_CHARS),
  expertNote: z.string().max(2000).optional(),
  /** MT-P1: chủ đề người dùng chọn/nhập ở điểm dừng 1 (làm sạch & cắt 1.000 ký tự bằng sanitizeTopic). */
  topic: z.string().max(1000).optional(),
  /** Yêu cầu người dùng tách từ ô nhập (khối chỉ dẫn riêng). */
  userBrief: z.string().max(MAX_USER_BRIEF_LENGTH).optional(),
  /** Chế độ đầu vào ("source_text" | "idea"). */
  inputMode: z.enum(INPUT_MODES).optional(),
  /** Danh sách URL nguồn đã tải (tối đa 3). */
  sourceUrls: z.array(z.string().max(2048)).max(MAX_INPUT_URLS).optional(),
  /** T6: id Source của bước 1 (có thể null nếu bước 1 lưu lỗi). Server kiểm lại thuộc workspace. */
  sourceId: z.string().uuid().nullable().optional(),
  /** MT-P3: assetId bản Instagram (hoặc bản dùng chung cho ảnh cũ); email/tin nhắn không gắn ảnh. */
  socialAssetId: z.string().uuid().nullable().optional(),
  /** assetId bản Facebook (tỷ lệ gốc); nếu bỏ trống thì Facebook dùng chung socialAssetId. */
  fbAssetId: z.string().uuid().nullable().optional(),
  /** Nhiều ảnh: danh sách assetId bản Instagram theo thứ tự (ưu tiên hơn socialAssetId nếu cùng truyền). */
  socialAssetIds: z.array(z.string().uuid()).max(MAX_SOCIAL_IMAGES_HARD).optional(),
  /** Nhiều ảnh: danh sách assetId bản Facebook theo thứ tự (ưu tiên hơn fbAssetId nếu cùng truyền). */
  fbAssetIds: z.array(z.string().uuid()).max(MAX_SOCIAL_IMAGES_HARD).optional(),
  /** Mô tả khách quan về ảnh đính kèm (làm sạch & cắt tối đa 600 ký tự trước khi gửi Gemini). */
  imageDescription: z.string().optional(),
  /** 1–3 ý bối cảnh từ ảnh (chỉ dùng cho bước 3 khi viết từ ý tưởng). */
  imageContext: z.array(z.string().max(300)).max(3).optional(),
  /** true khi người dùng đã bỏ qua cảnh báo ảnh không liên quan (T3). */
  imageUnrelated: z.boolean().optional(),
});

const VariantDraftSchema = z.object({
  channel: z.enum(CHANNELS),
  segment_id: z.string().max(20).nullable(),
  subject: z.string().max(500),
  text: z.string().min(1).max(10_000),
  hashtags: z.array(z.string().max(100)).max(60),
  cta: z.string().max(1000),
  fact_ids_used: z.array(z.string().max(20)).max(60),
  evidence: z
    .array(
      z.object({
        claim: z.string().max(1000),
        fact_id: z.string().max(20).nullable(),
        chunk_id: z.string().max(100).nullable(),
      }),
    )
    .max(60),
});

const VariantFlagSchema = z.object({
  variant_ref: z.string().max(60),
  code: z.enum([
    "missing_variant",
    "unexpected_variant",
    "duplicate_variant",
    "unknown_fact_id",
    "unknown_chunk_id",
    "voice_example_as_evidence",
    "evidence_missing",
    "placeholder_missing",
    "missing_source_date",
    "number_not_in_sources",
    "segment_code_in_text",
    "segment_name_in_text",
  ]),
  message: z.string().max(500),
});

const ImageCheckFlagSchema = z.object({
  rule_id: z.string().min(1).max(100),
  category: z.enum(["platform_spec", "content", "grounding", "structure", "voice", "image"]),
  severity: z.enum(["block", "review", "info"]),
  overridable: z.boolean(),
  evidence: z.string().max(1000),
  explanation: z.string().max(1000),
  suggestion: z.string().max(1000),
  detected_by: z.enum(["code", "gemini", "image"]).optional(),
  policy_source: z.string().max(500).optional(),
});

const ReviewInputSchema = WriteInputSchema.omit({
  segments: true,
  channels: true,
  expertNote: true,
  topic: true,
  socialAssetId: true,
  fbAssetId: true,
  socialAssetIds: true,
  fbAssetIds: true,
  imageContext: true,
  imageUnrelated: true,
}).extend({
  variants: z.array(VariantDraftSchema).min(1).max(20),
  variantFlags: z.array(VariantFlagSchema).max(100),
  /** T7: id Variant đã lưu ở bước 3, cùng thứ tự `variants`. Không có thì chỉ kiểm, không lưu cờ. */
  variantIds: z.array(z.string().uuid()).max(20).optional(),
  /** MT-P3: cờ ảnh (IMG-*) gắn cho variant Facebook/Instagram (nhiều ảnh có thể sinh nhiều cờ). Chỉ dùng khi server chưa có `assets.image_flags`. */
  imageFlags: z.record(z.string().max(60), z.array(ImageCheckFlagSchema).max(100)).optional(),
  /** Giấy 2.17 việc 2 (Q-AG-31): mã ảnh đã chọn; server đọc `image_flags` theo workspace. */
  imageAssetId: z.string().uuid().nullable().optional(),
  /** Đợt B1: bản nháp do người dùng sửa tay hoặc nhờ AI sửa → nhắc prompt chỉ góp ý nhẹ về giọng văn. */
  userEdited: z.boolean().optional(),
});

const AiEditFlagIssueSchema = z.object({
  ruleId: z.string().max(100).optional(),
  evidence: z.string().max(500).optional(),
  explanation: z.string().max(500).optional(),
  suggestion: z.string().max(500).optional(),
});

const AiEditInputSchema = z
  .object({
    workspace: z.string().max(100),
    mode: z.enum(["selection", "full"]),
    channel: z.enum(CHANNELS),
    segmentId: z.string().max(20).nullable().optional(),
    contentMode: z.enum(["update", "campaign"]).optional(),
    currentText: z.string().min(1).max(MAX_DRAFT_TEXT_LENGTH),
    currentHashtags: z.array(z.string().max(100)).max(60).optional(),
    selection: z.string().max(MAX_SELECTION_LENGTH).optional(),
    selectionStart: z.number().int().min(0).max(MAX_DRAFT_TEXT_LENGTH).optional(),
    selectionEnd: z.number().int().min(0).max(MAX_DRAFT_TEXT_LENGTH).optional(),
    instruction: z.string().max(MAX_EDIT_INSTRUCTION_LENGTH).optional(),
    flagIssues: z.array(AiEditFlagIssueSchema).max(30).optional(),
    facts: FactListSchema,
    source: SourceInfoSchema.optional(),
    topic: z.string().max(1000).optional(),
  })
  .refine((v) => v.mode !== "selection" || Boolean(v.selection && v.selection.trim().length > 0), {
    message: "Thiếu đoạn văn bản đã chọn để sửa.",
  });

const BAD_INPUT: StepError = {
  ok: false,
  retryable: false,
  error: "Dữ liệu gửi lên không hợp lệ. Hãy tải lại trang và làm lại.",
};

/**
 * RAG-SQL: kho tri thức của workspace đọc từ DB (C06), lọc theo workspace của Membership. Bảng rỗng/đọc lỗi thì
 * dùng bộ mẫu, đánh dấu "demo". Cùng câu hỏi → cùng kết quả ở bước 3, 4 và AI sửa bài.
 */
function knowledgeFor(member: Membership, workspace: string, sourceTitle: string): Promise<LoadedKnowledge> {
  return loadKnowledge(createAdminClient, member, { workspaceSlug: workspace, query: sourceTitle });
}

export type GenerateVariantsActionResult =
  | ({
      ok: true;
      matrix: VariantMatrix;
      /** T6: id Variant đã lưu, cùng thứ tự `variants`; `null` nếu lưu DB lỗi. */
      variantIds: string[] | null;
      contentItemId: string | null;
      saveWarning?: string;
      /** MT-P1: metadata phục vụ Báo cáo cách làm bài và thanh tiến độ thật. */
      model: string;
      knowledgeUsed: KnowledgeReference[];
      knowledgeSource: "db" | "demo";
      /** Hồ sơ doanh nghiệp: chân bài đã gắn (để trình duyệt gỡ ra khi kiểm lại). */
      postFooter?: string;
      /** Long 07/12 (#6): chữ ký email đã gắn (để trình duyệt gỡ ra khi kiểm lại). */
      emailSignature?: string;
      timings: StepTiming[];
    } & GenerateVariantsResult)
  | StepError;

const SAVE_WARNING = "Chưa lưu được vào hệ thống. Bạn vẫn xem và sửa được bản nháp trên màn hình.";

/**
 * Bước 3 (C11): dựng ma trận tệp × kênh bằng code (D25) từ bảng tệp người dùng đã xác nhận, rồi viết bài.
 * Hồ sơ thương hiệu và kho tri thức lấy ở server theo workspace, không nhận từ trình duyệt.
 */
export async function generateVariantsAction(input: unknown): Promise<GenerateVariantsActionResult> {
  const timer = startStepTimer("step3");
  const member = await guard((input as { workspace?: unknown } | null)?.workspace);
  if (typeof member === "string") return { ok: false, retryable: false, error: member };
  const parsed = WriteInputSchema.safeParse(input);
  if (!parsed.success) return BAD_INPUT;
  const {
    workspace,
    mode = "update",
    facts,
    segments,
    channels,
    source,
    sourceText,
    expertNote,
    topic,
    userBrief,
    inputMode = "source_text",
    sourceUrls,
    sourceId,
    socialAssetId,
    fbAssetId,
    socialAssetIds,
    fbAssetIds,
    imageDescription,
    imageContext,
    imageUnrelated,
  } = parsed.data;
  const ws = await brandFor(member, workspace);
  if (!ws) return NO_BRAND;
  const brand = ws.brand;
  if (facts.length === 0 && inputMode !== "idea") {
    return { ok: false, retryable: false, error: "Hãy chọn ít nhất một ý chính trước khi viết bài." };
  }
  const publicChannels = channels.filter(
    (c): c is "facebook" | "instagram" | "tiktok" =>
      c === "facebook" || c === "instagram" || c === "tiktok",
  );
  const includeEmail = channels.includes("email");
  const rawMatrix = buildVariantMatrix(segments, publicChannels);
  const matrix: VariantMatrix = includeEmail
    ? rawMatrix
    : { ...rawMatrix, slots: rawMatrix.slots.filter((s) => s.channel !== "email") };
  if (matrix.slots.length === 0) {
    return {
      ok: false,
      retryable: false,
      error: "Chưa có kênh hay nhóm khách nào cần viết. Hãy chọn kênh đăng ở bước trước.",
    };
  }
  const { result: knowledge, source: knowledgeSource } = await knowledgeFor(member, workspace, source.title);
  const cleanImageDescription = sanitizeImageDescription(imageDescription) || undefined;
  const cleanImageContext =
    cleanImageDescription && !imageUnrelated ? normalizeImageContext(imageContext) : [];
  try {
    const result = await generateVariants(
      {
        mode,
        brand,
        source,
        sourceText,
        facts,
        segments,
        expertNote: expertNote?.trim() || undefined,
        topic: sanitizeTopic(topic) || undefined,
        userBrief: sanitizeUserBrief(userBrief) || undefined,
        inputMode,
        sourceUrls,
        ...(cleanImageDescription ? { imageDescription: cleanImageDescription } : {}),
        ...(cleanImageContext.length > 0 ? { imageContext: cleanImageContext } : {}),
        ...(imageUnrelated ? { imageUnrelated: true } : {}),
        matrix,
        knowledge,
      },
      { thinkingLevel: STEP3_THINKING_LEVEL },
      { onUsage: (u) => logUsage("step3", u), budget: timer.budget, onAttempt: timer.onAttempt },
    );
    // Hồ sơ doanh nghiệp: tự gắn chân bài vào cuối bài đăng công khai (sau khi đã kiểm cấu trúc bước 3).
    // Long 07/12 (#6): chữ ký email (Hồ sơ DN) tự gắn vào cuối bản nháp email, như chân bài với bài công khai.
    const variantsWithFooter = withEmailSignature(withPostFooter(result.variants, brand.post_footer), brand.email_signature);
    let saved: { variantIds: string[] | null; contentItemId: string | null; saveWarning?: string };
    try {
      const cleanSocialAssetIds =
        socialAssetIds !== undefined ? dedupePreserveOrder(socialAssetIds) : undefined;
      const cleanFbAssetIds =
        fbAssetIds !== undefined ? dedupePreserveOrder(fbAssetIds) : undefined;
      const r = await saveDraftItem(
        createAdminClient(),
        member,
        {
          sourceId: sourceId ?? null,
          title: source.title,
          ...(cleanSocialAssetIds !== undefined
            ? { socialAssetIds: cleanSocialAssetIds }
            : socialAssetId
              ? { socialAssetId }
              : {}),
          ...(cleanFbAssetIds !== undefined
            ? { fbAssetIds: cleanFbAssetIds }
            : fbAssetId
              ? { fbAssetId }
              : {}),
        },
        variantsWithFooter,
      );
      saved = r;
    } catch (err) {
      console.error("[db] lưu bản nháp lỗi", err instanceof Error ? err.message : err);
      saved = { variantIds: null, contentItemId: null, saveWarning: SAVE_WARNING };
    }
    const knowledgeUsed: KnowledgeReference[] = knowledge.chunks.map((c) => ({
      chunk_id: c.chunk_id,
      doc_title: c.doc_title,
      doc_type: c.doc_type,
      section: c.section,
      role: c.role,
    }));
    return {
      ok: true,
      matrix,
      ...result,
      variants: variantsWithFooter,
      postFooter: brand.post_footer ?? "",
      emailSignature: brand.email_signature ?? "",
      ...saved,
      model: configuredGeminiModel(),
      knowledgeUsed,
      knowledgeSource,
      timings: timer.timings,
    };
  } catch (err) {
    console.error("[gemini] step3 lỗi", err instanceof Error ? err.message : err);
    return { ...toStepError(err), timings: timer.timings };
  }
}

export type ReviewDraftsActionResult =
  | { ok: true; reviews: DraftReview[]; model: string; usedFallback: boolean; saveWarning?: string; timings: StepTiming[] }
  | StepError;

/** Bước 4 (C12): kiểm mọi bản — code trước, Gemini sau, gộp cờ. T7: lưu Check cho các Variant đã lưu ở bước 3. */
export async function reviewDraftsAction(input: unknown): Promise<ReviewDraftsActionResult> {
  const timer = startStepTimer("step4");
  const member = await guard((input as { workspace?: unknown } | null)?.workspace);
  if (typeof member === "string") return { ok: false, retryable: false, error: member };
  const parsed = ReviewInputSchema.safeParse(input);
  if (!parsed.success) return BAD_INPUT;
  const {
    workspace,
    mode = "update",
    facts,
    source,
    sourceText,
    variants,
    variantFlags,
    variantIds,
    imageFlags: clientImageFlags,
    imageAssetId,
    userEdited,
    inputMode = "source_text",
    userBrief,
    imageDescription,
  } = parsed.data;
  const ws = await brandFor(member, workspace);
  if (!ws) return NO_BRAND;
  const brand = ws.brand;
  const cleanImageDescription = sanitizeImageDescription(imageDescription) || undefined;
  const serverImageFlags = imageAssetId
    ? await loadAssetImageFlags(createAdminClient(), member.workspace_id, imageAssetId)
    : null;
  const imageFlags = resolveImageFlagsByRef(
    variants.map((v) => ({ ref: slotRef(v), channel: v.channel })),
    serverImageFlags,
    clientImageFlags,
  );
  try {
    const detailed = await reviewDraftsDetailed(
      {
        drafts: variants.map((v) => ({
          ref: slotRef(v),
          channel: v.channel,
          segment_id: v.segment_id,
          subject: v.subject,
          // Chân bài do doanh nghiệp tự nhập: gỡ ra trước khi kiểm nội dung (số điện thoại, địa chỉ không phải lỗi nội dung).
          // Chữ ký email cũng gỡ ra trước khi kiểm (Long 07/12).
          text: stripPostFooter(v.text, fixedTailFor(v.channel, { postFooter: brand.post_footer, emailSignature: brand.email_signature })),
          // Giữ nguyên toàn bộ chuỗi sẽ đăng (gồm cả chân bài) để các luật quy cách nền tảng cứng đếm đúng độ dài/@tag.
          publishText: v.text,
          // Giấy 2.20 T1: chân bài còn nguyên ở cuối bài thì kiểm link trong chân bài.
          ...(channelHasPostFooter(v.channel) && hasPostFooter(v.text, brand.post_footer)
            ? { postFooter: normalizePostFooter(brand.post_footer) }
            : {}),
          hashtags: v.hashtags,
        })),
        brand,
        mode,
        source,
        sourceText,
        facts,
        chunks: (await knowledgeFor(member, workspace, source.title)).result.chunks,
        variantFlags,
        ...(imageFlags ? { imageFlags } : {}),
        ...(userEdited ? { userEdited: true } : {}),
        ...(cleanImageDescription ? { imageDescription: cleanImageDescription } : {}),
        inputMode,
        userBrief: sanitizeUserBrief(userBrief) || undefined,
      },
      // Bước 4 chưa có quyết định riêng về mức suy nghĩ: dùng như bước 3 (LOW), đo ở T14.
      { thinkingLevel: STEP3_THINKING_LEVEL },
      { onUsage: (u) => logUsage("step4", u), budget: timer.budget, onAttempt: timer.onAttempt },
    );
    // Giấy 2.20 T4: bản Instagram dùng chung video với bản TikTok → cảnh báo nguy cơ còn logo TikTok.
    let reviews = detailed.reviews;
    if (variantIds && variantIds.length === variants.length) {
      const media = await loadDraftMedia(
        createAdminClient(),
        member.workspace_id,
        variants.map((v, i) => ({ variantId: variantIds[i], ref: slotRef(v), channel: v.channel })),
      );
      reviews = addFlagsToReviews(reviews, checkCrossPlatformVideo(media.drafts, media.videoAssetIds));
      // Long 07/12 (#4): bộ nhiều ảnh Instagram trộn tỉ lệ ngang/dọc/vuông.
      reviews = addFlagsToReviews(reviews, checkInstagramCarouselRatios(media.drafts, media.dims));
    }
    let saveWarning: string | undefined;
    if (variantIds && variantIds.length === variants.length) {
      const byRef = new Map(reviews.map((r) => [r.ref, r.flags]));
      try {
        await saveChecks(
          createAdminClient(),
          member,
          variants.map((v, i) => ({ variantId: variantIds[i], flags: byRef.get(slotRef(v)) ?? [] })),
        );
      } catch (err) {
        console.error("[db] lưu cờ lỗi", err instanceof Error ? err.message : err);
        saveWarning = SAVE_WARNING;
      }
    }
    return {
      ok: true,
      reviews,
      model: detailed.model || configuredGeminiModel(),
      usedFallback: Boolean(detailed.usedFallback),
      ...(saveWarning ? { saveWarning } : {}),
      timings: timer.timings,
    };
  } catch (err) {
    console.error("[gemini] step4 lỗi", err instanceof Error ? err.message : err);
    return { ...toStepError(err), timings: timer.timings };
  }
}

export type AiEditDraftActionResult =
  | {
      ok: true;
      mode: "selection";
      replacement: string;
      model: string;
      timings: StepTiming[];
    }
  | {
      ok: true;
      mode: "full";
      text: string;
      hashtags: string[];
      model: string;
      timings: StepTiming[];
    }
  | StepError;

/**
 * Đợt B1: AI hỗ trợ sửa 1 đoạn đã chọn (mode "selection") hoặc viết lại toàn bài (mode "full").
 * Đúng 1 lời gọi Gemini (gemini-3.8-flash), có kiểm đăng nhập + Membership, zod validate và StepTiming.
 */
export async function aiEditDraftAction(input: unknown): Promise<AiEditDraftActionResult> {
  const timer = startStepTimer("edit");
  const member = await guard((input as { workspace?: unknown } | null)?.workspace);
  if (typeof member === "string") return { ok: false, retryable: false, error: member };
  const parsed = AiEditInputSchema.safeParse(input);
  if (!parsed.success) return BAD_INPUT;

  const {
    workspace,
    mode,
    channel,
    segmentId,
    contentMode = "update",
    currentText,
    currentHashtags = [],
    selection,
    instruction,
    flagIssues,
    facts,
    source,
    topic,
  } = parsed.data;

  const ws = await brandFor(member, workspace);
  if (!ws) return NO_BRAND;
  const brand = ws.brand;
  // Chân bài (FB/IG/TikTok) hoặc chữ ký email (Long 07/12): AI không sửa phần này.
  const fixedTail = fixedTailFor(channel, { postFooter: brand.post_footer, emailSignature: brand.email_signature });

  const knowledge = source?.title ? (await knowledgeFor(member, workspace, source.title)).result : undefined;
  try {
    const result = await aiEditDraft(
      {
        mode,
        brand,
        channel,
        segmentId: segmentId ?? null,
        contentMode,
        // Chân bài: AI không sửa phần này; gỡ ra trước, gắn lại sau khi viết lại cả bài.
        currentText: stripPostFooter(currentText, fixedTail),
        currentHashtags,
        selection,
        instruction: sanitizeEditInstruction(instruction) || undefined,
        ...(flagIssues && flagIssues.length > 0 ? { flagIssues } : {}),
        facts,
        source,
        topic: sanitizeTopic(topic) || undefined,
        knowledge,
      },
      { thinkingLevel: STEP3_THINKING_LEVEL },
      { cache: false, onUsage: (u) => logUsage("edit", u), budget: timer.budget, onAttempt: timer.onAttempt },
    );
    if (result.mode === "selection") {
      return {
        ok: true,
        mode: "selection",
        replacement: result.replacement,
        model: configuredGeminiModel(),
        timings: timer.timings,
      };
    }
    return {
      ok: true,
      mode: "full",
      text: appendPostFooter(result.text, fixedTail),
      hashtags: result.hashtags,
      model: configuredGeminiModel(),
      timings: timer.timings,
    };
  } catch (err) {
    console.error("[gemini] edit lỗi", err instanceof Error ? err.message : err);
    return { ...toStepError(err), timings: timer.timings };
  }
}

// ---------------------------------------------------------------------------------------------
// C13 bổ sung: Gửi duyệt thật — lưu nội dung đã sửa, cờ bỏ qua (kiểm D24 ở server), chuyển pending_review.

const SubmitVariantSchema = z.object({
  variantId: z.string().uuid(),
  ref: z.string().max(60).optional(),
  body: z.string().trim().min(1).max(MAX_DRAFT_TEXT_LENGTH),
  hashtags: z.array(z.string().max(100)).max(60),
  subject: z.string().max(500).optional(),
  cta: z.string().max(1000).optional(),
  /** Danh sách assetId theo thứ tự cho FB/IG (tối đa MAX_SOCIAL_IMAGES_HARD). */
  assetIds: z.array(z.string().uuid()).max(MAX_SOCIAL_IMAGES_HARD).optional(),
});

const SubmitDismissedFlagSchema = z.object({
  variantId: z.string().uuid(),
  rule_id: z.string().min(1).max(100),
  evidence: z.string().max(1000),
  explanation: z.string().max(1000),
  reason: z.string().trim().max(500).optional(),
  circumventionAcknowledged: z.boolean().optional(),
  selfResponsibilityAcknowledged: z.boolean().optional(),
});

const SubmitForApprovalInputSchema = z.object({
  workspace: z.string().max(100),
  contentItemId: z.string().uuid(),
  variants: z.array(SubmitVariantSchema).min(1).max(20),
  dismissedFlags: z.array(SubmitDismissedFlagSchema).max(200),
});

export type SubmitForApprovalActionResult =
  | {
      ok: true;
      contentItemId: string;
      status: "pending_review";
      alreadySubmitted?: boolean;
      updatedVariants: number;
      dismissedCount: number;
    }
  | { ok: false; error: string };

/**
 * C13 bổ sung: Gửi duyệt thật cho một bài đã lưu ở bước 3.
 * Chỉ cho phép vai trò `editor` hoặc `admin` trong workspace.
 */
export async function submitForApprovalAction(input: unknown): Promise<SubmitForApprovalActionResult> {
  const member = await guard((input as { workspace?: unknown } | null)?.workspace, ["editor", "admin"]);
  if (typeof member === "string") return { ok: false, error: member };

  const parsed = SubmitForApprovalInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Dữ liệu gửi duyệt không hợp lệ. Hãy kiểm tra lại bản nháp rồi thử lại." };
  }

  const { workspace, contentItemId, variants, dismissedFlags } = parsed.data;
  try {
    const result = await submitDraftForApproval(createAdminClient(), member, {
      contentItemId,
      variants: variants.map((v) => ({
        variantId: v.variantId,
        body: v.body,
        hashtags: v.hashtags,
        subject: v.subject,
        cta: v.cta,
        ...(v.assetIds !== undefined ? { assetIds: dedupePreserveOrder(v.assetIds) } : {}),
      })),
      dismissedFlags,
    });
    revalidatePath(`/${workspace}/duyet`);
    return {
      ok: true,
      contentItemId: result.contentItemId,
      status: result.status,
      ...(result.alreadySubmitted ? { alreadySubmitted: true } : {}),
      updatedVariants: result.updatedVariants,
      dismissedCount: result.dismissedCount,
    };
  } catch (err) {
    if (err instanceof SubmitValidationError) {
      return { ok: false, error: err.message };
    }
    console.error("[db] gửi duyệt lỗi", err instanceof Error ? err.message : err);
    return { ok: false, error: "Chưa gửi duyệt được. Vui lòng thử lại sau." };
  }
}

const UpdateVariantSchema = z.object({
  variantId: z.string().uuid().optional(),
  channel: z.enum(["facebook", "instagram", "tiktok", "email", "message"]),
  body: z.string().trim().min(1).max(MAX_DRAFT_TEXT_LENGTH),
  hashtags: z.array(z.string().max(100)).max(60),
  subject: z.string().max(500).optional(),
  cta: z.string().max(1000).optional(),
  assetIds: z.array(z.string().uuid()).max(MAX_SOCIAL_IMAGES_HARD).optional(),
});

const UpdateAndResubmitInputSchema = z.object({
  workspace: z.string().max(100),
  contentItemId: z.string().uuid(),
  title: z.string().trim().max(500).optional(),
  variants: z.array(UpdateVariantSchema).min(1).max(20),
  dismissedFlags: z.array(SubmitDismissedFlagSchema).max(200),
});

export type UpdateAndResubmitActionResult =
  | {
      ok: true;
      contentItemId: string;
      status: "pending_review";
      updatedVariants: number;
      cancelledScheduleCount: number;
      dismissedCount: number;
    }
  | { ok: false; error: string };

/**
 * Sửa bài từ màn Bản nháp (?edit=itemId) và gửi duyệt lại:
 * - Cập nhật CHÍNH bài đó (không tạo bài mới), tính lại content_hash, ghi approval_events 'edited'.
 * - Nếu bài đang approved/scheduled: hủy lịch hẹn pending và đưa về pending_review.
 * - Cho phép admin, hoặc editor (chỉ bài của chính mình khi còn chờ duyệt — kiểm ở server).
 */
export async function updateAndResubmitAction(
  input: unknown,
): Promise<UpdateAndResubmitActionResult> {
  const member = await guard(
    (input as { workspace?: unknown } | null)?.workspace,
    ["editor", "admin"],
  );
  if (typeof member === "string") return { ok: false, error: member };

  const parsed = UpdateAndResubmitInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Dữ liệu cập nhật bài không hợp lệ. Hãy kiểm tra lại nội dung và thử lại.",
    };
  }

  const { workspace, contentItemId, title, variants, dismissedFlags } = parsed.data;
  try {
    const result = await updateAndResubmitItem(createAdminClient(), member, {
      contentItemId,
      title,
      variants: variants.map((v) => ({
        ...(v.variantId ? { variantId: v.variantId } : {}),
        channel: v.channel,
        body: v.body,
        hashtags: v.hashtags,
        subject: v.subject,
        cta: v.cta,
        ...(v.assetIds !== undefined ? { assetIds: dedupePreserveOrder(v.assetIds) } : {}),
      })),
      dismissedFlags,
    });
    revalidatePath(`/${workspace}/duyet`);
    revalidatePath(`/${workspace}/lich`);
    return {
      ok: true,
      contentItemId: result.contentItemId,
      status: result.status,
      updatedVariants: result.updatedVariants,
      cancelledScheduleCount: result.cancelledScheduleCount,
      dismissedCount: result.dismissedCount,
    };
  } catch (err) {
    if (err instanceof SubmitValidationError) {
      return { ok: false, error: err.message };
    }
    console.error("[db] cập nhật và gửi duyệt lại lỗi", err instanceof Error ? err.message : err);
    return { ok: false, error: "Chưa lưu được bài viết đã sửa. Vui lòng thử lại sau." };
  }
}

// ---------------------------------------------------------------------------------------------
// MT-P3: Lấy signed URL xem trước ảnh 4:5 & đồng bộ cờ ảnh sau bước 4 (không gọi lại Gemini phần chữ).

const AssetIdSchema = z.string().uuid();

export async function getAttachedImagePreviewAction(
  workspace: string,
  assetId: string,
): Promise<{ ok: true; signedUrl: string } | { ok: false; error: string }> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  if (!AssetIdSchema.safeParse(assetId).success) {
    return { ok: false, error: "Mã ảnh không hợp lệ." };
  }
  try {
    const { signedUrl } = await getSignedMediaUrl(member.user_id, assetId, 3600);
    return { ok: true, signedUrl };
  } catch (err) {
    if (err instanceof MediaNotFoundError || err instanceof MediaValidationError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Chưa tải được ảnh xem trước." };
  }
}

const SyncImageChecksInputSchema = z.object({
  workspace: z.string().max(100),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        flags: z.array(ImageCheckFlagSchema).max(100),
      }),
    )
    .max(20),
});

export async function syncImageChecksAction(
  input: unknown,
): Promise<{ ok: true; saved: number } | { ok: false; error: string }> {
  const member = await guard((input as { workspace?: unknown } | null)?.workspace);
  if (typeof member === "string") return { ok: false, error: member };
  const parsed = SyncImageChecksInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Dữ liệu cờ ảnh không hợp lệ." };
  try {
    const saved = await replaceImageChecks(createAdminClient(), member, parsed.data.items);
    return { ok: true, saved };
  } catch (err) {
    console.error("[db] lưu cờ ảnh lỗi", err instanceof Error ? err.message : err);
    return { ok: false, error: "Chưa cập nhật được cảnh báo ảnh vào hệ thống." };
  }
}

const ReanalyzeAttachedImageSchema = z.object({
  workspace: z.string().max(100),
  originalAssetId: z.string().uuid(),
  hasIdentifiablePeople: z.boolean(),
});

/**
 * Chạy lại riêng bước AI đọc ảnh khi người dùng đổi tick "Ảnh có người nhận diện được"
 * sau khi ảnh đã tải lên và cắt xong (không bắt tải lên hay cắt lại).
 */
export async function reanalyzeAttachedImageAction(
  input: unknown,
): Promise<
  | {
      ok: true;
      flags: z.infer<typeof ImageCheckFlagSchema>[];
      warning: string | null;
      description: string | null;
    }
  | { ok: false; error: string }
> {
  const member = await guard(
    (input as { workspace?: unknown } | null)?.workspace,
    ["editor", "admin"],
  );
  if (typeof member === "string") return { ok: false, error: member };
  const parsed = ReanalyzeAttachedImageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Thông tin ảnh cần đọc lại không hợp lệ." };

  const { originalAssetId, hasIdentifiablePeople } = parsed.data;
  const db = createAdminClient();
  const { data: original, error: originalError } = await db
    .from("assets")
    .select("id,storage_path,kind,thumbnail_asset_id")
    .eq("workspace_id", member.workspace_id)
    .eq("id", originalAssetId)
    .maybeSingle();
  if (
    originalError ||
    !original ||
    (original.kind !== "original" && original.kind !== "video") ||
    !String(original.storage_path).startsWith(`${member.workspace_id}/`)
  ) {
    return { ok: false, error: "Không tìm thấy ảnh hoặc video gốc của thương hiệu." };
  }

  const thumbnailAssetId =
    original.kind === "video" && typeof original.thumbnail_asset_id === "string" && original.thumbnail_asset_id.trim()
      ? original.thumbnail_asset_id.trim()
      : null;

  // Cập nhật cờ has_identifiable_people cho ảnh/video gốc và các bản dẫn xuất (hoặc ảnh bìa video).
  const { error: updateOrigError } = await db
    .from("assets")
    .update({ has_identifiable_people: hasIdentifiablePeople })
    .eq("workspace_id", member.workspace_id)
    .eq("id", originalAssetId);
  if (updateOrigError) {
    return { ok: false, error: "Chưa cập nhật được thiết lập tệp trong kho." };
  }
  await db
    .from("assets")
    .update({ has_identifiable_people: hasIdentifiablePeople })
    .eq("workspace_id", member.workspace_id)
    .eq("original_asset_id", originalAssetId);
  if (thumbnailAssetId) {
    await db
      .from("assets")
      .update({ has_identifiable_people: hasIdentifiablePeople })
      .eq("workspace_id", member.workspace_id)
      .eq("id", thumbnailAssetId);
  }

  if (hasIdentifiablePeople && !isGeminiPaidKey()) {
    console.info(
      "[image] Bỏ qua AI đọc ảnh (reanalyzeAttachedImageAction): tệp được đánh dấu có người nhưng GEMINI_PAID_KEY chưa bật.",
      { workspaceId: member.workspace_id, originalAssetId },
    );
    return {
      ok: true,
      flags: [],
      warning: PAID_KEY_IMAGE_WARNING,
      description: null,
    };
  }

  let targetPath = String(original.storage_path);
  if (original.kind === "video") {
    if (!thumbnailAssetId) {
      return {
        ok: true,
        flags: [],
        warning: "Video chưa có ảnh bìa để AI kiểm tra; cần người xem kỹ trước khi đăng.",
        description: null,
      };
    }
    const { data: thumb, error: thumbErr } = await db
      .from("assets")
      .select("id,storage_path")
      .eq("workspace_id", member.workspace_id)
      .eq("id", thumbnailAssetId)
      .maybeSingle();
    if (thumbErr || !thumb || !String(thumb.storage_path).startsWith(`${member.workspace_id}/`)) {
      return {
        ok: true,
        flags: [],
        warning: "Không tìm thấy ảnh bìa video để AI kiểm tra; cần người xem kỹ trước khi đăng.",
        description: null,
      };
    }
    targetPath = String(thumb.storage_path);
  }

  const { data: file, error: downloadError } = await db.storage
    .from(MEDIA_BUCKET)
    .download(targetPath);
  if (downloadError || !file || file.size > MAX_ORIGINAL_BYTES) {
    return { ok: false, error: "Không đọc được ảnh gốc trong kho riêng." };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_ORIGINAL_BYTES) {
    return { ok: false, error: "Ảnh gốc quá lớn hoặc rỗng." };
  }

  try {
    const prepared = await sharp(bytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1080, withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 78 })
      .toBuffer();
    const analysis = await analyzeImage({
      image: prepared,
      mimeType: "image/jpeg",
      channel: "instagram",
    });
    return {
      ok: true,
      flags: analysis.flags.map((f) => ({ ...f, detected_by: "image" as const })),
      warning: null,
      description: analysis.description?.trim() || null,
    };
  } catch {
    return {
      ok: true,
      flags: [],
      warning: "Chưa kiểm được nội dung ảnh; cần người kiểm lại trước khi đăng.",
      description: null,
    };
  }
}
