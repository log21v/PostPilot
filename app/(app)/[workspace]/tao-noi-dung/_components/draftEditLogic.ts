// Logic thuần cho chỉnh sửa caption từng bản nháp và chạy lại các kiểm tra xác định phía client (không gọi Gemini).
import { checkContent } from "@/lib/checks/content";
import { checkBulletLists, checkSocialLayout } from "@/lib/checks/layout";
import { checkFooterLinks } from "@/lib/checks/linkCaption";
import { checkConversationalOpening } from "@/lib/checks/opening";
import { checkChannelHashtags, checkInstagramCaption, checkTikTokCaption } from "@/lib/checks/platform";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import { checkShoutingStyle } from "@/lib/checks/shoutingStyle";
import { groupFlagsBySentence, locateFlagSentence } from "@/lib/checks/sentence";
import type { CheckFlag } from "@/lib/checks/types";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import { channelHasPostFooter, fixedTailFor, hasPostFooter, normalizePostFooter, stripPostFooter } from "@/lib/pipeline/postFooter";
import { locateFlags } from "./flagHighlightLogic";

/** Bản chỉnh sửa tay theo ref bản nháp (ví dụ "facebook:public", "email:S1"). */
export type DraftEditsMap = Readonly<Record<string, string>>;

const CLIENT_RECHECK_RULE_IDS = new Set<string>([
  "IG_CAPTION_LENGTH",
  "IG_HASHTAG_COUNT",
  "IG_HASHTAG_MIN",
  "FB_HASHTAG_COUNT",
  "IG_MENTION_COUNT",
  "TIKTOK_CAPTION_LENGTH",
  "VOICE_CONVERSATIONAL_OPENING",
  "LAYOUT_LONG_PARAGRAPH",
  "LAYOUT_SOURCE_LINE",
  "CNT-SELF-HARM",
  "CNT-01",
  "CNT-03",
  "CNT-06",
  "CNT-07",
  "CNT-08",
  "CNT-GIBBERISH",
  // Giấy 2.20 T1, T3: kiểm lại ngay khi sửa tay.
  "FOOTER_LINK",
  "SOCIAL_SHOUTING_CAPS",
  "SOCIAL_EXCLAIM_RUN",
  "LAYOUT_BULLET_LIST",
]);

