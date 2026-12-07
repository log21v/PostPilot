// Người giữ: Thùy (C11). Hồ sơ thương hiệu TẠM để dựng prompt bước 3 và test.
// Thay bằng BrandProfile của workspace khi Ngân gộp C04/C06. Không sửa lib/types/.
// Không ghi tên, logo, hashtag của studio thật (D18): chỉ "Nắng Sân Trường Studio" (NST).

export interface BrandHashtagRange {
  min: number;
  max: number;
}

export type SocialHashtagChannel = "facebook" | "instagram";

/**
 * Cấu hình số hashtag theo kênh (Long chốt 03/12/2026):
 * - Instagram: luôn đúng 5 hashtag (`{ min: 5, max: 5 }`).
 * - Facebook: 1–3 hashtag (`{ min: 1, max: 3 }`, Long 07/12/2026): hashtag thương hiệu + hashtag chủ đề.
 * - Email/tin nhắn: không dùng hashtag.
 * Giữ tương thích ngược nếu hồ sơ cũ (ví dụ dữ liệu DB cũ) chỉ lưu `min`/`max` chung.
 */
export interface BrandHashtagConfig {
  instagram?: BrandHashtagRange;
  facebook?: BrandHashtagRange;
  min?: number;
  max?: number;
  suggested: string[];
  /** Long 07/12 (khung 5 loại): hashtag thương hiệu cố định mọi bài, nhập 1 lần trong Hồ sơ DN. */
  brandTag?: string;
  /** Hashtag tagline hoặc chiến dịch đang chạy (Hồ sơ DN, theo từng đợt). */
  campaignTag?: string;
  /** Khu vực doanh nghiệp bán (Hồ sơ DN) để chọn hashtag vị trí khi bài có yếu tố địa phương. */
  region?: string;
}

export const DEFAULT_CHANNEL_HASHTAG_RANGES: Readonly<Record<SocialHashtagChannel, BrandHashtagRange>> = {
  instagram: { min: 5, max: 5 },
  facebook: { min: 1, max: 3 },
};

/**
 * Lấy khoảng số hashtag cho kênh mạng xã hội.
 * Ưu tiên cấu hình riêng theo kênh; nếu hồ sơ cũ chỉ có `min`/`max` chung thì fallback về đó;
 * nếu thiếu thì dùng mặc định theo kênh (Instagram: 5–5, Facebook: 1–3).
 */
export function resolveChannelHashtagRange(
  hashtags: BrandHashtagConfig | undefined,
  channel: SocialHashtagChannel,
): BrandHashtagRange {
  const perChannel = hashtags?.[channel];
  if (perChannel && Number.isFinite(perChannel.min) && Number.isFinite(perChannel.max)) {
    return { min: perChannel.min, max: perChannel.max };
  }
  if (
    hashtags &&
    typeof hashtags.min === "number" &&
    typeof hashtags.max === "number" &&
    Number.isFinite(hashtags.min) &&
    Number.isFinite(hashtags.max)
  ) {
    return { min: hashtags.min, max: hashtags.max };
  }
  return DEFAULT_CHANNEL_HASHTAG_RANGES[channel];
}

function formatRangeVi(range: BrandHashtagRange): string {
  return range.min === range.max ? `đúng ${range.min}` : `từ ${range.min} đến ${range.max}`;
}

/**
 * Chỉ dẫn hashtag dùng chung cho prompt bước 3 (toàn bộ kênh) và `aiEditDraft` (theo 1 kênh cụ thể).
 */
