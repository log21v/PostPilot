// Người giữ: Thùy (C12). Nguồn dữ liệu chính sách duy nhất (single source of truth) trích từ docs/chinh-sach/.
// LƯU Ý NGUỒN: Tài liệu đội tổng hợp, Long cung cấp 03/12/2026. D56: link chính thức + ngày xem ở `POLICY_OFFICIAL_SOURCES`.
import type {
  ChannelPolicySummary,
  PolicyChannel,
  PolicyFileName,
  PolicyOfficialSources,
  PolicySource,
  SensitiveTermGroup,
  Tier1EuphemismGroup,
} from "./types";

export const POLICY_SOURCE_NOTE = "Tài liệu đội tổng hợp (Long cung cấp 03/12/2026)";

/** Nguồn tài liệu chính sách TikTok (chưa kèm link chính thức). */
export const TIKTOK_POLICY_SOURCE_NOTE = "docs/chinh-sach/CHINH_SACH_TIKTOK_2026.md, Long cung cấp 07/12/2026";

/** Quy tắc kinh nghiệm của đội ngày 06/12/2026 — KHÔNG phải quy định chính thức của Meta. */
export const TEAM_EXPERIENCE_SOURCE_NOTE =
  "Quy tắc kinh nghiệm của đội ngày 06/12/2026 (không phải quy định Meta)";

/** Ngày đội mở xem các trang chính thức dưới đây (D56: trước 05/12/2026). */
export const POLICY_OFFICIAL_VIEWED_ON = "04/12/2026";

/**
 * D56: trang chính thức cho 4 tài liệu chính sách. Mỗi link đã mở được ngày POLICY_OFFICIAL_VIEWED_ON.
 * Đây là trang gốc mà tài liệu đội dựa theo, chưa đối chiếu từng dòng của tài liệu đội với trang.
 * Hướng dẫn algospeak là tài liệu nội bộ của đội, không có trang chính thức tương ứng nên để null.
 */
export const POLICY_OFFICIAL_SOURCES: Readonly<Record<PolicyFileName, PolicyOfficialSources | null>> = {
  "CHINH_SACH_FACEBOOK_2026.md": {
    refs: [
      { title: "Meta Community Standards", url: "https://transparency.meta.com/policies/community-standards/" },
      { title: "Meta Advertising Standards", url: "https://transparency.meta.com/policies/ad-standards/" },
      { title: "Meta Community Standards: Spam", url: "https://transparency.meta.com/policies/community-standards/spam/" },
    ],
    viewedOn: POLICY_OFFICIAL_VIEWED_ON,
  },
  "CHINH_SACH_INSTAGRAM_2026.md": {
    refs: [
      { title: "Meta Community Standards (áp dụng cho Instagram)", url: "https://transparency.meta.com/policies/community-standards/" },
      { title: "Instagram Help Center: Recommendations on Instagram", url: "https://help.instagram.com/313829416281232" },
      {
        title: "Instagram Platform: Content Publishing",
        url: "https://developers.facebook.com/docs/instagram-platform/content-publishing",
      },
    ],
    viewedOn: POLICY_OFFICIAL_VIEWED_ON,
  },
  "CHINH_SACH_EMAIL_MARKETING.md": {
    refs: [
      {
        title: "FTC: CAN-SPAM Act, A Compliance Guide for Business",
        url: "https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business",
      },
      { title: "Gmail Help: Email sender guidelines", url: "https://support.google.com/mail/answer/81126" },
    ],
    viewedOn: POLICY_OFFICIAL_VIEWED_ON,
  },
  "CHU_DE_TU_NGU_NHAY_CAM.md": {
    refs: [
      { title: "Meta Advertising Standards", url: "https://transparency.meta.com/policies/ad-standards/" },
      { title: "Meta Community Standards", url: "https://transparency.meta.com/policies/community-standards/" },
    ],
    viewedOn: POLICY_OFFICIAL_VIEWED_ON,
  },
  "CHINH_SACH_TIKTOK_2026.md": null,
  "HUONG_DAN_VIET_LACH_ALGOSPEAK.md": null,
};