const HASHTAG_ONLY_LINE_RE = /^(?:#[\p{L}\p{N}_]+(?:\s+|$))+$/u;

export function draftRefOf(draft: Pick<VariantDraft, "channel" | "segment_id">): string {
  return `${draft.channel}:${draft.segment_id ?? "public"}`;
}

/** Gộp nội dung chính và dòng hashtag thành chuỗi đầy đủ để người dùng sửa trong 1 textarea. */
export function formatDraftForEditing(draft: Pick<VariantDraft, "text" | "hashtags">): string {
  const body = draft.text.replace(/\r\n?/g, "\n").trimEnd();
  if (draft.hashtags.length === 0) return body;
  const tagLine = draft.hashtags.join(" ").trim();
  if (!tagLine) return body;
  if (body.includes(tagLine)) return body;
  return body ? `${body}\n\n${tagLine}` : tagLine;
}

/**
 * Tách nội dung đã sửa tay thành `text` và `hashtags` (giữ nguyên định dạng xuống dòng).
 * Nếu dòng cuối chỉ chứa hashtag thì tách vào `hashtags` để hiển thị nhất quán và tránh lặp.
 */
export function parseEditedDraftContent(raw: string): { text: string; hashtags: string[] } {
  const normalized = raw.replace(/\r\n?/g, "\n").trimEnd();
  if (!normalized.trim()) {
    return { text: "", hashtags: [] };
  }

  const lines = normalized.split("\n");
  let lastNonEmpty = lines.length - 1;
  while (lastNonEmpty >= 0 && !lines[lastNonEmpty].trim()) {
    lastNonEmpty -= 1;
  }

  if (lastNonEmpty > 0 && HASHTAG_ONLY_LINE_RE.test(lines[lastNonEmpty].trim())) {
    const hashtags = lines[lastNonEmpty]
      .trim()
      .split(/\s+/)
      .filter((t) => t.startsWith("#"));
    const body = lines.slice(0, lastNonEmpty).join("\n").trimEnd();
    return { text: body, hashtags };
  }

  return { text: normalized, hashtags: [] };
}

/** Kiểm tra bản nháp có khác bản AI gốc hay không. */
export function isDraftManuallyEdited(
  original: Pick<VariantDraft, "channel" | "segment_id" | "text" | "hashtags">,
  edits: DraftEditsMap,
): boolean {
  const ref = draftRefOf(original);
  if (!(ref in edits)) return false;
  return edits[ref].replace(/\r\n?/g, "\n").trimEnd() !== formatDraftForEditing(original);
}

/** Cập nhật map bản sửa tay: nếu giống hệt bản gốc AI thì tự xóa khỏi map (không đánh dấu Đã sửa tay). */
export function setDraftEdit(
  edits: DraftEditsMap,
  original: Pick<VariantDraft, "channel" | "segment_id" | "text" | "hashtags">,
  nextRaw: string,
): Record<string, string> {
  const ref = draftRefOf(original);
  const normalized = nextRaw.replace(/\r\n?/g, "\n");
  const next = { ...edits };
  if (normalized.trimEnd() === formatDraftForEditing(original)) {
    delete next[ref];
  } else {
    next[ref] = normalized;
  }
  return next;
}

/** Hoàn tác một bản nháp về đúng bản AI gốc. */
export function revertDraftEdit(edits: DraftEditsMap, ref: string): Record<string, string> {
  if (!(ref in edits)) return { ...edits };
  const next = { ...edits };
  delete next[ref];
  return next;
}

/** Áp các bản sửa tay lên danh sách bản nháp gốc (dùng để hiển thị, kiểm tra lại, và Gửi duyệt). */
export function applyDraftEdits(
  originals: readonly VariantDraft[],
  edits: DraftEditsMap,
): VariantDraft[] {
  return originals.map((draft) => {
    if (!isDraftManuallyEdited(draft, edits)) return draft;
    const raw = edits[draftRefOf(draft)];
    const parsed = parseEditedDraftContent(raw);
    return {
      ...draft,
      text: parsed.text || raw.trim(),
      hashtags: parsed.hashtags,
    };
  });
}

const TEXT_EXCERPT_RULE_IDS = new Set<string>([
  "AI_UNSUPPORTED_CLAIM",
  "AI_OVERGENERALIZATION",
  "AI_SELF_HARM",
  "AI_SENSITIVE_TOPIC",
  "AI_BANNED_TERM",
  "AI_SOURCE_INCONSISTENCY",
  "WS_PROHIBITED_TERM",
  "NUMBER_NOT_IN_SOURCES",
  "REACH_SENSITIVE_WORDING",
  "POL_PERSONAL_ATTRIBUTE",
  "POL_CIRCUMVENTION",
  "POL_ENGAGEMENT_BAIT",
  "POL_FAKE_SCARCITY",
  "POL_OFFPLATFORM_REDIRECT",
  "POL_OTHER_PLATFORM_MENTION",
  "IG_LINK_IN_CAPTION",
  "POST_LINK",
  "EMAIL_SPAM_TRIGGER",
]);

function isFlagLocatedInText(text: string, flag: CheckFlag): boolean {
  if (locateFlagSentence(text, flag).sentence !== null) return true;
  return locateFlags(text, [flag]).items[0]?.ranges.length > 0;
}

function isPureClientRecheckFlag(flag: CheckFlag): boolean {
  if (flag.merged_sources && flag.merged_sources.length > 0) {
    return flag.merged_sources.every((s) => CLIENT_RECHECK_RULE_IDS.has(s.rule_id));
  }
  return CLIENT_RECHECK_RULE_IDS.has(flag.rule_id);
}

/**
 * Chạy lại các kiểm tra xác định phía client (độ dài/hashtag IG, luật mở đầu kiểu trò chuyện, luật nội dung CNT)
 * cho 1 bản nháp đã sửa tay, không gọi lại Gemini.
 * - Tự đóng các thẻ bảo lưu mà evidence đã biến mất khỏi bản hiện tại.
 * - Gom lại các cảnh báo cùng câu bằng `groupFlagsBySentence`.
 */
export function recheckEditedDraftClient(
  draft: VariantDraft,
  baseReview?: DraftReview,
  previousCombinedText?: string,
  /** Hồ sơ doanh nghiệp: chân bài tự gắn cuối bài; gỡ ra trước khi kiểm nội dung (hotline, địa chỉ không phải lỗi). */
  postFooter?: string,
  /** Long 07/12 (#6): chữ ký email tự gắn cuối bản email; gỡ ra trước khi kiểm như chân bài. */
  emailSignature?: string,
): DraftReview {
  const ref = draftRefOf(draft);
  const combined = [draft.subject, draft.text, draft.hashtags.join(" ")].filter(Boolean).join("\n");
  // Độ dài caption Instagram/TikTok tính cả chân bài (đó là độ dài thật khi đăng).
  const captionWithTags = [draft.text, draft.hashtags.join(" ")].filter(Boolean).join("\n");
  const bodyText = stripPostFooter(draft.text, fixedTailFor(draft.channel, { postFooter, emailSignature }));
  const bodyCombined = [draft.subject, bodyText, draft.hashtags.join(" ")].filter(Boolean).join("\n");

  const freshFlags: CheckFlag[] = [
    ...checkConversationalOpening(draft.channel, bodyText),
    ...checkSocialLayout(draft.channel, bodyText),
    ...(draft.channel === "instagram"
      ? checkInstagramCaption(captionWithTags).map((f) => ({ ...f, detected_by: "code" as const }))
      : []),
    ...(draft.channel === "tiktok" ? checkTikTokCaption(captionWithTags) : []),
    ...(draft.channel === "facebook" || draft.channel === "instagram"
      ? checkChannelHashtags(draft.channel, captionWithTags)
      : []),
    ...checkContent(bodyCombined).map((f) => ({ ...f, detected_by: "code" as const })),
    ...checkShoutingStyle(draft.channel, bodyText),
    ...checkBulletLists(draft.channel, bodyText),
    ...(channelHasPostFooter(draft.channel) && hasPostFooter(draft.text, postFooter)
      ? checkFooterLinks(draft.channel, normalizePostFooter(postFooter))
      : []),
  ];

  const preserved = (baseReview?.flags ?? []).filter((f) => {
    if (isPureClientRecheckFlag(f)) return false;
    // Nếu evidence từng định vị được ở bản trước (hoặc thuộc nhóm cờ bám đoạn văn) mà nay biến mất → tự đóng.
    const wasTextBased =
      (previousCombinedText ? isFlagLocatedInText(previousCombinedText, f) : false) ||
      TEXT_EXCERPT_RULE_IDS.has(f.rule_id) ||
      Boolean(f.merged_sources?.some((s) => TEXT_EXCERPT_RULE_IDS.has(s.rule_id)));
    if (wasTextBased && f.evidence.trim() && !isFlagLocatedInText(combined, f)) {
      return false;
    }
    return true;
  });

  const flags = groupFlagsBySentence(combined, [...preserved, ...freshFlags]);

  return {
    ref,
    flags,
    blocking: flags.some((f) => f.severity === "block"),
    needs_review: flags.some((f) => f.severity === "review"),
  };
}

/** Áp kết quả kiểm tra lại phía client cho các bản đã sửa tay; bản chưa sửa giữ nguyên kết quả bước 4. */
export function applyClientRechecks(
  effectiveDrafts: readonly VariantDraft[],
  originals: readonly VariantDraft[],
  edits: DraftEditsMap,
  baseReviews: readonly DraftReview[] | null,
  postFooter?: string,
  emailSignature?: string,
): DraftReview[] | null {
  if (!baseReviews) return null;
  const originalByRef = new Map(originals.map((d) => [draftRefOf(d), d]));
  const reviewByRef = new Map(baseReviews.map((r) => [r.ref, r]));

  return effectiveDrafts.map((draft) => {
    const ref = draftRefOf(draft);
    const original = originalByRef.get(ref);
    const base = reviewByRef.get(ref);
    if (!original || !isDraftManuallyEdited(original, edits)) {
      return (
        base ?? {
          ref,
          flags: [],
          blocking: false,
          needs_review: false,
        }
      );
    }
    const prevCombined = [original.subject, original.text, original.hashtags.join(" ")].filter(Boolean).join("\n");
    return recheckEditedDraftClient(draft, base, prevCombined, postFooter, emailSignature);
  });
}

/** Lịch sử các phiên bản viết lại của 1 bản nháp phía client (để chuyển qua lại "Bản 2/4" với nút ‹ ›). */
export interface DraftVersionHistory {
  versions: readonly string[];
  index: number;
}

export function createVersionHistory(initialText: string): DraftVersionHistory {
  return {
    versions: [initialText.replace(/\r\n?/g, "\n")],
    index: 0,
  };
}

export function pushDraftVersion(history: DraftVersionHistory, nextText: string): DraftVersionHistory {
  const normalized = nextText.replace(/\r\n?/g, "\n");
  const current = history.versions[history.index];
  if (current !== undefined && current.trimEnd() === normalized.trimEnd()) {
    return history;
  }
  const versions = [...history.versions, normalized];
  return {
    versions,
    index: versions.length - 1,
  };
}

export function stepDraftVersion(history: DraftVersionHistory, delta: -1 | 1): DraftVersionHistory {
  if (history.versions.length <= 1) return history;
  const nextIndex = Math.max(0, Math.min(history.versions.length - 1, history.index + delta));
  if (nextIndex === history.index) return history;
  return {
    versions: history.versions,
    index: nextIndex,
  };
}
