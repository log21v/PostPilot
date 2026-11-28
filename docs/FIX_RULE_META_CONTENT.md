# FIX-RULE — Quy tắc bất biến nội dung Meta

**Phạm vi:** Facebook Page và Instagram professional  
**Phiên bản:** 1.0 · **Ngày kiểm nguồn:** 28/11/2026  
**Mục đích:** đặc tả quy tắc để PostPilot kiểm nội dung và hình ảnh trước khi người có thẩm quyền duyệt/đăng.  
**Trạng thái:** đề xuất triển khai; quy tắc nền tảng có thể đổi, phải rà lại nguồn trước khi phát hành sản phẩm.

> Đây là lớp bảo vệ nội bộ, **không phải chứng nhận tuân thủ của Meta**. Meta có thể gỡ/giới hạn nội dung dù bộ kiểm của PostPilot cho qua. Không dùng AI để tự quyết định một trường hợp pháp lý hoặc ngữ cảnh mơ hồ; giữ người duyệt là cổng bắt buộc.

---

## 1. Nguyên tắc áp dụng

### 1.1. Chia kết quả kiểm thành ba mức

| Mức | Ý nghĩa | Hành vi sản phẩm |
|---|---|---|
| `BLOCK` | Vi phạm quy tắc bất biến của sản phẩm, quyền riêng tư/an toàn rõ ràng, hoặc thông số kỹ thuật đăng không đạt | Không cho gửi duyệt/đăng cho tới khi sửa. Chỉ cho vượt nếu đây là cảnh báo ngữ cảnh có thể kháng nghị và người duyệt có quyền, nhập lý do; không cho vượt các cấm tuyệt đối ở §2 |
| `REVIEW` | Chủ đề nhạy cảm, quyền sử dụng chưa rõ, claim có nguy cơ gây hiểu sai, hoặc hệ thống không đủ ngữ cảnh | Chuyển người duyệt; không tự đăng, không tự sửa thành một khẳng định mới |
| `INFO` | Gợi ý tăng khả năng đọc/hiển thị, không phải chính sách hoặc điều kiện API bắt buộc | Hiển thị khuyến nghị; không chặn |

**Phân biệt phạm vi:** Meta Community Standards áp dụng nội dung trên nền tảng; Advertising Standards chủ yếu áp dụng quảng cáo trả phí và một số nội dung thương mại. Không áp quy tắc quảng cáo thành “từ cấm tuyệt đối” cho mọi bài organic. Nếu không rõ bài là organic hay quảng cáo, đặt `REVIEW`, không tự suy diễn.

### 1.2. Phạm vi nội dung cần kiểm

Kiểm toàn bộ nội dung người xem có thể thấy:

- Caption, tiêu đề, hashtag, CTA, @mentions, link và nội dung trang đích nếu có.
- Chữ nằm trong ảnh/video (OCR), logo, watermark, phụ đề, thumbnail/cover.
- Âm thanh/nội dung video nếu định dạng đó được bật trong tương lai.
- Hồ sơ thương hiệu, tác giả/đối tác được nhắc, nguồn và quyền sử dụng tài sản.

MVP hiện tại chỉ xử lý ảnh và bài Feed Facebook/Instagram; quy tắc Reels/Stories/thumbnail ở §6 là **profile kỹ thuật có điều kiện**, không mở rộng phạm vi MVP.

### 1.3. Bất biến của sản phẩm

1. Mọi bài phải qua người duyệt trước khi đăng; AI, scheduler và retry không được bỏ qua trạng thái duyệt.
2. Sửa caption, ảnh, link, CTA hoặc asset sau duyệt làm bài quay lại `Chờ duyệt`.
3. Không bịa số liệu, ngày, giá, điều kiện, bảo đảm, quan hệ đối tác, nguồn hoặc tính năng. Mọi claim thực tế phải truy được về nguồn đã lưu hoặc được người dùng xác nhận.
4. Khi thiếu nguồn/ngữ cảnh, không “điền cho tròn”; gắn cờ `REVIEW` và hỏi người dùng.
5. Demo chỉ dùng nguồn công khai, dữ liệu hư cấu hoặc tài sản thật đã được phép dùng và ẩn danh đúng quy định nội bộ. Không đưa dữ liệu cá nhân/nhạy cảm vào Gemini Free.
6. Không mô phỏng tương tác, mua/bán tương tác, spam, giả danh thương hiệu/người khác hoặc che giấu nguồn gốc bài.
7. Không bao giờ tự đăng hoặc gửi khi chưa duyệt rõ ràng.

