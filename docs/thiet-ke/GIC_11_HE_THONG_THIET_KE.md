# GIC_11 — Hệ thống thiết kế PostPilot

> **v0.2 — 28/11/2026 (giờ VN)** · Luồng **Thiết kế** · Trạng thái: **ĐÃ CHỐT** (họp nhóm 28/11/2026 14:30, Long báo)
> v0.2 làm lại theo phản hồi của Long (28/11, 2:07): người dùng non-tech 18–65 tuổi, nhiều màu và chi tiết gây bối rối. Luôn mặc định người dùng không hiểu gì, nên phải đưa thứ nhìn vào là biết ngay nghĩa là gì.
> Phục vụ GIC_04 **D01** (phác 6 màn) + **D02** (màu, font dùng được trong CSS). Căn cứ: GIC_01 §8–9, GIC_02 §5–8, GIC_10, K0.
> **Không sửa code.** Tokens ở `thiet-ke/tokens.css`. Luồng code chép vào khi K0 chốt.

**Canvas:** https://claude.ai/artifact/BqY7hreno8nEfNArVPd41w (3 bảng nhận diện + 6 wireframe). Mã nguồn sao lưu: `thiet-ke/canvas-src/`.

---

## 1. Luật "nhìn là hiểu" (áp dụng cho app, slide, video demo)

1. **Chỉ 4 màu trạng thái, theo kiểu đèn giao thông:** xám là đang soạn, vàng là đang chờ người khác, xanh lá là ổn/xong, đỏ là cần bạn xử lý ngay.
2. **Một màu bấm duy nhất:** xanh dương `#2C45BE`, dùng cho nút, link và mục đang chọn.
3. **Một nút chính mỗi màn.** Nút cao ≥ 52px (nút chính 60px). Chữ trên nút nói rõ bấm xong thì chuyện gì xảy ra ("Gửi cho Tuấn duyệt →", "Hẹn giờ đăng").
4. **Chữ to:** nhỏ nhất 16px, chữ thường 18px. Chỉ dùng 4 cỡ chữ.
5. **Lời thường, không thuật ngữ.** Nhãn trạng thái nói luôn ai cần làm gì.
6. **Biểu tượng luôn có chữ đi kèm:** ✎ ⏳ ✓ !
7. **Giấu chi tiết sau "Xem thêm".** Mặc định chỉ hiện 4 ý chính, 1 việc phải sửa, 1 câu trả lời.
8. **Không hiện mã kỹ thuật:** F1–F9, S1–S5, ID bài, token chỉ nằm trong dữ liệu, không lên màn hình.

### Bảng đổi chữ (giao diện ↔ tài liệu)

| Tài liệu / code | Giao diện ghi |
|---|---|
| Workspace | Thương hiệu |
| Chế độ Cập nhật chính thức | Báo tin mới (viết đúng theo bài gốc) |
| Chế độ Chiến dịch | Quảng bá, khuyến mãi |
| Dữ kiện | Ý chính trong bài gốc |
| Tệp khách / phân tệp | Nhóm khách / gửi riêng cho nhóm nào |
| Trạng thái tệp: Áp dụng / Sản phẩm khác / Chưa rõ | ✓ Có gửi riêng / ✓ Có — giới thiệu GMV Max / ⏳ Cần hỏi thêm |
| Input chuyên môn | Nhờ người biết trả lời |
| Cờ Chặn / Cảnh báo / Thông tin | ! Phải sửa / ⏳ Nên xem lại / (ẩn vào Xem thêm) |
| Biên tập viên / Người duyệt | Người viết / Người duyệt |
| Gửi đồng loạt | Đăng cùng lúc lên Facebook và Instagram |
| Khung giờ đăng ưu tiên | Giờ đăng quen thuộc |
| Token hết hạn | Cần đăng nhập lại |
| Từ/claim cấm | Từ không bao giờ được dùng |

Tên chính thức của 2 chế độ (GIC_01 D5) vẫn giữ trong tài liệu và pitch. Giao diện chỉ dùng lời thường. Đây là đề xuất, Long chốt.

## 2. Màu (chi tiết trong `tokens.css`)

| Nhóm | Màu chữ / nền | Dùng cho |
|---|---|---|
| Bấm | `#2C45BE`, chữ trắng | Nút, link, mục đang chọn |
| ✎ Xám | `#334155` / `#F1F5F9` | Nháp; nhãn "✦ AI viết nháp" |
| ⏳ Vàng | `#92400E` / `#FEF3C7` | Chờ duyệt, Đang đăng, Nên xem lại, Cần hỏi thêm |
| ✓ Xanh lá | `#166534` / `#DCFCE7` | Đã duyệt, Đã hẹn giờ, Đã đăng, Có gửi riêng |
| ! Đỏ | `#991B1B` / `#FEE2E2` | Cần sửa, Lỗi, Phải sửa mới gửi được |
| Dạ quang | `#FDE68A` | Chỉ hiện khi chạm vào câu để xem câu đó lấy từ đâu |

Đã bỏ so với v0.1: thang màu 11 bậc, màu tím riêng cho AI, mức cờ "Thông tin" (xanh trời), 5 màu cho trạng thái nhóm khách, 8 màu cho 8 trạng thái. Hệ thống vẫn giữ đủ 8 trạng thái (GIC_01 §8), chỉ gộp lại khi hiển thị (bảng quy đổi ở cuối `tokens.css`).

## 3. Font

