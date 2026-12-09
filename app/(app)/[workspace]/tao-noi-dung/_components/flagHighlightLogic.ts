// Logic thuần cho A3 & A4: sắp xếp cờ theo mức độ, tiêu đề lời thường, tìm vị trí trích dẫn trong bài (có dấu) và chia đoạn highlight.
import type { CheckFlag, CheckSeverity } from "@/lib/checks/types";

export const SEVERITY_ORDER: readonly CheckSeverity[] = ["block", "review", "info"];

export const SEVERITY_LABELS: Record<CheckSeverity, string> = {
  block: "Phải sửa",
  review: "Nên xem lại",
  info: "Thông tin",
};

const RULE_TITLES: Readonly<Record<string, string>> = {
  AI_UNSUPPORTED_CLAIM: "Thông tin không có trong nguồn",
  AI_NEEDS_VERIFICATION: "Cần kiểm chứng",
  AI_OVERGENERALIZATION: "Số liệu bị khái quát hóa",
  AI_SOURCE_INCONSISTENCY: "Nguồn tự mâu thuẫn",
  AI_BANNED_TERM: "Từ thương hiệu không dùng",
  WS_PROHIBITED_TERM: "Từ thương hiệu không dùng",
  AI_SELF_HARM: "Nội dung về tự tử hoặc tự hại",
  AI_SENSITIVE_TOPIC: "Chủ đề nhạy cảm",
  AI_MISSING_INFO: "Thiếu điều kiện hoặc thông tin",
  AI_PLATFORM_SPEC: "Chưa đúng quy cách nền tảng",
  "CNT-SELF-HARM": "Nội dung về tự tử hoặc tự hại",
  "CNT-01": "Từ ngữ nhạy cảm",
  "CNT-03": "Có thông tin cá nhân",
  "CNT-06": "Dấu hiệu lừa đảo hoặc link rút gọn",
  "CNT-07": "Lời hứa tuyệt đối",
  "CNT-08": "Nhóm hàng bị hạn chế",
  "CNT-GIBBERISH": "Có chuỗi ký tự vô nghĩa",
  NUMBER_NOT_IN_SOURCES: "Con số không có trong nguồn",
  BRAND_SOURCE_DATE: "Thiếu ngày công bố",
  SOURCE_DATE_MISSING: "Thiếu nguồn hoặc ngày",
  VOICE_LENGTH: "Độ dài chưa hợp giọng thương hiệu",
  VOICE_EMOJI: "Emoji ngoài nhóm cho phép",
  VOICE_CONVERSATIONAL_OPENING: "Mở đầu giống trò chuyện",
  LAYOUT_LONG_PARAGRAPH: "Đoạn quá dài, nên chia nhỏ",
  LAYOUT_SOURCE_LINE: "Nên để nguồn ở dòng riêng",
  POL_PERSONAL_ATTRIBUTE: "Gọi thẳng tình trạng cá nhân người xem",
  POL_CIRCUMVENTION: "Có dấu hiệu chèn ký tự né kiểm duyệt",
  POL_ENGAGEMENT_BAIT: "Lời kêu gọi câu tương tác",
  POL_FAKE_SCARCITY: "Tạo khan hiếm quá đà hoặc so sánh đối thủ",
  POL_OFFPLATFORM_REDIRECT: "Kéo người xem sang nền tảng khác",
  POL_OTHER_PLATFORM_MENTION: "Nhắc tên nền tảng khác trong thân bài",
  IG_LINK_IN_CAPTION: "Có đường dẫn trong caption Instagram",
  FOOTER_LINK: "Chân bài có đường dẫn",
  POST_LINK: "Bài có đường dẫn",
  LAYOUT_BULLET_LIST: "Nên hạn chế gạch đầu dòng",
  SOCIAL_SHOUTING_CAPS: "Câu viết HOA toàn bộ",
  SOCIAL_EXCLAIM_RUN: "Nhiều dấu chấm than liên tiếp",
  IG_CROSSPOST_VIDEO: "Video dùng chung với TikTok",
  IG_CAROUSEL_MIXED_RATIO: "Bộ ảnh Instagram lẫn tỉ lệ",
  REACH_SENSITIVE_WORDING: "Nên viết uyển ngữ",
  SENSITIVE_CONTEXT_FRAMING: "Nên đóng khung ngữ cảnh hỗ trợ",
  EMAIL_SUBJECT_CAPS: "Tiêu đề email viết hoa toàn bộ",
  EMAIL_PUNCT_ABUSE: "Lặp quá nhiều dấu câu trong email",
  EMAIL_FAKE_REPLY: "Tiêu đề giả thư trả lời hoặc chuyển tiếp",
  EMAIL_SPAM_TRIGGER: "Từ ngữ dễ rơi vào hộp thư rác",
  EMAIL_UNSUBSCRIBE_MISSING: "Nên thêm liên kết hủy đăng ký",
  EMAIL_ADDRESS_MISSING: "Nên thêm địa chỉ doanh nghiệp ở chân email",
  "IMG-BEFORE-AFTER": "Ảnh so sánh trước và sau",
  "IMG-BODY-REVEALING": "Ảnh cận cảnh cơ thể hoặc hở nhiều da",
  "IMG-MEDICAL-SHOCK": "Ảnh có kim tiêm, máu hoặc yếu tố y khoa",
  "IMG-FAKE-UI": "Ảnh có nút bấm hoặc giao diện giả",
  "IMG-PLATFORM-WATERMARK": "Ảnh có hình mờ nền tảng khác",
  "IMG-UNCHECKED": "Chưa kiểm được nội dung ảnh",
};