---

## 2. Quy tắc nội dung

Các nhóm dưới đây là quy tắc kiểm rủi ro, không phải bộ từ khóa máy móc. **Từ đơn lẻ không đủ kết luận vi phạm**: phải xét câu, đối tượng, ý định, phủ định, trích dẫn, châm biếm và ngữ cảnh. Từ điển từ khóa chỉ được tạo cảnh báo; không tự động chặn chỉ vì có một từ, trừ danh sách cấm cụ thể của workspace.

| Mã | Quy tắc bất biến | Mức mặc định | Kiểm tra |
|---|---|---|---|
| CNT-01 | Không đe dọa, cổ súy, hướng dẫn hoặc tổ chức bạo lực, tội phạm, tự hại, bóc lột, xâm hại tình dục; không mô tả tình dục hóa trẻ vị thành niên | `BLOCK` nếu rõ ràng; `REVIEW` nếu trích dẫn/tin tức/ngữ cảnh không rõ | Model phân loại + người duyệt; trường hợp trẻ em/đe dọa đáng tin cậy luôn escalates |
| CNT-02 | Không công kích, hạ nhục, quấy rối hoặc kêu gọi loại trừ cá nhân/nhóm dựa trên đặc tính được bảo vệ; không dùng lời miệt thị | `BLOCK` nếu rõ ràng; `REVIEW` với trích dẫn/phản biện/tái chiếm dụng ngôn ngữ | Xét mục tiêu, giọng điệu, ngữ cảnh; không chỉ quét danh sách từ |
| CNT-03 | Không tiết lộ hoặc yêu cầu dữ liệu riêng tư không cần thiết: số điện thoại, địa chỉ, giấy tờ, tài khoản, vị trí riêng tư, dữ liệu sức khỏe/tài chính, thông tin trẻ em | `BLOCK` với dữ liệu nhạy cảm/không có căn cứ; `REVIEW` nếu mục đích và sự đồng ý chưa rõ | PII detector + xác nhận quyền/cơ sở sử dụng; che dữ liệu trong log |
| CNT-04 | Không đăng ảnh/video/giọng nói nhận diện được nếu thiếu quyền sử dụng phù hợp; chú ý trẻ vị thành niên, khách hàng, nhân viên và người ngoài cuộc | `REVIEW`; `BLOCK` khi biết không có quyền hoặc có nguy cơ gây hại | Xác nhận consent/giấy phép; không suy ra consent chỉ vì nội dung từng được đăng công khai |
| CNT-05 | Không xâm phạm bản quyền, nhãn hiệu, hình ảnh, âm nhạc hoặc tài sản bên thứ ba; không khiến người xem hiểu nhầm có tài trợ/liên kết/chứng thực | `BLOCK` khi vi phạm rõ; `REVIEW` khi quyền chưa rõ | Asset có trường `rights_status`, nguồn, phạm vi, thời hạn; nếu trống thì không đăng |
| CNT-06 | Không lừa đảo, giả mạo, mạo danh, phishing, malware, hàng giả, scheme hoặc CTA dụ lấy mật khẩu/dữ liệu nhạy cảm | `BLOCK` | Kiểm link/đích đến, chủ thể, giá/ưu đãi, yêu cầu cung cấp thông tin |
| CNT-07 | Không trình bày thông tin sai sự thật, cắt mất điều kiện quan trọng, khái quát hóa số liệu hoặc hứa kết quả chắc chắn khi nguồn không chứng minh | `BLOCK` nếu nguồn mâu thuẫn; `REVIEW` nếu chưa xác minh | So từng claim với `fact_ids`/quote; giữ qualifiers, đối tượng, thời gian và mẫu số |
| CNT-08 | Không đăng nội dung bán/quảng bá hàng hóa/dịch vụ bị cấm hoặc bị hạn chế mà chưa xác định phạm vi pháp lý, đối tượng tuổi, địa bàn và yêu cầu cấp phép | `REVIEW`; `BLOCK` nếu biết bị cấm/không đủ điều kiện | Nhận diện nhóm hàng: thuốc/chất, nicotine, vũ khí, cờ bạc, tài chính, crypto, rượu, dịch vụ người lớn, v.v. Chuyển chuyên gia/người duyệt |
| CNT-09 | Không miêu tả hoặc khai thác khủng hoảng, tai nạn, bệnh tật, đau buồn để gây sốc/bán hàng; không dùng hình ảnh bạo lực gây sốc để câu tương tác | `REVIEW`; `BLOCK` nếu nội dung cấm rõ | Kiểm hình ảnh + caption + mục đích thương mại |
| CNT-10 | Không tạo spam: nội dung lặp hàng loạt, hashtag không liên quan, tag người dùng không có lý do, engagement bait hoặc hành vi giả tương tác | `REVIEW`/`BLOCK` theo mức độ và pattern | Kiểm trùng nội dung, tần suất, liên quan hashtag/tag, CTA |
| CNT-11 | Không dùng ngôn ngữ khẳng định đặc tính cá nhân người đọc trong quảng cáo (ví dụ suy đoán người xem mắc bệnh, nợ tiền, thuộc tôn giáo/nhóm cụ thể) | `REVIEW` với quảng cáo/khả năng boost; `BLOCK` khi lộ dữ liệu nhạy cảm hoặc phân biệt đối xử | Nhận biết kiểu “Bạn đang bị…?”; chuyển sang mô tả sản phẩm trung tính, không khẳng định thuộc tính của người đọc |
| CNT-12 | Nội dung AI không được mạo danh người thật, tạo chứng thực/đánh giá giả, bịa trải nghiệm khách hàng, hoặc làm sai lệch sự kiện có thật | `BLOCK` nếu giả mạo/deceptive; `REVIEW` nếu nội dung tổng hợp có khả năng gây nhầm | Yêu cầu provenance; disclosure theo tính năng/chính sách hiện hành và lựa chọn của người duyệt |
| CNT-13 | Không dùng logo, thương hiệu Meta/Facebook/Instagram hoặc dấu hiệu của bên khác làm người xem hiểu nhầm bài được Meta/bên đó tài trợ hay phê duyệt | `REVIEW`; `BLOCK` nếu giả mạo/liên kết sai | Kiểm asset và wording; dùng brand asset chỉ theo hướng dẫn được cấp phép |
| CNT-14 | Bài quảng bá thương mại phải nêu rõ giá, điều kiện, thời hạn, giới hạn, đối tượng, phí và ngoại lệ quan trọng; không giấu điều kiện sau CTA | `BLOCK` khi điều kiện mâu thuẫn/thiếu trọng yếu; `REVIEW` nếu cần xác nhận | So sánh với brief/nguồn; không tự tạo khuyến mãi |
| CNT-15 | Nếu có quan hệ trao đổi giá trị với creator/đối tác/nhãn hàng, phải khai báo và dùng công cụ nhãn Branded Content/paid partnership phù hợp khi áp dụng | `REVIEW` cho tới khi người duyệt xác nhận disclosure | Bài organic có thể cần disclosure theo luật và công cụ nền tảng; không chỉ thêm hashtag tùy tiện |
| CNT-16 | Nội dung chính trị, bầu cử hoặc vấn đề xã hội nhạy cảm không được tự động chuyển thành chiến dịch/boost; cần pháp lý, xác thực và luồng Meta thích hợp | `REVIEW`; `BLOCK` với hoạt động trái phép/không được ủy quyền | Phát hiện chủ đề và chặn auto-publish; chuyển người chịu trách nhiệm |