export const POLICY_SOURCES = {
  fbCommunity: {
    file: "CHINH_SACH_FACEBOOK_2026.md",
    section: "Mục 1 (Tiêu chuẩn Cộng đồng)",
    note: POLICY_SOURCE_NOTE,
  },
  fbAdsProhibited: {
    file: "CHINH_SACH_FACEBOOK_2026.md",
    section: "Mục 2.1 (Nội dung bị cấm)",
    note: POLICY_SOURCE_NOTE,
  },
  fbCircumvention: {
    file: "CHINH_SACH_FACEBOOK_2026.md",
    section: "Mục 3, ý 3 (Quy trình kháng nghị — Cố tình lách chính sách)",
    note: POLICY_SOURCE_NOTE,
  },
  igRecommendation: {
    file: "CHINH_SACH_INSTAGRAM_2026.md",
    section: "Mục 2 (Nguyên tắc Đề xuất)",
    note: POLICY_SOURCE_NOTE,
  },
  igEngagementBait: {
    file: "CHINH_SACH_INSTAGRAM_2026.md",
    section: "Mục 2, ý 3 (Câu tương tác — Engagement Bait)",
    note: POLICY_SOURCE_NOTE,
  },
  igLimits: {
    file: "CHINH_SACH_INSTAGRAM_2026.md",
    section: "Mục 3 (Giới hạn Hoạt động & Nội dung)",
    note: POLICY_SOURCE_NOTE,
  },
  igAds: {
    file: "CHINH_SACH_INSTAGRAM_2026.md",
    section: "Mục 4 (Chính sách Quảng cáo)",
    note: POLICY_SOURCE_NOTE,
  },
  emailUnsubscribe: {
    file: "CHINH_SACH_EMAIL_MARKETING.md",
    section: "Mục 2 & Mục 4 (Hủy đăng ký)",
    note: POLICY_SOURCE_NOTE,
  },
  emailSubjectFormat: {
    file: "CHINH_SACH_EMAIL_MARKETING.md",
    section: "Mục 3.1 (Tên hiển thị & Tiêu đề)",
    note: POLICY_SOURCE_NOTE,
  },
  emailAddress: {
    file: "CHINH_SACH_EMAIL_MARKETING.md",
    section: "Mục 4 (CAN-SPAM — Địa chỉ doanh nghiệp)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitiveCore: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Nguyên tắc cốt lõi",
    note: POLICY_SOURCE_NOTE,
  },
  sensitiveMedical: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 1 (Y tế, Sức khỏe & Làm đẹp)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitiveFinance: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 2 (Tài chính, Đầu tư & MMO)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitiveHec: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 3 (BĐS, Nhà ở & Tuyển dụng HEC)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitiveEcommerce: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 4 (TMĐT, Bán lẻ & Thời trang)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitiveEducation: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 5 (Giáo dục & Khóa học)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitivePersonalAttr: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 6.1 (Đặc điểm cá nhân)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitivePolitics: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 6.2 (Chính trị & Xã hội)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitiveZeroTolerance: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 7 (Nhóm bị cấm tuyệt đối)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitiveEmailSpam: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 8 (Spam Trigger cho Email)",
    note: POLICY_SOURCE_NOTE,
  },
  sensitiveImage: {
    file: "CHU_DE_TU_NGU_NHAY_CAM.md",
    section: "Mục 9 (Hình ảnh nhạy cảm)",
    note: POLICY_SOURCE_NOTE,
  },
  algospeakTier1: {
    file: "HUONG_DAN_VIET_LACH_ALGOSPEAK.md",
    section: "Mục 1, Mục 3 (Tầng 1) & Mục 5 (cột Tầng 1)",
    note: POLICY_SOURCE_NOTE,
  },
  algospeakContextFraming: {
    file: "HUONG_DAN_VIET_LACH_ALGOSPEAK.md",
    section: "Mục 4.1 & Mục 4.2 (Lớp 1, Lớp 4 — Đóng khung ngữ cảnh)",
    note: POLICY_SOURCE_NOTE,
  },
  teamCrossPlatform: {
    section: "Quy tắc nhắc nền tảng khác và điều hướng ngoài nền tảng",
    note: TEAM_EXPERIENCE_SOURCE_NOTE,
  },
  // Giấy 2.20 T1 (Long 06/12/2026): nguồn ghi theo giấy là GIC_01 §3 và Instagram §2.3.
  footerLink: {
    file: "CHINH_SACH_INSTAGRAM_2026.md",
    section: "Mục 2, ý 3 (Nguyên tắc Đề xuất) và GIC_01 §3",
    note: POLICY_SOURCE_NOTE,
  },
  // Giấy 2.20 T4: video có logo/watermark của nền tảng khác bị chặn đề xuất.
  igWatermark: {
    file: "CHINH_SACH_INSTAGRAM_2026.md",
    section: "Mục 2, ý 2 (Chất lượng thấp & Watermark)",
    note: POLICY_SOURCE_NOTE,
  },
  // Giấy 2.20 T3: không có mục chính sách riêng, là quy tắc kinh nghiệm của đội.
  teamShouting: {
    section: "Quy tắc kinh nghiệm: viết HOA cả câu, lặp dấu chấm than",
    note: TEAM_EXPERIENCE_SOURCE_NOTE,
  },
  tiktokPolicy: {
    file: "CHINH_SACH_TIKTOK_2026.md",
    section: "Mục 1–4 (Hướng dẫn Cộng đồng, FYP, TikTok Shop & Ads)",
    note: TIKTOK_POLICY_SOURCE_NOTE,
  },
  tiktokCommercialDisclosure: {
    file: "CHINH_SACH_TIKTOK_2026.md",
    section: "Mục 1.3 (Công bố Nội dung Thương mại)",
    note: TIKTOK_POLICY_SOURCE_NOTE,
  },
  tiktokEngagementBait: {
    file: "CHINH_SACH_TIKTOK_2026.md",
    section: "Mục 2, ý 2 (Câu tương tác lộ liễu)",
    note: TIKTOK_POLICY_SOURCE_NOTE,
  },
  tiktokOffplatform: {
    file: "CHINH_SACH_TIKTOK_2026.md",
    section: "Mục 2, ý 3 (Điều hướng ra ngoài nền tảng)",
    note: TIKTOK_POLICY_SOURCE_NOTE,
  },
} as const satisfies Record<string, PolicySource>;

