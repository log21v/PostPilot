// Dữ liệu demo ẩn danh từ GIC_02 §4, GIC_10 v0.2 và B05 v0.2.
export const WORKSPACE_SEEDS = [
  {
    slug: "ecomdy-demo",
    profile: {
      tone_of_voice: 'Chuyên nghiệp, rõ ràng, thân thiện; xưng "Ecomdy", gọi người đọc là "bạn". Câu ngắn, tối đa 3 emoji mỗi bài. Nhắc cập nhật nền tảng phải ghi nguồn và ngày; giữ nguyên tên sản phẩm tiếng Anh.',
      personality: "Rõ ràng, đáng tin cậy, hữu ích cho người kinh doanh.",
      do_words: ["Smart+", "GMV Max", "nguồn", "ngày công bố"],
      dont_words: ["đảm bảo", "cam kết hiệu quả", "100%", "tốt nhất thị trường", "chắc chắn tăng"],
      footer_text: "Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp.",
      preferred_publish_times: ["09:00", "19:30"],
    },
    segments: [
      ["S1", "Người bán có website riêng", "Bán qua website/DTC, thường bán xuyên biên giới"],
      ["S2", "Người bán TikTok Shop", "Bán trực tiếp trên TikTok Shop"],
      ["S3", "Nhà phát hành game/app", "Cần lượt cài đặt và chuyển đổi trong app"],
      ["S4", "Doanh nghiệp dịch vụ", "Làm đẹp, giáo dục, du lịch, bất động sản; cần khách hàng tiềm năng"],
      ["S5", "Agency đối tác (white-label)", "Chạy quảng cáo TikTok cho khách hàng của chính họ"],
    ],
    documents: [
      { type: "brand_guide", title: "Giọng văn Ecomdy (demo)", text: 'Chuyên nghiệp, rõ ràng, thân thiện; xưng "Ecomdy", gọi người đọc là "bạn". Khi nói về nền tảng luôn ghi nguồn và ngày công bố. Từ cấm: đảm bảo, cam kết hiệu quả, 100%, tốt nhất thị trường, chắc chắn tăng.' },
      { type: "sample_post", title: "Bài mẫu Ecomdy: TikTok Shop US, UK", text: "🔥 CHẠY ADS TIKTOK SHOP US, UK – NHẬN HOÀN TIỀN LÊN ĐẾN $15,000! 🔥\nQ4 là mùa cao điểm bán hàng lớn nhất năm. Dành cho shop mới: hoàn 1:1 hoặc 60%, tối đa $10,000. Shop tăng ngân sách Q4 tối thiểu 45% so với Q3: thưởng đến 35%, tối đa $15,000. Black Friday từ 12/11 đến 01/12, chi tiêu tối thiểu $100/ngày; các ưu đãi cộng chung tối đa $15,000/shop. Áp dụng cho TikTok Shop ngoài Đông Nam Á.\nInbox fanpage để được tư vấn và đăng ký.", likes: 1, comments: 0, shares: 0, source_url_or_path: "https://www.facebook.com/share/p/1HLtAJkZHq/" },
      { type: "sample_post", title: "Bài mẫu Ecomdy: ebook TikTok Shop US", text: "🚀 Tải miễn phí ebook: CHIẾN LƯỢC TĂNG TRƯỞNG TIKTOK SHOP US\nNếu bạn đang bán hàng trên TikTok Shop US hoặc chuẩn bị bước vào thị trường này, tài liệu giúp xây dựng lộ trình tăng trưởng rõ ràng. Mindset, Store Readiness, Content, Empowerment và Framework; tổng hợp từ kinh nghiệm đồng hành cùng seller.", likes: 42, comments: 0, shares: 0, source_url_or_path: "https://www.facebook.com/share/p/18qWyUHrae/" },
    ],
  },
  {
    slug: "nang-san-truong-studio",
    profile: {
      tone_of_voice: 'Ấm, hoài niệm nhẹ, vui tươi; xưng "NST"/"tụi mình", gọi "các bạn"/"lớp mình". Mở bằng một câu cảm xúc, nói về khoảnh khắc và kỷ niệm; không khoe thiết bị. Caption Instagram dưới 60 chữ.',
      personality: "Trẻ trung, năng động, hài hước, tận tâm, chỉn chu, bắt trend, minh bạch.",
      do_words: ["thanh xuân", "khoảnh khắc", "kỷ niệm", "cảm xúc thật"],
      dont_words: ["đảm bảo", "cam kết", "100%", "rẻ nhất", "đẹp nhất", "số 1", "duy nhất", "chắc chắn"],
      footer_text: "Nhắn tin cho NST để giữ lịch chụp cho lớp mình nhé.",
      preferred_publish_times: ["11:30", "20:00"],
    },
    segments: [],
    documents: [
      { type: "brand_guide", title: "Giọng văn Nắng Sân Trường Studio", text: 'Xưng "NST" hoặc "tụi mình"; gọi "các bạn", "lớp mình". Ấm, hoài niệm nhẹ, vui tươi; câu ngắn, mở bài bằng cảm xúc. Ưu tiên ánh sáng tự nhiên, màu sáng và cảm xúc thật. Tránh claim tuyệt đối và tên trường/lớp cụ thể.' },
      { type: "brief", title: "Giữ nắng sớm — Mở lịch kỷ yếu mùa 2027", text: "Brief hư cấu demo: lớp đặt cọc 08/12/2026–21/12/2026 được giảm 10% gói chụp concept lớp và tặng 1 video highlight 60 giây. Lịch chụp 05/01/2027–31/05/2027; lớp từ 25 bạn; mỗi lớp một ưu đãi, không cộng dồn. Đăng ký qua tin nhắn Page. Không phải ưu đãi thật.", effective_until: "2026-12-21T16:59:59Z" },
      { type: "sample_post", title: "Bài mẫu NST 1 (đã ẩn danh)", text: "Thanh xuân như một cơn gió, lướt qua rào rạt nhưng để lại cả một trời thương nhớ... 🌿🏫\nCó những ngày vội vã đến trường chỉ sợ trễ giờ giám thị ghi tên. Những giờ ra chơi rộn rã tiếng cười góc hành lang rồi trở thành kỷ niệm quý giá. NST lưu cảm xúc thật, không cần diễn xuất cầu kỳ. Gen Z Đà Nẵng - Quảng Nam ơi, cùng lưu lại khoảnh khắc trước mùa hè nhé! 📷", likes: 5, comments: 0, shares: 1 },
      { type: "sample_post", title: "Bài mẫu NST 2 (đã ẩn danh)", text: "Thanh xuân này, bạn muốn lưu giữ cùng ai? 🌸🏫\nCó một mùa hè mang tên mùa chia tay. Tà áo dài, nụ cười bên cô giáo chủ nhiệm và khoảnh khắc tung mũ cử nhân: NST thu lại những kỷ niệm của các bạn bằng sự tâm huyết. Lớp mình đã có ý tưởng cho bộ ảnh kỷ yếu chưa? Nhắn NST để cùng lên kế hoạch nhé! 📷", likes: 25, comments: 4, shares: 3 },
    ],
  },
];

/** @param {{ likes?: number; comments?: number; shares?: number; saves?: number }} counts */
export function engagementScore({ likes, comments, shares, saves }) {
  return (likes ?? 0) + (comments ?? 0) + (shares ?? 0) + (saves ?? 0);
}
