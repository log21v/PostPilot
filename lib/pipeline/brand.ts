// Người giữ: Thùy (C11). Hồ sơ thương hiệu TẠM để dựng prompt bước 3 và test.
// Thay bằng BrandProfile của workspace khi Ngân gộp C04/C06. Không sửa lib/types/.
// Không ghi tên, logo, hashtag của studio thật (D18): chỉ "Nắng Sân Trường Studio" (NST).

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
  hashtags: { min: number; max: number; suggested: string[] };
  /** Giới hạn số chữ theo giọng văn (không phải luật Meta). */
  word_limits?: Partial<Record<"facebook" | "instagram", { min?: number; max?: number }>>;
  /** Emoji thương hiệu không dùng. */
  banned_emojis?: string[];
}

/** GIC_02 mục 4.1 (Ecomdy demo). */
export const ECOMDY_DEMO_BRAND: BrandProfileDraft = {
  workspace_id: "ecomdy-demo",
  name: "Ecomdy",
  voice: [
    "Chuyên nghiệp, rõ ràng, thân thiện; xưng \"Ecomdy\", gọi người đọc là \"bạn\".",
    "Câu ngắn; emoji vừa phải (tối đa 3 mỗi bài), dùng làm điểm nhấn đầu dòng; bài Facebook/Instagram chia đoạn ngắn 1–3 câu, cách nhau dòng trống.",
  ],
  banned_terms: ["đảm bảo", "cam kết hiệu quả", "100%", "tốt nhất thị trường", "chắc chắn tăng"],
  banned_topics: ["chính trị", "tôn giáo", "giới tính", "so sánh hạ thấp đối thủ"],
  default_cta: "Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp.",
  rules: [
    "Khi nói về cập nhật của nền tảng, luôn ghi nguồn và ngày công bố.",
    "Giữ tên sản phẩm bằng tiếng Anh (Smart+, GMV Max).",
  ],
  hashtags: { min: 3, max: 5, suggested: ["#Ecomdy", "#TikTokAds"] },
};

/** GIC_10 mục 3 và B05 mục 1 (Nắng Sân Trường Studio, hư cấu demo dựng trên dữ liệu đã ẩn danh). */
export const NST_DEMO_BRAND: BrandProfileDraft = {
  workspace_id: "nang-san-truong-studio",
  name: "Nắng Sân Trường Studio",
  voice: [
    "Xưng \"NST\" hoặc \"tụi mình\"; gọi người đọc \"các bạn\", \"lớp mình\". Không dùng \"quý khách\".",
    "Ấm, hoài niệm nhẹ, vui tươi; nói về khoảnh khắc và kỷ niệm, không khoe thiết bị.",
    "Câu ngắn 8–15 chữ; mở bài bằng 1 câu gợi cảm xúc rồi mới tới thông tin.",
    "Facebook: câu mở cảm xúc → ưu đãi (ngày, mức) → cách đăng ký → CTA, 60–120 chữ.",
    "Instagram: 1–2 câu cảm xúc + 1 dòng ưu đãi + CTA inbox, dưới 60 chữ.",
    "Emoji 2–5 mỗi bài; không dùng emoji tiền. Không viết hoa cả câu.",
  ],
  banned_terms: ["đảm bảo", "cam kết", "100%", "rẻ nhất", "đẹp nhất", "số 1", "duy nhất", "chắc chắn"],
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
  hashtags: { min: 3, max: 5, suggested: ["#NangSanTruongStudio", "#KyYeuDaNang", "#KyYeu2027"] },
  word_limits: { facebook: { min: 60, max: 120 }, instagram: { max: 59 } },
  // GIC_10 mục 3 và GIC_07 F-B2-13: không dùng 🔥💯 hay emoji tiền.
  banned_emojis: ["🔥", "💯", "💰", "💵", "💸", "🤑"],
};

export const DEMO_BRANDS: Readonly<Record<string, BrandProfileDraft>> = {
  [ECOMDY_DEMO_BRAND.workspace_id]: ECOMDY_DEMO_BRAND,
  [NST_DEMO_BRAND.workspace_id]: NST_DEMO_BRAND,
};
