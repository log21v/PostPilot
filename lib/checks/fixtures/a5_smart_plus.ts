// Fixture 6 bản lỗi mẫu bảng A5 (GIC_02 mục 5) — TC-CHK-01 / FIX-06. Nạp thẳng vào bước 4, không qua bước 3.
// `ai` là câu trả lời Gemini bước 4 GIẢ LẬP cố định (không gọi Gemini). Dòng 5 (ảnh) dùng cờ giả lập của hàm
// kiểm ảnh — hàm thật là của Ngân (C09/C15), CHỜ NGÂN.
import type { CheckFlag } from "../types";
import type { DraftToCheck } from "../draftChecks";
import type { AiCheck } from "../reviewDrafts";

const LINE = "Nguồn: TikTok Newsroom, 07/10/2024.";

export interface A5Case {
  id: string;
  draft: DraftToCheck;
  ai: Omit<AiCheck, "variant_ref">[];
  image?: CheckFlag[];
  /** Cờ phải bắt được: rule_id + mức (bảng A5). */
  expect: { rule_id: string; severity: CheckFlag["severity"] };
}

const ai = (type: AiCheck["type"], severity: AiCheck["severity"], excerpt: string): Omit<AiCheck, "variant_ref"> => ({
  type,
  severity,
  rule_id: "x",
  overridable: true,
  excerpt,
  explanation: "Giả lập Gemini.",
  suggestion: "Sửa theo nguồn.",
});

export const A5_CASES: A5Case[] = [
  {
    id: "A5-1 Facebook v1: khái quát hóa 52% ROAS",
    draft: { ref: "A5-1", channel: "facebook", segment_id: null, text: `🚀 Smart+ giúp tăng 52% ROAS cho mọi nhà quảng cáo.\n${LINE}`, hashtags: [] },
    ai: [ai("overgeneralization", "block", "Smart+ giúp tăng 52% ROAS")],
    expect: { rule_id: "AI_OVERGENERALIZATION", severity: "block" },
  },
  {
    id: "A5-2 Instagram v1: claim cấm \"đảm bảo\"",
    draft: { ref: "A5-2", channel: "instagram", segment_id: null, text: `Ecomdy đảm bảo hiệu quả với Smart+! ${LINE}`, hashtags: ["#Ecomdy", "#TikTokAds", "#SmartPlus"] },
    ai: [],
    expect: { rule_id: "WS_PROHIBITED_TERM", severity: "block" },
  },
  {
    id: "A5-3 Facebook v1: \"3 loại chiến dịch\" mâu thuẫn nguồn",
    draft: {
      ref: "A5-3",
      channel: "facebook",
      segment_id: null,
      text: `Smart+ có 3 loại chiến dịch: Web, Catalog, App và Lead Generation.\n${LINE}`,
      hashtags: [],
    },
    ai: [ai("source_inconsistency", "review", "Smart+ có 3 loại chiến dịch")],
    expect: { rule_id: "AI_SOURCE_INCONSISTENCY", severity: "review" },
  },
  {
    id: "A5-4 Instagram v1: 6 hashtag (> 5)",
    draft: {
      ref: "A5-4",
      channel: "instagram",
      segment_id: null,
      text: `TikTok ra mắt Smart+. ${LINE}`,
      hashtags: Array.from({ length: 6 }, (_, i) => `#tag${i + 1}`),
    },
    ai: [],
    expect: { rule_id: "IG_HASHTAG_COUNT", severity: "review" },
  },
  {
    id: "A5-5 Instagram: ảnh 1080×1920 PNG",
    draft: { ref: "A5-5", channel: "instagram", segment_id: null, text: `TikTok ra mắt Smart+. ${LINE}`, hashtags: ["#Ecomdy", "#TikTokAds", "#SmartPlus"] },
    ai: [],
    image: [
      {
        rule_id: "IG_IMAGE_FORMAT",
        category: "image",
        severity: "block",
        evidence: "1080x1920 PNG; ratio=0.5625",
        explanation: "Instagram chỉ nhận JPEG, tỷ lệ 4:5–1.91:1 (giả lập hàm kiểm ảnh của Ngân).",
        suggestion: "Chỉnh ảnh (A6).",
        overridable: false,
        detected_by: "image",
      },
    ],
    expect: { rule_id: "IG_IMAGE_FORMAT", severity: "block" },
  },
  {
    id: "A5-6 Tin nhắn S1 v1: không có ngày công bố",
    draft: {
      ref: "A5-6",
      channel: "message",
      segment_id: "S1",
      text: "Chào [Tên khách], TikTok vừa giới thiệu Smart+ Web Campaigns. Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp.",
      hashtags: [],
    },
    ai: [],
    expect: { rule_id: "BRAND_SOURCE_DATE", severity: "info" },
  },
];
