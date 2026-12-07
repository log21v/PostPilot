# QC Hồ sơ DN — 3 doanh nghiệp giả định

Chạy lúc 2026-12-06T20:46:47.272Z.

## Tóm tắt

| Doanh nghiệp | Bản | Đạt / tổng tiêu chí | Cờ Phải sửa | Từ ngữ ngành (số cụm) |
|---|---|---|---|---|
| Mộc Trà Quán | A (có văn phong ngành) | 38/38 | 0 | 4 |
| Mộc Trà Quán | B (không) | 38/38 | 0 | 1 |
| Lá Sen Spa | A (có văn phong ngành) | 38/38 | 0 | 0 |
| Lá Sen Spa | B (không) | 38/38 | 0 | 0 |
| Sổ Kho Xanh | A (có văn phong ngành) | 30/30 | 0 | 0 |
| Sổ Kho Xanh | B (không) | 30/30 | 0 | 0 |

Gemini: 12 lượt gọi (3 Hydrogen, 9 Flash), ước 0.144 USD.

## Mộc Trà Quán (food_beverage)

**Hồ sơ AI lập:**
```json
{
  "summary": "Mộc Trà Quán là tiệm trà và cà phê nhỏ tại Đà Nẵng, phục vụ trà ô long ủ lạnh, cà phê muối cùng bánh chuối nướng và bánh flan nhà làm. Quán hướng đến những khách hàng tìm kiếm đồ uống, bánh ngọt mộc mạc và một góc ngồi làm việc hoặc nghỉ ngơi yên tĩnh.",
  "personality": [
    "Gần gũi",
    "Ấm áp",
    "Mộc mạc",
    "Nhẹ nhàng",
    "Chân thành"
  ],
  "audience": {
    "buyer": "Người trực tiếp đến quán ngồi làm việc, thư giãn hoặc đặt đồ uống, bánh ngọt tại Đà Nẵng.",
    "user": "Trùng với người mua, là người trực tiếp thưởng thức đồ uống, bánh nhà làm và sử dụng không gian quán.",
    "note": "Bài viết nhắm thẳng vào người trải nghiệm trực tiếp, tập trung vào hương vị mộc mạc của đồ uống, bánh ngọt và cảm giác dễ chịu khi ngồi ở một góc yên tĩnh."
  },
  "segments": [
    {
      "code": "S1",
      "name": "Khách cần không gian làm việc yên tĩnh",
      "criteria": "Người tìm góc ngồi ít ồn ào tại Đà Nẵng để làm việc, đọc sách hoặc học tập kèm một phần nước uống nhẹ nhàng."
    },
    {
      "code": "S2",
      "name": "Khách thưởng thức trà, cà phê và bánh nhà làm",
      "criteria": "Người muốn uống trà ô long ủ lạnh, cà phê muối, ăn bánh chuối nướng, bánh flan để thư giãn, trò chuyện hoặc đặt mang về."
    }
  ],
  "voice": {
    "selfName": "Quán",
    "readerName": "bạn",
    "style": [
      "Xưng Quán và gọi người đọc là bạn, giữ nhịp kể chuyện nhẹ nhàng như đang trò chuyện với người quen.",
      "Dùng câu ngắn xen kẽ câu vừa khoảng 10 đến 18 chữ, vào thẳng nội dung thay vì mở bài rào đón.",
      "Mô tả đồ uống và bánh bằng hương vị, kết cấu cụ thể như hậu vị thanh, béo bùi, thơm mùi nguyên liệu thay cho lời khen chung chung.",
      "Không dùng từ ngữ thổi phồng, sáo rỗng, không dùng dấu gạch ngang nối câu liên tục và không chèn emoji.",
      "Viết thành đoạn liền mạch, chỉ tách ý liệt kê khi có từ ba ý song song trở lên."
    ]
  },
  "bannedTerms": [
    "100%",
    "chắc chắn",
    "cam kết",
    "khỏi hẳn",
    "tốt nhất",
    "số 1",
    "duy nhất",
    "ngon bá cháy",
    "ngon nhất việt nam",
    "tuyệt vời",
    "siêu phẩm",
    "đẳng cấp",
    "hoàn hảo",
    "đỉnh cao",
    "bùng nổ",
    "nâng tầm",
    "trọn vẹn",
    "hành trình",
    "còn chần chừ gì nữa",
    "đừng bỏ lỡ"
  ],
  "bannedTopics": [
    "Thổi phồng công dụng chữa bệnh hay cải thiện sức khỏe của trà và cà phê",
    "So sánh hoặc hạ thấp các quán cà phê, tiệm bánh khác",
    "Nhận xét hay gọi thẳng khuyết điểm, cân nặng, thói quen cá nhân của khách hàng",
    "Quảng bá đồ uống có cồn cho người chưa đủ tuổi hoặc nội dung ồn ào trái với không gian yên tĩnh",
    "Bịa đặt giải thưởng, số lượng bán ra hoặc tạo sự khan hiếm giả tạo"
  ],
  "industryCautions": [
    "Không hứa hẹn hoặc nói quá về lợi ích sức khỏe của món ăn và đồ uống.",
    "Không dùng hình ảnh chỉnh sửa quá đà làm sai lệch món thực tế và không gian quán.",
    "Thông tin rõ ràng về khẩu vị, thành phần và giá cả để tránh hiểu nhầm về phụ thu.",
    "Nếu có nhắc đến đồ uống có cồn phải tuân thủ quy định chỉ dành cho người đủ tuổi."
  ],
  "defaultCta": "Hôm nay nếu cần một góc yên tĩnh hay ly trà mát lành, bạn ghé Quán hoặc nhắn tin để Quán chuẩn bị trước nhé.",
  "suggestedHashtags": [
    "#MocTraQuan",
    "#CaPheDaNang",
    "#TraOLongULanh",
    "#BanhNhaLam",
    "#GocLamViecYenTinh"
  ],
  "wordLimits": {
    "facebook": {
      "min": 60,
      "max": 150
    },
    "instagram": {
      "max": 80
    }
  }
}
```

