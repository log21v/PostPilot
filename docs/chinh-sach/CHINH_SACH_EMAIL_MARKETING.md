# CHÍNH SÁCH NỀN TẢNG GMAIL & EMAIL MARKETING NÓI CHUNG

Tài liệu này tổng hợp **Hướng dẫn Người gửi Email (Email Sender Guidelines)** mới nhất của Google (Gmail) & Yahoo, cùng các tiêu chuẩn pháp lý quốc tế về Email Marketing (CAN-SPAM, GDPR).

---

## 1. Quy định Bắt buộc của Gmail (Áp dụng cho MỌI người gửi)

Bất kể bạn gửi số lượng ít hay nhiều đến hộp thư `@gmail.com`, bạn phải đáp ứng các yêu cầu sau để không bị rơi vào Spam hoặc bị từ chối (Bounce):

1. **Xác thực Email (Authentication):** Thiết lập ít nhất **SPF** hoặc **DKIM** cho tên miền gửi.
2. **Bản ghi DNS hợp lệ:** Tên miền hoặc IP gửi phải có bản ghi Forward DNS và Reverse DNS (PTR record) hợp lệ.
3. **Mã hóa đường truyền:** Sử dụng kết nối bảo mật **TLS** khi truyền tải email.
4. **Tỷ lệ báo cáo Spam (Spam Rate):** Duy trì tỷ lệ người dùng báo cáo spam trên Google Postmaster Tools **dưới 0,3%** (mức lý tưởng là dưới 0,1%).
   * *Lưu ý:* Nếu tỷ lệ spam vượt quá 0,3%, tên miền sẽ mất quyền hỗ trợ gỡ chặn (mitigation) cho đến khi duy trì dưới 0,3% trong 7 ngày liên tiếp.
5. **Định dạng chuẩn:** Tuân thủ chuẩn Internet Message Format (RFC 5322).
6. **Không giả mạo (Spoofing):** Không giả mạo tiêu đề `From:` của `@gmail.com` (Gmail áp dụng chính sách DMARC quarantine nghiêm ngặt).

---

## 2. Quy định Nghiêm ngặt cho Người gửi Số lượng lớn (Bulk Senders)

Áp dụng cho bất kỳ ai gửi **từ 5.000 email/ngày trở lên** tới các tài khoản Gmail cá nhân (tính tổng trên toàn bộ tên miền gốc, bao gồm cả tên miền phụ):

* **Xác thực kép bắt buộc:** Phải thiết lập **CẢ SPF và DKIM**.
* **Thiết lập DMARC:** Bắt buộc có bản ghi DMARC cho tên miền gửi (tối thiểu `p=none`, khuyến nghị tiến tới `p=quarantine` hoặc `p=reject`).
* **Căn chỉnh tên miền (Alignment):** Tên miền trong tiêu đề `From:` phải khớp với tên miền được xác thực bởi SPF hoặc DKIM.
* **Hủy đăng ký bằng 1 cú nhấp chuột (One-Click Unsubscribe):**
  * Bắt buộc hỗ trợ giao thức `List-Unsubscribe` trong header (chuẩn RFC 8058) cho email tiếp thị/khuyến mãi.
  * Phải có liên kết hủy đăng ký rõ ràng ngay trong nội dung email.
  * Yêu cầu hủy đăng ký phải được xử lý trong vòng **tối đa 48 giờ (2 ngày)**.

---

## 3. Quy định về Hiển thị & Nội dung Email (Chống Spam)

### 3.1. Tên hiển thị (Display Name) & Tiêu đề (Subject Line)
* **Không đánh lừa người nhận:** Tên hiển thị phải nhận diện rõ người gửi, không chèn nội dung tiêu đề hoặc từ ngữ tạo cảm giác khẩn cấp giả tạo vào tên hiển thị (ví dụ: *SAI: `KHẨN CẤP - Công ty A`*, *SAI: `[1] Tin nhắn mới`*).
* **Không giả mạo cuộc hội thoại:** Không thêm `Re:` hoặc `Fwd:` vào đầu tiêu đề nếu đó không phải là email trả lời thực sự.
* **Tránh lạm dụng định dạng:** Không viết IN HOA toàn bộ tiêu đề, không dùng quá nhiều dấu chấm than (`!!!`), ký tự tiền tệ (`$$$`) hoặc emoji spam.

### 3.2. Phân tách luồng gửi & Quản lý danh sách
* **Tách biệt địa chỉ/IP theo loại email:** Không trộn lẫn nội dung quảng cáo vào email giao dịch (hóa đơn, xác nhận đơn hàng, OTP).
  * Ví dụ: `no-reply@domain.com` (thông báo hệ thống), `billing@domain.com` (hóa đơn), `news@domain.com` (bản tin/khuyến mãi).
* **Quy tắc Opt-in:** Chỉ gửi cho người đã chủ động đăng ký. Nên dùng **Double Opt-in** (xác nhận qua email 2 bước). Tuyệt đối không mua bán danh sách email.
* **Vệ sinh danh sách (List Hygiene):** Định kỳ lọc và ngừng gửi cho những địa chỉ không mở email sau 90–180 ngày, hoặc các địa chỉ bị lỗi hoàn trả cứng (Hard Bounce).
* **Tốc độ gửi:** Không gửi dồn dập (burst) hàng chục nghìn email từ một tên miền/IP mới; cần làm ấm (IP/Domain Warm-up) tăng dần lưu lượng.

---

## 4. Các Đạo luật Quốc tế về Email Marketing Cần Tuân thủ

1. **CAN-SPAM Act (Hoa Kỳ):**
   * Không dùng thông tin header sai lệch.
   * Không dùng tiêu đề đánh lừa.
   * Phải hiển thị **địa chỉ vật lý (trụ sở/văn phòng)** hợp lệ của doanh nghiệp ở chân email (Footer).
   * Phải có cơ chế từ chối nhận tin (Opt-out) rõ ràng và xử lý nhanh chóng.
2. **GDPR (Liên minh Châu Âu) & Nghị định bảo vệ dữ liệu cá nhân (Việt Nam - NĐ 13/2023/NĐ-CP):**
   * Phải có sự đồng ý rõ ràng, minh bạch của người dùng trước khi thu thập và gửi email tiếp thị (không được tích sẵn ô đồng ý mặc định).
   * Người dùng có quyền yêu cầu truy xuất, chỉnh sửa hoặc xóa hoàn toàn dữ liệu cá nhân của họ.