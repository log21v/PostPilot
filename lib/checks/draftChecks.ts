// Người giữ: Thùy (C12). Lớp kiểm bằng CODE cho bản nháp bước 3 (chạy trước Gemini bước 4, D22/D24).
// Thuần code, không gọi Gemini, không cần DB. Dùng lại luật TC-2 (checkContent, checkInstagramCaption), không sửa chúng.
import type { BrandProfileDraft } from "@/lib/pipeline/brand";
import type { InputMode } from "@/lib/pipeline/extractFacts";
import type { SourceInfo, VariantFlag, VariantFlagCode } from "@/lib/pipeline/generateVariants";
import { formatDateVi } from "@/lib/pipeline/generateVariants";
import { checkAiTone, checkEmoji } from "@/lib/pipeline/humanizerVi";
import { findUnknownNumbers } from "@/lib/pipeline/numbers";
import type { Channel } from "@/lib/pipeline/variantMatrix";
import { checkBrandHashtagMissing, checkBrandPronoun } from "./brandChecks";
import { checkContent } from "./content";
import { checkBulletLists, checkSocialLayout } from "./layout";
import { checkFooterLinks } from "./linkCaption";
import { checkConversationalOpening } from "./opening";
import { checkChannelHashtags, checkInstagramCaption, checkTikTokCaption } from "./platform";
import { checkChannelPolicies } from "./policyChecks";
import { checkShoutingStyle } from "./shoutingStyle";
import { findTerms, isEmojiOnly } from "./text";
import type { CheckFlag } from "./types";

/** Một bản cần kiểm. `ref` dạng "facebook:public", "email:S1" (khớp slotRef). */
export interface DraftToCheck {
  ref: string;
  channel: Channel;
  segment_id: string | null;
  subject?: string;
  text: string;
  hashtags: string[];
  /**
   * Toàn bộ nội dung sẽ đăng (gồm cả chân bài nếu có) dùng cho các luật quy cách nền tảng
   * (IG_CAPTION_LENGTH, IG_MENTION_COUNT, TIKTOK_CAPTION_LENGTH, hashtag...).
   * Nếu không truyền sẽ dùng `text`.
   */
  publishText?: string;
  /** Giấy 2.20 T1: chân bài còn nguyên ở cuối bài (đã gỡ khỏi `text`), để kiểm link trong chân bài. */
  postFooter?: string;
}

export interface DraftCheckContext {
  brand: BrandProfileDraft;
  mode: "update" | "campaign";
  source?: SourceInfo;
  /** Tập số được phép (dữ kiện, đoạn bằng chứng như brief, văn bản nguồn, ngày công bố). */
  allowedNumbers: ReadonlySet<string>;
  /** Chế độ đầu vào: "idea" không bắt buộc ngày công bố nguồn, nhưng vẫn chặn NUMBER_NOT_IN_SOURCES. */
  inputMode?: InputMode;
}

/** Toàn bộ chữ người đọc thấy: tiêu đề, nội dung, hashtag. */
export function fullText(d: DraftToCheck): string {
  return [d.subject ?? "", d.text, d.hashtags.join(" ")].filter(Boolean).join("\n");
}