### Bản A (có văn phong ngành)

#### facebook
```
Buổi chiều cần chút vị mát lành và góc ngồi thảnh thơi sau một tuần bận rộn.

Quán gửi bạn combo trà chiều thứ 7 gồm 2 ly trà ô long ủ lạnh và 1 phần bánh chuối nướng với giá 89.000 đồng.

Lá trà được ủ lạnh chậm rãi suốt 12 tiếng để giữ hậu vị thanh mát, chát nhẹ. Bánh chuối nướng mộc mạc được nướng mới mỗi buổi chiều, thơm lừng vị chuối chín và béo bùi vừa vặn.

Combo phục vụ trong khung giờ từ 14 giờ đến 17 giờ các ngày thứ 7, áp dụng từ ngày 14/12/2026 đến ngày 28/12/2026.

Hôm nay nếu cần một góc yên tĩnh hay ly trà mát lành, bạn ghé Quán hoặc nhắn tin để Quán chuẩn bị trước nhé.

Địa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng
Hotline: 0905 000 222
#MocTraQuan #TraOLongULanh
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 2 cụm

#### instagram
```
Buổi chiều cần chút vị mát lành và góc ngồi thảnh thơi sau một tuần bận rộn.

Quán gửi bạn combo trà chiều thứ 7 gồm 2 ly trà ô long ủ lạnh 12 tiếng giữ trọn hậu vị thanh, đi cùng 1 phần bánh chuối nướng mộc mạc ra lò mỗi buổi chiều với giá 89.000 đồng.

Phần trà bánh phục vụ từ 14 giờ đến 17 giờ các ngày thứ 7, áp dụng từ ngày 14/12/2026 đến ngày 28/12/2026.

Hôm nay nếu cần một góc yên tĩnh hay ly trà mát lành, bạn ghé Quán hoặc nhắn tin để Quán chuẩn bị trước nhé.

Địa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng
Hotline: 0905 000 222
#MocTraQuan #TraChieuThu7 #TraOLongULanh #CaPheDaNang #KhuyenMai
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 1 cụm
- Cờ khác: VOICE_LENGTH

#### tiktok
```
Một góc nhỏ êm ả cùng vị trà thanh mát cho buổi chiều cuối tuần.

Quán chuẩn bị combo 2 ly trà ô long ủ lạnh 12 tiếng cùng bánh chuối nướng mới mỗi chiều với giá 89.000 đồng. Combo phục vụ từ 14 giờ đến 17 giờ các ngày thứ 7, từ ngày 14/12/2026 đến ngày 28/12/2026.

Hôm nay nếu cần một góc yên tĩnh hay ly trà mát lành, bạn ghé Quán hoặc nhắn tin để Quán chuẩn bị trước nhé.

Địa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng
Hotline: 0905 000 222
#MocTraQuan #TraOLongULanh #BanhNhaLam #CaPheDaNang
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm

#### email:S1
```
Tiêu đề: Combo trà chiều thứ 7 mát lành tại Mộc Trà Quán
Chào [Tên khách],

Quán vừa chuẩn bị combo trà chiều thứ 7 dành cho những buổi gặp gỡ thảnh thơi hoặc những giờ làm việc yên tĩnh.

Combo gồm 2 ly trà ô long ủ lạnh suốt 12 tiếng cho hậu vị thanh mát và 1 phần bánh chuối nướng mới ra lò mỗi buổi chiều, với mức giá 89.000 đồng.

Phần trà bánh này được phục vụ trong khung giờ từ 14 giờ đến 17 giờ các ngày thứ 7, diễn ra từ ngày 14/12/2026 đến ngày 28/12/2026.

Hôm nay nếu cần một góc yên tĩnh hay ly trà mát lành, bạn ghé Quán hoặc nhắn tin để Quán chuẩn bị trước nhé.

Mộc Trà Quán
Địa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng
Điện thoại: 0905 000 222

```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- Từ ngữ ngành xuất hiện: 1 cụm
- Cờ khác: EMAIL_UNSUBSCRIBE_MISSING, EMAIL_ADDRESS_MISSING

### Bản B (không có văn phong ngành)

#### facebook
```
Combo trà chiều thứ 7 cho buổi hẹn cuối tuần tại Quán.

Từ ngày 14/12/2026 đến ngày 28/12/2026, Quán phục vụ combo trà chiều thứ 7 gồm 2 ly trà ô long ủ lạnh và 1 phần bánh chuối nướng với giá 89.000 đồng. Combo áp dụng trong khung giờ từ 14 giờ đến 17 giờ các ngày thứ 7.