/** Hashtag có dấu # ở đầu, bỏ khoảng trắng; rỗng nếu không có chữ. */
function asTag(raw: string | undefined): string {
  const core = (raw ?? "").trim().replace(/^#+/, "").replace(/\s+/g, "");
  return core ? `#${core}` : "";
}

/**
 * Khung 5 loại hashtag (Long 07/12/2026, mục #1): (1) thương hiệu, cố định; (2) tagline/chiến dịch; (3) chủ đề hoặc
 * sản phẩm của bài; (4) vị trí địa lý khi bài có yếu tố địa phương; (5) mục đích bài (khuyến mãi, tuyển dụng, mẹo…).
 */
function hashtagFramework(hashtags: BrandHashtagConfig | undefined): string {
  const brandTag = asTag(hashtags?.brandTag);
  const campaignTag = asTag(hashtags?.campaignTag);
  const region = (hashtags?.region ?? "").trim();
  return [
    `KHUNG 5 LOẠI HASHTAG, xếp đúng thứ tự: (1) thương hiệu: ${brandTag ? `dùng đúng ${brandTag}` : "1 hashtag tên thương hiệu viết liền"}`,
    `(2) tagline hoặc chiến dịch: ${campaignTag ? `dùng đúng ${campaignTag}` : "bỏ qua nếu bài không thuộc chiến dịch nào"}`,
    "(3) chủ đề hoặc sản phẩm chính của bài",
    `(4) vị trí: ${region ? `chỉ khi bài có yếu tố địa phương, lấy theo khu vực "${region}"` : "chỉ khi bài nêu rõ địa điểm"}`,
    "(5) mục đích bài (ví dụ #KhuyenMai, #TuyenDung, #MeoHay).",
    "Thiếu loại nào thì bỏ loại đó, không bịa cho đủ.",
  ].join("; ");
}

export function buildHashtagGuidance(
  hashtags: BrandHashtagConfig | undefined,
  channel?: "facebook" | "instagram" | "tiktok" | "email" | "message",
): string {
  const igRange = resolveChannelHashtagRange(hashtags, "instagram");
  const fbRange = resolveChannelHashtagRange(hashtags, "facebook");
  const suggested = (hashtags?.suggested ?? []).filter(Boolean);
  const suggestedPart = suggested.length ? ` Gợi ý hashtag của thương hiệu: ${suggested.join(" ")} (chỉ dùng khi đúng nội dung bài).` : "";
  const commonQuality =
    "Mọi hashtag phải liên quan trực tiếp đến nội dung bài viết; KHÔNG dùng hashtag chứa từ nhạy cảm hoặc từ gốc nhạy cảm.";
  const framework = hashtagFramework(hashtags);
  const brandTag = asTag(hashtags?.brandTag);
  const fbPart = `Hashtag (Facebook): ${formatRangeVi(fbRange)} hashtag, chỉ loại (1) thương hiệu${brandTag ? ` ${brandTag}` : ""} và (3) chủ đề (hashtag gần như không giúp tăng tiếp cận trên Facebook, không thêm cho đủ số).`;
  const igPart = `Hashtag (Instagram): luôn ${formatRangeVi(igRange)} hashtag theo khung 5 loại (từ hashtag thứ 6 Instagram không tính).`;
  const ttPart = `Hashtag (TikTok): 3–5 hashtag ngắn, trộn hashtag rộng và hashtag hẹp đúng chủ đề video, có loại (1) thương hiệu${brandTag ? ` ${brandTag}` : ""} (hashtag trên TikTok kiêm từ khóa tìm kiếm).`;

  if (channel === "email" || channel === "message") {
    return "Hashtag: Email và tin nhắn KHÔNG dùng hashtag (trả `hashtags: []`).";
  }
  if (channel === "instagram") return `${igPart} ${framework} ${commonQuality}${suggestedPart}`;
  if (channel === "facebook") return `${fbPart} ${commonQuality}${suggestedPart}`;
  if (channel === "tiktok") return `${ttPart} ${framework} ${commonQuality}${suggestedPart}`;
  return [
    framework,
    igPart,
    fbPart,
    ttPart,
    "Email và tin nhắn KHÔNG dùng hashtag (`hashtags: []`).",
    `${commonQuality}${suggestedPart}`,
  ].join(" ");
}

/** Chỉ dẫn giới hạn số chữ theo hồ sơ thương hiệu cho prompt viết/sửa bài. */
export function buildWordLimitsGuidance(
  wordLimits: BrandProfileDraft["word_limits"],
  channel?: "facebook" | "instagram" | "tiktok" | "email" | "message",
): string {
  if (!wordLimits) return "";
  const parts: string[] = [];
  const fmt = (label: string, lim?: { min?: number; max?: number }) => {
    if (!lim) return;
    if (lim.min !== undefined && lim.max !== undefined) parts.push(`${label} ${lim.min}–${lim.max} chữ`);
    else if (lim.min !== undefined) parts.push(`${label} tối thiểu ${lim.min} chữ`);
    else if (lim.max !== undefined) parts.push(`${label} tối đa ${lim.max} chữ`);
  };
  if (!channel || channel === "facebook") fmt("Facebook", wordLimits.facebook);
  if (!channel || channel === "instagram") fmt("Instagram", wordLimits.instagram);
  if (parts.length === 0) return "";
  return `Giới hạn độ dài theo hồ sơ thương hiệu: ${parts.join("; ")}.`;
}

export interface BrandProfileDraft {
  workspace_id: string;
  name: string;
  /** Giọng văn, xưng hô, cấu trúc bài. */
  voice: string[];
  /** Từ/claim cấm (đưa vào prompt; bước 4 kiểm lại bằng code và Gemini). */
  banned_terms: string[];
  banned_topics: string[];
  default_cta: string;
  /** Quy tắc riêng, ví dụ luôn ghi nguồn + ngày khi nói về cập nhật nền tảng. */
  rules: string[];
  hashtags: BrandHashtagConfig;
  /** Giới hạn số chữ theo giọng văn (không phải luật Meta). */
  word_limits?: Partial<Record<"facebook" | "instagram", { min?: number; max?: number }>>;
  /** Chân bài (Hồ sơ doanh nghiệp): tự gắn vào cuối bài Facebook/Instagram/TikTok, không đưa vào bước kiểm. */
  post_footer?: string;
  /** Long 07/12 (mục #6, cách A): chữ ký tự gắn vào cuối mọi bản nháp email; gỡ ra trước khi kiểm. */
  email_signature?: string;
  /** QC 07/12: mã ngành (Hồ sơ DN) để lấy văn phong ngành (industryPlaybook). */
  industry?: string;
  /** QC 07/12: mục tiêu kinh doanh (Hồ sơ DN) để chọn lời kêu gọi theo tầng phễu. */
  goals?: string[];
  /** Ghi chú mục tiêu kinh doanh (Hồ sơ DN). */
  goals_note?: string;
  /** Cách thương hiệu tự xưng (Hồ sơ DN), dùng cho prompt và luật BRAND_PRONOUN. */
  self_name?: string;
  /** Cách gọi người đọc (Hồ sơ DN), dùng cho prompt và đối chiếu giọng. */
  reader_name?: string;
  /** Các tính chất giọng văn đã chọn trong Hồ sơ DN (7 lựa chọn). */
  voice_traits?: string[];
  /** Giọng văn doanh nghiệp tự nhập thêm. */
  voice_custom?: string;
  /** Ghi chú giọng văn doanh nghiệp nhập thêm. */
  voice_notes?: string;
  /** Tính cách thương hiệu từ Hồ sơ DN. */
  personality?: string[];
  /** Điều cấm hứa / lưu ý tuân thủ riêng của ngành từ Hồ sơ DN. */
  industry_cautions?: string[];
}

/** GIC_02 mục 4.1 (Ecomdy demo). */
export const ECOMDY_DEMO_BRAND: BrandProfileDraft = {
  workspace_id: "ecomdy-demo",
  industry: "marketing_agency",
  name: "Ecomdy",
  voice: [
    "Chuyên nghiệp, rõ ràng, thân thiện; xưng \"Ecomdy\", gọi người đọc là \"bạn\".",
    "Câu ngắn; bài Facebook/Instagram chia đoạn ngắn 1–3 câu, cách nhau dòng trống; không dùng emoji.",
  ],
  // Long 06/12/2026: bỏ từ cấm viết cứng; từ không dùng lấy từ hồ sơ doanh nghiệp (businessProfile.ts) + luật chính sách chung (lib/policy).
  banned_terms: [],
  banned_topics: ["chính trị", "tôn giáo", "giới tính", "so sánh hạ thấp đối thủ"],
  default_cta: "Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp.",
  rules: [
    "Khi nói về cập nhật của nền tảng, luôn ghi nguồn và ngày công bố.",
    "Giữ tên sản phẩm bằng tiếng Anh (Smart+, GMV Max).",
  ],
  hashtags: {
    instagram: { min: 5, max: 5 },
    facebook: { min: 1, max: 3 },
    suggested: ["#Ecomdy", "#TikTokAds"],
  },
};

/** GIC_10 mục 3 và B05 mục 1 (Nắng Sân Trường Studio, hư cấu demo dựng trên dữ liệu đã ẩn danh). */
export const NST_DEMO_BRAND: BrandProfileDraft = {
  workspace_id: "nang-san-truong-studio",
  industry: "photography_events",
  name: "Nắng Sân Trường Studio",
  voice: [
    "Xưng \"NST\" hoặc \"tụi mình\"; gọi người đọc \"các bạn\", \"lớp mình\". Không dùng \"quý khách\".",
    "Ấm, hoài niệm nhẹ, vui tươi; nói về khoảnh khắc và kỷ niệm, không khoe thiết bị.",
    "Câu ngắn 8–15 chữ; mở bài bằng 1 câu gợi cảm xúc rồi mới tới thông tin.",
    "Facebook: câu mở cảm xúc → ưu đãi (ngày, mức) → cách đăng ký → CTA, 60–120 chữ.",
    "Instagram: 1–2 câu cảm xúc + 1 dòng ưu đãi + CTA inbox, dưới 60 chữ.",
    "Không dùng emoji. Không viết hoa cả câu.",
  ],
  banned_terms: [],
  banned_topics: [
    "chính trị",
    "tôn giáo",
    "ngoại hình học sinh",
    "áp lực điểm số",
    "tên trường/lớp cụ thể khi chưa được phép",
    "so sánh hạ thấp studio khác",
  ],
  default_cta: "Nhắn tin cho NST để giữ lịch chụp cho lớp mình nhé.",
  rules: ["Mọi ngày, mức ưu đãi, quà tặng phải có trong brief đang hiệu lực."],
  hashtags: {
    instagram: { min: 5, max: 5 },
    facebook: { min: 1, max: 3 },
    suggested: ["#NangSanTruongStudio", "#KyYeuDaNang", "#KyYeu2027"],
  },
  word_limits: { facebook: { min: 60, max: 120 }, instagram: { max: 59 } },
};

export const DEMO_BRANDS: Readonly<Record<string, BrandProfileDraft>> = {
  [ECOMDY_DEMO_BRAND.workspace_id]: ECOMDY_DEMO_BRAND,
  [NST_DEMO_BRAND.workspace_id]: NST_DEMO_BRAND,
};
