// Người giữ: Thùy. TỰ SINH từ docs/van-phong-nganh/ (bộ "content-writing-14-industries" Long gửi 06/12/2026,
// cào từ 154 nguồn ngành tại Việt Nam). Đã gọt theo luật PostPilot: bỏ khung bài theo kênh (có link, tag bạn bè,
// gạch đầu dòng), bỏ tên nguồn (thương hiệu thật), bỏ dòng nhắc link/tag/emoji/nền tảng khác, bỏ mẫu CTA (trái luật
// câu kéo tương tác và bịa số). Câu móc mẫu và cặp "viết chuẩn" chỉ để học CẤU TRÚC câu: số liệu trong đó là ví dụ.
// Sửa dữ liệu thì sửa docs/van-phong-nganh/ rồi sinh lại; luật dùng dữ liệu nằm ở industryPlaybook.ts.
import type { IndustryPlaybookData } from "./industryPlaybook";

export const INDUSTRY_PLAYBOOK_DATA: IndustryPlaybookData = {
  "industries": {
    "education": {
      "source": "Giáo dục - Đào tạo",
      "voice": [
        "Social Media: Ngắn gọn kiểu \"mẹo học nhanh 30 giây\", bảng điểm/thành tích thật của học viên, gần gũi Gen Z/phụ huynh.",
        "Xưng hô: Thương hiệu (\"DOL\", \"ZIM\", \"Thầy/Cô\") và \"bạn\", \"sĩ tử\", \"học viên\", \"ba mẹ\" (nhóm K-12)."
      ],
      "motivation": "Sợ tụt hậu, áp lực kỳ thi/chứng chỉ có hạn chót, muốn rút ngắn thời gian tự mày mò.",
      "barriers": "Sợ học nặng lý thuyết khó áp dụng, sợ trung tâm \"vẽ lộ trình\" kéo dài thu thêm học phí, ngại mất gốc không theo kịp lớp.",
      "keywords": [
        "Tư duy gốc, phương pháp [Tên độc quyền], sửa lỗi 1-1, chấm chữa chi tiết, chuẩn đầu ra [CEFR/IELTS], lộ trình cá nhân hóa, cam kết bằng văn bản, học thật thi thật."
      ],
      "banned": [
        "\"Học 7 ngày giao tiếp như người bản xứ\", \"bao đậu 100%\", \"bí kíp thần thánh\", nhồi thuật ngữ sư phạm không giải thích."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Học tiếng Anh 10 năm nhưng gặp người nước ngoài vẫn đứng hình? 80% người học mắc chung 3 lỗi phản xạ này."
        },
        {
          "channel": "facebook",
          "text": "Con học thêm 3 buổi/tuần nhưng điểm Toán vẫn giậm chân tại chỗ: ba mẹ thử kiểm tra lại lỗ hổng kiến thức nền này."
        },
        {
          "channel": "tiktok",
          "text": "\"Đừng cày đề liên tục nếu bạn chưa sửa kỹ lỗi sai ở đề trước: đây là lý do làm 50 đề điểm vẫn không nhích.\""
        },
        {
          "channel": "tiktok",
          "text": "\"Chỉ còn 90 ngày trước kỳ thi đại học: bỏ ngay 2 thói quen ôn thi tốn thời gian nhất này.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Khóa học chất lượng cao giúp bạn nhanh chóng giỏi tiếng Anh.",
          "better": "Lộ trình 16 tuần chia 3 chặng, mỗi tuần có 2 buổi thực hành phản xạ 1-1 và bài kiểm tra tiến độ cuối tháng."
        },
        {
          "cliche": "Đội ngũ giáo viên tận tâm, giàu kinh nghiệm giảng dạy.",
          "better": "100% giảng viên đạt chứng chỉ giảng dạy quốc tế, trực tiếp chấm chữa từng bài viết trong vòng 24 giờ."
        },
        {
          "cliche": "Phương pháp học hiện đại, đột phá giúp tiếp thu nhanh.",
          "better": "Học tư duy cấu trúc câu thay vì học vẹt mẫu văn, giúp tự triển khai dàn ý bài luận trong 5 phút."
        },
        {
          "cliche": "Cam kết đầu ra 100%, học là chắc chắn đỗ.",
          "better": "Cam kết chuẩn đầu ra bằng văn bản; học viên hoàn thành từ 90% bài tập chưa đạt mục tiêu được học lại miễn phí."
        }
      ],
      "compliance": {
        "must": "Nêu rõ lộ trình, tiêu chí đầu ra thực tế, khoảng lương hoặc quyền lợi minh bạch.",
        "avoid": "Cam kết \"bao đậu tuyệt đối\", tin tuyển dụng mập mờ yêu cầu đóng phí hoặc hứa thu nhập phi thực tế."
      }
    },
    "recruitment": {
      "source": "Tuyển dụng - Nhân sự (HR)",
      "voice": [
        "Cho Ứng viên: Thân thiện kiểu Mentor, thực tế, chỉ thẳng góc nhìn chấm điểm của HR và hệ thống lọc hồ sơ ATS.",
        "Tin tuyển dụng (JD): Điều chỉnh theo cấp bậc: trẻ trung cho Thực tập sinh/Gen Z (19-22 tuổi); đĩnh đạc, rõ lộ trình và đãi ngộ cho cấp Quản lý/Senior (25+ tuổi).",
        "Xưng hô: \"Ứng viên\", \"bạn\", \"đồng đội tương lai\", \"HR/Nhà tuyển dụng\"."
      ],
      "motivation": "",
      "barriers": "",
      "keywords": [
        "Khung lương minh bạch, mô tả KPI rõ ràng, lộ trình xét tăng lương [6 tháng/lần], phản hồi kết quả trong [số] ngày làm việc, mô hình STAR, tối ưu từ khóa ATS, văn hóa phản hồi thẳng thắn."
      ],
      "banned": [
        "\"Môi trường năng động, gia đình, chịu được áp lực cao\" (sáo rỗng), giấu khoảng lương nhưng yêu cầu đa năng làm việc của 3 người, nhồi toàn bộ tin tuyển dụng vào ảnh poster khiến AI/ATS không đọc được."
      ],
      "hooks": [
        {
          "channel": "tiktok",
          "text": "\"HR chỉ dành trung bình 7 giây lướt qua 1 trang CV: nếu 1/3 trang đầu của bạn thiếu 2 thông tin này, rất dễ bị lướt qua.\""
        },
        {
          "channel": "tiktok",
          "text": "\"Cờ đỏ cần nhận ra ngay khi đọc một tin tuyển dụng trên mạng để không mất công đi phỏng vấn 3 vòng rồi mới thấy không hợp.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "(CV) Chịu trách nhiệm quản lý Fanpage và viết bài mỗi ngày.",
          "better": "(CV) Lên lịch và sản xuất 24 bài viết/tháng, tăng lượt tiếp cận tự nhiên 42% và tạo 110 khách hàng tiềm năng/tháng trong 2 quý liên tiếp."
        },
        {
          "cliche": "(CV) Hỗ trợ chăm sóc khách hàng và xử lý khiếu nại.",
          "better": "(CV) Tiếp nhận trung bình 45 yêu cầu/ngày qua đa kênh, duy trì thời gian phản hồi dưới 5 phút và điểm hài lòng khách hàng đạt 4.8/5."
        },
        {
          "cliche": "(CV) Làm việc nhóm tốt, chịu được áp lực cao, ham học hỏi.",
          "better": "(CV) Phối hợp trực tiếp cùng nhóm 4 lập trình viên và 2 thiết kế theo quy trình Agile/Scrum, hoàn thành đúng hạn 100% đầu việc qua 3 giai đoạn ra mắt."
        },
        {
          "cliche": "(JD) Mức lương thỏa thuận, cạnh tranh theo năng lực.",
          "better": "(JD) Lương cứng 12 - 16 triệu + thưởng hiệu suất theo quý (tổng thu nhập trung bình 15 - 20 triệu), xét tăng lương định kỳ 6 tháng/lần."
        }
      ],
      "compliance": {
        "must": "Nêu rõ lộ trình, tiêu chí đầu ra thực tế, khoảng lương hoặc quyền lợi minh bạch.",
        "avoid": "Cam kết \"bao đậu tuyệt đối\", tin tuyển dụng mập mờ yêu cầu đóng phí hoặc hứa thu nhập phi thực tế."
      }
    },
    "home_services": {
      "source": "Dịch vụ gia đình - Sửa chữa (Điện lạnh, Vệ sinh, Bảo trì)",
      "voice": [
        "Trực tiếp, mộc mạc, minh bạch tuyệt đối. Mọi câu chữ nhằm triệt tiêu 4 nỗi sợ lớn nhất của chủ nhà: bị \"vẽ bệnh\" đội giá, thợ đến trễ, người lạ vào nhà thiếu an toàn, sửa xong lại hỏng không có bảo hành.",
        "Xưng hô: \"Bạn\", \"gia đình\", \"chủ nhà\"; gọi nhân sự là \"Tasker\", \"Đối tác\", \"Kỹ thuật viên\"."
      ],
      "motivation": "Sự cố đột ngột cần xử lý ngay trong ngày hoặc quá bận cần người dọn dẹp tin cậy.",
      "barriers": "Sợ \"vẽ bệnh\" báo hỏng linh kiện giá tiền triệu, báo một giá tính một nẻo, lo an toàn tài sản, mất liên lạc khi bảo hành.",
      "keywords": [
        "Báo giá trọn gói trước khi làm, không phát sinh phí ẩn, chỉ thay linh kiện khi khách kiểm tra và đồng ý, có mặt sau [30-60] phút, nhân sự xác minh lý lịch rõ ràng, mặc đồng phục, phiếu bảo hành [số tháng/ngày], dọn sạch hiện trường sau khi sửa."
      ],
      "banned": [
        "\"Giá rẻ nhất thị trường\" (gây nghi ngờ linh kiện kém/vẽ bệnh), mập mờ phí kiểm tra tại nhà."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Nỗi sợ lớn nhất khi gọi thợ sửa đồ gia dụng là bị \"vẽ bệnh\" báo hỏng bo mạch giá tiền triệu: ở đây, thợ cho bạn xem trực tiếp thông số đo và duyệt giá trước khi tháo máy."
        },
        {
          "channel": "facebook",
          "text": "Cuối tuần đi làm về mệt chỉ muốn nghỉ ngơi cùng gia đình? Đặt lịch dọn nhà theo giờ trong 30 giây: nhân sự xác minh lý lịch rõ ràng, mang sẵn đủ dụng cụ."
        },
        {
          "channel": "tiktok",
          "text": "\"Đừng vội thay bo mạch 1.5 triệu khi máy giặt báo lỗi không xả nước: thợ chỉ bạn tháo đúng 1 nút lọc cặn phía dưới kiểm tra trước.\""
        },
        {
          "channel": "tiktok",
          "text": "\"Mở cận cảnh dàn lạnh 1 năm chưa vệ sinh: lớp bụi nấm mốc dày thế này là lý do bé ở nhà hay ho khi bật điều hòa.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Dịch vụ sửa máy lạnh uy tín số 1, giá siêu rẻ.",
          "better": "Vệ sinh máy lạnh treo tường 150.000đ/máy, nạp gas bổ sung tính theo đơn giá niêm yết từng loại gas (R32/R410A) và báo tổng trước khi làm."
        },
        {
          "cliche": "Thợ giỏi, lành nghề, sửa được mọi loại hỏng hóc nhanh chóng.",
          "better": "Kỹ thuật viên có chứng chỉ nghề điện lạnh, mang đầy đủ đồng hồ đo áp suất và dụng cụ chuyên dụng, kiểm tra xác định đúng lỗi trong 15 phút."
        },
        {
          "cliche": "Cam kết không vẽ bệnh, làm ăn trung thực uy tín.",
          "better": "Quy trình 5 bước minh bạch: kiểm tra máy trước mặt chủ nhà -> giải thích lỗi dễ hiểu -> đối chiếu bảng giá -> chỉ sửa khi khách đồng ý -> trả lại linh kiện cũ."
        },
        {
          "cliche": "Phục vụ siêu nhanh 24/7, gọi là có mặt ngay lập tức.",
          "better": "Phục vụ từ 7h00 đến 21h00 tất cả các ngày (kể cả cuối tuần), điều phối kỹ thuật viên ở chi nhánh gần nhất có mặt trong vòng 30 đến 60 phút."
        }
      ],
      "compliance": {
        "must": "Minh bạch giá trước khi làm, có cảnh báo ngắt điện/an toàn kỹ thuật trong mọi bài hướng dẫn DIY.",
        "avoid": "\"Giá rẻ nhất thị trường\" nhưng giấu phụ phí, khuyến khích khách tự tháo bo mạch điện hoặc ống gas không bảo hộ."
      }
    },
    "food_beverage": {
      "source": "Ăn uống - Nhà hàng - Cafe (F&B)",
      "voice": [
        "Social Media: Trẻ trung, bắt trend nhanh, đánh vào cảm xúc đời thường (tụ tập, giải nhiệt, năng lượng) và tương tác cộng đồng.",
        "Xưng hô: \"Nhà\", \"Quán\", \"Thực khách\", \"Tín đồ ẩm thực\", \"Hội bạn thân\", \"Bạn\"."
      ],
      "motivation": "Giải quyết nhanh \"hôm nay ăn gì/đi đâu\", không gian đúng mục đích (tiếp khách, hẹn hò, làm việc), săn combo hợp lý.",
      "barriers": "Sợ ảnh quảng cáo khác đồ ăn thật, sợ hết bàn giờ cao điểm, sợ phụ thu/VAT bất ngờ, sợ món không hợp khẩu vị.",
      "keywords": [
        "Nướng than hoa, nước dùng ninh [số] giờ, mềm mọng, giòn rụm, béo bùi, thơm mùi [nguyên liệu], hậu vị thanh, không gian riêng tư/thoáng đãng, có chỗ đậu ô tô, niêm yết giá rõ."
      ],
      "banned": [
        "\"Ngon bá cháy\", \"ngon nhất Việt Nam\", mô tả món chỉ bằng từ \"ngon/tuyệt vời\" mà không tả hương, vị, kết cấu."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Trưa nắng 38 độ nhưng nồi lẩu nấm thanh ngọt không dầu mỡ này vẫn khiến team văn phòng rủ nhau đi ăn 3 lần/tuần."
        },
        {
          "channel": "facebook",
          "text": "Đứng trước menu hơn 40 món nhưng lần nào cũng gọi đúng 1 ly cũ vì sợ chọn nhầm? Thử ngay 3 món Best-seller hợp vị ít ngọt này."
        },
        {
          "channel": "tiktok",
          "text": "(Âm thanh xèo xèo) \"Sườn nướng chậm 6 tiếng xé nhẹ là róc xương: quán trong hẻm nhỏ mỗi tối hết sạch 50kg có gì đặc biệt?\""
        },
        {
          "channel": "tiktok",
          "text": "\"Mách bạn cách gọi đồ uống ở quán giúp đậm vị trà, ít ngọt hơn mà không bị loãng đá khi mang về.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Đồ ăn cực kỳ ngon, hương vị đậm đà khó cưỡng.",
          "better": "Nước dùng ninh xương ống 10 giờ không mì chính, vị ngọt thanh quyện mùi thảo quả rang thơm dịu."
        },
        {
          "cliche": "Không gian quán siêu đẹp, sang trọng và ấm cúng.",
          "better": "Hai tầng thoáng rộng 120 chỗ ngồi, có 3 phòng VIP cách âm riêng tư cho nhóm 10-20 khách tiếp đối tác."
        },
        {
          "cliche": "Nguyên liệu tươi ngon, đảm bảo vệ sinh an toàn thực phẩm.",
          "better": "Hải sản nhập trực tiếp từ cảng mỗi 5h sáng, giữ sống tại bể kính để khách chọn cân ký ngay trước khi chế biến."
        },
        {
          "cliche": "Thức uống đa dạng, thơm ngon, giải nhiệt cực đã.",
          "better": "Trà ô long rang ủ lạnh 12 giờ cho hậu vị chát nhẹ không gắt, kết hợp mứt vải tươi nấu tại quán không dùng siro đóng chai."
        }
      ]
    },
    "beauty_spa": {
      "source": "Làm đẹp - Spa - Thẩm mỹ",
      "voice": [
        "Mỹ phẩm & Brand: Thân thiện, giàu kiến thức chăm da (skincare science) hoặc kể chuyện nguyên liệu thuần chay/thiên nhiên lành tính.",
        "Spa & Thẩm mỹ: Thuyết phục bằng công nghệ chuẩn y khoa kết hợp cảm giác yêu chiều bản thân, thư giãn tinh thần.",
        "Xưng hô: \"Nàng\", \"phái đẹp\", \"chị em\", \"bạn\"."
      ],
      "motivation": "Cải thiện khuyết điểm rõ rệt (mụn, nám, lão hóa, mệt mỏi), tìm cảm giác an toàn và thư giãn.",
      "barriers": "Sợ kích ứng, sợ kem trộn/công nghệ giả, sợ bị nhân viên spa \"chèo kéo\" upsell khi đang nằm trên giường, sợ đau hoặc nghỉ dưỡng lâu.",
      "keywords": [
        "Bảng thành phần minh bạch, kiểm nghiệm da liễu, không cồn/paraben/hương liệu, công nghệ đạt chuẩn FDA, soi da phân tích chuyên sâu, không sưng đau, không chèo kéo, liệu trình cá nhân hóa theo nền da."
      ],
      "banned": [
        "\"Trị dứt điểm 100%\", \"xóa sạch nám vĩnh viễn\", \"trắng bật tông sau 1 lần\", \"da xấu/mặt đầy mụn kinh khủng\" (body shaming), ảnh Before/After phóng đại."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Thoa kem dưỡng ẩm đầy đủ nhưng da vẫn đổ dầu vùng chữ T và mốc nền khi trang điểm? Rất có thể hàng rào da bạn đang thiếu nước tầng sâu."
        },
        {
          "channel": "facebook",
          "text": "Nỗi ngại lớn nhất khi đi Spa là vừa nằm xuống đã bị tư vấn mua thêm gói chục triệu: ở đây, chúng tôi chốt rõ 1 mức giá trước khi bạn vào phòng."
        },
        {
          "channel": "tiktok",
          "text": "\"Nếu da bạn đang đỏ rát sau khi peel, dừng ngay 2 bước dưỡng quen thuộc này trong 72 giờ tới.\""
        },
        {
          "channel": "tiktok",
          "text": "\"Vì sao chống nắng kỹ mỗi sáng nhưng vết thâm mụn vẫn đậm màu? Kiểm tra xem bạn có bôi thiếu lượng chuẩn 2 đốt ngón tay không.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Trị dứt điểm 100% nám và tàn nhang chỉ sau 1 liệu trình duy nhất.",
          "better": "Kết hợp công nghệ laser bước sóng chuẩn và dưỡng chất phục hồi giúp làm mờ sắc tố sạm màu dần qua từng buổi theo dõi."
        },
        {
          "cliche": "Kem dưỡng siêu trắng, bật 3 tông da ngay sau 7 ngày.",
          "better": "Bổ sung Vitamin C dẫn xuất dịu nhẹ và Niacinamide giúp da đều màu, tươi sáng dần sau 4-6 tuần sử dụng kết hợp chống nắng."
        },
        {
          "cliche": "Lấy nhân mụn không đau, sạch mụn vĩnh viễn không tái phát.",
          "better": "Kỹ thuật lấy nhân mụn chuẩn y khoa bằng tăm bông vô khuẩn, kết hợp chiếu ánh sáng xanh dịu sưng đỏ và hướng dẫn ngừa mụn ẩn tại nhà."
        },
        {
          "cliche": "Mỹ phẩm thiên nhiên cao cấp, an toàn tuyệt đối cho mọi loại da.",
          "better": "Công thức không chứa cồn khô, hương liệu tổng hợp và dầu khoáng; đã kiểm nghiệm độ dịu nhẹ trên nền da nhạy cảm."
        }
      ],
      "compliance": {
        "must": "Nhấn mạnh quy trình an toàn, cảm nhận trải nghiệm, nguồn gốc thành phần và tư vấn cá nhân hóa theo nền da.",
        "avoid": "Cam kết thay đổi cấp tốc (\"trắng sau 1 đêm\", \"hết nám vĩnh viễn\"), miệt thị ngoại hình, ảnh Trước - Sau phóng đại sai thực tế."
      }
    },
    "retail_fashion": {
      "source": "Bán lẻ - Thời trang - Phụ kiện",
      "voice": [
        "Nam/Basic/Công sở: Gọn gàng, thực tế, nhấn mạnh công năng chất liệu (thoáng khí, chống nhăn, co giãn) và tiện lợi.",
        "Nữ/Streetwear: Giàu hình ảnh tôn dáng, phong cách sống, cảm giác tự tin khi xuất hiện.",
        "Xưng hô: \"Các chàng trai\", \"quý ông\", \"các nàng\", \"tín đồ streetwear\", \"bạn\"."
      ],
      "motivation": "Mặc đẹp đúng hoàn cảnh, che khuyết điểm vóc dáng, thoải mái cả ngày.",
      "barriers": "Sợ sai size, vải nóng/bí/xù lông sau 2 lần giặt, màu lệch ảnh chụp, ngại thủ tục đổi trả rườm rà.",
      "keywords": [
        "Phom dáng [Regular/Slim/Relaxed], định lượng vải [GSM], thấm hút thoáng khí, ít nhăn dễ ủi, đường may sắc nét, tôn dáng/hack chân, bảng size theo chiều cao cân nặng, đổi trả tận nhà trong [số] ngày."
      ],
      "banned": [
        "\"Đẹp xuất sắc\", \"chất vải siêu xịn\" (không nói rõ Cotton, Linen, Sorona, Tuyết mưa), \"hợp với mọi dáng người\"."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Nắng 37 độ nhưng vẫn phải mặc áo có cổ đi làm? Đây là lý do dòng vải dệt thoáng khí sợi Cotton pha Cafe luôn cháy size mùa hè."
        },
        {
          "channel": "facebook",
          "text": "Nỗi khổ mua quần online: vừa bụng thì chật đùi, vừa đùi thì rộng eo: xem ngay bảng đo 3 vòng thực tế và chính sách đổi tận nhà này."
        },
        {
          "channel": "tiktok",
          "text": "\"Cùng một chiếc chân váy chữ A, đổi đúng đôi giày và cách sơ vin là chuyển từ công sở sang đi tiệc trong 10 giây.\""
        },
        {
          "channel": "tiktok",
          "text": "\"Thử vò mạnh chiếc sơ mi sợi tre suốt 30 giây rồi giũ nhẹ: xem độ nhăn thực tế so với cotton thường.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Áo thun nam chất vải siêu xịn, mặc cực kỳ mát và đẹp.",
          "better": "Áo thun 100% Cotton định lượng 220 GSM dày dặn đứng phom nhưng vẫn thấm hút nhanh, cổ bo rib 2cm không bai gião sau 30 lần giặt."
        },
        {
          "cliche": "Quần tây công sở sang trọng, phù hợp với mọi dáng người.",
          "better": "Phom Slim-fit ôm gọn bắp chân, vải pha 4% Spandex co giãn 4 chiều giúp ngồi làm việc 8 tiếng hay lái xe đều không cấn gối."
        },
        {
          "cliche": "Đầm thiết kế tinh tế, tôn dáng giúp nàng tỏa sáng rạng ngời.",
          "better": "Thiết kế chiết eo cao trên rốn 3cm kết hợp cổ chữ V giúp che khuyết điểm bắp tay và tạo hiệu ứng kéo dài phần thân dưới."
        },
        {
          "cliche": "Giày thể thao đi siêu êm chân, bền đẹp theo năm tháng.",
          "better": "Đế phylon nhẹ chỉ 240g/chiếc, lót đế bọt nhớ đàn hồi hỗ trợ giảm mỏi gót khi đi bộ liên tục từ 5.000 đến 10.000 bước."
        }
      ]
    },
    "travel_hospitality": {
      "source": "Du lịch - Khách sạn - Lưu trú",
      "voice": [
        "Social Media: Trực quan bằng Album ảnh/Reels ngắn, nhấn mạnh combo tiết kiệm, lịch trình trọn gói và đánh giá thật từ du khách.",
        "Xưng hô: \"Du khách\", \"bạn\", \"hội mê xê dịch\", \"gia đình mình\"."
      ],
      "motivation": "Chuyến đi đáng tiền, lịch trình hợp lý không \"chạy sô\", góc ảnh đẹp, đồ ăn chuẩn vị địa phương.",
      "barriers": "Sợ mưa bão đúng dịp đi, khách sạn thực tế cũ hơn ảnh, phụ thu cuối tuần/lễ Tết, ngại tự đặt lẻ mất thời gian.",
      "keywords": [
        "Trọn gói không phí ẩn, đã bao gồm thuế phí & ăn sáng, lịch trình tối ưu cung đường, trải nghiệm bản địa, đánh giá thực từ khách đã lưu trú, mùa đẹp nhất trong năm, hủy/đổi linh hoạt, hỗ trợ 24/7."
      ],
      "banned": [
        "\"Thiên đường nghỉ dưỡng số 1\", liệt kê điểm đến không ghi khoảng cách, giá vé, giờ mở cửa."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Combo 3N2Đ nghỉ dưỡng 5 sao sát biển + vé máy bay khứ hồi chỉ từ 3.690K/người: đã gồm buffet sáng và xe đưa đón sân bay 2 chiều."
        },
        {
          "channel": "facebook",
          "text": "Đưa cả gia đình có người lớn tuổi và trẻ nhỏ đi chơi mà không bị \"chạy sô\" mệt mỏi? Lưu ngay lịch trình nghỉ dưỡng nhẹ nhàng mỗi ngày chỉ đi 2 điểm này."
        },
        {
          "channel": "tiktok",
          "text": "\"Đừng đặt vé đi [Địa điểm] vào tháng 10 nếu bạn chưa xem dự báo mùa mưa này: đây mới là 4 tháng biển trong và nắng đẹp nhất.\""
        },
        {
          "channel": "tiktok",
          "text": "\"Mở cửa phòng khách sạn 4 sao giá 1.1 triệu/đêm ngay trung tâm: kiểm tra thực tế độ cách âm, áp lực nước nóng và bữa sáng buffet.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Khu nghỉ dưỡng thiên đường đẳng cấp, đẹp như mơ.",
          "better": "Resort nằm sát bãi biển riêng dài 400m, cách sân bay 20 phút lái xe, 100% phòng đều có ban công hướng biển và bồn tắm nằm."
        },
        {
          "cliche": "Combo du lịch siêu rẻ, trọn gói tiện lợi không cần lo nghĩ.",
          "better": "Giá 3.490.000đ/khách (áp dụng nhóm từ 2 người) gồm vé khứ hồi 7kg hành lý xách tay, 2 đêm phòng Deluxe, 2 bữa sáng buffet và đón tiễn sân bay."
        },
        {
          "cliche": "Lịch trình hấp dẫn, tham quan nhiều địa điểm nổi tiếng.",
          "better": "Ngày 1: Nhận phòng 14h, tắm biển, ăn tối hải sản cách khách sạn 2km. Ngày 2: 8h đi bán đảo, 15h phố cổ, 19h thả đèn hoa đăng."
        },
        {
          "cliche": "Homestay cực chill, nhiều góc sống ảo đẹp mê hồn.",
          "better": "Căn 3 phòng ngủ khép kín sức chứa tiêu chuẩn 8 khách, có sân vườn 60m2 trang bị sẵn bếp than BBQ, loa kéo công suất vừa và máy giặt sấy."
        }
      ]
    },
    "photography_events": {
      "source": "Nhiếp ảnh (B2C - Cưới hỏi, Cá nhân, Gia đình) + Tổ chức Sự kiện (B2B - Hội nghị, Khai trương, Gala, Ra mắt sản phẩm)",
      "voice": [
        "Giàu cảm xúc, tinh tế, ân cần như \"người kể chuyện tình yêu\" kết hợp chuyên gia tư vấn giúp cặp đôi bớt lo âu về chi phí phát sinh và thời tiết.",
        "Xưng hô: Tên thương hiệu (\"TuArt\") và \"hai bạn\", \"cặp đôi\", \"nàng dâu\".",
        "Chuẩn mực, gãy gọn, đề cao tính quy trình, năng lực thiết bị và khả năng kiểm soát rủi ro. Không sến súa, mọi câu quy về giải pháp vận hành trọn gói.",
        "Xưng hô: \"Quý doanh nghiệp\", \"Ban tổ chức\", thương hiệu ở ngôi thứ ba."
      ],
      "motivation": "Lưu giữ khoảnh khắc tự nhiên, ảnh sang không bị \"sến\" hay lỗi thời sau 5-10 năm. Sự kiện chạy mượt, đúng nhận diện thương hiệu, khách VIP hài lòng, sếp duyệt ngân sách nhanh.",
      "barriers": "Sợ phụ phí ẩn (vé vào cổng, xe di chuyển, chỉnh ảnh thêm), thợ cứng nhắc khiến mẫu gượng gạo, trễ hạn trả ảnh trước ngày cưới. Rủi ro kỹ thuật phút chót (sập âm thanh, trễ timeline), làm việc rời rạc với 4-5 nhà cung cấp, báo giá thiếu hạng mục rồi đội ngân sách.",
      "keywords": [
        "Bắt trọn cảm xúc tự nhiên, ánh sáng tự nhiên, tone màu vượt thời gian, hợp đồng minh bạch không phát sinh, bàn giao đúng hẹn, hướng dẫn tạo dáng từ A-Z, ekip riêng.",
        "Một đầu mối triển khai trọn gói, kịch bản điều phối (Run of Show), phương án dự phòng (Backup plan), thiết bị sẵn kho, nghiệm thu đúng tiến độ, tối ưu trần ngân sách, đồng bộ Key Visual."
      ],
      "banned": [
        "\"Đẹp lung linh huyền ảo\", \"độc nhất vô nhị\", hứa hẹn mơ hồ về số lượng ảnh chỉnh sửa.",
        "Ngôn ngữ cảm tính bay bổng, thiếu thông số kỹ thuật (quy mô khách, diện tích LED, timeline)."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Nỗi sợ lớn nhất của nhiều cặp đôi trước ống kính là \"không biết để tay ở đâu\": đó là lý do ekip chọn hướng chụp tương tác tự nhiên này."
        },
        {
          "channel": "facebook",
          "text": "Chụp ảnh cưới cả ngày thường mệt lử và dễ phát sinh đủ loại phụ phí? Đây là cách gói trọn gói giải quyết gọn 4 khâu rắc rối nhất."
        },
        {
          "channel": "tiktok",
          "text": "\"Hậu trường 5 giây vs Thành phẩm: cách photographer xử lý góc máy khi bối cảnh xung quanh đông nghẹt khách du lịch.\""
        },
        {
          "channel": "tiktok",
          "text": "\"3 lỗi chọn váy chụp ngoại cảnh khiến cô dâu di chuyển cực mệt và khó lên dáng thon gọn.\""
        },
        {
          "channel": "facebook",
          "text": "Một hội nghị 500 khách chỉ cần tắc 15 phút ở bàn check-in là kéo lệch toàn bộ kịch bản phát biểu phía sau. Đây là cách chúng tôi xử lý luồng đón khách."
        },
        {
          "channel": "facebook",
          "text": "Đừng đợi đến đêm tổng duyệt mới kiểm tra tải điện sân khấu: 4 rủi ro kỹ thuật B2B thường bị bỏ qua khi chọn nhà cung cấp giá rẻ."
        }
      ],
      "rewrites": [
        {
          "cliche": "Studio chụp ảnh cưới đẹp lung linh, đẳng cấp nhất khu vực.",
          "better": "Phong cách bắt sáng tự nhiên, chỉnh màu trong trẻo giữ nguyên đường nét khuôn mặt không bóp dáng quá đà."
        },
        {
          "cliche": "Ekip chuyên nghiệp, nhiệt tình, vui vẻ suốt buổi chụp.",
          "better": "1 ekip riêng gồm nhiếp ảnh gia, trang điểm và trợ lý đi theo chỉ phục vụ duy nhất 1 cặp đôi trong cả ngày."
        },
        {
          "cliche": "Đơn vị tổ chức sự kiện uy tín hàng đầu, sáng tạo không giới hạn.",
          "better": "Triển khai hơn 180 sự kiện doanh nghiệp quy mô từ 100 đến 2.000 khách với tỷ lệ đúng tiến độ nghiệm thu 100%."
        },
        {
          "cliche": "Trang thiết bị âm thanh ánh sáng hiện đại bậc nhất.",
          "better": "Kho thiết bị sở hữu trực tiếp gồm màn hình LED P2.5/P3, hệ thống loa Line Array và bàn điều khiển ánh sáng số sẵn sàng lắp đặt."
        }
      ]
    },
    "health": {
      "source": "Y tế - Sức khỏe - Nhà thuốc",
      "voice": [
        "Social Media: Chuyển hóa kiến thức y khoa thành ngôn ngữ tư vấn 1-1 đời thường (tỷ lệ 70% kiến thức, 20% tương tác, 10% dịch vụ).",
        "Xưng hô: \"Người bệnh\", \"bệnh nhân\", \"bác sĩ chuyên khoa\" (Website); \"bạn\" (Social Media)."
      ],
      "motivation": "Cần thông tin chính xác ngay khi có triệu chứng bất thường, tìm đúng chuyên khoa, mua đúng thuốc chính hãng và đúng liều.",
      "barriers": "Hoang mang trước tin đồn chữa mẹo trên mạng, sợ bị kê thừa thuốc/xét nghiệm, ngại chờ đợi lâu.",
      "keywords": [
        "Tham vấn chuyên môn bởi [BS/DS...], dấu hiệu cảnh báo sớm, chẩn đoán phân biệt, xét nghiệm cận lâm sàng, phác đồ điều trị, tác dụng không mong muốn, tương tác thuốc, phòng ngừa chủ động, ngôn ngữ có điều kiện (\"có thể là dấu hiệu của\", \"cần thăm khám để chẩn đoán xác định\")."
      ],
      "banned": [
        "\"Chữa khỏi hoàn toàn bệnh mạn tính\", \"thay thế thuốc điều trị\", \"cam kết khỏi 100%\", tự ý chẩn đoán thay bác sĩ, hù dọa cực đoan."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Uống canxi đều đặn mỗi tối nhưng vẫn bị chuột rút bắp chân lúc nửa đêm? Rất có thể bạn đang uống sai thời điểm hấp thu của cơ thể."
        },
        {
          "channel": "facebook",
          "text": "Sáng nay có bác khách 55 tuổi ghé nhà thuốc hỏi mua thuốc đau dạ dày uống kèm thuốc huyết áp: và đây là tương tác thuốc cần lưu ý ngay."
        },
        {
          "channel": "tiktok",
          "text": "\"3 dấu hiệu tê bì tay chân tưởng do nằm sai tư thế nhưng có thể liên quan đến chèn ép rễ thần kinh: kiểm tra ngay.\""
        },
        {
          "channel": "tiktok",
          "text": "\"Uống thuốc huyết áp thấy chỉ số ổn định rồi có tự ngưng được không? Bác sĩ giải thích ngắn gọn trong 40 giây.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Sản phẩm chữa khỏi dứt điểm bệnh tiểu đường không cần thuốc tây.",
          "better": "Thực phẩm bảo vệ sức khỏe hỗ trợ kiểm soát đường huyết, không phải là thuốc và không thay thế phác đồ điều trị của bác sĩ."
        },
        {
          "cliche": "Đau ngực trái là dấu hiệu nhồi máu cơ tim cực kỳ nguy hiểm!",
          "better": "Đau thắt ngực trái có thể xuất phát từ bệnh lý mạch vành, trào ngược dạ dày hoặc căng cơ thành ngực; nếu kèm khó thở, vã mồ hôi cần đi cấp cứu ngay."
        },
        {
          "cliche": "Viên uống tăng cường miễn dịch tế bào, bảo vệ cơ thể toàn diện.",
          "better": "Bổ sung Vitamin C và Kẽm giúp hỗ trợ sức đề kháng tự nhiên, đặc biệt hữu ích với người hay mệt mỏi hoặc dễ viêm họng khi giao mùa."
        },
        {
          "cliche": "Bệnh viện uy tín hàng đầu với máy móc tối tân nhất thế giới.",
          "better": "Trang bị hệ thống chụp CT đa lát cắt và xét nghiệm sinh hóa tự động, trả kết quả nội soi tiêu hóa trong vòng 60 phút."
        }
      ],
      "compliance": {
        "must": "Luôn giữ ngôn ngữ trung lập, có điều kiện (\"có thể hỗ trợ\", \"cần thăm khám\"); ghi rõ nguồn tham vấn chuyên môn và câu miễn trừ thay thế chẩn đoán bác sĩ.",
        "avoid": "Khẳng định chữa khỏi 100%, dùng từ ngữ bệnh lý trực tiếp đánh vào khuyết điểm cá nhân (\"Bạn đang bị tiểu đường/hói đầu?\"), ảnh cơ thể cận cảnh gây phản cảm."
      }
    },
    "finance_insurance": {
      "source": "Tài chính - Ngân hàng - Bảo hiểm",
      "voice": [
        "Ngân hàng truyền thống: Trang trọng, minh bạch, chuẩn mực số liệu, nhấn mạnh uy tín và an toàn hệ thống.",
        "Fintech & Tài chính cá nhân: Bình dân hóa tài chính, đổi tỷ lệ phần trăm thành số tiền VND cụ thể (lương 6, 10, 20 triệu) để người đọc áp dụng ngay.",
        "Xưng hô: \"Quý khách hàng\" (Ngân hàng/Bảo hiểm truyền thống) hoặc \"Bạn\" (Fintech/Tài chính cá nhân)."
      ],
      "motivation": "Tiền sinh lời an toàn vượt lạm phát, tối ưu dòng tiền cá nhân, bảo vệ gia đình trước biến cố.",
      "barriers": "Sợ điều khoản chữ nhỏ phức tạp (Bảo hiểm, Thẻ tín dụng), sợ phí ẩn/phạt trả nợ trước hạn, ngại thuật ngữ khó hiểu, lo lừa đảo tài chính.",
      "keywords": [
        "Lãi suất thực nhận, minh bạch biểu phí, điều khoản loại trừ, quyền lợi bảo vệ, quỹ dự phòng khẩn cấp, phân bổ tài sản theo khẩu vị rủi ro, bảo mật hai lớp, giám sát bởi cơ quan quản lý.",
        "Câu miễn trừ trách nhiệm (Disclaimer) khi đề cập đầu tư/lợi nhuận dự kiến."
      ],
      "banned": [
        "\"Lãi suất cao nhất thị trường không rủi ro\", \"làm giàu nhanh\", mập mờ giữa gửi tiết kiệm và hợp đồng bảo hiểm liên kết đầu tư."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Lương tăng thêm 3 triệu nhưng cuối tháng tài khoản vẫn về 0? Nguyên nhân thường nằm ở \"lạm phát lối sống\" âm thầm này."
        },
        {
          "channel": "facebook",
          "text": "Lãi suất ghi 0.8%/tháng nghe rất nhẹ, cho đến khi bạn đổi sang lãi suất thực tế theo dư nợ giảm dần và tính tổng tiền lãi phải trả sau 3 năm."
        },
        {
          "channel": "tiktok",
          "text": "\"Cùng gửi 5 triệu mỗi tháng, bắt đầu ở tuổi 24 và tuổi 30 chênh nhau bao nhiêu tiền ở tuổi 45? Xem con số thực tế ngay.\""
        },
        {
          "channel": "tiktok",
          "text": "\"3 điều khoản loại trừ phổ biến nhất trong hợp đồng bảo hiểm sức khỏe khiến nhiều người bất ngờ khi đi yêu cầu chi trả.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Sản phẩm đầu tư thông minh sinh lời vượt trội, không lo rủi ro.",
          "better": "Quỹ trái phiếu hướng đến mức lợi nhuận kỳ vọng 7-8%/năm trong trung hạn; lưu ý lợi nhuận thực tế biến động theo thị trường và không cam kết cố định."
        },
        {
          "cliche": "Thẻ tín dụng nhiều ưu đãi khủng, chi tiêu cực kỳ tiết kiệm.",
          "better": "Hoàn tiền 5% cho giao dịch siêu thị và ăn uống (tối đa 500.000đ/tháng) khi tổng chi tiêu đạt từ 5 triệu/kỳ; miễn phí thường niên năm đầu."
        },
        {
          "cliche": "Bảo hiểm toàn diện bảo vệ cả gia đình trước mọi rủi ro.",
          "better": "Chi trả chi phí nằm viện nội trú đến 200 triệu/năm tại hệ thống bảo lãnh viện phí; áp dụng thời gian chờ 30 ngày với bệnh thông thường và 90 ngày với bệnh đặc biệt."
        },
        {
          "cliche": "Vay tiêu dùng giải ngân siêu tốc, lãi suất cực kỳ ưu đãi.",
          "better": "Hạn mức vay đến 200 triệu, lãi suất từ 14%/năm tính trên dư nợ giảm dần; phí trả nợ trước hạn 2% nếu tất toán trong 12 tháng đầu."
        }
      ],
      "compliance": {
        "must": "Minh bạch điều kiện áp dụng, tách bạch vốn gốc và lợi nhuận dự kiến; bắt buộc có câu miễn trừ trách nhiệm đầu tư (Disclaimer).",
        "avoid": "Hứa hẹn lợi nhuận cố định không rủi ro, nhắm vào nỗi túng thiếu cá nhân (\"Bạn đang nợ nần, thiếu tiền?\")."
      }
    },
    "real_estate": {
      "source": "Bất động sản",
      "voice": [
        "Social Media bán dự án: Tách 2 hướng: Bán để ở (vẽ tổ ấm, không gian xanh, tiện ích cho con) và Bán đầu tư (dòng tiền, đòn bẩy tài chính, biên độ tăng giá hạ tầng).",
        "Xưng hô: \"Quý khách hàng\", \"nhà đầu tư\", \"người mua ở thực\", \"anh/chị\"."
      ],
      "motivation": "",
      "barriers": "",
      "keywords": [
        "Pháp lý hoàn chỉnh (sổ hồng/sổ đỏ, quy hoạch 1/500, giấy phép xây dựng), tiến độ thực tế, chủ đầu tư uy tín, mật độ xây dựng, tỷ suất cho thuê thực tế, lịch thanh toán giãn, ân hạn nợ gốc, kiểm tra thực địa."
      ],
      "banned": [
        "\"Cam kết sinh lời X%/năm không rủi ro\", \"tăng giá gấp đôi chắc chắn\", \"dành cho người thu nhập cao\" (vi phạm Special Ad Category trên Meta Ads)."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Vay ngân hàng 1.5 tỷ mua căn hộ 2 phòng ngủ: bảng tính chi tiết số tiền gốc và lãi phải trả mỗi tháng sau khi hết thời gian ưu đãi 24 tháng."
        },
        {
          "channel": "facebook",
          "text": "Đi xem nhà vào ngày nắng đẹp rất dễ bị qua mặt lỗi thấm trần và ngập hẻm: lưu ngay checklist 5 khung giờ đi khảo sát thực địa này."
        },
        {
          "channel": "tiktok",
          "text": "\"Cập nhật tiến độ công trường [Tên dự án/tuyến đường] quay trực tiếp bằng flycam: đã hoàn thiện bao nhiêu phần trăm?\""
        },
        {
          "channel": "tiktok",
          "text": "\"3 điều khoản đặt cọc nhất định phải ghi thêm bằng tay vào hợp đồng nếu bạn không muốn chịu rủi ro khi hồ sơ vay ngân hàng bị từ chối.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Siêu phẩm bất động sản đẳng cấp thượng lưu, vị trí kim cương.",
          "better": "Căn hộ mặt tiền trục đường 30m, cách cầu vượt và tuyến giao thông chính 800m, mất 12 phút di chuyển vào trung tâm hành chính."
        },
        {
          "cliche": "Cơ hội đầu tư sinh lời khủng, cam kết tăng giá gấp đôi chắc chắn.",
          "better": "Khu vực hiện có tỷ lệ lấp đầy cho thuê đạt 85% với mức thuê 11-13 triệu/tháng cho căn 2PN; biên độ giá phụ thuộc tiến độ cầu vượt dự kiến thông xe."
        },
        {
          "cliche": "Pháp lý chuẩn chỉnh 100%, mua là yên tâm tuyệt đối.",
          "better": "Dự án đã có quy hoạch 1/500, giấy phép xây dựng và văn bản đủ điều kiện bán nhà ở hình thành trong tương lai do Sở Xây dựng cấp."
        },
        {
          "cliche": "Không gian sống xanh trong lành, tiện ích chuẩn 5 sao ngập tràn.",
          "better": "Mật độ xây dựng 32%, gồm hồ bơi tràn bờ dài 50m, công viên nội khu 1.2 ha, 2 tầng hầm gửi xe đảm bảo chỗ đậu ô tô cho cư dân."
        }
      ],
      "compliance": {
        "must": "Đưa thông số thực tế (diện tích, vị trí, tiến độ, pháp lý); minh bạch điều kiện vay và chính sách thanh toán.",
        "avoid": "Cam kết chắc chắn tăng giá, nhắm trực tiếp độ tuổi/tình trạng gia đình/thu nhập trên nền tảng quảng cáo BĐS."
      }
    },
    "tech_software": {
      "source": "Công nghệ - Phần mềm (B2B / SaaS)",
      "voice": [
        "Chuẩn B2B Thought Leadership: Đĩnh đạc, chiến lược, lập luận nhân - quả theo ngôn ngữ của CEO và Quản lý cấp trung (hiệu suất, chi phí, minh bạch dữ liệu, ROI) thay vì khoe tính năng kỹ thuật thuần túy.",
        "Phân tầng phễu: ToFu (Blog, Infographic) -> MoFu (Ebook, Webinar, Case Study, Whitepaper) -> BoFu (Bảng so sánh tính năng/chi phí & Demo 1-1).",
        "Xưng hô: \"Doanh nghiệp\", \"nhà quản trị\", \"CEO\", \"anh/chị\", \"tổ chức\"."
      ],
      "motivation": "",
      "barriers": "",
      "keywords": [
        "Tự động hóa quy trình, dữ liệu tập trung thời gian thực, giảm thao tác thủ công, tích hợp API linh hoạt, phân quyền bảo mật, thời gian triển khai [số tuần], đội ngũ Customer Success, chỉ số ROI."
      ],
      "banned": [
        "Nhồi biệt ngữ kỹ thuật (tech jargon) không quy đổi sang giá trị kinh doanh, hứa \"triển khai 1 ngày xong toàn bộ doanh nghiệp\"."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Ban giám đốc mất trung bình 6 giờ mỗi tuần chỉ để đợi tổng hợp báo cáo doanh thu - công nợ từ 4 file Excel khác nhau. Đây là chi phí ẩn ít CEO tính đến."
        },
        {
          "channel": "facebook",
          "text": "70% dự án triển khai phần mềm ERP ở doanh nghiệp SME thất bại không phải do phần mềm lỗi, mà vì bỏ qua bước chuẩn hóa quy trình thủ công trước khi đưa lên hệ thống."
        }
      ],
      "rewrites": [
        {
          "cliche": "Phần mềm ứng dụng công nghệ AI, Cloud 4.0 hiện đại bậc nhất.",
          "better": "Tự động đọc hóa đơn đầu vào bằng công nghệ nhận diện chữ viết (OCR), giảm 80% thời gian nhập liệu thủ công cho bộ phận kế toán."
        },
        {
          "cliche": "Giải pháp chuyển đổi số toàn diện, nâng cao hiệu suất tối đa.",
          "better": "Tập trung toàn bộ tiến độ dự án, phê duyệt ngân sách và KPI nhân sự trên một màn hình, giúp quản lý phát hiện đầu việc trễ hạn ngay trong ngày."
        },
        {
          "cliche": "Giao diện thân thiện, dễ sử dụng, triển khai siêu nhanh.",
          "better": "Giao diện tương tự các ứng dụng nhắn tin quen thuộc, đội ngũ Customer Success đào tạo trực tiếp và đưa vào vận hành ổn định trong 2-4 tuần."
        },
        {
          "cliche": "Hệ thống bảo mật tuyệt đối, an toàn dữ liệu hàng đầu.",
          "better": "Dữ liệu mã hóa đường truyền SSL, sao lưu tự động hàng ngày trên máy chủ đạt chuẩn ISO 27001 và phân quyền truy cập chi tiết đến từng trường thông tin."
        }
      ]
    },
    "marketing_agency": {
      "source": "Marketing - Quảng cáo - Agency",
      "voice": [
        "Sắc sảo, tư duy hệ thống, giàu tính phân tích và phản biện. Kết hợp khung lý thuyết (AIDA, PAS, BAB, 4U, 4P, STAR, ACCA) với mổ xẻ chiến dịch thực tế.",
        "Tuân thủ kim tự tháp ngược (đưa kết luận/giá trị cốt lõi lên đầu).",
        "Xưng hô: \"Marketer\", \"doanh nghiệp\", \"bạn\", ngôi thứ ba khách quan khi mổ xẻ case study."
      ],
      "motivation": "",
      "barriers": "",
      "keywords": [
        "Insight khách hàng, hành trình mua hàng (Customer Journey), phễu chuyển đổi, chi phí thu hút khách hàng (CAC), tỷ lệ hoàn vốn quảng cáo (ROAS), định vị khác biệt, chiến dịch đa điểm chạm (IMC), thử nghiệm A/B, đo lường minh bạch."
      ],
      "banned": [
        "\"Cam kết lên top/viral 100%\", lạm dụng tiếng Anh sáo rỗng khi có từ tiếng Việt rõ nghĩa, sáng tạo tách rời mục tiêu kinh doanh."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Đổ 100 triệu/tháng chạy Ads nhưng chi phí trên mỗi đơn hàng (CPO) tăng gấp đôi? Đừng vội đổi Target, hãy kiểm tra 3 điểm gãy trên trang đích trước."
        },
        {
          "channel": "facebook",
          "text": "Báo cáo Marketing chỉ toàn lượt hiển thị và lượt thích là báo cáo \"ru ngủ\" ban giám đốc. 5 chỉ số bắt buộc phải có trong bảng tổng kết chiến dịch hàng tháng."
        },
        {
          "channel": "tiktok",
          "text": "\"Một thương hiệu cafe không giảm giá 1 đồng nào nhưng vẫn bán cháy hàng: bí mật nằm ở cách họ đổi đúng 1 dòng định vị trên ly.\""
        },
        {
          "channel": "tiktok",
          "text": "\"Sai lầm khiến bài bán hàng dài 500 chữ chẳng ai đọc quá dòng thứ 3, và cách sửa cấu trúc kim tự tháp ngược trong 2 phút.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Agency sáng tạo hàng đầu giúp thương hiệu của bạn vươn tầm.",
          "better": "Xây dựng kế hoạch nội dung và quảng cáo gắn trực tiếp với chỉ số chi phí thu hút khách hàng (CAC) và tỷ lệ hoàn vốn quảng cáo (ROAS)."
        },
        {
          "cliche": "Viết content hay, chạm đến trái tim người đọc và viral mạnh mẽ.",
          "better": "Khai thác từ phỏng vấn 20 khách hàng thật để tìm đúng rào cản mua hàng, sau đó thử nghiệm A/B 3 góc Hook khác nhau nhằm chọn mẫu có CTR cao nhất."
        },
        {
          "cliche": "Dịch vụ SEO tổng thể cam kết lên top Google nhanh chóng bền vững.",
          "better": "Tối ưu cấu trúc kỹ thuật, nghiên cứu 200 từ khóa theo 3 tầng ý định tìm kiếm và xuất bản bài viết chuyên sâu nhằm tăng lưu lượng truy cập có nhu cầu mua thật."
        },
        {
          "cliche": "Đội ngũ trẻ trung, bắt trend cực nhanh, ý tưởng độc đáo.",
          "better": "Chỉ chọn lọc xu hướng phù hợp với tệp khách hàng mục tiêu và tính cách thương hiệu, tránh chạy theo trend lệch tệp gây loãng nhận diện."
        }
      ]
    },
    "ecommerce": {
      "source": "Thương mại điện tử - Bán hàng online",
      "voice": [
        "Social Media/Cộng đồng: Nhanh, thẳng thắn, cập nhật nóng chính sách sàn (phí sàn, thuế TMĐT, thuật toán livestream/video ngắn).",
        "Xưng hô: \"Chủ shop\", \"nhà bán hàng\", \"người mới bắt đầu\", \"bạn\"."
      ],
      "motivation": "Tăng đơn hàng bền vững, tối ưu biên lợi nhuận, giảm phụ thuộc 1 kênh, tự động hóa đối soát và tồn kho.",
      "barriers": "Phí sàn và chi phí Ads tăng, tỷ lệ hoàn hàng COD cao, rối sổ sách khi bán đa sàn.",
      "keywords": [
        "Biên lợi nhuận ròng, tỷ lệ chuyển đổi (CR), tỷ lệ hoàn đơn, bán hàng hợp kênh (Omnichannel), đồng bộ tồn kho tự động, đối soát COD, tối ưu gian hàng chuẩn SEO sàn, giữ chân khách quay lại."
      ],
      "banned": [
        "\"Bán online ngồi không ra trăm đơn mỗi ngày\", \"không cần vốn vẫn giàu\", giấu chi phí ẩn (phí thanh toán, phí cố định, thuế sàn)."
      ],
      "hooks": [
        {
          "channel": "facebook",
          "text": "Doanh thu 300 triệu/tháng nhưng cuối quý kiểm sổ vẫn không thấy tiền mặt đâu? Kiểm tra ngay 4 lỗ hổng rò rỉ chi phí vận hành này."
        },
        {
          "channel": "facebook",
          "text": "Sàn vừa điều chỉnh biểu phí và chính sách phạt giao hàng trễ: đây là 3 bước chủ shop cần cài đặt lại ngay trong tuần này."
        },
        {
          "channel": "tiktok",
          "text": "\"Chi 20 triệu chạy quảng cáo sàn nhưng tỷ lệ bấm (CTR) dưới 1%? Lỗi 90% nằm ngay ở ảnh bìa sản phẩm đầu tiên.\""
        },
        {
          "channel": "tiktok",
          "text": "\"Livestream 3 tiếng mắt xem lẹt đẹt dưới 20 người? Đổi ngay kịch bản 15 phút đầu phiên theo cấu trúc giữ chân này.\""
        }
      ],
      "rewrites": [
        {
          "cliche": "Quản lý đơn hàng dễ dàng, tiết kiệm tối đa thời gian công sức.",
          "better": "In hàng loạt 100 vận đơn chỉ với 2 cú click chuột, tự động phân loại đơn theo đơn vị vận chuyển để kho đóng gói nhanh gấp 3 lần."
        },
        {
          "cliche": "Tối ưu gian hàng chuẩn SEO để lên top tìm kiếm dễ dàng.",
          "better": "Đặt tên sản phẩm theo công thức [Loại sản phẩm + Thương hiệu + Đặc tính chính + Quy cách], kết hợp tối thiểu 5 ảnh thật và video 20 giây."
        },
        {
          "cliche": "Giải pháp chăm sóc khách hàng hiệu quả giúp tăng tỷ lệ quay lại.",
          "better": "Tự động gửi tin nhắn cảm ơn kèm mã giảm 10% cho đơn tiếp theo sau 7 ngày khách nhận hàng thành công, nâng tỷ lệ mua lại lên 24%."
        },
        {
          "cliche": "Quản lý tài chính chặt chẽ, kiểm soát lỗ lãi chính xác.",
          "better": "Tự động đối soát tiền thu hộ COD, khấu trừ chính xác phí cố định, phí thanh toán và chiết khấu voucher để báo cáo lãi ròng theo từng mã hàng."
        }
      ]
    }
  },
  "antiSlopRewrites": [
    {
      "cliche": "Trong bối cảnh công nghệ phát triển vũ bão hiện nay, chuyển đổi số đóng vai trò vô cùng quan trọng...",
      "better": "65% doanh nghiệp vừa và nhỏ vẫn chốt báo cáo cuối tuần bằng cách ghép thủ công 4-5 file Excel rời rạc."
    },
    {
      "cliche": "Không thể phủ nhận rằng sức khỏe là tài sản quý giá nhất của mỗi con người.",
      "better": "Một giấc ngủ đứt quãng dưới 5 tiếng liên tiếp trong 2 tuần đủ khiến huyết áp buổi sáng tăng bất thường và giảm khả năng tập trung 30%."
    },
    {
      "cliche": "Bạn đang tìm kiếm một giải pháp hoàn hảo để nâng tầm trải nghiệm sống của mình?",
      "better": "Nếu mỗi tối đi làm về bạn vẫn tốn thêm 1 tiếng dọn dẹp thay vì nghỉ ngơi, đây là cách gói dịch vụ theo giờ chia nhỏ gánh nặng này."
    },
    {
      "cliche": "Hãy cùng chúng tôi khám phá những bí mật tuyệt vời ngay trong bài viết dưới đây nhé!",
      "better": "Dưới đây là 5 tiêu chí kiểm tra thực tế mất chưa tới 10 phút giúp bạn tránh mua nhầm hàng kém chất lượng."
    },
    {
      "cliche": "Tựu trung lại, việc áp dụng các chiến lược này sẽ mang lại thành công rực rỡ cho bạn.",
      "better": "Nếu chỉ đủ thời gian làm 1 việc trong tuần này, hãy ưu tiên sửa bước số 2 trước vì đây là điểm tạo thay đổi rõ rệt nhất."
    },
    {
      "cliche": "Với phương châm \"Khách hàng là thượng đế\", chúng tôi luôn nỗ lực mang đến dịch vụ tốt nhất.",
      "better": "Mọi khiếu nại về chất lượng đều được phản hồi trong vòng 2 giờ và xử lý bảo hành lại miễn phí trong 7 ngày không cần thủ tục rườm rà."
    }
  ]
};