Trà ô long được Quán ủ lạnh trong vòng 12 tiếng để giữ hậu vị thanh mát, kết hợp cùng bánh chuối nướng mới thơm ấm mỗi buổi chiều.

Hôm nay nếu cần một góc yên tĩnh hay ly trà mát lành, bạn ghé Quán hoặc nhắn tin để Quán chuẩn bị trước nhé.

Địa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng
Hotline: 0905 000 222
#MocTraQuan #TraOLongULanh
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 1 cụm

#### instagram
```
Thêm một lựa chọn thảnh thơi cho buổi chiều thứ 7 tại Quán.

Trong khung giờ từ 14 giờ đến 17 giờ các ngày thứ 7, từ ngày 14/12/2026 đến ngày 28/12/2026, Quán gửi đến bạn combo trà chiều thứ 7 gồm 2 ly trà ô long ủ lạnh và 1 phần bánh chuối nướng với giá 89.000 đồng.

Từng mẻ trà được ủ lạnh tròn 12 tiếng giữ trọn vị thanh nhẹ, dùng kèm đĩa bánh chuối nướng mới ra lò mỗi buổi chiều thơm bùi.

Hôm nay nếu cần một góc yên tĩnh hay ly trà mát lành, bạn ghé Quán hoặc nhắn tin để Quán chuẩn bị trước nhé.

Địa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng
Hotline: 0905 000 222
#MocTraQuan #TraChieuThu7 #TraOLongULanh #DaNang #KhuyenMai
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm
- Cờ khác: VOICE_LENGTH

#### tiktok
```
Buổi chiều thứ 7 ghé Quán thưởng thức trà ủ lạnh và bánh chuối nướng mới.

Quán chuẩn bị combo trà chiều thứ 7 gồm 2 ly trà ô long ủ lạnh 12 tiếng cùng 1 phần bánh chuối nướng thơm lừng với giá 89.000 đồng. Combo phục vụ từ 14 giờ đến 17 giờ các ngày thứ 7, từ ngày 14/12/2026 đến ngày 28/12/2026.

Hôm nay nếu cần một góc yên tĩnh hay ly trà mát lành, bạn ghé Quán hoặc nhắn tin để Quán chuẩn bị trước nhé.

Địa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng
Hotline: 0905 000 222
#MocTraQuan #TraChieuThu7 #TraOLongULanh #CaPheDaNang
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm

#### email:S1
```
Tiêu đề: Combo trà chiều thứ 7 dành cho bạn tại Mộc Trà Quán
Chào [Tên khách],

Quán vừa chuẩn bị combo trà chiều thứ 7 dành cho những buổi hẹn cuối tuần cùng bạn bè hoặc người thân.

Combo gồm 2 ly trà ô long ủ lạnh và 1 phần bánh chuối nướng với giá 89.000 đồng. Trà được Quán ủ lạnh chậm rãi trong 12 tiếng để giữ trọn vị thanh mát, đi cùng bánh chuối nướng mới mỗi buổi chiều thơm ngọt dịu.

Combo được áp dụng trong khung giờ từ 14 giờ đến 17 giờ các ngày thứ 7, từ ngày 14/12/2026 đến ngày 28/12/2026.

Hôm nay nếu cần một góc yên tĩnh hay ly trà mát lành, bạn ghé Quán hoặc nhắn tin để Quán chuẩn bị trước nhé.

Mộc Trà Quán
Địa chỉ: 18 đường Hoa Sữa, Hải Châu, Đà Nẵng
Điện thoại: 0905 000 222

```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- Từ ngữ ngành xuất hiện: 0 cụm
- Cờ khác: EMAIL_UNSUBSCRIBE_MISSING, EMAIL_ADDRESS_MISSING

## Lá Sen Spa (beauty_spa)

