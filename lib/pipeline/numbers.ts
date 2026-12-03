// Người giữ: Thùy (C11, C12). So số trong bản nháp với số có trong nguồn (TC-GEN-04 / RAG-TEST-10, F-B2-06, F-B2-15).
// Thuần code, dùng được ở cả bước 3 (verifyVariants) và bước 4 (kiểm tra).

/**
 * Số viết bằng chữ tiếng Anh trong nguồn ("three campaign objectives") → coi như có số đó.
 * Không dùng chữ số tiếng Việt: "năm" (năm 2024), "ba", "hai" quá dễ trùng nghĩa khác.
 */
const NUMBER_WORDS: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
};

const NUMBER_RE = /\d+(?:[.,]\d{3})*(?:[.,]\d+)?/g;
const SMALL_INT_RE = /^\d{1,2}$/;

/** Đơn vị/ký hiệu ngay sau số cho thấy đây là số liệu thật (%, tiền, ngày, số lượng), không phải số thứ tự. */
const DATA_UNIT_AFTER_RE =
  /^\s*(?:%|đ(?![\p{L}\p{N}])|đồng(?![\p{L}\p{N}])|vn[dđ](?![\p{L}\p{N}])|usd(?![\p{L}\p{N}])|\$|€|triệu(?![\p{L}\p{N}])|tỷ(?![\p{L}\p{N}])|tỉ(?![\p{L}\p{N}])|nghìn(?![\p{L}\p{N}])|ngàn(?![\p{L}\p{N}])|k(?![\p{L}\p{N}])|tr(?![\p{L}\p{N}])|giờ(?![\p{L}\p{N}])|phút(?![\p{L}\p{N}])|ngày(?![\p{L}\p{N}])|tháng(?![\p{L}\p{N}])|năm(?![\p{L}\p{N}])|tuần(?![\p{L}\p{N}])|x(?![\p{L}\p{N}])|\/|-\s*\d)/iu;

/** Ký hiệu ngay trước số cho thấy đây là số liệu/ngày/tiền tệ, không phải số thứ tự. */
const DATA_SYMBOL_BEFORE_RE = /[$€/+<>=]\s*$/;

/** Từ chỉ thứ tự / cấu trúc đứng ngay trước số (vd: "Bước 1:", "Step 2", "Cách 3", "Mục 1", "Phần 2", "Lần 1", "Thứ 2"). */
const ORDINAL_CUE_BEFORE_RE =
  /(?:^|[^\p{L}\p{N}])(?:bước|step|cách|mục|phần|lần|thứ|số\s+thứ\s+tự|stt|ý|điểm|mẹo|tip|phương\s+án|giai\s+đoạn|chương|câu|dòng)(?:\s+số)?\s*$/iu;

/** Số đầu dòng kiểu danh sách ("1. ", "2) ", "1: ", "- 1. "). */
const LINE_START_BEFORE_RE = /(?:^|\n)[ \t]*(?:[-*•]\s*)?$/;
const LIST_MARKER_AFTER_RE = /^[.):]\s/;

function normalizeNumberToken(raw: string): string {
  return raw.replace(/[.,](?=\d{3}\b)/g, "").replace(",", ".").replace(/^0+(?=\d)/, "");
}

/** Tách số: bỏ dấu ngăn cách hàng nghìn và số 0 ở đầu ("08" = "8", "1.490.000" = "1490000"). */
export function extractNumbers(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(NUMBER_RE)) {
    out.push(normalizeNumberToken(m[0]));
  }
  return out;
}

/** Tập số được phép, lấy từ các đoạn nguồn (dữ kiện, brief, ngày công bố…), kể cả số viết bằng chữ. */
export function collectAllowedNumbers(texts: readonly string[]): Set<string> {
  const allowed = new Set<string>();
  for (const t of texts) {
    for (const n of extractNumbers(t)) allowed.add(n);
    for (const w of t.toLowerCase().split(/[^\p{L}]+/u)) {
      const n = NUMBER_WORDS[w];
      if (n) allowed.add(n);
    }
  }
  return allowed;
}

/** Che hashtag bằng khoảng trắng cùng độ dài để giữ nguyên vị trí ký tự khi xét ngữ cảnh câu. */
function maskHashtags(text: string): string {
  return text.replace(/#[\p{L}\p{N}_]+/gu, (m) => " ".repeat(m.length));
}

function isOrdinalOrListMarker(masked: string, start: number, end: number, raw: string): boolean {
  if (!SMALL_INT_RE.test(raw)) return false;
  const before = masked.slice(Math.max(0, start - 40), start);
  const after = masked.slice(end, Math.min(masked.length, end + 20));
  if (DATA_UNIT_AFTER_RE.test(after) || DATA_SYMBOL_BEFORE_RE.test(before)) return false;
  if (ORDINAL_CUE_BEFORE_RE.test(before)) return true;
  if (LINE_START_BEFORE_RE.test(before) && LIST_MARKER_AFTER_RE.test(after)) return true;
  return false;
}

/**
 * Số trong bản không có trong nguồn. Bỏ qua số trong hashtag, số thứ tự danh sách đầu dòng ("1.", "1)"),
 * và số thứ tự đứng sau từ cấu trúc ("Bước 1", "Step 2", "Cách 3", "Mục 1", "Phần 2", "Lần 1", "Thứ 2"...).
 * Vẫn bắt các số liệu thật (%, tiền, ngày, số lượng) không có trong nguồn.
 * Số dạng "8.12" (ngày viết bằng dấu chấm, F-B2-15) được chấp nhận nếu từng phần đều có trong nguồn.
 */
export function findUnknownNumbers(text: string, allowed: ReadonlySet<string>): string[] {
  const masked = maskHashtags(text);
  const unknown = new Set<string>();
  for (const m of masked.matchAll(NUMBER_RE)) {
    const raw = m[0];
    const start = m.index ?? 0;
    const end = start + raw.length;
    if (isOrdinalOrListMarker(masked, start, end, raw)) continue;
    const n = normalizeNumberToken(raw);
    if (allowed.has(n)) continue;
    if (n.includes(".") && n.split(".").every((part) => allowed.has(part.replace(/^0+(?=\d)/, "")))) continue;
    unknown.add(n);
  }
  return [...unknown];
}