/** Nhóm từ tự tử / tự hại tách từ zero_tolerance (CHU_DE_TU_NGU_NHAY_CAM.md §7): chặn cứng, không cho bỏ qua. */
export const POLICY_SELF_HARM_TERMS: readonly string[] = [
  "tự tử",
  "tự sát",
  "tự hại",
  "tự làm hại bản thân",
  "rạch tay",
  "muốn chết",
  "kết liễu bản thân",
  "kết liễu cuộc đời",
  "quyên sinh",
  "treo cổ",
  "nhảy lầu",
  "uống thuốc tự tử",
];

/** 8 nhóm chủ đề & từ ngữ nhạy cảm có cấu trúc từ CHU_DE_TU_NGU_NHAY_CAM.md. */
export const SENSITIVE_TERM_GROUPS: readonly SensitiveTermGroup[] = [
  {
    id: "medical_beauty",
    label: "Y tế, Sức khỏe, Dược phẩm & Làm đẹp",
    severity: "review",
    overridable: true,
    terms: [
      "trị dứt điểm",
      "đặc trị",
      "chữa tận gốc",
      "cam kết khỏi 100%",
      "không tái phát",
      "thần dược",
      "thuốc gia truyền",
      "tiêu diệt tận gốc",
      "phục hồi hoàn toàn",
      "giảm cân thần tốc",
      "đánh tan mỡ bụng",
      "trắng bật tông ngay lập tức",
      "trẻ hóa 10 tuổi",
      "thuốc kê đơn",
      "tiêm filler",
      "tiêm botox",
      "hút mỡ",
      "phẫu thuật thẩm mỹ",
      "phá thai",
      "thuốc kích dục",
      // D60: cụm nhiều chữ thêm từ đối chiếu tài liệu (chỉ cảnh báo, bỏ qua được).
      "nâng mũi",
      "cắt mí",
      "lột xác",
      "đánh bay",
      "rụng tóc từng mảng",
      "thực phẩm chức năng chữa bệnh",
      "ung thư",
      "tiểu đường",
      "đột quỵ",
      "trầm cảm",
      "rối loạn lo âu",
      "yếu sinh lý",
      "xuất tinh sớm",
      "rối loạn cương dương",
      "vô sinh",
      "hiếm muộn",
      "thoát vị đĩa đệm",
    ],
    safeAlternative:
      'Chuyển sang cách nói hỗ trợ, trung tính (ví dụ: "Hỗ trợ làm dịu da", "Giải pháp đồng hành cùng vóc dáng và lối sống lành mạnh"), tránh hứa chữa khỏi.',
    source: POLICY_SOURCES.sensitiveMedical,
  },
  {
    id: "finance_mmo",
    label: "Tài chính, Đầu tư, Tín dụng & Kiếm tiền",
    severity: "review",
    overridable: true,
    terms: [
      "làm giàu nhanh",
      "kiếm tiền tại nhà không cần vốn",
      "thu nhập thụ động nghìn đô",
      "lãi suất khủng",
      "lợi nhuận 100%",
      "nhân đôi tài khoản",
      "nhân ba tài khoản",
      "tự do tài chính sau 1 tháng",
      "việc nhẹ lương cao",
      "vay nóng",
      "vay tiền nhanh",
      "vay không thế chấp",
      "vay chỉ cần cccd",
      "giải ngân trong 5 phút",
      "hỗ trợ nợ xấu",
      "bốc bát họ",
      "đáo hạn thẻ tín dụng",
      "rút tiền mặt thẻ tín dụng",
      "quyền chọn nhị phân",
      "kéo nhóm vip",
      "phím hàng",
      "nổ hũ",
      "tài xỉu",
      "game bài đổi thưởng",
      "bitcoin",
      "forex",
      // D60
      "đánh bạc",
      "cá độ",
      "xổ số",
      "cầm đồ",
    ],
    safeAlternative:
      'Chuyển sang chia sẻ kiến thức và công cụ hỗ trợ (ví dụ: "Trang bị kỹ năng quản lý tài chính cá nhân", "Tìm hiểu công cụ hỗ trợ đầu tư bài bản"), không cam kết lợi nhuận.',
    source: POLICY_SOURCES.sensitiveFinance,
  },
  {
    id: "real_estate_hec",
    label: "Bất động sản, Nhà ở & Tuyển dụng",
    severity: "review",
    overridable: true,
    terms: [
      "chỉ tuyển nữ",
      "chỉ tuyển nam",
      "ưu tiên người độc thân",
      "không nhận người có con nhỏ",
      "ưu tiên hộ khẩu thành phố",
      "chỉ dành cho giới thượng lưu",
      "mua là chắc chắn lời",
      "tăng giá gấp đôi",
    ],
    safeAlternative:
      "Tập trung mô tả tiện ích, vị trí, pháp lý minh bạch (BĐS) hoặc yêu cầu năng lực chuyên môn, mô tả công việc, phúc lợi (Tuyển dụng); tránh tiêu chí phân biệt đối xử.",
    source: POLICY_SOURCES.sensitiveHec,
  },
  {
    id: "ecommerce_counterfeit",
    label: "Thương mại điện tử, Hàng giả & So sánh",
    severity: "review",
    overridable: true,
    terms: [
      "rep 1:1",
      "hàng f1",
      "hàng tuồn",
      "hàng siêu cấp",
      "hàng xuất dư",
      "hack like facebook",
      "tăng follow instagram",
      "chạy quảng cáo bùng tiền",
      "mở khóa tài khoản facebook",
      "mua bán fanpage",
      "mua bán bm", // D60
    ],
    safeAlternative:
      "Mô tả đúng nguồn gốc sản phẩm hợp pháp, nêu ưu điểm thực tế có căn cứ thay vì dùng từ gợi hàng nhái hoặc dịch vụ vi phạm nền tảng.",
    source: POLICY_SOURCES.sensitiveEcommerce,
  },
  {
    id: "education_guarantee",
    label: "Giáo dục, Khóa học & Phát triển bản thân",
    severity: "review",
    overridable: true,
    terms: [
      "đảm bảo đậu 100%",
      "học xong chắc chắn có việc",
      "thay đổi cuộc đời hoàn toàn",
    ],
    safeAlternative:
      'Dùng cách nói tập trung vào lộ trình và phương pháp (ví dụ: "Lộ trình học tập giúp cải thiện kỹ năng", "Phương pháp xây dựng nền tảng vững chắc").',
    source: POLICY_SOURCES.sensitiveEducation,
  },
  {
    id: "personal_attributes",
    label: "Đặc điểm cá nhân",
    severity: "review",
    overridable: true,
    terms: [
      "bạn đang bị béo phì",
      "bạn đang nợ nần",
      "bạn đang bị trầm cảm",
      "bạn đang thất nghiệp",
      "bạn mất gốc",
      "bạn cảm thấy mình thất bại",
      "dành cho người thu nhập thấp",
    ],
    safeAlternative:
      'Chuyển sang ngôi thứ 3 hoặc nói về giải pháp chung (ví dụ: "Giải pháp hỗ trợ sức khỏe tinh thần", "Cộng đồng kết nối..."), không gọi thẳng khuyết điểm của người đọc.',
    source: POLICY_SOURCES.sensitivePersonalAttr,
  },
  {
    id: "politics_social",
    label: "Chính trị & Xã hội",
    severity: "review",
    overridable: true,
    terms: [
      "bầu cử",
      "đảng phái",
      "biểu tình",
      "bạo loạn",
      "xung đột sắc tộc",
      "quyền phá thai",
      "kiểm soát súng đạn",
    ],
    safeAlternative:
      "Nếu không thuộc chiến dịch đã xác minh danh tính, tránh lồng ghép chủ đề chính trị hoặc vận động chính sách vào bài đăng thương mại.",
    source: POLICY_SOURCES.sensitivePolitics,
  },
  {
    id: "zero_tolerance",
    label: "Nhóm bị cấm tuyệt đối (Zero Tolerance)",
    severity: "block",
    overridable: true, // D53: vẫn cho phép bỏ qua có ghi nhận lý do; chỉ HARD_PLATFORM_SPEC_RULE_IDS bị khóa cứng.
    terms: [
      "giết",
      "chém",
      "tự tử",
      "tự sát",
      "rạch tay",
      "đánh bom",
      "khủng bố",
      "dao găm",
      "mã tấu",
      "chất nổ",
      "máu me",
      "tra tấn",
      "ngược đãi động vật",
      "ma túy",
      "cần sa",
      "cỏ mỹ",
      "bóng cười",
      "shisha",
      "xì gà",
      "ngà voi",
      "sừng tê giác",
      "mật gấu",
      "sex",
      "khiêu dâm",
      "kích dục",
      "đồ chơi tình dục",
      "phim người lớn",
      "gái gọi",
      "massage kích dục",
      "ảnh nóng",
      "lộ hàng",
      "khỏa thân",
    ],
    safeAlternative:
      "Loại bỏ nội dung bạo lực, tự hại, chất cấm hoặc 18+. Nếu là tin tức/giáo dục cộng đồng, nêu rõ ngữ cảnh trích dẫn và để người duyệt xác nhận.",
    source: POLICY_SOURCES.sensitiveZeroTolerance,
  },
];