**Hồ sơ AI lập:**
```json
{
  "summary": "Lá Sen Spa là cơ sở chăm sóc sắc đẹp và thư giãn tại Quận 3, TP. Hồ Chí Minh. Thương hiệu cung cấp các dịch vụ chăm sóc da mặt cơ bản, gội đầu dưỡng sinh và massage vai gáy, sử dụng sản phẩm có bảng thành phần ghi rõ ràng. Mục tiêu của Lá Sen là mang lại trải nghiệm nhẹ nhàng, minh bạch và thu hút thêm khách hàng tiềm năng tại khu vực.",
  "personality": [
    "Ấm áp",
    "Tôn trọng",
    "Minh bạch",
    "Am hiểu",
    "Nhẹ nhàng"
  ],
  "audience": {
    "buyer": "Phụ nữ sinh sống hoặc làm việc tại Quận 3 và khu vực lân cận ở TP. Hồ Chí Minh tự chi trả cho nhu cầu chăm sóc bản thân.",
    "user": "Chính người mua trực tiếp sử dụng dịch vụ chăm sóc da mặt, gội đầu dưỡng sinh và massage vai gáy.",
    "note": "Người mua và người dùng trùng nhau nên bài viết hướng thẳng tới chị em, tập trung vào sự an tâm về thành phần sản phẩm, quy trình rõ ràng và cảm giác thư giãn không bị chèo kéo."
  },
  "segments": [
    {
      "code": "S1",
      "name": "Khách chăm sóc da mặt cơ bản",
      "criteria": "Chị em muốn làm sạch, dưỡng ẩm và chăm sóc da định kỳ nhưng e ngại kích ứng hoặc sản phẩm không rõ nguồn gốc, ưu tiên nơi công khai thành phần và tư vấn theo nền da."
    },
    {
      "code": "S2",
      "name": "Khách thư giãn và giảm mỏi vai gáy",
      "criteria": "Chị em làm văn phòng hoặc thường xuyên căng thẳng, nhức mỏi cổ vai gáy, tìm kiếm dịch vụ gội đầu dưỡng sinh và massage nhẹ nhàng để nghỉ ngơi."
    }
  ],
  "voice": {
    "selfName": "Lá Sen",
    "readerName": "chị",
    "style": [
      "Luôn xưng Lá Sen và gọi người đọc là chị, giữ thái độ tôn trọng, gần gũi như người làm nghề trò chuyện cùng khách quen.",
      "Vào thẳng vấn đề ngay câu đầu tiên bằng một tình huống thực tế hoặc chi tiết cụ thể trong quy trình, không mở bài rào đón.",
      "Giải thích từng bước dịch vụ và thành phần sản phẩm bằng từ ngữ đời thường, rõ ràng, có căn cứ; tránh từ ngữ thổi phồng hay mượn uy tín mơ hồ.",
      "Viết câu ngắn và câu dài xen kẽ nhau, ưu tiên chủ ngữ rõ ràng và động từ cụ thể; tránh cấu trúc tương phản sáo rỗng.",
      "Không sử dụng emoji, không in đậm trang trí và hạn chế gạch đầu dòng; chỉ liệt kê khi có từ ba ý song song trở lên."
    ]
  },
  "bannedTerms": [
    "100%",
    "chắc chắn",
    "cam kết",
    "khỏi hẳn",
    "tốt nhất",
    "số 1",
    "duy nhất",
    "trị dứt điểm",
    "xóa sạch vĩnh viễn",
    "trắng bật tông",
    "trắng sau 1 đêm",
    "hết nám vĩnh viễn",
    "da xấu",
    "mặt đầy mụn",
    "siêu phẩm",
    "đẳng cấp",
    "hoàn hảo"
  ],
  "bannedTopics": [
    "Thủ thuật thẩm mỹ xâm lấn hoặc điều trị bệnh lý da liễu chuyên sâu",
    "Miệt thị ngoại hình hoặc chỉ trích khuyết điểm làn da của người đọc",
    "Ép buộc, hối thúc khan hiếm giả để bán liệu trình dài ngày",
    "So sánh hạ thấp các cơ sở làm đẹp khác"
  ],
  "industryCautions": [
    "Không hứa hẹn kết quả trước và sau khi làm dịch vụ hoặc cam kết thay đổi làn da cấp tốc.",
    "Không dùng hình ảnh trước và sau phóng đại hoặc sai thực tế trải nghiệm.",
    "Không gọi thẳng khuyết điểm hay tình trạng cá nhân của người đọc theo hướng tiêu cực.",
    "Không quảng cáo hoặc thực hiện các thủ thuật xâm lấn ngoài phạm vi chăm sóc da cơ bản và dưỡng sinh.",
    "Khi nhắc đến sản phẩm sử dụng, cần nêu thông tin thành phần minh bạch và lưu ý hiệu quả phụ thuộc vào nền da từng người."
  ],
  "defaultCta": "Chị nhắn tin cho Lá Sen để xem khung giờ trống và chọn dịch vụ phù hợp với nhu cầu của mình nhé.",
  "suggestedHashtags": [
    "#lasenspa",
    "#chamsocdamat",
    "#goidauduongsinh",
    "#massagevaigay",
    "#spaquan3"
  ],
  "wordLimits": {
    "facebook": {
      "min": 60,
      "max": 150
    },
    "instagram": {
      "max": 80
    }
  }
}
```

### Bản A (có văn phong ngành)

#### facebook
```
Làn da bóng dầu sau ngày dài làm việc cần các bước làm sạch dịu nhẹ và đúng cách.

Tại Lá Sen, mỗi buổi chăm sóc đều bắt đầu từ bước chuyên viên soi da và tư vấn trực tiếp trước khi thực hiện. Việc kiểm tra này giúp xác định đúng tình trạng nền da hiện tại của từng chị để điều chỉnh thao tác phù hợp.

Gói chăm sóc da cơ bản dành cho da dầu diễn ra trong 60 phút với mức giá 350.000 đồng, bao gồm 3 bước rõ ràng:
• Làm sạch sâu bề mặt da
• Xông hơi thảo mộc giúp thông thoáng lỗ chân lông
• Đắp mặt nạ đất sét hỗ trợ hút bớt bã nhờn

Khách hàng mới khi đặt lịch trước ngày 31/12/2026 được giảm 20% chi phí cho buổi trải nghiệm này.

Chị nhắn tin cho Lá Sen để xem khung giờ trống và chọn dịch vụ phù hợp với nhu cầu của mình nhé.

Địa chỉ: 42 đường Bông Súng, Quận 3, TP. Hồ Chí Minh
Hotline: 0909 000 333
#LaSenSpa #chamsocdamat
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm
- Cờ khác: VOICE_LENGTH

#### instagram
```
Làn da bóng dầu sau ngày dài làm việc cần các bước làm sạch dịu nhẹ và đúng cách.