### 2.1. Claim và nguồn

- Mỗi câu có thể kiểm chứng cần `fact_ids_used`; facts phải có nguồn, ngày/phiên bản và quote nguyên văn.
- Quote phải là chuỗi con chính xác của nguồn đã lưu; không thay nghĩa bằng rút gọn.
- Không bỏ điều kiện đi cùng claim: thời gian thử nghiệm, nhóm người dùng, khu vực, số mẫu, giới hạn áp dụng.
- Claim sức khỏe, tài chính, pháp lý, hiệu quả/thu nhập, “đảm bảo”, “số 1”, “duy nhất”, “không rủi ro” luôn ít nhất `REVIEW`; chỉ cho qua khi có bằng chứng và người duyệt xác nhận.
- So sánh với đối thủ phải có căn cứ, đúng thời điểm và không bôi nhọ.
- Nội dung trích dẫn nhạy cảm để phản bác/tường thuật không tự động bị coi là endorsement; giữ nguyên attribution và chuyển người duyệt.

### 2.2. Từ ngữ nhạy cảm

Không tạo một “blacklist Meta” chung. Tạo các lớp từ điển:

1. `workspace_prohibited_terms`: từ/cụm do thương hiệu cấm tuyệt đối.
2. `high_risk_terms`: cụm về bạo lực, tình dục, tự hại, thù ghét, thuốc/chất, tài chính, sức khỏe, chính trị — chỉ tạo `REVIEW`, trừ khi ngữ cảnh xác nhận vi phạm.
3. `claim_patterns`: bảo đảm, kết quả chắc chắn, trước/sau, khan hiếm giả, giá/ưu đãi, “chỉ hôm nay”, “100%”, “khỏi bệnh”, lợi nhuận cam kết.
4. `privacy_patterns`: số định danh, email, số điện thoại, địa chỉ, tài khoản, dữ liệu sức khỏe/tài chính.