/** Chuyển 1 mã luật kỹ thuật sang tiêu đề lời thường cho người dùng không rành công nghệ. */
export function ruleTitle(ruleId: string, fallbackExplanation = ""): string {
  const mapped = RULE_TITLES[ruleId];
  if (mapped) return mapped;
  if (ruleId.startsWith("IG_")) return "Chưa đúng quy cách Instagram";
  if (
    ruleId.startsWith("VAR_") ||
    ruleId.startsWith("RAG_") ||
    ruleId.startsWith("SEGMENT_")
  ) {
    return "Lỗi cấu trúc bản nháp";
  }
  const firstSentence = fallbackExplanation.trim().split(/(?<=[.!?])\s+/)[0] ?? "";
  return firstSentence.replace(/[.!?]+$/, "").trim() || "Lưu ý cần xem";
}

/**
 * Chuyển mã luật kỹ thuật sang tiêu đề lời thường cho người dùng không rành công nghệ.
 * Nếu là thẻ gộp nhiều vấn đề (`merged_sources`), nối đủ các tiêu đề duy nhất bằng `" · "`.
 */
export function flagTitle(
  flag: Pick<CheckFlag, "rule_id" | "explanation"> & Partial<Pick<CheckFlag, "merged_sources">>,
): string {
  if (flag.merged_sources && flag.merged_sources.length > 1) {
    const titles: string[] = [];
    const seen = new Set<string>();
    const addTitle = (t: string) => {
      if (!t || seen.has(t)) return;
      seen.add(t);
      titles.push(t);
    };
    addTitle(ruleTitle(flag.rule_id, flag.explanation));
    for (const src of flag.merged_sources) {
      addTitle(ruleTitle(src.rule_id, src.explanation));
    }
    if (titles.length > 0) return titles.join(" · ");
  }
  return ruleTitle(flag.rule_id, flag.explanation);
}

/** Sắp xếp cờ ổn định theo thứ tự: Phải sửa → Nên xem lại → Thông tin. */
export function sortFlagsBySeverity(flags: readonly CheckFlag[]): CheckFlag[] {
  return flags
    .map((flag, index) => ({ flag, index }))
    .sort((a, b) => {
      const diff = SEVERITY_ORDER.indexOf(a.flag.severity) - SEVERITY_ORDER.indexOf(b.flag.severity);
      return diff !== 0 ? diff : a.index - b.index;
    })
    .map((entry) => entry.flag);
}

const QUOTED_LIST_RE = /^\s*"[^"]+"(\s*,\s*"[^"]+")*\s*$/;