/** Bằng chứng của cờ từ (TC-2) có dạng "\"a\", \"b\"" → ["a", "b"]. */
function termsOf(flag: CheckFlag): string[] {
  return [...flag.evidence.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

function countWords(text: string): number {
  return text
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/**
 * Kiểm bằng code một bản nháp:
 * - từ cấm thương hiệu: MỖI từ một cờ, block, overridable=true, bỏ qua phải ghi lý do (D34, D24; F-B2-01 "không gộp");
 * - luật nội dung TC-2 còn lại (claim, nhạy cảm, PII…); bỏ cờ CNT-07 trùng đúng từ đã bị chặn ở trên;
 * - quy cách Instagram (TC-2);
 * - mọi con số phải có trong dữ kiện/brief/nguồn (TC-GEN-04, F-B2-06, F-B2-07): block, bỏ qua được có ghi nhận (D58);
 * - chế độ Cập nhật: email/tin nhắn thiếu ngày công bố → info (quy tắc thương hiệu, A5 dòng 6);
 * - giọng văn: số chữ theo hồ sơ (F-B2-14) → review; bài có emoji → review (Long 06/12: bỏ emoji); dấu hiệu "giọng AI" → info (humanizer).
 */
export function codeChecks(draft: DraftToCheck, ctx: DraftCheckContext): CheckFlag[] {
  const text = fullText(draft);
  const flags: CheckFlag[] = [];

  const banned = findTerms(text, ctx.brand.banned_terms, {
    matchDiacriticInsensitive: true,
    matchJoined: true,
  });
  for (const term of banned) {
    flags.push({
      rule_id: "WS_PROHIBITED_TERM",
      category: "content",
      // D34: block, bỏ qua được kèm lý do. T17 (D40): từ cấm chỉ là emoji → Cần người duyệt.
      severity: isEmojiOnly(term) ? "review" : "block",
      evidence: `"${term}"`,
      explanation: "Có từ/cụm mà thương hiệu đã cấm dùng. Người duyệt chỉ được bỏ qua kèm lý do (lưu nhật ký).",
      suggestion: "Bỏ hoặc thay bằng cách diễn đạt khác theo brand guide.",
      overridable: true,
      detected_by: "code",
    });
  }
  const bannedFolded = new Set(banned.map((t) => t.toLowerCase()));
  const ignoreNames = [ctx.brand.name, ctx.source?.publisher ?? ""].filter(Boolean);
  for (const f of checkContent(text, { ignoreNames })) {
    if (f.rule_id === "CNT-07") {
      const rest = termsOf(f).filter((t) => !bannedFolded.has(t.toLowerCase()));
      if (rest.length === 0) continue;
      flags.push({ ...f, evidence: rest.map((t) => `"${t}"`).join(", "), detected_by: "code" });
      continue;
    }
    flags.push({ ...f, detected_by: "code" });
  }

  // Luật quy cách nền tảng (độ dài caption, @tag, hashtag) tính trên toàn bộ chuỗi sẽ đăng gồm cả chân bài.
  const publishCaptionWithTags = [draft.publishText ?? draft.text, draft.hashtags.join(" ")]
    .filter(Boolean)
    .join("\n");
  if (draft.channel === "instagram") {
    for (const f of checkInstagramCaption(publishCaptionWithTags)) {
      flags.push({ ...f, detected_by: "code" });
    }
  }
  if (draft.channel === "tiktok") {
    flags.push(...checkTikTokCaption(publishCaptionWithTags));
  }
  if (draft.channel === "facebook" || draft.channel === "instagram") {
    flags.push(...checkChannelHashtags(draft.channel, publishCaptionWithTags, ctx.brand.hashtags));
  }
  if (draft.channel === "facebook" || draft.channel === "instagram" || draft.channel === "tiktok") {
    flags.push(...checkBrandHashtagMissing(draft.channel, publishCaptionWithTags, ctx.brand));
  }

  // Luật chính sách đa kênh (chung, Facebook/Instagram, Email; tin nhắn chỉ chạy luật chung).
  flags.push(...checkChannelPolicies(draft));
  // Giấy 2.20 T1, T3: link trong chân bài (Nên xem lại); câu viết HOA, dãy "!!!" (Thông tin).
  flags.push(...checkFooterLinks(draft.channel, draft.postFooter));
  flags.push(...checkShoutingStyle(draft.channel, draft.text));
  // Long 07/12 (#2): hạn chế gạch đầu dòng.
  flags.push(...checkBulletLists(draft.channel, draft.text));

  const unknown = findUnknownNumbers(text, ctx.allowedNumbers);
  if (unknown.length) {
    flags.push({
      rule_id: "NUMBER_NOT_IN_SOURCES",
      category: "grounding",
      severity: "block",
      evidence: unknown.join(", "),
      explanation: "Có con số (mức ưu đãi, ngày, số liệu) không có trong dữ kiện hay brief đang hiệu lực.",
      suggestion: "Dùng đúng số trong nguồn, hoặc bỏ con số.",
      overridable: true,
      detected_by: "code",
    });
  }

  if (ctx.inputMode !== "idea" && ctx.mode === "update" && draft.segment_id && ctx.source?.published_date) {
    const date = formatDateVi(ctx.source.published_date);
    if (!text.includes(date)) {
      flags.push({
        rule_id: "BRAND_SOURCE_DATE",
        category: "voice",
        severity: "info",
        evidence: "Không có ngày công bố",
        explanation: "Quy tắc thương hiệu: khi nói về cập nhật nền tảng, ghi ngày công bố.",
        suggestion: `Thêm "${date}".`,
        overridable: true,
        detected_by: "code",
      });
    }
  }

  if (draft.channel === "facebook" || draft.channel === "instagram") {
    flags.push(...checkConversationalOpening(draft.channel, draft.text));
    flags.push(...checkSocialLayout(draft.channel, draft.text));
    const limit = ctx.brand.word_limits?.[draft.channel];
    const words = countWords(draft.text);
    if (limit && ((limit.min !== undefined && words < limit.min) || (limit.max !== undefined && words > limit.max))) {
      flags.push({
        rule_id: "VOICE_LENGTH",
        category: "voice",
        severity: "review",
        evidence: `${words} chữ`,
        explanation: `Giọng văn ${ctx.brand.name}: ${draft.channel} nên ${limit.min ?? 0}–${limit.max ?? "∞"} chữ (quy tắc thương hiệu, không phải luật Meta).`,
        suggestion: "Chỉnh độ dài theo hồ sơ thương hiệu.",
        overridable: true,
        detected_by: "code",
      });
    }
  }
  // Long 06/12/2026: bỏ emoji khỏi bài; humanizer tiếng Việt: dấu hiệu "giọng AI" (mức Thông tin).
  const readerText = [draft.subject ?? "", draft.text].filter(Boolean).join("\n");
  flags.push(...checkBrandPronoun(readerText, ctx.brand));
  flags.push(...checkEmoji(readerText));
  flags.push(...checkAiTone(readerText));

  return flags;
}

/** Cờ cấu trúc của bước 3 (verifyVariants) → cờ có mức (D22 lớp 4, 5; RAG-TEST-09; TC-GEN-03). */
// D58 (Long chốt 04/12): các luật Chặn dưới đây bỏ qua được (overridable: true), mức giữ nguyên; chỉ HARD_PLATFORM_SPEC_RULE_IDS không bỏ qua được.
const VARIANT_FLAG_POLICY: Record<VariantFlagCode, Pick<CheckFlag, "rule_id" | "category" | "severity" | "overridable">> = {
  unexpected_variant: { rule_id: "VAR_NOT_IN_MATRIX", category: "structure", severity: "block", overridable: true },
  duplicate_variant: { rule_id: "VAR_DUPLICATE", category: "structure", severity: "info", overridable: true },
  missing_variant: { rule_id: "VAR_MISSING", category: "structure", severity: "info", overridable: true },
  unknown_fact_id: { rule_id: "RAG_UNKNOWN_FACT_ID", category: "grounding", severity: "block", overridable: true },
  unknown_chunk_id: { rule_id: "RAG_UNKNOWN_CHUNK_ID", category: "grounding", severity: "block", overridable: true },
  voice_example_as_evidence: { rule_id: "RAG_SAMPLE_AS_EVIDENCE", category: "grounding", severity: "block", overridable: true },
  evidence_missing: { rule_id: "RAG_EVIDENCE_MISSING", category: "grounding", severity: "review", overridable: true },
  placeholder_missing: { rule_id: "VAR_PLACEHOLDER", category: "structure", severity: "block", overridable: true },
  missing_source_date: { rule_id: "SOURCE_DATE_MISSING", category: "grounding", severity: "block", overridable: true },
  number_not_in_sources: { rule_id: "NUMBER_NOT_IN_SOURCES", category: "grounding", severity: "block", overridable: true },
  // T18 (D41): mã S1… chắc chắn là lộ phân loại nội bộ → Chặn; tên tệp có thể trùng cách nói tự nhiên → Cần người duyệt.
  segment_code_in_text: { rule_id: "SEGMENT_CODE_IN_TEXT", category: "structure", severity: "block", overridable: true },
  segment_name_in_text: { rule_id: "SEGMENT_NAME_IN_TEXT", category: "structure", severity: "review", overridable: true },
};

export function variantFlagToCheck(f: VariantFlag): CheckFlag {
  return {
    ...VARIANT_FLAG_POLICY[f.code],
    evidence: f.variant_ref,
    explanation: f.message,
    suggestion:
      f.code === "unexpected_variant"
        ? "Tệp này không nhận bản gửi riêng (Chưa rõ/Không áp dụng); xóa bản hoặc đổi trạng thái tệp."
        : f.code === "segment_code_in_text" || f.code === "segment_name_in_text"
          ? "Bỏ mã/tên tệp khách khỏi bài; nói thẳng điều áp dụng cho người đọc."
        : "Sửa bản nháp rồi chạy kiểm tra lại.",
    detected_by: "code",
  };
}
