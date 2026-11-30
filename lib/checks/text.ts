// Người giữ: Thùy (C12). Hàm xử lý chữ dùng chung cho các luật kiểm.

/** Bỏ dấu tiếng Việt, đổi đ → d, chữ thường. Dùng để khớp cả bản có dấu và không dấu. */
export function foldVietnamese(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Tìm các cụm trong `terms` xuất hiện trong `text` như một cụm từ trọn vẹn
 * (không khớp giữa chữ), bỏ qua dấu và hoa thường. Trả về cụm gốc trong `terms`.
 */
export function findTerms(text: string, terms: readonly string[]): string[] {
  const folded = foldVietnamese(text);
  const hits: string[] = [];
  for (const term of terms) {
    const t = foldVietnamese(term).trim();
    if (!t) continue;
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(t)}(?=$|[^\\p{L}\\p{N}])`, "u");
    if (re.test(folded)) hits.push(term);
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
