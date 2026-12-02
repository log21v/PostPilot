// MT-P1: luật từ khóa DỰ PHÒNG gợi ý chế độ ("update" = Báo tin, "campaign" = Quảng bá, khuyến mãi).
// Chỉ dùng khi bước 1 (lib/pipeline/extractFacts.ts) không trả suggestedMode (lỗi, kết quả cũ hoặc thiếu trường).
import type { GenerateVariantsInput } from "@/lib/pipeline/generateVariants";

export type SuggestedMode = GenerateVariantsInput["mode"];

export interface ModeSuggestion {
  mode: SuggestedMode;
  /** Lý do ngắn bằng chữ thường ngày giải thích vì sao hệ thống gợi ý chế độ này. */
  reason: string;
}

const CAMPAIGN_PATTERNS: readonly { pattern: RegExp; reason: string }[] = [
  {
    pattern: /(?:giảm\s*giá|giam\s*gia|khuyến\s*mãi|khuyến\s*mại|khuyen\s*mai|ưu\s*đãi|uu\s*dai)/i,
    reason: "Nội dung có nhắc tới khuyến mãi hoặc ưu đãi.",
  },
  {
    pattern: /(?:voucher|mã\s*giảm|ma\s*giam|flash\s*sale)/i,
    reason: "Nội dung có nhắc tới mã giảm giá hoặc chương trình giảm giá nhanh.",
  },
  {
    pattern: /(?:mua\s*1\s*tặng\s*1|mua\s*1\s*tang\s*1|\bcombo\b)/i,
    reason: "Nội dung có nhắc tới gói combo hoặc quà tặng kèm.",
  },
  {
    pattern: /(?:đăng\s*ký\s*ngay|dang\s*ky\s*ngay)/i,
    reason: "Nội dung có lời kêu gọi đăng ký ưu đãi.",
  },
  {
    pattern: /(?:(?:giảm|giam|sale|off)\s*(?:đến|den|tới|toi|ngay|thêm|them)?\s*\d{1,2}\s*%|(?:^|[\s(])-\d{1,2}\s*%)/i,
    reason: "Nội dung có mức giảm theo phần trăm.",
  },
];

/**
 * Gợi ý chế độ từ nội dung đầu vào (không gọi AI).
 * Mặc định luôn trả "update" (Báo tin, bám sát nguồn, an toàn nhất).
 * Chỉ trả "campaign" (Quảng bá, khuyến mãi) khi có tín hiệu ưu đãi rõ ràng.
 */
export function suggestMode(inputText: string): ModeSuggestion {
  const text = typeof inputText === "string" ? inputText.trim() : "";
  if (!text) {
    return {
      mode: "update",
      reason: "Mặc định giữ đúng theo bài gốc để bảo đảm chính xác.",
    };
  }

  for (const rule of CAMPAIGN_PATTERNS) {
    if (rule.pattern.test(text)) {
      return { mode: "campaign", reason: rule.reason };
    }
  }

  return {
    mode: "update",
    reason: "Không thấy tín hiệu ưu đãi, giữ đúng theo bài gốc để an toàn.",
  };
}
