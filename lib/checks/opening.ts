// Kiểm tra xác định (không gọi Gemini) phát hiện mở đầu kiểu trò chuyện hoặc lời dẫn meta
// ở 1–2 câu đầu của bài đăng mạng xã hội công khai (Facebook, Instagram).
// Thuần code, không phụ thuộc server-only để dùng được ở cả bước 4 (server) lẫn kiểm lại phía client khi sửa tay.
// D52 (Long chốt theo báo cáo PR #41): thu hẹp 3 cụm hay bắt nhầm, chuẩn hóa NFC trước khi so.
import type { Channel } from "@/lib/pipeline/variantMatrix";
import type { CheckFlag } from "./types";

/** Các cụm từ mở đầu kiểu chat/trò chuyện hoặc lời dẫn meta, bắt ở bất kỳ đâu trong 1–2 câu đầu. */
export const CONVERSATIONAL_OPENING_PHRASES = [
  "chào bạn",
  "xin chào",
  "chào các bạn",
  "chào mọi người",
  "chào cả nhà",
  "chào anh chị",
  "chào anh/chị",
  "hi bạn",
  "dưới đây là",
  "sau đây là",
  "bài viết này",
  // D52: không bắt "theo yêu cầu" trơn ("Theo yêu cầu mới của TikTok, shop phải…" là tin chính sách).
  "theo yêu cầu của bạn",
  "như yêu cầu",
  "tôi sẽ",
  "tôi xin",
] as const;

/**
 * D52: cụm chỉ bắt khi ĐỨNG ĐẦU CÂU (sau emoji/ký hiệu đầu câu nếu có).
 * "Tụi mình sẽ…" (giọng NST), "Shop mình sẽ…" không bị bắt.
 */
export const SENTENCE_START_PHRASES = ["mình sẽ", "mình xin"] as const;

/** D52: "hello" chỉ bắt khi đi kèm dấu phẩy hoặc chấm than ("Hello, …", "Hello!"), không bắt "Hello Kitty". */
const HELLO_GREETING_RE = /(?<![\p{L}\p{N}])hello\s*[,!]/iu;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Tách tối đa `maxSentences` câu (hoặc dòng) đầu tiên có chữ, đã chuẩn hóa NFC. */
function openingSentenceList(text: string, maxSentences: number): string[] {
  return text
    .normalize("NFC")
    .split(/(?:[.!?…]+|\r?\n)+/)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s))
    .slice(0, maxSentences);
}

/** Đoạn gốc (giữ dấu câu) từ đầu bài tới hết câu có chữ thứ `maxSentences`, đã chuẩn hóa NFC. */
function rawOpening(text: string, maxSentences: number): string {
  const pieces = text.normalize("NFC").match(/[^.!?…\r\n]*(?:[.!?…\r\n]+|$)/gu) ?? [];
  let out = "";
  let count = 0;
  for (const p of pieces) {
    if (!p) break;
    out += p;
    if (/[\p{L}\p{N}]/u.test(p) && ++count >= maxSentences) break;
  }
  return out;
}

/** Lấy tối đa 2 câu (hoặc dòng) đầu tiên có chữ của bài viết. */
export function extractOpeningSentences(text: string, maxSentences = 2): string {
  return openingSentenceList(text, maxSentences).join(". ");
}

/**
 * Tìm các cụm từ mở đầu kiểu trò chuyện/meta trong 1–2 câu đầu (không phân biệt hoa thường).
 * Trả về danh sách cụm khớp theo nguyên văn trong bài (bỏ trùng).
 */
export function findConversationalOpeningMatches(text: string): string[] {
  const sentences = openingSentenceList(text, 2);
  if (sentences.length === 0) return [];
  const opening = sentences.join(". ");
  const hits: string[] = [];
  const add = (original: string) => {
    if (!hits.some((h) => h.toLocaleLowerCase("vi") === original.toLocaleLowerCase("vi"))) hits.push(original);
  };

  for (const phrase of CONVERSATIONAL_OPENING_PHRASES) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(phrase)}(?![\\p{L}\\p{N}])`, "iu");
    const match = pattern.exec(opening);
    if (match) add(match[0]);
  }

  // Xét trên đoạn gốc vì dấu "!" là dấu tách câu, đã mất trong `opening`.
  const hello = HELLO_GREETING_RE.exec(rawOpening(text, 2));
  if (hello) add(hello[0].replace(/\s*[,!]$/u, ""));

  for (const sentence of sentences) {
    // Bỏ emoji/ký hiệu/dấu nháy đứng trước chữ đầu câu.
    const start = sentence.replace(/^[^\p{L}\p{N}]+/u, "");
    for (const phrase of SENTENCE_START_PHRASES) {
      const m = new RegExp(`^${escapeRegex(phrase)}(?![\\p{L}\\p{N}])`, "iu").exec(start);
      if (m) add(m[0]);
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
