// Người giữ: Thùy (C11, C12). So số trong bản nháp với số có trong nguồn (TC-GEN-04 / RAG-TEST-10, F-B2-06, F-B2-15).
// Thuần code, dùng được ở cả bước 3 (verifyVariants) và bước 4 (kiểm tra).

/**
 * Số viết bằng chữ tiếng Anh trong nguồn ("three campaign objectives") → coi như có số đó.
 * Không dùng chữ số tiếng Việt: "năm" (năm 2024), "ba", "hai" quá dễ trùng nghĩa khác.
 */
const NUMBER_WORDS: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
};

/** Tách số: bỏ dấu ngăn cách hàng nghìn và số 0 ở đầu ("08" = "8", "1.490.000" = "1490000"). */
export function extractNumbers(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\d+(?:[.,]\d{3})*(?:[.,]\d+)?/g)) {
    const n = m[0].replace(/[.,](?=\d{3}\b)/g, "").replace(",", ".").replace(/^0+(?=\d)/, "");
    out.push(n);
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

function stripHashtags(text: string): string {
  return text.replace(/#[\p{L}\p{N}_]+/gu, " ");
}

/**
 * Số trong bản không có trong nguồn. Bỏ qua số trong hashtag. Số dạng "8.12" (ngày viết bằng dấu chấm,
 * F-B2-15) được chấp nhận nếu từng phần đều có trong nguồn.
 */
export function findUnknownNumbers(text: string, allowed: ReadonlySet<string>): string[] {
  const unknown = new Set<string>();
  for (const n of extractNumbers(stripHashtags(text))) {
    if (allowed.has(n)) continue;
    if (n.includes(".") && n.split(".").every((part) => allowed.has(part.replace(/^0+(?=\d)/, "")))) continue;
    unknown.add(n);
  }
  return [...unknown];
}
