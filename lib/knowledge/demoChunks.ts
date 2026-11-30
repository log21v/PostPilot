// Người giữ: Thùy (C11, T12, T13). Kho tri thức MẪU, TẠM thay cho bảng knowledge_documents/knowledge_chunks
// tới khi Ngân seed C06. Nội dung theo GIC_02 4.1, GIC_10 mục 3–4 và B05 (bài mẫu đã ẩn danh theo D18).
// Không có tên, logo, hashtag, link Page của studio thật. Bài 3, 4 là bài công khai của Ecomdy (B05).
// Điểm tương tác = cảm xúc + bình luận + chia sẻ, đọc lúc 29/11 ~24:00 (B05 mục 4).
import type { KnowledgeChunkInput } from "./retrieve";

const base = { doc_version: 1, status: "approved" as const };

export const DEMO_KNOWLEDGE: readonly KnowledgeChunkInput[] = [
  {
    ...base,
    chunk_id: "eco-guide-1",
    document_id: "eco-guide",
    workspace_id: "ecomdy-demo",
    doc_type: "brand_guide",
    doc_title: "Hồ sơ thương hiệu Ecomdy (demo)",
    section: "Giọng văn",
    text: "Giọng văn Ecomdy: chuyên nghiệp, rõ ràng, thân thiện; xưng \"Ecomdy\", gọi người đọc là \"bạn\"; câu ngắn; emoji vừa phải (tối đa 3 mỗi bài). Khi nói về cập nhật của nền tảng, luôn ghi nguồn và ngày công bố; giữ tên sản phẩm bằng tiếng Anh (Smart+, GMV Max). Từ/claim cấm: \"đảm bảo\", \"cam kết hiệu quả\", \"100%\", \"tốt nhất thị trường\", \"chắc chắn tăng\". CTA mặc định: \"Liên hệ đội ngũ Ecomdy để được tư vấn giải pháp phù hợp.\"",
  },
  {
    ...base,
    chunk_id: "eco-sample-3",
    document_id: "eco-sample-3",
    workspace_id: "ecomdy-demo",
    doc_type: "sample_post",
    doc_title: "Bài mẫu: chạy ads TikTok Shop US, UK",
    text: "🔥 CHẠY ADS TIKTOK SHOP US, UK – NHẬN HOÀN TIỀN LÊN ĐẾN $15,000! 🔥\n\nQ4 là mùa cao điểm bán hàng lớn nhất năm, và Ecomdy Media - Premier TikTok Marketing Partner đã sẵn sàng chương trình ưu đãi Q4/2026 để giúp bạn tăng tốc. Áp dụng cho cả shop mới lẫn shop đã/đang chạy ads!\n\n🆕 DÀNH CHO SHOP MỚI\n- Hoàn 1:1 hoặc 60%, tối đa $10,000\n\n🚀 DÀNH CHO SHOP ĐANG CHẠY ADS\n- Tăng ngân sách Q4: Thưởng đến 35%, tối đa $15,000\nÁp dụng khi chi tiêu Q4 tăng tối thiểu 45% so với Q3.\n🛍️ Black Friday – Thưởng đến 25%, nhận lên đến $15,000\nĐẩy mạnh ads từ 12/11 – 01/12, tối thiểu $100/ngày.\n\n📌 Lưu ý: Ưu đãi Tăng ngân sách Q4 và Black Friday cộng chung tối đa $15,000/shop. Chương trình áp dụng cho ads TikTok Shop ngoài Đông Nam Á.\n\n⏰ Mùa sale cuối năm không chờ ai – đừng để đối thủ chiếm trọn đơn hàng Black Friday!\n\n💬 Inbox fanpage ngay để được tư vấn chi tiết và đăng ký chương trình!\n\n#Ecomdy #EcomdyMedia #TikTokShop #TikTokAds #TikTokShopUS #TikTokShopUK #BlackFriday #Q4",
    engagement_score: 1,
  },
  {
    ...base,
    chunk_id: "eco-sample-4",
    document_id: "eco-sample-4",
    workspace_id: "ecomdy-demo",
    doc_type: "sample_post",
    doc_title: "Bài mẫu: ebook TikTok Shop US",
    text: "🚀 Tải miễn phí ebook: CHIẾN LƯỢC TĂNG TRƯỞNG TIKTOK SHOP US\n\nNếu bạn đang bán hàng trên TikTok Shop US hoặc chuẩn bị bước vào thị trường này, đây là tài liệu giúp bạn xây dựng lộ trình tăng trưởng rõ ràng hơn thay vì thử – sai.\n\nTrong Ebook, Ecomdy tổng hợp những nội dung quan trọng:\n- Mindset: Tư duy đúng để phát triển bền vững\n- Store Readiness: Chuẩn bị cửa hàng sẵn sàng trước khi scale\n- Content: Cách xây dựng nội dung tạo chuyển đổi\n- Empowerment: Hệ sinh thái và nguồn lực hỗ trợ tăng tốc\n- Framework đã được chứng minh hiệu quả\nTất cả được tổng hợp từ kinh nghiệm thực chiến và quá trình đồng hành cùng seller trên hành trình phát triển TikTok Shop US.\n\nTải ngay: [link tải ebook trong bài gốc]",
    engagement_score: 42,
  },
  {
    ...base,
    chunk_id: "nst-guide-1",
    document_id: "nst-guide",
    workspace_id: "nang-san-truong-studio",
    doc_type: "brand_guide",
    doc_title: "Hồ sơ thương hiệu Nắng Sân Trường Studio",
    section: "Giọng văn",
    text: "Giọng văn Nắng Sân Trường Studio (NST): xưng \"NST\" hoặc \"tụi mình\", gọi \"các bạn\", \"lớp mình\"; không dùng \"quý khách\". Ấm, hoài niệm nhẹ, vui tươi; nói về khoảnh khắc và kỷ niệm, không khoe thiết bị. Câu ngắn 8–15 chữ, mở bài bằng 1 câu gợi cảm xúc. Facebook: câu mở cảm xúc → ưu đãi (ngày, mức) → cách đăng ký → CTA, 60–120 chữ. Instagram: 1–2 câu cảm xúc + 1 dòng ưu đãi + CTA inbox, dưới 60 chữ. Emoji 2–5 mỗi bài, không dùng 🔥💯 hay emoji tiền. Hashtag 3–5 cuối bài: #NangSanTruongStudio #KyYeuDaNang #KyYeu2027. Tính cách: trẻ trung, năng động, hài hước, tận tâm, chỉn chu, minh bạch. Từ khóa cảm xúc: thanh xuân, khoảnh khắc, rực rỡ, kỷ niệm. CTA mặc định: \"Nhắn tin cho NST để giữ lịch chụp cho lớp mình nhé.\"",
  },
  {
    ...base,
    chunk_id: "nst-brief-b1",
    document_id: "nst-brief",
    workspace_id: "nang-san-truong-studio",
    doc_type: "brief",
    doc_title: "Giữ nắng sớm — Mở lịch kỷ yếu mùa 2027",
    section: "Brief B1",
    effective_until: "2026-12-21",
    text: "Chiến dịch \"Giữ nắng sớm — Mở lịch kỷ yếu mùa 2027\". Mở lịch chụp kỷ yếu mùa 2027. Lớp đặt cọc từ 08/12/2026 đến 21/12/2026 được giảm 10% gói chụp concept lớp và tặng 1 video highlight 60 giây. Áp dụng cho lịch chụp từ 05/01/2027 đến 31/05/2027, lớp từ 25 bạn, không cộng dồn ưu đãi khác. Đăng ký bằng cách nhắn tin Page, gửi tên lớp + ngày dự kiến.",
  },
  {
    ...base,
    chunk_id: "nst-sample-1",
    document_id: "nst-sample-1",
    workspace_id: "nang-san-truong-studio",
    doc_type: "sample_post",
    doc_title: "Bài mẫu NST 1 (đã ẩn danh)",
    text: "Thanh xuân như một cơn gió, lướt qua rào rạt nhưng để lại cả một trời thương nhớ... 🌿🏫\n\nCó những ngày vội vã đến trường chỉ sợ trễ giờ giám thị ghi tên. Có những giờ ra chơi rộn rã tiếng cười đùa góc hành lang. Và rồi sẽ có một ngày, tất cả những điều bình dị ấy bỗng chốc trở thành kỷ niệm quý giá nhất mà chúng ta khao khát được quay lại.\n\nNhìn những nụ cười rạng rỡ, ánh mắt trong veo của các bạn học sinh qua lăng kính nhà NST, chợt thấy thanh xuân sao mà đẹp và thuần khiết đến thế! Không cần diễn xuất cầu kỳ, chính cái \"vibe\" tự nhiên, vô tư của tuổi học trò đã làm nên những khung hình đắt giá nhất. ✨\n\nChỉ còn một chút thời gian nữa thôi là tiếng trống bế giảng sẽ vang lên. Gen Z Đà Nẵng - Quảng Nam ơi, hãy để NST giúp bạn \"đóng băng\" những khoảnh khắc tuyệt đẹp này trước khi mùa hè gọi tên nhé! 📷\n\n#NangSanTruongStudio #KyYeuDaNang #ThanhXuan",
    engagement_score: 6,
  },
  {
    ...base,
    chunk_id: "nst-sample-2",
    document_id: "nst-sample-2",
    workspace_id: "nang-san-truong-studio",
    doc_type: "sample_post",
    doc_title: "Bài mẫu NST 2 (đã ẩn danh)",
    text: "Thanh xuân này, bạn muốn lưu giữ cùng ai? 🌸🏫\n\nCó một mùa hè mang tên \"Mùa chia tay\", và có một trạm dừng chân mang tên [một trường THPT] chứa đựng biết bao kỷ niệm rực rỡ của tuổi học trò. Cùng NST nhìn lại những khoảnh khắc tuyệt đẹp của các bạn học sinh khối 12 trong bộ ảnh kỷ yếu đầy cảm xúc này nhé!\n\nTừ những tà áo dài trắng thướt tha, những bộ vest nam tính lịch lãm, nụ cười rạng rỡ bên cô giáo chủ nhiệm, cho đến giây phút tung mũ cử nhân trước cổng trường quen thuộc... tất cả đều được đội ngũ nhà NST thu trọn vào ống kính bằng tất cả sự tâm huyết. ✨\n\nNhìn nụ cười của các bạn, NST biết thanh xuân của các bạn đã trọn vẹn rồi! Chúc các \"sĩ tử\" sẽ luôn giữ mãi ngọn lửa nhiệt huyết này và thành công trên chặng đường sắp tới. 🎓❤️\n\nGen Z Đà Nẵng - Quảng Nam ơi, lớp bạn đã có ý tưởng gì cho bộ ảnh kỷ yếu để đời chưa? Nhắn ngay cho NST để chúng mình giúp bạn \"đóng băng\" thanh xuân một cách xịn xò nhất nhé! 📷👇\n\n#NangSanTruongStudio #KyYeuDaNang #ThanhXuan",
    engagement_score: 32,
  },
];
