// Người giữ: Thùy (C07). Tách URL và yêu cầu người dùng từ ô nhập như một prompt cho AI agent.
// Hàm thuần, không dùng server-only để dùng được cả ở client (CreateContentFlow) và server.

export const MAX_INPUT_URLS = 3;

export type ParsedInputKind = "links_only" | "links_with_brief" | "text_only";

export interface ParsedUserInput {
  urls: string[];
  userBrief: string;
  kind: ParsedInputKind;
}

const URL_TOKEN_RE = /https?:\/\/[^\s<>"'`]+/gi;

/** Dấu câu/ngoặc thường dính vào cuối URL khi dán trong câu tiếng Việt/Anh. */
const TRAILING_PUNCT_RE = /[.,;:!?\]}>”"'\u2018\u2019\u201C\u201D…–—]+$/;

/**
 * Cắt dấu câu dính cuối một ứng viên URL và chuẩn hóa ngoặc tròn không cân bằng.
 * Ví dụ: "https://example.com/bai-viet." → "https://example.com/bai-viet"
 * Giữ ngoặc cân bằng trong URL (vd Wikipedia ".../Foo_(bar)").
 */
export function cleanUrlCandidate(raw: string): string {
  let candidate = raw.trim();
  for (;;) {
    const before = candidate;
    candidate = candidate.replace(TRAILING_PUNCT_RE, "");
    while (candidate.endsWith(")")) {
      const opens = (candidate.match(/\(/g) ?? []).length;
      const closes = (candidate.match(/\)/g) ?? []).length;
      if (closes > opens) {
        candidate = candidate.slice(0, -1);
      } else {
        break;
      }
    }
    if (candidate === before) break;
  }
  return candidate;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Cụm dẫn phổ biến đứng trước/ngay cạnh link trong câu kiểu:
 * "Đây là link bài viết https://... Hãy xem qua..."
 * "Link bài viết: https://..."
 * "Nguồn: https://..."
 */
const LEAD_IN_PREFIX_RE =
  /^(?:(?:đây là|dưới đây là|gửi bạn|xem|đọc|tham khảo)\s+)?(?:(?:các|những|mấy|vài|một|1|2|3)\s+)?(?:link|đường dẫn|url|bài viết|bài báo|nguồn)(?:\s+(?:bài viết|bài báo|nguồn|tham khảo|gốc))?(?:\s+(?:này|đây|sau|nhé|nha))?\s*[:\-–—.,;]*\s*/iu;

function cleanRemainingBrief(raw: string): string {
  let text = raw
    // Bỏ cặp ngoặc rỗng còn lại sau khi rút URL, vd "(https://...)" → "()"
    .replace(/\(\s*\)|\[\s*\]|\{\s*\}/g, " ")
    // Gộp khoảng trắng trong từng dòng, chuẩn hóa dấu câu bị tách khỏi chữ trước
    .replace(/[ \t]+/g, " ")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .trim();

  // Bỏ cụm dẫn lặp ở đầu (chỉ tối đa 2 lượt để tránh ăn mất yêu cầu thật)
  for (let i = 0; i < 2; i += 1) {
    const next = text.replace(LEAD_IN_PREFIX_RE, "").trim();
    if (next === text) break;
    text = next;
  }

  // Bỏ chuỗi dấu câu thừa còn sót ở đầu (vd các dấu ".", ",", ";", "!" ngay sau các URL đã bị rút)
  text = text.replace(/^(?:[.,;:!?)\]}–—\-]+\s*)+/, "").trim();

  // Nếu chỉ còn toàn dấu câu/ký hiệu, coi như không có yêu cầu kèm theo
  if (!/[\p{L}\p{N}]/u.test(text)) return "";

  return text.replace(/\s+/g, " ").trim();
}

/**
 * Tách URL http(s) (tối đa 3, cắt dấu câu dính cuối) và phần yêu cầu người dùng (`userBrief`).
 * - Không có URL → `kind: "text_only"`, `userBrief` giữ nguyên văn bản đã trim.
 * - Có URL và không có yêu cầu kèm → `kind: "links_only"`.
 * - Có URL kèm yêu cầu → `kind: "links_with_brief"`.
 */
export function parseUserInput(text: string): ParsedUserInput {
  const trimmed = text.trim();
  if (!trimmed) {
    return { urls: [], userBrief: "", kind: "text_only" };
  }

  const urls: string[] = [];
  const seen = new Set<string>();
  const matchedSpans: Array<{ start: number; end: number }> = [];

  for (const match of trimmed.matchAll(URL_TOKEN_RE)) {
    const rawToken = match[0];
    const start = match.index ?? 0;
    const cleaned = cleanUrlCandidate(rawToken);
    if (!isValidHttpUrl(cleaned)) continue;

    // Ghi nhận đúng phần URL đã làm sạch để giữ dấu câu kết thúc câu tự nhiên khi cần,
    // nhưng nếu sau URL chỉ có dấu câu kết thúc mệnh đề dẫn thì cleanRemainingBrief sẽ dọn sạch.
    matchedSpans.push({ start, end: start + cleaned.length });

    if (!seen.has(cleaned) && urls.length < MAX_INPUT_URLS) {
      seen.add(cleaned);
      urls.push(cleaned);
    }
  }

  if (urls.length === 0) {
    return { urls: [], userBrief: trimmed, kind: "text_only" };
  }

  // Cắt bỏ mọi URL đã nhận diện khỏi văn bản gốc (kể cả URL thứ 4+ nếu người dùng dán nhiều hơn 3 link).
  let remainder = "";
  let cursor = 0;
  for (const span of matchedSpans) {
    if (span.start > cursor) {
      remainder += trimmed.slice(cursor, span.start);
    }
    remainder += " ";
    cursor = Math.max(cursor, span.end);
  }
  if (cursor < trimmed.length) {
    remainder += trimmed.slice(cursor);
  }

  const userBrief = cleanRemainingBrief(remainder);
  return {
    urls,
    userBrief,
    kind: userBrief ? "links_with_brief" : "links_only",
  };
}