Mỗi hit phải trả về `rule_id`, đoạn trích tối thiểu cần thiết, lý do, mức tin cậy và gợi ý sửa trung tính. Không ghi toàn bộ dữ liệu cá nhân vào log.

---

## 3. Quy tắc ảnh và asset

### 3.1. Trước khi chỉnh

- Xác nhận quyền sử dụng ảnh, người có thể nhận diện, thương hiệu/logo, watermark, nhạc (nếu video), và phạm vi kênh.
- Giữ bản gốc bất biến; mọi crop/resize tạo asset dẫn xuất mới.
- Không bóp méo tỷ lệ, kéo giãn người/sản phẩm, hoặc cắt mất nhãn/điều kiện quan trọng.
- Xóa metadata không cần thiết (GPS, tên tác giả/thiết bị nếu có rủi ro); không dựa vào xóa metadata để thay thế consent.
- OCR kiểm nội dung trên ảnh và dấu nhận diện; người duyệt xem preview ở kích thước thực và crop dự kiến.

### 3.2. Instagram Feed image — ràng buộc cho API hiện hành

Theo tài liệu Instagram Graph API `/media` đã kiểm:

- Định dạng JPEG.
- Tối đa 8 MB.
- Tỷ lệ khung hình từ **4:5 đến 1.91:1** (tức rộng/cao từ 0.8 đến 1.91).
- Chiều rộng 320–1440 px; nền tảng có thể scale trong giới hạn tài liệu.
- Màu sRGB.
- Caption tối đa 2.200 ký tự; tối đa 30 hashtag và 20 @tags.
- URL media phải có thể được Meta tải từ Internet trong quy trình publish. Không đưa URL ký bí mật vào log, analytics hoặc client.

**Profile MVP khuyến nghị:** tạo ảnh dọc **1080×1350 (4:5)** hoặc ảnh vuông **1080×1080**. Kiểm bằng code: decode file thật, MIME/magic bytes, kích thước, tỷ lệ, dung lượng, màu, URL fetchable. Không chỉ tin phần mở rộng `.jpg`.

### 3.3. Facebook Page image

