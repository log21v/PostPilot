// Kiểm tra xác định (không gọi Gemini) cho định dạng bài đăng mạng xã hội (Facebook, Instagram):
// - Đoạn liền quá 400 ký tự không xuống dòng → mức info "Đoạn quá dài, nên chia nhỏ".
// - Dòng "Nguồn:" không đứng riêng một dòng → mức info "Nên để nguồn ở dòng riêng".
// Thuần code, không phụ thuộc server-only để chạy được ở cả bước 4 (server) lẫn kiểm lại phía client khi sửa tay.
import type { Channel } from "@/lib/pipeline/variantMatrix";
import { countChars } from "./text";
import type { CheckFlag } from "./types";

export const MAX_SOCIAL_PARAGRAPH_CHARS = 400;

const SOURCE_PREFIX_RE = /Nguồn\s*:/giu;

/** Kiểm tra bố cục bài Facebook/Instagram (không áp dụng cho email/tin nhắn). */
export function checkSocialLayout(channel: Channel, text: string): CheckFlag[] {
  if (channel !== "facebook" && channel !== "instagram") return [];
  const flags: CheckFlag[] = [];
  const lines = text.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (countChars(trimmed) > MAX_SOCIAL_PARAGRAPH_CHARS) {
      const evidence = Array.from(trimmed.normalize("NFC")).slice(0, 80).join("");
      flags.push({
        rule_id: "LAYOUT_LONG_PARAGRAPH",
        category: "structure",
        severity: "info",
        evidence,
        explanation: "Đoạn quá dài, nên chia nhỏ",
        suggestion: "Chia thành các đoạn 1–3 câu, cách nhau một dòng trống.",
        overridable: true,
        detected_by: "code",
      });
      break;
    }
  }

  let foundInlineSource = false;
  for (const line of lines) {
    for (const match of line.matchAll(SOURCE_PREFIX_RE)) {
      const index = match.index ?? 0;
      const before = line.slice(0, index);
      // Cho phép emoji/ký hiệu/khoảng trắng đứng trước "Nguồn:"; chỉ báo khi dính sau chữ/số khác.
      if (before.replace(/[^\p{L}\p{N}]/gu, "").length > 0) {
        flags.push({
          rule_id: "LAYOUT_SOURCE_LINE",
          category: "structure",
          severity: "info",
          evidence: line.slice(index).trim(),
          explanation: "Nên để nguồn ở dòng riêng",
          suggestion: 'Xuống dòng trước "Nguồn: …" và để dòng này ở gần cuối bài, trước hashtag.',
          overridable: true,
          detected_by: "code",
        });
        foundInlineSource = true;
        break;
      }
    }
    if (foundInlineSource) break;
  }

  return flags;
}
