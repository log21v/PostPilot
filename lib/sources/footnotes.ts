// Người giữ: Thùy (C07/C08, việc T9). Ghép ký hiệu chú thích (n) trong bài với dòng nguồn số liệu thứ n ở cuối bài.
//
// Vì sao cần: `cleanSourceText()` bỏ ký hiệu (n) để kiểm trích dẫn không trượt oan (TC-SRC-04), nhưng ký hiệu
// đó là thứ nối số liệu với nguồn dữ liệu (ví dụ "52% … (2)" ↔ "TikTok Ads Manager Internal Data, Aug - Sept 2024").
// Mất mối nối thì Gemini không ghi được nguồn + thời gian vào `qualifiers` (TC-FACT-02). Hàm này giữ mối nối
// từ văn bản GỐC (trước khi làm sạch) để gửi kèm bước 1 như một khối dữ liệu riêng.
import { cleanSourceText } from "./clean";

export interface SourceFootnote {
  /** Số trong ký hiệu, ví dụ 2 với "(2)". */
  marker: number;
  /** Đoạn câu ngay trước ký hiệu (đã làm sạch), để Gemini biết số liệu nào. */
  excerpt: string;
  /** Dòng nguồn số liệu tương ứng ở cuối bài. */
  note: string;
}

const MARKER_RE = /(?<=[\p{L}\p{N}.,;:!?%)"'”’])[ \t]?\((\d{1,2})\)/gu;
const LIST_ITEM_RE = /^\s*(?:[-•*]|\d{1,2}[.)])\s+(.+?)\s*$/;
const MAX_EXCERPT = 240;
const MAX_NOTE = 300;

/** Danh sách nguồn ở cuối bài: các dòng gạch đầu dòng liên tiếp cuối văn bản (bỏ qua dòng trống). */
function trailingList(lines: string[]): { items: string[]; startLine: number } {
  const items: string[] = [];
  let startLine = lines.length;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].trim()) continue;
    const m = LIST_ITEM_RE.exec(lines[i]);
    if (!m) break;
    items.unshift(m[1]);
    startLine = i;
  }
  return { items, startLine };
}

/**
 * Trả các cặp (đoạn câu có ký hiệu, nguồn số liệu). Không có danh sách nguồn ở cuối bài, hoặc ký hiệu
 * vượt quá số dòng nguồn → bỏ qua ký hiệu đó (không đoán).
 */
export function extractFootnotes(rawText: string): SourceFootnote[] {
  const lines = rawText.split(/\r?\n/);
  const { items, startLine } = trailingList(lines);
  if (items.length === 0) return [];
  const body = lines.slice(0, startLine).join("\n");

  const result: SourceFootnote[] = [];
  let prevEnd = 0;
  for (const m of body.matchAll(MARKER_RE)) {
    const n = Number(m[1]);
    const at = m.index ?? 0;
    const before = body.slice(0, at);
    const sentenceStart = Math.max(
      prevEnd,
      before.lastIndexOf("\n") + 1,
      ...[". ", "! ", "? "].map((p) => {
        const i = before.lastIndexOf(p);
        return i < 0 ? 0 : i + 2;
      }),
    );
    prevEnd = at + m[0].length;
    const note = items[n - 1];
    if (!note) continue;
    let excerpt = cleanSourceText(before.slice(sentenceStart)).trim();
    if (excerpt.length > MAX_EXCERPT) excerpt = "…" + excerpt.slice(-MAX_EXCERPT);
    if (excerpt) result.push({ marker: n, excerpt, note: note.slice(0, MAX_NOTE) });
  }
  return result;
}