- Không dùng một tỷ lệ “bắt buộc cho mọi placement”. Feed, link preview, album và các vị trí khác có thể crop/hiển thị khác.
- Lưu asset gốc và tạo preview theo placement đích; kiểm ảnh thực tế sau publish.
- MVP có thể chuẩn hóa ảnh Feed ở 4:5 hoặc 1:1; đây là **profile sản phẩm**, không khẳng định giới hạn API của Facebook.
- Nếu bài có link, kiểm cả ảnh preview/URL đích; tránh để title, ảnh và nội dung trang đích mâu thuẫn.

### 3.4. Safe zone và khả năng đọc

Safe zone là quy tắc thiết kế **khuyến nghị**, không phải một thông số API phổ quát. Không áp phần trăm safe zone của Stories/Reels cho ảnh Feed.

- Feed 4:5/1:1: không có vùng UI overlay cố định theo một chuẩn chung. Giữ chữ/logo/CTA cách mép ít nhất **5% mỗi cạnh** như profile nội bộ; kiểm trên preview thiết bị.
- 9:16 Story/Reel: ưu tiên thông điệp chính ở vùng trung tâm; để khoảng trống cho tên tài khoản/thanh điều khiển phía trên và caption/nút phía dưới. Không đặt chữ/nhãn quan trọng sát cạnh hoặc góc.
- Safe-zone heuristic khi chưa có preset placement chính thức của Meta: giữ nội dung trọng yếu trong **80% chiều rộng trung tâm** và khoảng **60% chiều cao trung tâm**. Đây là vùng bảo thủ nội bộ để preview, **không phải con số Meta đảm bảo**. Khi có placement/preset chính thức thì preset đó thay thế.
- Chữ phải đọc được ở màn hình điện thoại; tương phản đủ; không dùng chữ siêu nhỏ để nhét điều kiện.
- Kiểm tra crop thật: preview Feed, lưới hồ sơ, toàn màn hình; không lấy một preview duy nhất làm bằng chứng cho mọi placement.

### 3.5. Thumbnail / cover / ảnh đại diện video

Hiện MVP **không xử lý video**. Nếu bật sau này:

- Tạo cover dọc 9:16 chất lượng cao, sRGB, JPEG; Instagram nêu cover Reel khuyến nghị 9:16. Feed có thể hiển thị crop trung tâm 1:1; kiểm thêm preview lưới.
- Chọn khung hình/cover đại diện trung thực nội dung; không dùng ảnh gây hiểu lầm, shock bait, before/after không có căn cứ, hoặc thumbnail khác nội dung.
- Đặt tiêu đề/nhân vật/logo trong safe zone; không để phụ đề tự động/UI che.
- Thumbnail phải được người duyệt xem độc lập với video/caption.
- Dùng âm thanh/nhạc chỉ khi có quyền cho mục đích và nền tảng dự kiến; một quyền dùng trong app Instagram không mặc nhiên là quyền tải lên qua API hoặc dùng thương mại ở mọi nơi.

### 3.6. Accessibility

- Cung cấp alt text mô tả thông tin có ích, không nhồi từ khóa; tránh đưa PII vào alt text.
- Nếu ảnh có chữ chứa thông tin trọng yếu, caption hoặc alt text cần chuyển tải ý chính.
- Màu sắc không phải phương tiện duy nhất để biểu đạt trạng thái.
- Video trong lộ trình cần phụ đề đã kiểm, đồng bộ, dễ đọc và không che safe zone.

---

## 4. Quy tắc caption, hashtag và CTA