- **Trong app chỉ dùng Be Vietnam Pro** (400/600/700). Font này do người Việt thiết kế, dấu rõ, và đã có sẵn trong `app/layout.tsx`.
- **Bricolage Grotesque** chỉ dùng cho logo và slide pitch.
- Đã bỏ JetBrains Mono.
- **Cỡ chữ:** tiêu đề trang 32 · tiêu đề khối 22 · chữ thường 18 · chú thích 16 (nhỏ nhất).
- Cả hai font đều có subset `vietnamese` (đã kiểm 27/11).

## 4. Wireframe 6 màn hình (v0.2)

**Thanh trên cùng** gồm: chọn thương hiệu, ＋ Tạo bài mới, Chờ duyệt (số bài), Lịch đăng, Kết quả, Cài đặt. Bước "Phân tích nguồn" không còn là một mục menu, vì nó là một bước trong luồng tạo bài.

| # | Tên trên giao diện | Kịch bản | Màn hình hỏi người dùng đúng 1 câu |
|---|---|---|---|
| W1 | Tạo bài mới | A1, B1 | "Bạn muốn đăng gì?" Gồm 2 thẻ to → dán link (hoặc ghi điều muốn quảng bá) → đăng lên đâu → nút **Viết bài giúp tôi** |
| W2 | Kiểm tra nhanh trước khi viết | A2, A3 | "Bài gốc nói gì?" (4 ý, Xem cả 9 ý) và "Gửi riêng cho nhóm nào?" (5 dòng ✓/⏳). Agency để ⏳ kèm câu trả lời của Huy → nút **Đúng rồi, viết bài** |
| W3 | Xem lại và duyệt | A4–A7, B2–B3 | Khung đỏ to "Còn 1 việc phải sửa" kèm nút **Sửa giúp tôi** → xem trước bài theo 3 tab → chạm câu để xem câu đó lấy từ đâu → **Gửi cho Tuấn duyệt** (khóa khi còn việc đỏ). Người duyệt thấy **✓ Duyệt, cho phép đăng** / Nhờ Mai sửa. Không có nút Đăng |
| W4 | Lịch đăng | A8, B3 | "Khi nào đăng?" Gồm 3 lựa chọn to: giờ quen thuộc / chọn giờ khác / đăng ngay → **Hẹn giờ đăng**. Lịch tháng chỉ có 3 màu |
| W5 | Kết quả | A10 | "Bài đã đăng được bao nhiêu người xem?" 3 con số to + danh sách từng bài. Ô số để trống chờ số thật |
| W6 | Cài đặt thương hiệu | §4.1 | 4 tab: Giọng văn · Nhóm khách · Facebook & Instagram (mất kết nối thì có khung đỏ + nút Đăng nhập lại) · Người trong nhóm |

**Luồng:** A (Mai → Tuấn): W1 → W2 → W3 → W4 → W5. B (Vy → Hạnh): W1 (Quảng bá) → W3 → W4. W6 cấu hình trước demo.

**Đã bỏ khỏi màn hình so với v0.1:** cột dữ kiện bên trái bảng duyệt, bảng tệp nhiều cột, mã F/S, danh sách cờ đã xử lý (gộp thành một dòng "đã tự sửa 3 lỗi — xem"), lịch sử phiên bản (vào Xem thêm), bảng M1/M2 (chuyển sang slide pitch, không phải việc của người dùng).

**Nhãn dữ liệu:** nội dung Smart+ lấy từ GIC_02 (nguồn công khai). Nhóm khách là [Giả định khóa A1]. Mai/Tuấn/Huy/Vy/Hạnh, NST, ưu đãi là [Hư cấu demo]. Ô số liệu W5 để trống.

## 5. Cách tự kiểm (dùng khi kiểm thử D06 và QA)

- Đưa màn hình cho một người 50+ không dùng công cụ marketing xem 5 giây, rồi hỏi: "Bài này đang ở đâu? Bạn cần làm gì tiếp?" Trả lời đúng cả hai câu thì đạt.
- Đếm màu trên màn hình: tối đa 1 màu bấm + 4 màu trạng thái.
- Không có chữ < 16px, không có nút < 52px.
- Chỉ có 1 nút nền xanh mỗi màn.

## 6. Ghép nối

| Gửi cho | Thứ cần | Khi nào |
|---|---|---|
| Luồng code (Ngân) | `tokens.css` v0.2, wireframe, bảng đổi chữ | Khi K0 chốt. Trước đó chỉ đọc |
| Thùy | Bảng đổi chữ: prompt/JSON vẫn dùng mã nội bộ, UI đổi sang lời thường | Đọc ngay |
| Deck D07 | Luật 4 màu + "Nhìn là hiểu. Bấm là xong." làm điểm Design | 05/12 |
| QA | Mục 5 làm test case khả dụng | Khi có UI |

## 7. Việc còn mở

> Họp 28/11: chốt moodboard + wireframe v0.2; MVP bỏ video. Đã rà: wireframe không có chỗ tải/xử lý video (chỉ ảnh), không cần sửa. Các mục dưới chưa có quyết định riêng trong biên bản; mặc định theo đề xuất trong file này.

1. Duyệt luật 4 màu và bảng đổi chữ, nhất là tên 2 chế độ trên giao diện.
2. Màu bấm `#2C45BE`.
3. Giữ hay bỏ logo tạm (ô vuông xanh đậm, mũi tên trắng).
4. Thư viện component: shadcn/ui là đề xuất, quyết cùng K0.
