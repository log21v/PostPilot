// Người giữ: Thùy (C12). Hàm xử lý chữ dùng chung cho các luật kiểm.

/** Bỏ dấu tiếng Việt, đổi đ → d, chữ thường. Chỉ dùng khi đầu vào hoàn toàn không dấu. */
export function foldVietnamese(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** Chuẩn hóa chuỗi để so khớp có dấu: NFC, chữ thường theo tiếng Việt, gộp khoảng trắng. */
export function normalizeForMatch(s: string): string {
  return s.normalize("NFC").toLocaleLowerCase("vi").replace(/\s+/g, " ").trim();
}

/** Kiểm tra chuỗi đầu vào hoàn toàn không có dấu tiếng Việt (và không có chữ đ/Đ). */
export function isUnaccented(text: string): boolean {
  return foldVietnamese(text) === text.normalize("NFC").toLocaleLowerCase("vi");
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Tìm các cụm trong `terms` xuất hiện trong `text` như một cụm từ trọn vẹn
 * (không khớp giữa chữ), chuẩn hóa NFC, giữ dấu tiếng Việt và không phân biệt hoa thường.
 * - Mặc định: chỉ so khớp dạng bỏ dấu khi đầu vào hoàn toàn không dấu (hoặc `options.unaccentedInput = true`).
 * - `options.matchDiacriticInsensitive = true` (dùng cho từ cấm thương hiệu): so khớp cả bản bỏ dấu kể cả khi bài có dấu,
 *   NHƯNG chỉ áp cho cụm ≥ 2 âm tiết hoặc từ đơn ≥ 5 ký tự (giữ ranh giới từ để tránh báo nhầm từ ngắn như "độc"/"đọc").
 * - `options.matchJoined = true`: với cụm ≥ 2 âm tiết, bắt thêm dạng viết dính bỏ khoảng trắng (vd "renhat", "rẻnhất").
 * Trả về cụm gốc trong `terms`.
 */
export function findTerms(
  text: string,
  terms: readonly string[],
  options?: {
    unaccentedInput?: boolean;
    matchDiacriticInsensitive?: boolean;
    matchJoined?: boolean;
  },
): string[] {
  const normalizedText = normalizeForMatch(text);
  const allowUnaccented = options?.unaccentedInput ?? isUnaccented(text);
  const needFolded = allowUnaccented || Boolean(options?.matchDiacriticInsensitive) || Boolean(options?.matchJoined);
  const foldedText = needFolded ? foldVietnamese(text).replace(/\s+/g, " ").trim() : "";
  const hits: string[] = [];
  for (const term of terms) {
    const t = normalizeForMatch(term);
    if (!t) continue;
    const re = new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])${escapeRegExp(t)}(?=$|[^\\p{L}\\p{M}\\p{N}])`, "u");
    if (re.test(normalizedText)) {
      hits.push(term);
      continue;
    }
    if (!needFolded) continue;
    const ft = foldVietnamese(term).replace(/\s+/g, " ").trim();
    if (!ft) continue;
    const syllables = ft.split(" ").filter(Boolean);
    const isMultiSyllable = syllables.length >= 2;
    const isLongSingleWord = syllables.length === 1 && Array.from(ft).length >= 5;

    if (allowUnaccented || (options?.matchDiacriticInsensitive && (isMultiSyllable || isLongSingleWord))) {
      const fre = new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])${escapeRegExp(ft)}(?=$|[^\\p{L}\\p{M}\\p{N}])`, "u");
      if (fre.test(foldedText)) {
        hits.push(term);
        continue;
      }
    }
    if (options?.matchJoined && isMultiSyllable) {
      const joined = syllables.join("");
      const jre = new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])${escapeRegExp(joined)}(?=$|[^\\p{L}\\p{M}\\p{N}])`, "u");
      if (jre.test(foldedText)) {
        hits.push(term);
      }
    }
  }
  return hits;
}

/** Hashtag: # theo sau là chữ/số/gạch dưới (kể cả chữ có dấu). */
export function extractHashtags(text: string): string[] {
  return text.match(/(?<![\p{L}\p{N}_&])#[\p{L}\p{N}_]+/gu) ?? [];
}

/** @mention: @ theo sau tên tài khoản; bỏ qua @ nằm trong email. */
export function extractMentions(text: string): string[] {
  return text.match(/(?<![\p{L}\p{N}_.])@[A-Za-z0-9_.]+/gu) ?? [];
}

/** Đếm ký tự theo điểm mã Unicode (emoji tính 1), sau khi chuẩn hóa NFC. */
export function countChars(text: string): number {
  return Array.from(text.normalize("NFC")).length;
}

/** Che dữ liệu cá nhân trong bằng chứng: giữ 2 ký tự đầu và 2 ký tự cuối. */
export function maskValue(value: string): string {
  if (value.length <= 4) return "*".repeat(value.length);
  return value.slice(0, 2) + "*".repeat(value.length - 4) + value.slice(-2);
}

/**
 * T17 (D40, Q-AG-15): đoạn chỉ gồm emoji/ký hiệu, không có chữ hay số (bỏ qua dấu nháy, khoảng trắng, dấu câu).
 * Dùng để hạ cờ "từ cấm" trên đoạn như vậy từ Chặn xuống Cần người duyệt, tránh chặn nhầm.
 */
export function isEmojiOnly(text: string): boolean {
  const core = text.replace(/[\s"'“”‘’.,;:!?()[\]{}\-–—]/g, "");
  return core.length > 0 && /\p{Extended_Pictographic}/u.test(core) && !/[\p{L}\p{N}]/u.test(core);
}