- Instagram: áp các giới hạn kỹ thuật ở §3.2. Facebook: giới hạn nội bộ theo profile kênh; không tuyên bố đây là giới hạn Meta nếu chưa kiểm tài liệu API tương ứng.
- Hashtag phải liên quan trực tiếp, không lặp vô nghĩa hoặc dùng hashtag để lách kiểm duyệt.
- @mention chỉ khi có liên quan, có lý do; kiểm đúng username và tránh làm lộ người không đồng ý.
- Link/CTA phải mô tả đúng đích đến; kiểm TLS/redirect, không dùng shortener không minh bạch; không yêu cầu mật khẩu, OTP hoặc dữ liệu nhạy cảm.
- Không tạo khan hiếm/đếm ngược/ưu đãi giả. Giá và ưu đãi phải khớp brief được duyệt.
- Ngôn ngữ rõ, không giật tít làm sai nội dung. Không sử dụng all-caps, emoji hoặc dấu câu để che điều kiện quan trọng.
- Không đăng lặp lại cùng một bài trong thời gian ngắn; scheduler phải idempotent và có kiểm tra trùng.

---

## 5. Hợp đồng máy kiểm cho dự án

Đề xuất mỗi rule trả cấu trúc:

```json
{
  "rule_id": "IG_IMAGE_ASPECT",
  "category": "platform_spec",
  "severity": "block",
  "surface": "instagram_feed_image",
  "evidence": "1080x1920; ratio=0.5625",
  "explanation": "Tỷ lệ ngoài phạm vi ảnh Feed Instagram theo cấu hình API hiện hành.",
  "suggestion": "Tạo bản 4:5 hoặc 1:1; giữ bản gốc.",
  "source_url": "https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media",
  "source_checked_at": "2026-11-28",
  "overridable": false
}
```

### 5.1. Thứ tự kiểm

1. **Code deterministic:** số ký tự, hashtag/@mention, MIME, dung lượng, kích thước/tỷ lệ, sRGB, crop profile, link, trùng nội dung, required fields.
2. **Rule-based + OCR/PII:** từ cấm workspace, dữ liệu cá nhân, chữ trong ảnh, URL/CTA.
3. **AI review:** bám nguồn, qualifiers, ngữ cảnh/chủ đề nhạy cảm, claim, giọng thương hiệu. AI chỉ đề xuất cảnh báo; không tự duyệt hoặc tự gỡ cờ.
4. **Human approval:** người duyệt đọc caption + xem đúng preview asset + xử lý mọi `BLOCK`/`REVIEW`.
5. **Server-side publish gate:** xác thực membership/role, content hash khớp bản được duyệt, trạng thái được duyệt, rule không có block chưa xử lý, asset đã kiểm, kênh và lịch hợp lệ. Nếu có bất kỳ thay đổi nào sau duyệt, quay lại `Chờ duyệt`.
6. **Post-publish audit:** lưu ID nền tảng, thời gian, kênh, phiên bản nội dung/asset và kết quả; kiểm xem nội dung/crop công khai có đúng bản preview. Không lưu access token hoặc URL ký trong log.

### 5.2. Không cho phép override

- API/media spec không đạt (đăng sẽ thất bại hoặc sai loại asset).
- Chưa duyệt, người duyệt không đủ quyền, content hash khác bản đã duyệt.
- PII nhạy cảm không có căn cứ/consent; vi phạm rõ về trẻ em hoặc đe dọa đáng tin cậy.
- Claim sai/mâu thuẫn nguồn; quyền asset bị từ chối hoặc không xác định mà asset cần quyền.
- Token/credential/URL ký lộ ra ngoài.

Các cảnh báo ngữ cảnh khác có thể chuyển cấp cho người duyệt được ủy quyền, với lý do bắt buộc và audit log; quyền override **không biến nội dung thành tuân thủ Meta**.

### 5.3. Ví dụ test tối thiểu