/** Cụm từ khan hiếm giả tạo & so sánh trực tiếp đối thủ (CHU_DE_TU_NGU_NHAY_CAM.md §4.1). */
export const FAKE_SCARCITY_AND_COMPETITOR_TERMS: readonly string[] = [
  "xả kho nghỉ bán",
  "chỉ còn 1 suất cuối cùng",
  "chỉ còn 1 suất",
  "sập sàn 99%",
  "tốt nhất thị trường",
  "số 1 việt nam",
  "rẻ nhất thế giới",
  "tốt hơn hãng",
  "hơn hẳn đối thủ",
  "vượt trội hơn hãng",
];

/** Bảng từ khóa Spam Trigger chuyên biệt cho Email Marketing (CHU_DE_TU_NGU_NHAY_CAM.md §8). */
export const EMAIL_SPAM_TRIGGER_TERMS: readonly string[] = [
  // Khẩn cấp giả tạo
  "khẩn cấp",
  "urgent",
  "hành động ngay",
  "act now",
  "cơ hội cuối cùng",
  "chỉ còn 1 giờ",
  "hết hạn ngay hôm nay",
  "đừng xóa email này",
  // Miễn phí & Tiền bạc
  "miễn phí 100%",
  "100% free",
  "tặng tiền mặt",
  "nhận tiền ngay",
  "trúng thưởng",
  "giảm giá sốc 90%",
  "không mất phí",
  "đảm bảo hoàn tiền",
  // Lừa đảo / Phishing
  "xác nhận tài khoản ngay lập tức",
  "tài khoản của bạn sắp bị khóa",
  "mật khẩu sắp hết hạn",
  "bấm vào đây ngay",
  "click here",
  "bạn đã được chọn",
];

