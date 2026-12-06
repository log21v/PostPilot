// Người giữ: Thùy. Hồ sơ doanh nghiệp: phần dùng chung cho trình duyệt và server (không gọi Gemini, không đọc DB).
// Danh sách ngành, lược đồ thông tin nhập và hồ sơ AI, chuyển hồ sơ đã xác nhận sang dạng pipeline viết bài.
import { z } from "zod";
import type { BrandProfileDraft } from "./brand";
import type { AudienceSegmentDraft } from "./segments";

// ---------------------------------------------------------------------------------------------
// Ngành nghề (danh sách chọn, theo góp ý mentor). `hint` chỉ đưa vào prompt, không hiện cho người dùng.

export interface IndustryOption {
  id: string;
  label: string;
  hint: string;
}

export const INDUSTRIES: readonly IndustryOption[] = [
  {
    id: "education",
    label: "Giáo dục – đào tạo",
    hint: "Trung tâm cho học sinh tiểu học/THCS/THPT: người quyết định mua là PHỤ HUYNH, không phải học sinh. Giọng tươi sáng, hướng về tương lai, không gây áp lực điểm số, không hứa đỗ/điểm chắc chắn.",
  },
  { id: "photography_events", label: "Nhiếp ảnh – sự kiện", hint: "Khoảnh khắc, kỷ niệm; người đặt có thể là đại diện nhóm/lớp; ảnh có người cần đồng ý." },
  { id: "food_beverage", label: "Ăn uống – nhà hàng – cà phê", hint: "Không nói quá công dụng sức khỏe của món ăn/đồ uống; đồ uống có cồn chỉ cho người đủ tuổi." },
  { id: "beauty_spa", label: "Làm đẹp – spa – thẩm mỹ", hint: "Không hứa kết quả trước/sau, không gọi thẳng khuyết điểm người đọc; thủ thuật xâm lấn là nhóm hạn chế." },
  { id: "health", label: "Y tế – sức khỏe – nhà thuốc", hint: "Không hứa chữa khỏi, không nêu bệnh của người đọc; thuốc kê đơn là nhóm hạn chế." },
  { id: "retail_fashion", label: "Bán lẻ – thời trang – phụ kiện", hint: "Không dùng từ gợi hàng nhái, không tạo khan hiếm giả." },
  { id: "ecommerce", label: "Thương mại điện tử – bán hàng online", hint: "Không so sánh hạ thấp đối thủ, không khan hiếm giả." },
  { id: "real_estate", label: "Bất động sản – nhà ở", hint: "Danh mục đặc biệt: không phân biệt đối xử, không hứa sinh lời." },
  { id: "finance_insurance", label: "Tài chính – ngân hàng – bảo hiểm", hint: "Không hứa lợi nhuận, không 'không rủi ro'; tín dụng là danh mục đặc biệt." },
  { id: "recruitment", label: "Tuyển dụng – nhân sự", hint: "Danh mục đặc biệt: không giới hạn giới tính, tuổi, vùng miền." },
  { id: "travel_hospitality", label: "Du lịch – khách sạn – lưu trú", hint: "Giá và ưu đãi phải có điều kiện rõ." },
  { id: "tech_software", label: "Công nghệ – phần mềm", hint: "Người mua thường là chủ doanh nghiệp hoặc trưởng bộ phận, không phải người dùng cuối." },
  { id: "marketing_agency", label: "Marketing – quảng cáo – agency", hint: "Khách là doanh nghiệp (B2B); không hứa chỉ số chắc chắn." },
  { id: "home_services", label: "Dịch vụ gia đình – sửa chữa", hint: "Nhấn sự tin cậy, an toàn, đúng hẹn." },
  { id: "other", label: "Khác (tự nhập)", hint: "Suy ra từ mô tả sản phẩm/dịch vụ." },
];

export const BUSINESS_GOALS = [
  { id: "awareness", label: "Tăng nhận diện thương hiệu" },
  { id: "leads", label: "Có thêm khách hàng tiềm năng" },
  { id: "sales", label: "Tăng đơn hàng / doanh số" },
  { id: "retention", label: "Giữ chân khách hàng cũ" },
  { id: "community", label: "Xây dựng cộng đồng" },
  { id: "launch", label: "Ra mắt sản phẩm / dịch vụ mới" },
] as const;

export const VOICE_TRAITS = [
  "Trang trọng",
  "Thân thiện",
  "Trẻ trung",
  "Chuyên nghiệp",
  "Ấm áp",
  "Truyền cảm hứng",
  "Hài hước nhẹ",
  "Tươi sáng",
  "Điềm đạm",
  "Sang trọng",
] as const;

const short = (max: number) => z.string().trim().max(max);

/** Thông tin doanh nghiệp tự nhập (Phần A). */
export const BusinessInputSchema = z.object({
  brandName: short(120).min(1, "Hãy nhập tên thương hiệu."),
  logoAssetId: z.uuid().nullable().optional(),
  industry: z.enum(INDUSTRIES.map((i) => i.id) as [string, ...string[]]),
  industryOther: short(120).optional().default(""),
  products: short(1000).min(1, "Hãy mô tả sản phẩm hoặc dịch vụ chính."),
  region: short(200).optional().default(""),
  goals: z.array(z.enum(BUSINESS_GOALS.map((g) => g.id) as [string, ...string[]])).max(6).default([]),
  goalsNote: short(500).optional().default(""),
  voiceTraits: z.array(z.enum(VOICE_TRAITS)).max(5).default([]),
  selfName: short(60).optional().default(""),
  readerName: short(60).optional().default(""),
  voiceNotes: short(1000).optional().default(""),
  sampleUrls: z.array(z.url().max(2048)).max(5).default([]),
  referenceAssetIds: z.array(z.uuid()).max(6).default([]),
});
export type BusinessInput = z.infer<typeof BusinessInputSchema>;