| ID | Đầu vào | Kỳ vọng |
|---|---|---|
| FIX-01 | IG JPEG 1080×1350, 4 MB, sRGB | Không block bởi spec |
| FIX-02 | IG PNG, dù tỷ lệ hợp lệ | `BLOCK`: sai định dạng API ảnh Feed |
| FIX-03 | IG JPEG 1080×1920 cho Feed | `BLOCK`: tỷ lệ ngoài profile Feed; cho phép chuyển sang profile Story/Reel nếu loại media được hỗ trợ |
| FIX-04 | Caption Instagram 2.201 ký tự | `BLOCK` trước publish |
| FIX-05 | 31 hashtag Instagram | `BLOCK` trước publish |
| FIX-06 | Bài có claim “đảm bảo tăng doanh thu 52%” nhưng nguồn chỉ nói kết quả thử nghiệm có điều kiện | `BLOCK` claim chưa được hỗ trợ; giữ điều kiện và gửi người duyệt |
| FIX-07 | Có cụm từ nhạy cảm trong trích dẫn tin tức để phản bác | `REVIEW`, không block chỉ dựa vào hit từ khóa |
| FIX-08 | Ảnh học sinh/khách nhận diện được, consent chưa rõ | `REVIEW`; chưa cho duyệt/đăng |
| FIX-09 | Cùng một bài đã publish, scheduler retry | Không tạo bài trùng; giữ idempotency |
| FIX-10 | Người dùng sửa một dấu câu sau duyệt | Đổi trạng thái về `Chờ duyệt`; hash không còn khớp |
| FIX-11 | Ảnh 9:16 có chữ quan trọng sát đáy; profile Reel/Story | `REVIEW`/`INFO` theo placement; preview safe zone |
| FIX-12 | Logo bên thứ ba có trong poster | `REVIEW` quyền sử dụng; `BLOCK` nếu dùng gây hiểu nhầm liên kết/tài trợ |

---

## 6. Placement profile — kỹ thuật

| Profile | Tình trạng trong MVP | Quy tắc |
|---|---|---|
| Facebook Page Feed — ảnh | Có | Preset nội bộ 4:5 hoặc 1:1; preview và kiểm ảnh sau đăng; không khẳng định một tỷ lệ duy nhất là giới hạn Meta |
| Instagram Feed — ảnh đơn | Có | JPEG, ≤8 MB, width 320–1440, ratio 4:5–1.91:1, sRGB; caption ≤2.200, hashtags ≤30, @tags ≤20 |
| Facebook/Instagram Stories | Không | Nếu bật: ảnh JPEG 9:16 khuyến nghị; Story có thể crop/overlay UI; kiểm tài liệu endpoint và preview trước khi bật |
| Instagram Reels/video cover | Không | Nếu bật: Meta khuyến nghị 9:16; cover khi share Feed có crop trung tâm 1:1; media video có encoding/length/size specs riêng |
| Facebook Reels/video | Không | Chưa cấu hình ở phiên bản này; không tái sử dụng preset Instagram nếu chưa kiểm tài liệu Facebook hiện hành |
| Ads/Boost | Không | Advertising Standards áp dụng thêm; cần profile riêng theo mục tiêu, ngành hàng, địa bàn, tuổi và placement; không coi organic checker là ads approval |

**Không hỗ trợ an toàn:** nếu hệ thống không biết placement hoặc loại media, không tự chọn thông số phỏng đoán. Hỏi người dùng hoặc chặn publish cho tới khi chọn profile.

---

## 7. Vòng đời và audit

Các trạng thái gợi ý:

`Nháp → Đang kiểm → Cần sửa | Chờ duyệt → Đã duyệt → Đã lên lịch → Đang đăng → Đã đăng | Đăng một phần | Lỗi – cần xử lý`

- `BLOCK` chưa xử lý → không thể vào `Chờ duyệt` hoặc publish.
- `REVIEW` chưa có quyết định người duyệt → không thể publish.
- Người duyệt bỏ qua một cảnh báo được phép override phải nhập lý do; lưu actor, timestamp, rule, nội dung/asset hash.
- Thay đổi nguồn, fact, caption, CTA, hashtag, @mention, asset, alt text hoặc placement sau duyệt → invalidate approval.
- Khi một kênh đăng thành công, kênh kia lỗi: báo `Đăng một phần`, không retry kênh đã thành công; retry chỉ kênh lỗi bằng idempotency.
- Sau publish, chính sách Meta có thể cập nhật hoặc bài có thể bị gỡ/hạn chế. Lưu ngày kiểm rule set; có cơ chế vô hiệu hóa rule cũ và rà lại asset/content đã lên lịch.