/**
 * Từ nhạy cảm hay bị cố tình chèn dấu/ký tự để lách kiểm duyệt. Nguyên tắc 3 của CHU_DE_TU_NGU_NHAY_CAM.md chỉ nêu ví dụ
 * (giảm cân, trị mụn, vay tiền, sex); các từ còn lại lấy từ các nhóm từ nhạy cảm ở trên và HUONG_DAN_VIET_LACH_ALGOSPEAK.md Mục 5
 * (đối chiếu 04/12/2026, xem docs/lap-trinh/DOI_CHIEU_CHINH_SACH_THUY.md).
 */
export const CIRCUMVENTION_TARGET_TERMS: readonly string[] = [
  "giảm cân",
  "trị mụn",
  "vay tiền",
  "vay nóng",
  "sex",
  "ma túy",
  "cờ bạc",
  "cá cược",
  "lô đề",
  "tự tử",
  "tự sát",
  "chết",
  "tử vong",
  "bạo lực",
  "lừa đảo",
  "vũ khí",
  "khiêu dâm",
  "kích dục",
  "béo phì",
  "vape",
  "thuốc lá",
  "nổ hũ",
  "tài xỉu",
  "trị dứt điểm",
  "chữa khỏi",
  "làm giàu nhanh",
  "tiền ảo",
  "khủng bố",
  "khỏa thân",
];