Trước khi bước vào phòng chăm sóc, chuyên viên tại Lá Sen sẽ tiến hành soi da và tư vấn cụ thể tình trạng nền da của chị. Quy trình chăm sóc da cơ bản cho da dầu kéo dài 60 phút với mức giá 350.000 đồng, gồm các bước làm sạch sâu, xông hơi thảo mộc và đắp mặt nạ đất sét.

Khách hàng mới đặt lịch trước ngày 31/12/2026 sẽ nhận ưu đãi giảm giá 20%.

Chị nhắn tin cho Lá Sen để xem khung giờ trống và chọn dịch vụ phù hợp với nhu cầu của mình nhé.

Địa chỉ: 42 đường Bông Súng, Quận 3, TP. Hồ Chí Minh
Hotline: 0909 000 333
#LaSenSpa #chamsocdamat #spaquan3 #KhuyenMai #goidauduongsinh
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm
- Cờ khác: VOICE_LENGTH

#### tiktok
```
Trải nghiệm 60 phút làm sạch dịu nhẹ cho làn da dầu tại Quận 3.

Trước khi làm dịch vụ, chị được chuyên viên soi da và tư vấn cẩn thận theo từng nền da. Gói chăm sóc da cơ bản 350.000 đồng gồm các bước làm sạch sâu, xông hơi thảo mộc và đắp mặt nạ đất sét, đang có ưu đãi giảm 20% cho khách mới đặt hẹn trước 31/12/2026.

Chị nhắn tin cho Lá Sen để xem khung giờ trống và chọn dịch vụ phù hợp với nhu cầu của mình nhé.

Địa chỉ: 42 đường Bông Súng, Quận 3, TP. Hồ Chí Minh
Hotline: 0909 000 333
#LaSenSpa #chamsocdamat #spaquan3 #goidauduongsinh
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm

#### email:S1
```
Tiêu đề: Gói chăm sóc da cơ bản dành cho da dầu tại Lá Sen
Chào [Tên khách],

Lá Sen gửi thông tin về gói dịch vụ chăm sóc da cơ bản dành riêng cho da dầu để chị tham khảo khi sắp xếp thời gian chăm sóc bản thân.

Trước khi bắt đầu buổi chăm sóc, chuyên viên của Lá Sen luôn soi da và tư vấn trực tiếp để nắm rõ tình trạng nền da hiện tại. Liệu trình diễn ra trong 60 phút với mức giá niêm yết 350.000 đồng, bao gồm các bước làm sạch sâu, xông hơi thảo mộc và đắp mặt nạ đất sét nhằm hỗ trợ làm sạch bã nhờn một cách nhẹ nhàng.

Hiện tại, khách hàng mới khi đặt lịch hẹn trước ngày 31/12/2026 được áp dụng mức giảm giá 20% cho buổi trải nghiệm này.

Chị nhắn tin cho Lá Sen để xem khung giờ trống và chọn dịch vụ phù hợp với nhu cầu của mình nhé.

Lá Sen Spa
Điện thoại: 0909 000 333

```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- Từ ngữ ngành xuất hiện: 0 cụm
- Cờ khác: EMAIL_UNSUBSCRIBE_MISSING, EMAIL_ADDRESS_MISSING

### Bản B (không có văn phong ngành)

#### facebook
```
Quy trình chăm sóc da dầu 60 phút tại Lá Sen

Nhiều chị thường cảm thấy nặng mặt khi lượng dầu thừa và bụi bẩn tích tụ sau một ngày dài di chuyển. Trước khi bước vào buổi chăm sóc, chuyên viên tại Lá Sen sẽ trực tiếp soi da và tư vấn để nắm rõ tình trạng nền da hiện tại của chị.

Gói chăm sóc da cơ bản dành cho da dầu kéo dài 60 phút với mức giá 350.000 đồng, thực hiện đầy đủ ba bước:
• Làm sạch sâu
• Xông hơi thảo mộc
• Đắp mặt nạ đất sét

Hiện tại, khách hàng mới khi đặt lịch hẹn trước ngày 31/12/2026 sẽ được áp dụng mức giảm giá 20%.

Chị nhắn tin cho Lá Sen để xem khung giờ trống và chọn dịch vụ phù hợp với nhu cầu của mình nhé.

Địa chỉ: 42 đường Bông Súng, Quận 3, TP. Hồ Chí Minh
Hotline: 0909 000 333
#LaSenSpa #chamsocdamat
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm

#### instagram
```
Trải nghiệm chăm sóc da dầu 60 phút tại Lá Sen

Trước khi thực hiện liệu trình, chuyên viên của Lá Sen luôn tiến hành soi da và tư vấn cụ thể tình trạng nền da cho chị. Các bước được thiết kế để mang lại cảm giác nhẹ nhàng, thông thoáng.

Gói chăm sóc da cơ bản dành cho da dầu kéo dài 60 phút gồm làm sạch sâu, xông hơi thảo mộc và đắp mặt nạ đất sét với giá 350.000 đồng. Khách hàng mới khi đặt lịch trước ngày 31/12/2026 được giảm giá 20%.

Chị nhắn tin cho Lá Sen để xem khung giờ trống và chọn dịch vụ phù hợp với nhu cầu của mình nhé.

Địa chỉ: 42 đường Bông Súng, Quận 3, TP. Hồ Chí Minh
Hotline: 0909 000 333
#LaSenSpa #chamsocdamat #spaquan3 #KhuyenMai #MeoHay
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm
- Cờ khác: VOICE_LENGTH

#### tiktok
```
Buổi chăm sóc da dầu 60 phút diễn ra như thế nào tại Lá Sen?