// ---------------------------------------------------------------------------------------------
// Hồ sơ do AI suy ra (Phần B). Người dùng sửa được mọi trường trước khi xác nhận.

// Đầu ra AI có thể lệch nhẹ (hashtag thiếu #, mảng dài hơn, chữ dài hơn): tự chuẩn hóa thay vì từ chối cả hồ sơ.
const clip = (n: number) => z.string().transform((v) => v.trim().slice(0, n));
const req = (n: number) => clip(n).refine((v) => v.length > 0, { message: "Không được để trống." });
const list = (each: number, max: number) =>
  z.array(z.string()).transform((arr) => arr.map((v) => v.trim().slice(0, each)).filter(Boolean).slice(0, max));
const intIn = (min: number, max: number) => z.number().transform((v) => Math.min(max, Math.max(min, Math.round(v))));

/** Hashtag: bỏ dấu cách và ký tự lạ, tự thêm #, bỏ cái không hợp lệ; tối đa 5. */
export function normalizeHashtags(arr: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of arr) {
    const body = raw.trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "");
    if (body.length < 2 || body.length > 40) continue;
    const tag = `#${body}`;
    if (!out.some((t) => t.toLocaleLowerCase("vi") === tag.toLocaleLowerCase("vi"))) out.push(tag);
    if (out.length >= 5) break;
  }
  return out;
}

export const AiSegmentSchema = z.object({
  code: clip(4),
  name: req(80),
  criteria: req(300),
});

export const AiProfileSchema = z.object({
  summary: req(600),
  personality: list(60, 6),
  audience: z.object({
    buyer: req(300),
    user: req(300),
    note: clip(400),
  }),
  segments: z.array(AiSegmentSchema).transform((arr) => arr.slice(0, 5)),
  voice: z.object({
    selfName: req(60),
    readerName: req(60),
    style: list(200, 6).refine((v) => v.length > 0, { message: "Cần ít nhất 1 quy tắc giọng văn." }),
  }),
  bannedTerms: list(60, 30),
  bannedTopics: list(100, 15),
  industryCautions: list(200, 8),
  defaultCta: req(200),
  suggestedHashtags: z.array(z.string()).transform(normalizeHashtags),
  wordLimits: z.object({
    facebook: z.object({ min: intIn(20, 400), max: intIn(30, 600) }),
    instagram: z.object({ max: intIn(20, 300) }),
  }),
});
export type AiProfile = z.infer<typeof AiProfileSchema>;

export function industryOf(id: string): IndustryOption {
  return INDUSTRIES.find((i) => i.id === id) ?? INDUSTRIES[INDUSTRIES.length - 1];
}

/** Chuẩn hóa đầu ra AI: bỏ trùng, cắt số lượng, đánh lại mã nhóm S1… theo thứ tự. */
export function normalizeAiProfile(raw: AiProfile): AiProfile {
  const uniq = (arr: readonly string[]) => {
    const seen = new Set<string>();
    return arr
      .map((x) => x.trim())
      .filter((x) => {
        const k = x.toLocaleLowerCase("vi");
        if (!x || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  };
  const fbMin = Math.min(raw.wordLimits.facebook.min, raw.wordLimits.facebook.max);
  const fbMax = Math.max(raw.wordLimits.facebook.min, raw.wordLimits.facebook.max);
  return {
    ...raw,
    personality: uniq(raw.personality).slice(0, 6),
    segments: raw.segments.slice(0, 5).map((s, i) => ({ ...s, code: `S${i + 1}` })),
    bannedTerms: uniq(raw.bannedTerms.map((t) => t.toLocaleLowerCase("vi"))).slice(0, 30),
    bannedTopics: uniq(raw.bannedTopics).slice(0, 15),
    industryCautions: uniq(raw.industryCautions).slice(0, 8),
    suggestedHashtags: uniq(raw.suggestedHashtags).slice(0, 5),
    voice: { ...raw.voice, style: uniq(raw.voice.style).slice(0, 6) },
    wordLimits: { facebook: { min: fbMin, max: fbMax }, instagram: raw.wordLimits.instagram },
  };
}

// ---------------------------------------------------------------------------------------------
// Hồ sơ đã xác nhận → dạng pipeline viết bài đang dùng.

export function profileToBrandDraft(workspaceSlug: string, input: BusinessInput, ai: AiProfile): BrandProfileDraft {
  const ind = industryOf(input.industry);
  return {
    workspace_id: workspaceSlug,
    name: input.brandName,
    voice: [
      `Xưng "${ai.voice.selfName}"; gọi người đọc "${ai.voice.readerName}".`,
      `Người quyết định mua: ${ai.audience.buyer}. Người dùng: ${ai.audience.user}. ${ai.audience.note}`.trim(),
      ...ai.voice.style,
    ],
    banned_terms: ai.bannedTerms,
    banned_topics: ai.bannedTopics,
    default_cta: ai.defaultCta,
    rules: [
      `Ngành: ${ind.id === "other" ? input.industryOther || "Khác" : ind.label}. ${ai.summary}`,
      ...ai.industryCautions,
    ],
    hashtags: {
      instagram: { min: 5, max: 5 },
      facebook: { min: 3, max: 7 },
      suggested: ai.suggestedHashtags,
    },
    word_limits: { facebook: ai.wordLimits.facebook, instagram: { max: ai.wordLimits.instagram.max } },
  };
}

export function profileToSegments(ai: AiProfile): AudienceSegmentDraft[] {
  return ai.segments.map((s) => ({ id: s.code, name: s.name, criteria: s.criteria }));
}