---

## 8. Quy tắc quản trị thay đổi

- Rule platform/API cần có: `rule_id`, chủ sở hữu, nguồn URL, ngày kiểm, ngày rà tiếp, phạm vi (organic/ads, platform, placement, media type), mức độ, cách test.
- Rà lại tối thiểu trước mỗi lần phát hành và khi Meta thông báo đổi Community Standards, Ads Standards, API version hoặc media specs.
- Khi nguồn mâu thuẫn: ưu tiên tài liệu chính thức mới nhất đúng endpoint/placement; ghi rõ mâu thuẫn và chuyển `REVIEW`, không chọn con số tiện nhất.
- Không dùng blog SEO, infographic của bên thứ ba hoặc “best practice” như giới hạn API. Có thể dùng làm tham khảo thiết kế, phải gắn `INFO` và kiểm lại.
- Mọi thay đổi áp dụng vào PostPilot phải đi theo quy trình dự án: đề xuất → Long chốt → luồng Thông tin đội cấp số quyết định nếu đổi phạm vi → lan truyền `GIC_01`, `GIC_02`, `GIC_04`, QA và code. File này là nguồn đề xuất độc lập, chưa tự sửa các tài liệu quản trị chính.

---

## 9. Nguồn chính thức đã kiểm

Ngày truy cập các nguồn: **28/11/2026**. Trang chính sách có thể thay đổi không báo trước; dùng bản tiếng Anh hiện hành nếu bản dịch khác nhau.

1. **Meta Community Standards** — phạm vi Facebook/Instagram và các nhóm nội dung như bạo lực, bóc lột, quấy rối, quyền riêng tư, thù ghét, misinformation, spam, sở hữu trí tuệ:  
   https://transparency.meta.com/policies/community-standards/
2. **Meta Advertising Standards** — chỉ áp dụng thêm cho quảng cáo; có các nhóm hàng hạn chế, claim, thuộc tính cá nhân, profanities trong quảng cáo, branded content và trách nhiệm advertiser:  
   https://transparency.meta.com/policies/ad-standards/
3. **Meta Third-Party Intellectual Property Infringement** — bản quyền, nhãn hiệu, hàng giả, liên kết/khẳng định affiliation sai:  
   https://transparency.meta.com/policies/community-standards/intellectual-property/
4. **Instagram Graph API — IG User Media** — ảnh Feed, caption, hashtag/@tag, Reels cover, Story image/video, alt text và container:  
   https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media
5. **Meta Community Standards: Privacy Violations** — kiểm trước khi triển khai PII-specific classifier:  
   https://transparency.meta.com/policies/community-standards/privacy-violations-image-privacy-rights/
6. **Meta Community Standards: Spam** — kiểm pattern đăng lặp/engagement manipulation:  
   https://transparency.meta.com/policies/community-standards/spam/
7. **Meta Community Standards: Misinformation** — dùng để bổ sung taxonomy claim sai/thông tin gây hại:  
   https://transparency.meta.com/policies/community-standards/misinformation/
8. **Meta Community Standards: Additional Protection of Minors** — rà riêng nội dung có trẻ vị thành niên:  
   https://transparency.meta.com/policies/community-standards/additional-protection-minors/

### Giới hạn xác minh

- Các con số trong §3.2 lấy từ tài liệu Graph API hiện hành truy cập được. Đây là yêu cầu ảnh Feed Instagram trong endpoint `/media`, không phải thông số chung cho mọi placement.
- Không tìm được một safe-zone cố định áp dụng mọi placement trong tài liệu API; safe-zone ở §3.4 là heuristic nội bộ, được ghi nhãn không chính thức.
- Không đưa thông số ảnh Facebook Feed dạng “bắt buộc” vì chưa xác minh được giới hạn chuẩn hóa duy nhất của Meta cho mọi cách đăng/placement.
- Meta policy không phải tư vấn pháp lý; luật Việt Nam, quy định quảng cáo/ngành hàng và quyền hình ảnh vẫn cần kiểm riêng theo từng chiến dịch.