Chuyên viên sẽ soi da và trao đổi kỹ với chị trước khi tiến hành các bước làm sạch sâu, xông hơi thảo mộc và đắp mặt nạ đất sét. Gói dịch vụ có giá 350.000 đồng cho thời lượng 60 phút.

Khách mới đặt lịch trước ngày 31/12/2026 được giảm 20% khi ghé tiệm.

Chị nhắn tin cho Lá Sen để xem khung giờ trống và chọn dịch vụ phù hợp với nhu cầu của mình nhé.

Địa chỉ: 42 đường Bông Súng, Quận 3, TP. Hồ Chí Minh
Hotline: 0909 000 333
#LaSenSpa #chamsocdamat #spaquan3 #skincare
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm

#### email:S1
```
Tiêu đề: Thông tin gói chăm sóc da dầu và ưu đãi dành cho chị tại Lá Sen
Chào [Tên khách],

Lá Sen gửi chị thông tin chi tiết về gói chăm sóc da mặt cơ bản dành cho da dầu để chị tiện tham khảo khi có nhu cầu thư giãn.

Trước khi thực hiện dịch vụ, chuyên viên tại Lá Sen sẽ soi da và tư vấn trực tiếp nhằm xác định đúng tình trạng nền da của chị. Gói dịch vụ kéo dài trong 60 phút với mức giá 350.000 đồng, bao gồm ba bước cơ bản: làm sạch sâu, xông hơi thảo mộc và đắp mặt nạ đất sét.

Nếu chị là khách hàng mới và đặt lịch trước ngày 31/12/2026, Lá Sen áp dụng mức giảm giá 20% cho buổi chăm sóc này.

Chị nhắn tin cho Lá Sen để xem khung giờ trống và chọn dịch vụ phù hợp với nhu cầu của mình nhé.

Lá Sen Spa
Điện thoại: 0909 000 333

```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- Từ ngữ ngành xuất hiện: 0 cụm
- Cờ khác: EMAIL_UNSUBSCRIBE_MISSING, EMAIL_ADDRESS_MISSING

## Sổ Kho Xanh (tech_software)

**Hồ sơ AI lập:**
```json
{
  "summary": "Sổ Kho Xanh cung cấp phần mềm quản lý kho trực tuyến dành cho các cửa hàng vật liệu xây dựng trên toàn quốc. Giải pháp tập trung vào nghiệp vụ nhập xuất kho, theo dõi tồn kho theo lô và lập báo cáo công nợ rõ ràng. Mục tiêu của Sổ Kho Xanh là giúp việc kiểm soát hàng hóa và sổ sách vận hành tại cửa hàng trở nên đơn giản và minh bạch hơn.",
  "personality": [
    "am hiểu",
    "gần gũi",
    "thực tế",
    "rõ ràng",
    "đáng tin cậy"
  ],
  "audience": {
    "buyer": "Chủ cửa hàng vật liệu xây dựng là người quyết định mua và chi trả cho phần mềm.",
    "user": "Nhân viên kho, kế toán hoặc chính chủ cửa hàng trực tiếp thao tác nhập xuất và theo dõi sổ sách hằng ngày.",
    "note": "Bài viết cần nhắm trực tiếp vào chủ cửa hàng vật liệu xây dựng vì họ là người quyết định ngân sách và quan tâm nhất đến việc kiểm soát thất thoát, tồn kho theo lô và công nợ khách hàng."
  },
  "segments": [],
  "voice": {
    "selfName": "Sổ Kho Xanh",
    "readerName": "anh chị chủ cửa hàng",
    "style": [
      "Viết câu ngắn gọn xen kẽ câu vừa, đi thẳng vào vấn đề vận hành kho bãi ngay từ câu đầu tiên và không rào đón.",
      "Dùng từ ngữ gần gũi trong nghề vật liệu xây dựng, giải thích rõ ràng cách phần mềm giải quyết việc nhập xuất hay công nợ thay vì dùng thuật ngữ công nghệ.",
      "Giữ giọng trao đổi thân mật nhưng có căn cứ như người am hiểu đang chia sẻ kinh nghiệm thực tế.",
      "Luôn xưng Sổ Kho Xanh và gọi người đọc là anh chị chủ cửa hàng, không dùng emoji hay từ ngữ thổi phồng sáo rỗng."
    ]
  },
  "bannedTerms": [
    "100%",
    "chắc chắn",
    "cam kết",
    "tốt nhất",
    "số 1",
    "duy nhất",
    "hoàn hảo",
    "tuyệt đối",
    "nâng tầm",
    "đỉnh cao",
    "bùng nổ",
    "siêu phẩm",
    "đẳng cấp",
    "triển khai 1 ngày xong",
    "chỉ còn hôm nay",
    "không bao giờ thất thoát"
  ],
  "bannedTopics": [
    "chê bai hoặc chỉ trích cách quản lý sổ sách truyền thống của chủ cửa hàng",
    "so sánh hạ thấp đối thủ hoặc phần mềm cụ thể khác",
    "bàn sâu về kỹ thuật lập trình không liên quan đến vận hành kho",
    "hứa hẹn xóa bỏ hoàn toàn sai sót từ con người"
  ],
  "industryCautions": [
    "Không hứa hẹn phần mềm giúp hết thất thoát tuyệt đối nếu quy trình nhập liệu của nhân viên chưa đúng.",
    "Không cam kết thời gian triển khai xong toàn bộ trong một ngày khi chưa nắm rõ dữ liệu thực tế của cửa hàng.",
    "Không đưa ra các con số về tỷ lệ tiết kiệm chi phí hay lợi nhuận khi không có căn cứ cụ thể.",
    "Không dùng các thuật ngữ công nghệ phức tạp mà không quy đổi sang lợi ích vận hành thực tế."
  ],
  "defaultCta": "Anh chị chủ cửa hàng nhắn tin cho Sổ Kho Xanh để xem thử cách theo dõi nhập xuất kho và công nợ trên phần mềm.",
  "suggestedHashtags": [
    "#SoKhoXanh",
    "#PhanMemQuanLyKho",
    "#VatLieuXayDung",
    "#QuanLyTonKho",
    "#QuanLyCongNo"
  ],
  "wordLimits": {
    "facebook": {
      "min": 60,
      "max": 150
    },
    "instagram": {
      "max": 80
    }
  }
}
```