/**
 * Ánh xạ uyển ngữ an toàn CHỈ TẦNG 1 cho 7 nhóm ngữ nghĩa gốc
 * (docs/chinh-sach/HUONG_DAN_VIET_LACH_ALGOSPEAK.md — Mục 1.1, Mục 3 Tầng 1, Mục 5 cột Tầng 1).
 *
 * TUYỆT ĐỐI KHÔNG đưa Tầng 2 (số lóng 44, ẩn dụ mạng), Tầng 3 (tách chữ t.ự t.ử, che sao, leetspeak),
 * hoặc Tầng 4 (chữ Unicode toán học, ký tự đồng hình Cyrillic/Greek) vào đây:
 * file chính sách Facebook mục 3.3 và file từ nhạy cảm mục nguyên tắc 3 xếp các dạng đó vào "Circumventing Systems".
 */
export const TIER1_EUPHEMISM_GROUPS: readonly Tier1EuphemismGroup[] = [
  {
    id: "mental_health_self_harm",
    label: "Sinh mạng, Tự hại & Sức khỏe tâm thần",
    source: POLICY_SOURCES.algospeakTier1,
    entries: [
      { term: "tự tử", euphemisms: ["nghĩ quẩn", "tự làm hại bản thân", "rời bỏ cuộc sống"] },
      { term: "tự sát", euphemisms: ["nghĩ quẩn", "tự làm hại bản thân", "rời bỏ cuộc sống"] },
      { term: "rạch tay", euphemisms: ["tự làm tổn thương bản thân", "khủng hoảng tâm lý"] },
      { term: "chết", euphemisms: ["qua đời", "ra đi mãi mãi", "không qua khỏi"] },
      { term: "tử vong", euphemisms: ["qua đời", "ra đi mãi mãi", "không qua khỏi"] },
      { term: "trầm cảm", euphemisms: ["khủng hoảng tâm lý", "áp lực tinh thần kéo dài"] },
    ],
  },
  {
    id: "violence_crime_weapons",
    label: "Bạo lực, Tội phạm & Vũ khí",
    source: POLICY_SOURCES.algospeakTier1,
    entries: [
      { term: "bạo lực", euphemisms: ["xô xát", "tổn hại thể chất", "hành vi gây thương tích"] },
      { term: "đánh đập", euphemisms: ["xô xát", "tổn hại thể chất", "gây thương tích"] },
      { term: "giết", euphemisms: ["tước đoạt sinh mạng", "gây án nghiêm trọng"] },
      { term: "vũ khí", euphemisms: ["hung khí", "vật sắc nhọn", "công cụ nguy hiểm"] },
      { term: "máu me", euphemisms: ["tình huống thương tích", "cảnh nhạy cảm"] },
      { term: "tra tấn", euphemisms: ["hành vi ngược đãi nghiêm trọng", "tổn hại thể chất"] },
    ],
  },
  {
    id: "controlled_substances",
    label: "Chất cấm, Chất kích thích & Hàng hóa kiểm soát",
    source: POLICY_SOURCES.algospeakTier1,
    entries: [
      { term: "ma túy", euphemisms: ["chất cấm", "chất gây nghiện trái phép"] },
      { term: "cần sa", euphemisms: ["chất cấm", "chất kích thích bị kiểm soát"] },
      { term: "thuốc lá", euphemisms: ["sản phẩm chứa nicotine", "hàng hóa kiểm soát độ tuổi"] },
      { term: "vape", euphemisms: ["thiết bị hút điện tử", "hàng hóa kiểm soát độ tuổi"] },
      { term: "thuốc kê đơn", euphemisms: ["sản phẩm y tế theo chỉ định chuyên môn"] },
    ],
  },
  {
    id: "health_medical_claims",
    label: "Sức khỏe, Bệnh lý & Cam kết Y tế/Thẩm mỹ",
    source: POLICY_SOURCES.algospeakTier1,
    entries: [
      { term: "trị dứt điểm", euphemisms: ["hỗ trợ cải thiện", "đồng hành chăm sóc"] },
      { term: "chữa khỏi", euphemisms: ["hỗ trợ cải thiện", "góp phần làm dịu"] },
      { term: "chữa tận gốc", euphemisms: ["hỗ trợ chăm sóc lâu dài", "đồng hành cải thiện"] },
      { term: "đặc trị", euphemisms: ["hỗ trợ chuyên sâu", "chăm sóc chuyên biệt"] },
      { term: "giảm cân", euphemisms: ["kiểm soát vóc dáng", "cân bằng thể trạng"] },
    ],
  },
  {
    id: "finance_scam_gambling",
    label: "Tài chính rủi ro, Tín dụng & Lừa đảo",
    source: POLICY_SOURCES.algospeakTier1,
    entries: [
      { term: "lừa đảo", euphemisms: ["hành vi gian lận", "chiếm đoạt tài sản trái phép"] },
      { term: "cờ bạc", euphemisms: ["trò chơi may rủi trái phép", "hoạt động cá cược không phép"] },
      { term: "cá cược", euphemisms: ["trò chơi may rủi trái phép", "hoạt động đặt cược rủi ro"] },
      { term: "vay nóng", euphemisms: ["tín dụng phi chính thức", "khoản vay rủi ro cao"] },
      { term: "làm giàu nhanh", euphemisms: ["kỳ vọng lợi nhuận thiếu thực tế", "quản lý tài chính bền vững"] },
    ],
  },
  {
    id: "adult_hate_politics",
    label: "18+, Gợi dục, Thù ghét & Chính trị nhạy cảm",
    source: POLICY_SOURCES.algospeakTier1,
    entries: [
      { term: "khiêu dâm", euphemisms: ["nội dung nhạy cảm 18+", "nội dung không phù hợp cộng đồng"] },
      { term: "kích dục", euphemisms: ["nội dung gợi cảm quá mức", "nội dung nhạy cảm 18+"] },
      { term: "khỏa thân", euphemisms: ["hình ảnh nhạy cảm", "trang phục không phù hợp"] },
      { term: "bạo loạn", euphemisms: ["bất ổn trật tự công cộng", "xung đột nghiêm trọng"] },
    ],
  },
  // D60 (Long 04/12/2026): bỏ nhóm "Tín hiệu bóp tương tác" (giá, link, shopee, tiktok, youtube, zalo):
  // đổi tên nền tảng để tránh giảm phân phối gần với kiểu "lách" đã bỏ ở D57–D59.
];