/** Tách các đoạn trích ứng viên từ trường `evidence` của cờ kiểm tra. */
export function excerptCandidates(flag: Pick<CheckFlag, "rule_id" | "evidence">): {
  texts: string[];
  wholeWord: boolean;
} {
  const raw = (flag.evidence ?? "").trim();
  if (!raw) return { texts: [], wholeWord: false };

  if (QUOTED_LIST_RE.test(raw)) {
    const texts = [...raw.matchAll(/"([^"]+)"/g)].map((m) => m[1].trim()).filter(Boolean);
    return { texts, wholeWord: true };
  }

  if (flag.rule_id === "NUMBER_NOT_IN_SOURCES") {
    const texts = raw
      .split(/,\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    return { texts, wholeWord: true };
  }

  let cleaned = raw.replace(/^["“]+|["”]+$/g, "").trim();
  cleaned = cleaned.replace(/^(?:\.{3}|…)+|(?:\.{3}|…)+$/g, "").trim();
  return { texts: cleaned ? [cleaned] : [], wholeWord: false };
}

export interface TextRange {
  start: number;
  end: number;
}

const WORD_CHAR_RE = /[\p{L}\p{M}\p{N}]/u;

function normalizeWithMap(nfcText: string): {
  normalized: string;
  charStart: number[];
  charEnd: number[];
} {
  let normalized = "";
  const charStart: number[] = [];
  const charEnd: number[] = [];

  let i = 0;
  while (i < nfcText.length) {
    const code = nfcText.charCodeAt(i);
    if (/\s/.test(nfcText[i])) {
      const runStart = i;
      while (i < nfcText.length && /\s/.test(nfcText[i])) i += 1;
      normalized += " ";
      charStart.push(runStart);
      charEnd.push(i);
      continue;
    }

    const isSurrogatePair =
      code >= 0xd800 &&
      code <= 0xdbff &&
      i + 1 < nfcText.length &&
      nfcText.charCodeAt(i + 1) >= 0xdc00 &&
      nfcText.charCodeAt(i + 1) <= 0xdfff;
    const step = isSurrogatePair ? 2 : 1;
    const ch = nfcText.slice(i, i + step);
    const lower = ch.toLocaleLowerCase("vi");
    const out = lower.length === ch.length ? lower : ch;
    for (let j = 0; j < out.length; j += 1) {
      normalized += out[j];
      charStart.push(i);
      charEnd.push(i + step);
    }
    i += step;
  }

  return { normalized, charStart, charEnd };
}

function normalizeExcerpt(excerpt: string): string {
  const nfc = excerpt.normalize("NFC");
  let out = "";
  let i = 0;
  while (i < nfc.length) {
    if (/\s/.test(nfc[i])) {
      while (i < nfc.length && /\s/.test(nfc[i])) i += 1;
      out += " ";
      continue;
    }
    const code = nfc.charCodeAt(i);
    const isSurrogatePair =
      code >= 0xd800 &&
      code <= 0xdbff &&
      i + 1 < nfc.length &&
      nfc.charCodeAt(i + 1) >= 0xdc00 &&
      nfc.charCodeAt(i + 1) <= 0xdfff;
    const step = isSurrogatePair ? 2 : 1;
    const ch = nfc.slice(i, i + step);
    const lower = ch.toLocaleLowerCase("vi");
    out += lower.length === ch.length ? lower : ch;
    i += step;
  }
  return out.trim();
}

function charBefore(text: string, index: number): string {
  if (index <= 0) return "";
  const prev = text.charCodeAt(index - 1);
  if (prev >= 0xdc00 && prev <= 0xdfff && index >= 2) {
    return text.slice(index - 2, index);
  }
  return text[index - 1];
}

function charAtPos(text: string, index: number): string {
  if (index >= text.length) return "";
  const curr = text.charCodeAt(index);
  if (curr >= 0xd800 && curr <= 0xdbff && index + 1 < text.length) {
    return text.slice(index, index + 2);
  }
  return text[index];
}

/**
 * Tìm mọi vị trí xuất hiện của `excerpt` trong `nfcText` (chuẩn hóa khoảng trắng, giữ dấu, không phân biệt hoa thường).
 * Nếu `wholeWord = true`, bỏ qua lần khớp nằm giữa từ.
 */
export function findExcerptRanges(
  nfcText: string,
  excerpt: string,
  wholeWord = false,
): TextRange[] {
  const needle = normalizeExcerpt(excerpt);
  if (!needle) return [];

  const text = nfcText.normalize("NFC");
  const { normalized, charStart, charEnd } = normalizeWithMap(text);
  const ranges: TextRange[] = [];

  let from = 0;
  while (from <= normalized.length - needle.length) {
    const pos = normalized.indexOf(needle, from);
    if (pos === -1) break;
    const endPos = pos + needle.length;
    const origStart = charStart[pos];
    const origEnd = charEnd[endPos - 1];

    let ok = true;
    if (wholeWord) {
      const prev = charBefore(text, origStart);
      const next = charAtPos(text, origEnd);
      if ((prev && WORD_CHAR_RE.test(prev)) || (next && WORD_CHAR_RE.test(next))) {
        ok = false;
      }
    }

    if (ok) {
      ranges.push({ start: origStart, end: origEnd });
      from = endPos;
    } else {
      from = pos + 1;
    }
  }

  return ranges;
}

export interface LocatedFlagItem {
  number: number;
  flag: CheckFlag;
  ranges: TextRange[];
}

/** Định vị từng cờ (đã sắp xếp) trong `text` đã chuẩn hóa NFC. */
export function locateFlags(
  text: string,
  sortedFlags: readonly CheckFlag[],
): { text: string; items: LocatedFlagItem[] } {
  const nfc = text.normalize("NFC");
  const items: LocatedFlagItem[] = sortedFlags.map((flag, idx) => {
    const { texts, wholeWord } = excerptCandidates(flag);
    const found: TextRange[] = [];
    const seen = new Set<string>();
    for (const candidate of texts) {
      for (const range of findExcerptRanges(nfc, candidate, wholeWord)) {
        const key = `${range.start}:${range.end}`;
        if (!seen.has(key)) {
          seen.add(key);
          found.push(range);
        }
      }
    }
    found.sort((a, b) => (a.start !== b.start ? a.start - b.start : a.end - b.end));
    return { number: idx + 1, flag, ranges: found };
  });

  return { text: nfc, items };
}

export interface HighlightMark {
  number: number;
  severity: CheckSeverity;
  start: number;
  end: number;
}

export interface HighlightSegment {
  text: string;
  numbers: number[];
  severity: CheckSeverity | null;
  /** Các số thứ tự cảnh báo bắt đầu ngay tại đoạn này (để gắn chỉ số nhỏ đầu highlight). */
  startsNumbers: number[];
}

/** Tách `text` thành các đoạn liên tiếp xử lý được mọi trường hợp highlight chồng lấn. */
export function buildHighlightSegments(
  text: string,
  marks: readonly HighlightMark[],
): HighlightSegment[] {
  if (!text) return [];
  const valid = marks.filter((m) => m.start >= 0 && m.end <= text.length && m.start < m.end);
  if (valid.length === 0) {
    return [{ text, numbers: [], severity: null, startsNumbers: [] }];
  }

  const pointSet = new Set<number>([0, text.length]);
  for (const m of valid) {
    pointSet.add(m.start);
    pointSet.add(m.end);
  }
  const points = [...pointSet].sort((a, b) => a - b);

  const segments: HighlightSegment[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (a >= b) continue;

    const active = valid.filter((m) => m.start <= a && m.end >= b);
    if (active.length === 0) {
      segments.push({ text: text.slice(a, b), numbers: [], severity: null, startsNumbers: [] });
      continue;
    }

    const numbers = [...new Set(active.map((m) => m.number))].sort((x, y) => x - y);
    const startsNumbers = [...new Set(active.filter((m) => m.start === a).map((m) => m.number))].sort(
      (x, y) => x - y,
    );
    let severity: CheckSeverity = active[0].severity;
    for (const m of active) {
      if (SEVERITY_ORDER.indexOf(m.severity) < SEVERITY_ORDER.indexOf(severity)) {
        severity = m.severity;
      }
    }

    segments.push({ text: text.slice(a, b), numbers, severity, startsNumbers });
  }

  return segments;
}