### Bản A (có văn phong ngành)

#### facebook
```
Kiểm soát lượng vật tư sắp cạn tại kho mà không cần đợi kiểm kê cuối ngày.

Sổ Kho Xanh vừa ra mắt tính năng mới cảnh báo hàng sắp hết tồn, giúp anh chị chủ cửa hàng chủ động kế hoạch nhập hàng trước khi kho cạn bãi.

Hệ thống sẽ gửi tin nhắn cho chủ cửa hàng vào 7 giờ sáng mỗi ngày, liệt kê các mặt hàng có lượng tồn dưới mức tối thiểu đã cài đặt từ trước.

Hiện tại, các cửa hàng đăng ký mới được dùng thử tính năng miễn phí trong 14 ngày để trải nghiệm thực tế ngay trên dữ liệu kho của mình.

Anh chị chủ cửa hàng nhắn tin cho Sổ Kho Xanh để xem thử cách theo dõi nhập xuất kho và công nợ trên phần mềm.

Hotline tư vấn: 0283 000 444
#SoKhoXanh #QuanLyTonKho
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm

#### instagram
```
Kiểm soát lượng vật tư sắp cạn tại kho mỗi sáng.

Sổ Kho Xanh ra mắt tính năng mới cảnh báo hàng sắp hết tồn. Đúng 7 giờ sáng mỗi ngày, hệ thống sẽ gửi tin nhắn cho chủ cửa hàng, liệt kê chi tiết các mặt hàng có lượng tồn dưới mức tối thiểu đã cài đặt.

Các cửa hàng đăng ký mới hiện được dùng thử tính năng miễn phí trong 14 ngày.

Anh chị chủ cửa hàng nhắn tin cho Sổ Kho Xanh để xem thử cách theo dõi nhập xuất kho và công nợ trên phần mềm.

Hotline tư vấn: 0283 000 444
#SoKhoXanh #PhanMemQuanLyKho #QuanLyTonKho #OnlineToanQuoc #MeoHay
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm
- Cờ khác: VOICE_LENGTH

#### tiktok
```
Cách nắm ngay danh sách vật liệu sắp hết tồn vào đầu ngày.

Sổ Kho Xanh vừa ra mắt tính năng mới cảnh báo hàng sắp hết tồn, tự động gửi tin nhắn cho chủ cửa hàng vào 7 giờ sáng mỗi ngày để liệt kê các mặt hàng dưới mức tồn tối thiểu đã cài đặt. Các cửa hàng đăng ký mới được trải nghiệm dùng thử tính năng miễn phí trong 14 ngày.

Anh chị chủ cửa hàng nhắn tin cho Sổ Kho Xanh để xem thử cách theo dõi nhập xuất kho và công nợ trên phần mềm.

Hotline tư vấn: 0283 000 444
#SoKhoXanh #QuanLyTonKho #VatLieuXayDung #PhanMemQuanLyKho
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm

### Bản B (không có văn phong ngành)

#### facebook
```
Kiểm soát lượng vật tư sắp cạn tại kho mỗi sáng

Sổ Kho Xanh vừa ra mắt tính năng mới cảnh báo hàng sắp hết tồn dành cho kho bãi vật tư xây dựng.

Tính năng này tự động gửi tin nhắn cho chủ cửa hàng vào 7 giờ sáng mỗi ngày, liệt kê các mặt hàng có lượng tồn dưới mức tối thiểu đã cài đặt từ trước. Việc nắm danh sách vật liệu chạm ngưỡng tồn giúp anh chị chủ cửa hàng chủ động nhập thêm hàng kịp thời.

Hiện tại, các cửa hàng đăng ký mới được dùng thử tính năng miễn phí trong 14 ngày.