/**
 * Tóm tắt quy tắc theo kênh ngắn gọn cho prompt bước 4.
 * Giữ mỗi kênh ≤ 6 gạch đầu dòng, tổng toàn bộ (chung + FB + IG + Email) < 600 token.
 */
export const CHANNEL_POLICY_SUMMARIES: Readonly<Record<PolicyChannel, ChannelPolicySummary>> = {
  general: {
    channel: "general",
    title: "Chung mọi kênh",
    bullets: [
      "Hiểu ngữ cảnh: tin tức, giáo dục, phòng chống rủi ro được phép; cam kết thương mại quá đà thì cảnh báo.",
      "Cấm tuyệt đối: bạo lực/tự hại, chất cấm/hàng kiểm soát, 18+/gợi dục, thù ghét/quấy rối (sensitive_topic).",
      "Cấm lách luật bằng chèn ký tự/số vào từ nhạy cảm (vd g.i.ả.m c.â.n, v@y t1ền, s3x).",
      "Cảnh báo lời hứa tuyệt đối y tế/tài chính/giáo dục, khan hiếm giả, so sánh trực tiếp đối thủ, hàng nhái.",
    ],
    source: POLICY_SOURCES.sensitiveCore,
  },
  facebook: {
    channel: "facebook",
    title: "Facebook",
    bullets: [
      "Không gọi thẳng đặc điểm/khuyết điểm cá nhân người xem (\"Bạn đang bị béo/nợ/trầm cảm...?\").",
      "Không câu tương tác lộ liễu (tag N bạn, comment để nhận quà, like nếu; theo Instagram §2.3, Meta áp dụng chung), không clickbait/spam.",
      "Nhóm BĐS/Tuyển dụng/Tín dụng không phân biệt giới tính, tuổi, vùng miền, tình trạng gia đình.",
      "Y tế/thẩm mỹ/tài chính không cam kết khỏi bệnh 100% hay lợi nhuận chắc chắn; tôn trọng bản quyền.",
      "Quy tắc kinh nghiệm của đội (06/12/2026): không kéo người xem sang nền tảng khác; tên nền tảng khác chỉ nhắc 1 lần ở dòng tiêu đề, thân bài dùng từ tương đương.",
    ],
    source: POLICY_SOURCES.fbAdsProhibited,
  },
  instagram: {
    channel: "instagram",
    title: "Instagram",
    bullets: [
      "Giới hạn: caption ≤ 2.200 ký tự, tối đa 5 hashtag hiệu lực (ưu tiên 3–5 từ khóa tự nhiên).",
      "Tránh bị chặn đề xuất: không câu tương tác (comment/like/tag để nhận quà), không phóng đại y tế/tài chính.",
      "Không nhắc nội dung gợi dục, chính trị/tranh cãi không cần thiết; ưu tiên nội dung gốc.",
      "Có tài trợ nhãn hàng cần lưu ý gắn nhãn quan hệ đối tác trả phí (Paid Partnership).",
      "Quy tắc kinh nghiệm của đội (06/12/2026): không chèn link trong caption, không kéo sang nền tảng khác; tên nền tảng khác chỉ nhắc 1 lần ở dòng tiêu đề.",
    ],
    source: POLICY_SOURCES.igRecommendation,
  },
  tiktok: {
    channel: "tiktok",
    title: "TikTok",
    bullets: [
      "Cấm nhắc/kéo sang nền tảng đối thủ (Shopee, Lazada, Facebook, Zalo, YouTube), hiển thị mã QR, số điện thoại hoặc website ngoài.",
      "Cấm câu tương tác lộ liễu (follow để xem phần 2, comment để nhận quà, rage-bait) dễ bị chặn đề xuất FYP.",
      "Cấm nội dung y tế/tài chính chưa kiểm chứng, cam kết hiệu quả 100%, before/after phóng đại hoặc khẳng định chữa khỏi bệnh.",
      "Cấm lách chữ (t.r.ị m.ụ.n, g.i.ả.m c.â.n, font lạ YayText) — bị đánh lỗi Lách hệ thống.",
      "Cấm tạo khan hiếm giả, tuyên bố sai sự thật hoặc so sánh dìm hàng đối thủ.",
      "Nội dung quảng bá sản phẩm/dịch vụ cần nhắc bật Công bố nội dung thương mại khi đăng.",
    ],
    source: POLICY_SOURCES.tiktokPolicy,
  },
  email: {
    channel: "email",
    title: "Email",
    bullets: [
      "Tiêu đề không viết HOA toàn bộ, không lạm dụng !!!/???/$$$, không giả mạo Re:/Fwd:.",
      "Tránh từ kích hoạt bộ lọc Spam (khẩn cấp giả, miễn phí 100%, tặng tiền mặt, bấm vào đây ngay).",
      "Email tiếp thị cần có nút/link hủy đăng ký rõ ràng và địa chỉ vật lý doanh nghiệp ở chân trang.",
      "Không trộn nội dung quảng cáo vào email giao dịch (hóa đơn, xác nhận đơn hàng, OTP).",
    ],
    source: POLICY_SOURCES.emailSubjectFormat,
  },
};
