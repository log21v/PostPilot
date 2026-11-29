# Giấy giao việc: Long (tối 29/11, ngày 30/11 và 01/12)

**Phiên bản:** 1.4 · 29/11/2026 21:00 (giờ VN) · **Người nhận:** Long (tự làm, có thể giao Antigravity phần viết file)
Người soạn: luồng Giao việc (Claude) · Quản lý rà: Đạt 29/11
**Căn cứ:** giấy 1.3 (29/11); báo cáo Thùy trên `main` (C03, TC-2, TC-1); `GIC_04` bản 29/11; hàng chờ việc của luồng Giao việc.

**Đã xong (không làm lại):** L1, L1c, L2, G1–G4 (PR #2, #3, #4); Q-AG-1 (`lib/env.ts` mới đã lên `main`, Vercel đủ biến); G5 (đã đẩy lần 2, commit `022ddbb`). Thùy đã xong C03 (PR #1), TC-2 (PR #5), TC-1 (PR #6); `npm run check` trên `main` xanh, 63/63 test.
**Q-08 đã chốt thành D27** (28/11): không dùng thư viện UI (shadcn/ui, lucide-react), component tự viết theo token. Giấy nào còn ghi "Q-08 còn mở" là cũ.
**Khóa Gemini của Long là gói trả phí (Tier 1):** mỗi lần gọi tính tiền. Gửi cho Thùy (nếu Thùy cần) chỉ qua tin nhắn riêng một-một, nhắc Thùy xóa tin sau khi lưu.

**Luật chung:** không dán token, khóa, mật khẩu vào chat, file, Drive hay GitHub. Gặp lỗi thì chỉ gửi thông báo lỗi. Không bao giờ đăng bài chưa duyệt. Không tên, không logo studio thật ở bất kỳ đâu (D18).

## Đổi gì (1.3 → 1.4)

- Bỏ Q-AG-1 và G5 (đã xong).
- Giữ L3, L4, B05, B04n, B04a, B07a.
- Thêm việc GIC_04 của Long có hạn 30/11–01/12: D04 (30/11), B06 (01/12, cùng Thùy), B07 (01/12). Thêm C18 (từ 02/12) ở mục "Việc sắp tới".
- Thêm mục "Quyết định Long cần chốt": Q-AG-2, Q-AG-4, B07a.
- Thêm việc gộp PR của Thùy, Ngân khi họ báo.
- Bỏ trỏ tới file hướng dẫn G0/G1 trên máy Long (không có trên repo/Drive); thay bằng `GIC_03` mục 2.1 và tài liệu Meta hiện hành.

## Tài liệu ở đâu

| Tài liệu | Trong repo | Thư mục Drive |
|---|---|---|
| GIC_01 (D18, D24, D25, D27, §8 Meta, §14 bài nộp) | `docs/GIC_01_PROJECT_DIRECTION.md` (bản repo có thể chưa có D26–D28) | `02_Dinh_huong` |
| GIC_02 mục 4.2 (Nắng Sân Trường Studio), mục 8 (kịch bản demo) | `docs/GIC_02_SCENARIO.md` | `02_Dinh_huong` |
| GIC_03 mục 2.1 (Meta, scope token, ID bài test), mục 4.1 (bộ đo M1) | `docs/GIC_03_TEAM_INPUT.md` | chỉ trong repo |
| GIC_04 bảng việc, cổng G0.5, G2 | `docs/GIC_04_TIEN_DO.md` | `02_Dinh_huong` |
| GIC_07 test case (bộ G0.5, TC-CHK-07a cho Q-AG-2) | `docs/qa-qc/GIC_07_TEST_CASES.md` | `06_Kiem_thu` |
| GIC_10 giọng văn, brief, bài mẫu kịch bản B | không có | `05_Noi_dung` |
| Giấy giao việc Thùy 1.6, Ngân 1.6; mẫu báo cáo (`GIAO_THUC.md` mục 3) | `docs/lap-trinh/` | `01_Giao_viec` |

## Thứ tự trong ngày

| Giờ gợi ý | Việc | Ước giờ (ước) | Ai đang chờ |
|---|---|---|---|
| Tối 29/11 | 1. L3 vai trò app Meta cho Thùy, Ngân | ~15 phút + chờ họ chấp nhận | Ngân, Thùy (C15, 30/11) |
| Tối 29/11 | 2. Chốt Q-AG-2 (mục "Quyết định") | ~5 phút | Thùy (C12) |
| Tối 29/11 hoặc sáng 30/11 | 3. B05, B04n, B04a (với Thùy), B07a (quá hạn 29/11) | ~2 giờ | Ngân (seed C06, 01/12), Thùy (B06) |
| Trong ngày 30/11, khi có báo | 4. Gộp PR của Thùy, Ngân (PR `feat/c04-types` ưu tiên đầu) | ~10 phút mỗi PR | Thùy (pipeline cần `lib/types/db.ts`) |
| 30/11 | 5. D04 poster Smart+ và ảnh studio | ~1–2 giờ | Ngân (C06a, C09), Thùy (C07) |
| 30/11, khi Thùy gửi kết quả T1 | 6. Chốt Q-AG-4 | ~10 phút | Thùy (C08) |
| Tối 30/11, khi Ngân báo "script sẵn sàng" | 7. L4 nhập Page token, rồi cùng Ngân đăng thật | ~45 phút | Cả đội (cổng G0.5) |
| 01/12 | 8. B06 (với Thùy), B07 | ~2–3 giờ | Cổng G4 (B06), G3 (B07) |

---

## 0. Đưa GIC_01 mới vào repo (~5 phút, tối 29/11)

**Bối cảnh:** GIC_01 trong repo chưa có D26–D29; bản mới đã có trên Drive `02_Dinh_huong`. Agent của Thùy, Ngân đọc bản trong repo.

**Làm:** chép GIC_01 từ Drive `02_Dinh_huong` đè lên `docs/GIC_01_PROJECT_DIRECTION.md`, cùng `docs/lap-trinh/GIAO_VIEC_THUY.md` (1.6) và `docs/lap-trinh/GIAO_VIEC_LONG.md` (1.4); commit `docs: GIC_01 D26-D29, giao viec 30/11` và push lên `main`.

**Xong khi:** trên GitHub, `docs/GIC_01_PROJECT_DIRECTION.md` có D29.

## 1. L3: vai trò app Meta cho Thùy, Ngân (~15 phút, tối 29/11)

**Bối cảnh:** phần còn lại của C01. Phải xong trước C15 lõi (30/11) để Thùy, Ngân thử được với app PostPilot Demo ở Development mode.

**Làm:**
1. Mở app PostPilot Demo trên developers.facebook.com, tìm mục vai trò (thường là **App roles > Roles**). Meta đổi tên menu thường xuyên: màn hình khác thì mở tài liệu Meta hiện hành về App Roles, đừng đoán.
2. Thêm Thùy và Ngân với vai trò **Developer** (hoặc Tester). Vai trò nào làm được gì: kiểm tài liệu Meta hiện hành.
3. Nhắn hai người chấp nhận lời mời trong tài khoản developer của họ.

**Xong khi:** Thùy và Ngân thấy app PostPilot Demo trong tài khoản của mình. Cập nhật C01 trong GIC_04 (phần "thêm vai trò thành viên").

## 2. L4: Page token và đăng thật lần đầu, cổng G0.5 (~45 phút, tối 30/11)

**Bối cảnh:** cổng G0.5 (tối 30/11): đăng nhập → 1 workspace → 1 bài hard-code (caption + 1 ảnh trong kho riêng) → màn Duyệt → bấm Duyệt → đăng thật lên FB gic2026 và IG @busibuggers → app hiện ID bài. Chưa cần Gemini.

**Thứ tự đã chốt (giống giấy Ngân 1.6, N4):**
1. Ngân viết xong script nhập Page token và nhắn bạn **"script sẵn sàng"**. Chưa có câu này thì chưa làm bước 2.
2. Bạn lấy Page token trong Graph API Explorer (scope đã ghi ở `GIC_03` mục 2.1; thời hạn token và cách lấy token dài hạn: kiểm tài liệu Meta hiện hành) rồi chạy script của Ngân. Token chỉ đặt vào biến môi trường lúc chạy hoặc ô nhập của app. Không dán vào chat, file, Drive.
3. Ngân cùng bạn đăng thật: mở bài hard-code, người duyệt bấm **Duyệt**, rồi mới bấm đăng. **Không bao giờ đăng bài chưa duyệt.**

**Sau khi đăng:**
4. Kiểm bài trên gic2026 và @busibuggers; ghi ID bài vào `GIC_03` mục 2.1 (ID không phải bí mật; C22 cần để xóa bài test ngày 06/12).
5. Bấm đăng lại một lần: không được ra bài trùng. Tắt 1 kênh: kênh kia vẫn đăng.

**Không làm:** sửa code của Ngân; thử token trên Page thật của studio.
**Xong khi:** đủ "Đạt khi" của G0.5 ở trên; báo đội và luồng Lập trình; đổi trạng thái G0.5 trong GIC_04.

## 3. Gộp PR của Thùy, Ngân (khi họ báo, ~10 phút mỗi PR)

**Bối cảnh:** Thùy, Ngân không đẩy thẳng `main`. Bạn là chủ repo nên gộp. `lib/types/db.ts` (C04 của Ngân) chưa có trên `main`; Thùy cần file này để nối DB cho C07, C08, C10, C11, C12, nên PR `feat/c04-types` gộp trước tiên.

**Làm (mỗi PR):**
1. Mở PR trên GitHub, đọc mô tả và mục báo cáo đi kèm (`BAO_CAO_THUY.md` hoặc `BAO_CAO_NGAN.md`).
2. Xem danh sách file: chỉ nằm trong thư mục của người mở PR. Có file của người khác (ví dụ Thùy sửa `lib/publish/`, ai đó sửa `lib/types/`, `lib/env.ts`, `components/ui/`) thì hỏi người giữ thư mục trước khi gộp.
3. Không có file `.env.local`, không có khóa, token trong diff.
4. Kéo nhánh về hoặc chờ `main` sau khi gộp, chạy `npm run check` và `npm run build`. Đỏ thì báo người mở PR kèm thông báo lỗi.
5. Gộp xong: `git checkout main`, `git pull`, nhắn người kia "đã gộp PR #…". Cuối ngày báo luồng Lập trình "đã kéo bản mới".

**Xong khi:** PR đã gộp, `main` xanh, người liên quan đã được nhắn.

## 4. Việc Business quá hạn 29/11

### B05: giọng văn, bài mẫu, brief (~45 phút)
**Làm:** rà `GIC_02` mục 4.2 và `05_Noi_dung/GIC_10` (đã có giọng văn, brief, 2 bài mẫu hư cấu). Bổ sung 1–2 bài mẫu đã công khai nếu cần, và chọn 1–2 bài mẫu Ecomdy Media (ghi link). Không dữ liệu cá nhân khách. Theo **D18**: không tên, không logo studio thật trong bài mẫu và brief. Bài mẫu dùng cho D23 cần kèm số tương tác (reach, like, bình luận, lưu, chia sẻ) nếu có; không có số thì để trống, không ước.
**Xong khi:** đưa Ngân để seed (C06, 01/12).

### B04n: 3 thông báo TikTok cho bộ M1 nhỏ (~20 phút)
**Làm:** chọn khoảng 3 thông báo công khai của TikTok.
**Xong khi:** bảng `GIC_03` 4.1 có 3 dòng, có link và ngày.

### B04a: rubric M1 bản ngắn (Long + Thùy, ~20 phút)
**Làm:** định nghĩa 5 trạng thái, mỗi trạng thái 1 ví dụ. Hẹn Thùy một khung giờ ngắn.
**Xong khi:** rubric viết xong trước khi gán độc lập (B06, 01/12). GIC_04 ước B04n + B04a + B06 khoảng 1 giờ.

### B07a: khung Executive Brief (~30 phút nếu còn cần)
Câu hỏi còn mở, xem mục "Quyết định Long cần chốt".
- Có: làm khung đủ mục `GIC_01` mục 14, chừa ô trống cho số (M1–M5, chi phí). Xong khi có khung 2 trang, ô trống đánh dấu rõ, không điền số ước.
- Không: ghi câu trả lời vào báo cáo để Tổng quản lý cập nhật B07a, B08.

## 5. Việc GIC_04 có hạn 30/11–01/12

### D04: poster Smart+ và ảnh studio (hạn 30/11, ~1–2 giờ, ước)
**Bối cảnh:** ảnh đầu vào cho kịch bản A (Mai tải poster dọc rồi hệ thống chỉnh sang 4:5, A6) và kịch bản B.
**Làm:**
1. Poster Smart+ 1080×1920 PNG, không dùng logo TikTok trái quy định.
2. Ảnh studio dọc 1080×1920 PNG cho kịch bản B: chỉ ảnh **đã công khai**, có đồng ý của người trong ảnh.
3. Mọi ảnh đưa vào kho demo không lộ logo, watermark hay tên studio: cắt hoặc che trước khi tải lên (D18).
4. Tải 2 file vào kho media của workspace demo. Kho do Ngân làm (bucket C04, màn kho C06a hạn 01/12): hỏi Ngân cách tải trong lúc màn kho chưa có.
5. Nhờ một người thứ hai soát.
**Xong khi:** 2 file PNG đã tải vào kho media của workspace demo; người thứ hai soát lại không thấy logo/watermark/tên studio.

### B06: gán đáp án M1 độc lập (Long + Thùy, hạn 01/12, ~20 phút)
**Làm:** sau B04n và B04a, bạn và Thùy mỗi người tự gán ~15 ô (3 thông báo × 5 tệp), không xem bảng của nhau, rồi thống nhất.
**Xong khi:** có 2 bảng gốc + bảng thống nhất, **trước** khi chạy công cụ (C19).

### B07: kịch bản demo + lời nói 4 phút (hạn 01/12, ~1–2 giờ, ước)
**Làm:** viết theo `GIC_02` mục 8 và 9 bước P0 của G3 (D20). Bước 9 (kịch bản B) không đăng thật.
**Xong khi:** khớp `GIC_02` mục 8.

## 6. Quyết định Long cần chốt

### Q-AG-2: từ cấm của workspace là "Chặn" nhưng có cho Người duyệt bỏ qua không?
**Hiện tại (TC-2 của Thùy):** cờ `WS_PROHIBITED_TERM` mức `block`, `overridable=true`.
**Đề xuất mặc định: giữ `overridable=true` theo D24.** D24 chỉ liệt kê nhóm không bỏ qua được: sai quy cách API/ảnh, claim sai hoặc mâu thuẫn nguồn, PII nhạy cảm không có căn cứ, chưa duyệt hoặc `content_hash` khác bản đã duyệt. Từ cấm của workspace không nằm trong nhóm đó.
**Đánh đổi:**
- Giữ `true`: Người duyệt bỏ qua được khi bị bắt nhầm (ví dụ cụm vô hại chứa từ cấm, TC-CHK-04), nhưng phải nhập lý do và có audit (TC-CHK-07a). Rủi ro: người duyệt bỏ qua một từ thương hiệu muốn cấm tuyệt đối.
- Đổi `false`: không ai bỏ qua được, an toàn hơn cho thương hiệu; nhưng phải sửa D24 (thêm nhóm), và bắt nhầm thì người viết buộc phải sửa câu. Thêm việc cho Ngân ở server chặn bỏ qua.
**Long trả lời:** giữ `true` / đổi `false`. Ghi vào báo cáo và nhắn Thùy.

### Q-AG-4: mức suy nghĩ (`thinkingLevel`) cho bước trích dữ kiện
**Chờ kết quả T1 của Thùy (30/11):** bảng so sánh mặc định và `LOW` (số dữ kiện, ID, cờ trích dẫn sai, thời gian, token). Chọn mức cho đủ dữ kiện và ít cờ `quote_not_in_source`; ngang nhau thì chọn mức tốn ít token hơn (B09 tính cả token suy nghĩ).
**Long trả lời:** mặc định / LOW / mức khác. Ghi vào báo cáo và nhắn Thùy.

### Nếu Thùy không kịp cổng G2

Giấy của Thùy ước T3–T7 khoảng 17 giờ, nhiều hơn khoảng 15 giờ Thùy có tới 02/12. Thùy sẽ báo bạn trước tối 01/12 nếu chưa xong C07 và C08. Nếu Thùy báo trễ hoặc không báo, bạn tự quyết cắt việc theo GIC_04 mục 6 (RR-6) và nhắn Thùy việc nào bỏ.

### B07a: còn cần Executive Brief không?
**Long trả lời:** Có / Không (xem mục 4).

## 7. Việc sắp tới (chưa làm trong giấy này)

- **C18 (từ 02/12):** đăng 2–4 bài thật lên trang test để dashboard có số. Mỗi bài phải qua duyệt trên app trước khi đăng. Xong khi có ≥ 2 bài có số liệu trước 05/12.
- **B09 (03/12, cùng Thùy):** chi phí mỗi bài từ số token thật (gồm token suy nghĩ) lấy từ log; kết quả T1 của Thùy là số đầu tiên.
- **D06 (04/12):** kiểm thử khả dụng 3–5 người.

---

## Báo cáo cuối ngày (30/11 và 01/12)

Cuối mỗi ngày, thêm một mục vào cuối `docs/lap-trinh/BAO_CAO_LONG.md` theo mẫu `docs/lap-trinh/GIAO_THUC.md` mục 3: việc nào xong, bằng chứng (ID bài, số PR), việc nào kẹt, câu trả lời Q-AG-2, Q-AG-4, B07a. Không dán token, khóa. Sau đó gửi file MD báo cáo vào luồng **Cập nhật thông tin đội**, kèm file báo cáo Thùy gửi bạn trong ngày.