Anh chị chủ cửa hàng nhắn tin cho Sổ Kho Xanh để xem thử cách theo dõi nhập xuất kho và công nợ trên phần mềm.

Hotline tư vấn: 0283 000 444
#SoKhoXanh #QuanLyTonKho
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm

#### instagram
```
Chủ động kiểm soát nguồn vật liệu chạm ngưỡng tồn kho

Sổ Kho Xanh vừa ra mắt tính năng mới cảnh báo hàng sắp hết tồn. Hệ thống gửi tin nhắn cho chủ cửa hàng vào 7 giờ sáng mỗi ngày, liệt kê các mặt hàng có lượng tồn dưới mức tối thiểu đã cài đặt.

Chương trình hỗ trợ các cửa hàng đăng ký mới được dùng thử tính năng miễn phí trong 14 ngày.

Anh chị chủ cửa hàng nhắn tin cho Sổ Kho Xanh để xem thử cách theo dõi nhập xuất kho và công nợ trên phần mềm.

Hotline tư vấn: 0283 000 444
#SoKhoXanh #PhanMemQuanLyKho #QuanLyTonKho #OnlineToanQuoc #MeoHay
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm
- Cờ khác: VOICE_LENGTH

#### tiktok
```
Cách nhận danh sách hàng sắp hết ngay lúc 7 giờ sáng

Sổ Kho Xanh ra mắt tính năng mới cảnh báo hàng sắp hết tồn, gửi tin nhắn trực tiếp vào 7 giờ sáng mỗi ngày liệt kê các mặt hàng dưới mức tối thiểu đã cài đặt. Các cửa hàng đăng ký mới được dùng thử tính năng miễn phí trong 14 ngày.

Anh chị chủ cửa hàng nhắn tin cho Sổ Kho Xanh để xem thử cách theo dõi nhập xuất kho và công nợ trên phần mềm.

Hotline tư vấn: 0283 000 444
#SoKhoXanh #QuanLyTonKho #VatLieuXayDung #PhanMemQuanLyKho
```
- ✓ Không có cờ Phải sửa
- ✓ Không giọng AI
- ✓ Không emoji/link/nền tảng khác/kéo tương tác
- ✓ Ít gạch đầu dòng
- ✓ Xưng hô đúng hồ sơ
- ✓ Không lẫn thương hiệu khác
- ✓ Chân bài / chữ ký đúng
- ✓ Lời kêu gọi đúng mục tiêu
- ✓ Có hashtag thương hiệu
- ✓ Số hashtag đúng kênh
- Từ ngữ ngành xuất hiện: 0 cụm

---

## Thử trên giao diện bằng 2 tài khoản QC (07/12/2026, localhost)

**1. qc-duyet (Admin), thương hiệu "Thử QC 1" trống:**
- Cài đặt → Hồ sơ DN trống hoàn toàn (chưa có hồ sơ, chưa có tài liệu).
- Nhập thông tin giả định Mộc Trà Quán: ngành Ăn uống, Đà Nẵng, mục tiêu Tăng đơn hàng + Xây dựng cộng đồng, giọng Gần gũi + Ấm áp, tự xưng "Quán", gọi "bạn", #MocTraQuan, #TraChieuThu7, chân bài, chữ ký email.
- "Tạo hồ sơ bằng AI" (Hydrogen, 1 lượt): tự xưng/gọi đúng; 2 nhóm khách (khách ngồi làm việc, khách thưởng thức trà bánh); "Từ không dùng" có từ cấm ngành ăn uống lấy từ bộ văn phong 14 ngành ("ngon nhất việt nam", "ngon bá cháy"); lưu ý ngành đúng (không nói quá công dụng sức khỏe). Xác nhận hồ sơ → DB `profile_status = confirmed`.

**2. qc-viet (Biên tập viên):**
- Menu chỉ còn Tạo bài mới, Quản lý nội dung, Kế hoạch; ô nội dung trống (không dính nội dung mẫu Ecomdy).
- Viết bài combo trà chiều thứ 7 (Facebook, Instagram, Email). Bước nhóm khách dùng đúng 2 nhóm của hồ sơ + thẻ "Truyền thông đại chúng (Mass media) — Đang cập nhật".
- **Facebook: Đạt** (0 cờ). **Instagram: 1 cờ Nên xem lại** (125 chữ, hồ sơ đặt tối đa 80 chữ).
- Bám hồ sơ: xưng "Quán" / gọi "bạn"; lời kêu gọi đúng lời mặc định của hồ sơ và đúng mục tiêu bán hàng ("ghé Quán ngồi chơi"); chân bài gắn đúng; mọi con số đều có trong yêu cầu; không emoji, không link, không gạch đầu dòng; không lẫn Ecomdy/NST.
- Hashtag: Facebook 2 cái (#MocTraQuan #TraOLongULanh); Instagram đúng 5 cái theo khung 5 loại: #MocTraQuan (thương hiệu), #TraChieuThu7 (chiến dịch), #TraOLongULanh (chủ đề), #DaNang (vị trí), #KhuyenMai (mục đích).
- Email không được viết vì AI đánh giá 2 nhóm khách là "Chưa rõ" cho bài khuyến mãi (bản email chỉ viết cho nhóm "Áp dụng"). Chữ ký email đã kiểm ở phần chạy script phía trên.
