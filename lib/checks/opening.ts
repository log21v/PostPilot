// Kiểm tra xác định (không gọi Gemini) phát hiện mở đầu kiểu trò chuyện hoặc lời dẫn meta
// ở 1–2 câu đầu của bài đăng mạng xã hội công khai (Facebook, Instagram).
// Thuần code, không phụ thuộc server-only để dùng được ở cả bước 4 (server) lẫn kiểm lại phía client khi sửa tay.
import type { Channel } from "@/lib/pipeline/variantMatrix";
import type { CheckFlag } from "./types";

/** Các cụm từ mở đầu kiểu chat/trò chuyện hoặc lời dẫn meta không phù hợp với bài đăng mạng xã hội. */
export const CONVERSATIONAL_OPENING_PHRASES = [
  "chào bạn",
  "xin chào",
  "chào các bạn",
  "chào mọi người",
  "chào cả nhà",
  "chào anh chị",
  "chào anh/chị",
  "hello",
  "hi bạn",
  "dưới đây là",
  "sau đây là",
  "bài viết này",
  "theo yêu cầu",
  "như yêu cầu",
  "tôi sẽ",
  "mình sẽ",
  "tôi xin",
  "mình xin",
] as const;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Lấy tối đa 2 câu (hoặc dòng) đầu tiên có chữ của bài viết. */
export function extractOpeningSentences(text: string, maxSentences = 2): string {
  const parts = text
    .split(/(?:[.!?…]+|\r?\n)+/)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));
  return parts.slice(0, maxSentences).join(". ");
}

/**
 * Tìm các cụm từ mở đầu kiểu trò chuyện/meta trong 1–2 câu đầu (không phân biệt hoa thường).
 * Trả về danh sách cụm khớp theo nguyên văn trong bài (bỏ trùng).
 */
export function findConversationalOpeningMatches(text: string): string[] {
  const opening = extractOpeningSentences(text, 2);
  if (!opening) return [];
  const lowerOpening = opening.toLocaleLowerCase("vi");
  const hits: string[] = [];

  for (const phrase of CONVERSATIONAL_OPENING_PHRASES) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(phrase)}(?![\\p{L}\\p{N}])`, "iu");
    const match = pattern.exec(lowerOpening);
    if (match) {
      const original = opening.slice(match.index, match.index + match[0].length);
      if (!hits.some((h) => h.toLocaleLowerCase("vi") === original.toLocaleLowerCase("vi"))) {
        hits.push(original);
      }
    }
  }

  return hits;
}

/**
 * Luật xác định: chỉ áp dụng cho bài đăng mạng xã hội công khai (Facebook, Instagram).
 * Email và tin nhắn gửi riêng được phép mở đầu "Chào [Tên khách],".
 */
export function checkConversationalOpening(channel: Channel, text: string): CheckFlag[] {
  if (channel !== "facebook" && channel !== "instagram") return [];
  const hits = findConversationalOpeningMatches(text);
  if (hits.length === 0) return [];

  return [
    {
      rule_id: "VOICE_CONVERSATIONAL_OPENING",
      category: "voice",
      severity: "review",
      evidence: hits.map((h) => `"${h}"`).join(", "),
      explanation: "Mở đầu giống trò chuyện, chưa giống bài đăng",
      suggestion: "Bỏ lời chào hoặc lời dẫn kiểu chat; mở đầu trực tiếp bằng câu móc về nội dung chính.",
      overridable: true,
      detected_by: "code",
    },
  ];
}
