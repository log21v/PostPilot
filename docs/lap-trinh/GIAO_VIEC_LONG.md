# Giấy giao việc: Long (tối 29/11 và ngày 30/11)

**Phiên bản:** 1.3 · 29/11/2026 · **Người nhận:** Long (tự làm, có thể giao Antigravity phần viết file)
Người soạn: luồng Giao việc (Claude) · Quản lý rà: Đạt 29/11
**Căn cứ:** giấy 1.2 (28/11), báo cáo Long 29/11 17:35 và bản đối chiếu 17:54, `GIC_04` bảng việc và cổng G0.5.

**Đã xong theo báo cáo 29/11 (không làm lại):** L1, L1c, L2, G1–G4 (PR #2, #3, #4 đã gộp, `main` ở `3f0dd4c`). Q-08 đã chốt thành **D27** ngày 28/11: không dùng thư viện UI, component tự viết theo token. Đừng ghi Q-08 là còn mở trong báo cáo.

**Luật chung:** không dán token, khóa, mật khẩu vào chat, file, Drive hay GitHub. Gặp lỗi thì chỉ gửi thông báo lỗi.

## Tài liệu ở đâu

| Tài liệu | Trong repo | Thư mục Drive |
|---|---|---|
| GIC_01 (D18, D27, §8 Meta, §14 bài nộp) | `docs/GIC_01_PROJECT_DIRECTION.md` | `02_Dinh_huong` |
| GIC_02 mục 4.2 (workspace Nắng Sân Trường Studio) | `docs/GIC_02_SCENARIO.md` | `02_Dinh_huong` |
| GIC_03 mục 4.1 (bộ đo M1) | `docs/GIC_03_TEAM_INPUT.md` | chỉ trong repo |
| GIC_04 bảng việc, cổng G0.5 | `docs/GIC_04_TIEN_DO.md` | `02_Dinh_huong` |
| GIC_10 giọng văn, brief, bài mẫu kịch bản B | không có | `05_Noi_dung` |
| Hướng dẫn G0/G1 ngày 27/11 (vai trò app, token Explorer) | không có | trên máy Long: `D:\Greenwich Industry Challenge\thu-nghiem\G0_G1_HUONG_DAN.md` |
| Mẫu báo cáo | `docs/lap-trinh/GIAO_THUC.md` mục 3 | `01_Giao_viec` |

## Thứ tự trong ngày

| Giờ gợi ý | Việc | Ai đang chờ việc này |
|---|---|---|
| Tối 29/11 | 1. Q-AG-1 đẩy `lib/env.ts` mới, kiểm biến trên Vercel | Thùy (câu hỏi Q-AG-1), luồng Lập trình |
| Tối 29/11 | 2. G5 đẩy báo cáo, báo "đã đẩy lần 2" | Thùy, Ngân, luồng Lập trình |
| Tối 29/11 | 3. L3 vai trò app Meta cho Thùy, Ngân | Ngân và Thùy (C15) |
| Tối 30/11, khi Ngân báo "script sẵn sàng" | 4. L4 nhập Page token, rồi Ngân chạy đăng thật | Cả đội (cổng G0.5) |
| Tối 29/11 hoặc sáng 30/11 | 5. B05, B04n, B04a, B07a (quá hạn 29/11) | Ngân (seed C06), Thùy (B04a, B06) |

---

## 1. Q-AG-1: đẩy `lib/env.ts` mới và kiểm biến trên Vercel (~20 phút)

**Bối cảnh:** luồng Lập trình đã sửa `lib/env.ts` trên máy bạn nhưng **chưa commit**: `GEMINI_API_KEY` giờ là tùy chọn, chỉ phần gọi Gemini mới đòi qua hàm `requireGeminiKey()`. Code kiểm biến lúc chạy, không lúc build. 5 biến sau vẫn bắt buộc, thiếu thì mọi route gọi `serverEnv()` (kể cả `/api/cron/publish`) trả lỗi 500: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TOKEN_ENCRYPTION_KEY`, `CRON_SECRET`.

**Làm:**
0. Trong thư mục repo trên máy bạn: `git checkout main`, `git pull`, chạy `npm run check` (phải xanh), rồi `git add lib/env.ts`, `git commit -m "fix(env): GEMINI_API_KEY tùy chọn (Q-AG-1)"`, `git push`. Có thể nhờ Antigravity làm bước này. Check đỏ thì dừng, dán lỗi (không kèm khóa) cho luồng Lập trình.
1. Vào project `post-pilot` trên Vercel, mở **Settings > Environment Variables** (tên mục có thể khác, làm theo màn hình).
2. Đối chiếu đủ 5 biến bắt buộc ở trên cho môi trường Production. Có sẵn `GEMINI_API_KEY` thì thêm luôn (cần cho pipeline của Thùy từ 01/12), chưa có cũng không làm app lỗi.
3. Thiếu thì thêm. Giá trị chỉ nhập vào ô của Vercel, không dán vào đâu khác.
4. Sau khi thêm hoặc sửa biến, vào **Deployments**, chọn bản mới nhất, bấm **Redeploy**. Biến mới chỉ có hiệu lực sau khi redeploy.

**Xong khi:** `lib/env.ts` mới đã lên `main`; Vercel đủ 5 biến bắt buộc; bản deploy mới nhất (tự chạy sau push, hoặc Redeploy) mở được. Báo luồng Lập trình một câu "Q-AG-1 xong" để trả lời Thùy.

## 2. G5: đẩy báo cáo và báo "đã đẩy lần 2" (~15 phút)

**Bối cảnh:** việc cuối để đóng L1b. Thùy, Ngân chờ câu báo này mới tạo `page.tsx` trong thư mục màn của mình.

**Làm:**
1. Chỉ commit `docs/lap-trinh/BAO_CAO_LONG.md` (trước khi commit, sửa câu "Q-08 chưa chốt" trong file thành "Q-08 đã chốt D27"). 6 file tài liệu đang chờ Quản lý duyệt và `HUONG_DAN_CAI_MAY.md` giữ riêng, không đưa vào commit này.
2. Chạy `git status` để chắc chỉ có file báo cáo, rồi commit và `git push` lên `main` (hoặc mở PR nếu `main` đang bảo vệ).
3. Nhắn nhóm theo mẫu: "Đã đẩy lần 2. Kéo main để có giao diện khung. Từ giờ Thùy, Ngân sửa và nối dữ liệu vào page.tsx trong thư mục màn của mình."
4. Nhắn riêng Ngân: "Ngân push nhánh feat/c04-types lên GitHub giúp mình, trên GitHub chưa thấy nhánh này."

**Xong khi:** file báo cáo có trên `main` ở GitHub; tin nhắn đã gửi.

## 3. L3: vai trò app Meta cho Thùy, Ngân (~15 phút, cộng thời gian họ chấp nhận)

**Bối cảnh:** phần còn lại của C01. Phải xong trước C15 (ngày 30/11) để Thùy, Ngân thử được với app PostPilot Demo ở Development mode.

**Làm:**
1. Mở app PostPilot Demo trên developers.facebook.com. Theo hướng dẫn G0/G1 ngày 27/11, mục này nằm ở **App roles > Roles**. Meta đổi tên menu thường xuyên: nếu màn hình khác, mở tài liệu Meta hiện hành về App Roles để tìm đúng chỗ, đừng đoán.
2. Thêm Thùy và Ngân với vai trò **Developer** (hoặc Tester). Quyền mỗi vai trò làm được gì cũng kiểm trong tài liệu Meta hiện hành.
3. Nhắn hai người chấp nhận lời mời trong tài khoản developer của họ.

**Xong khi:** Thùy và Ngân thấy app PostPilot Demo trong tài khoản của mình.

## 4. L4: Page token và đăng thật lần đầu, cổng G0.5 (~45 phút, tối 30/11)

**Bối cảnh:** cổng G0.5: đăng nhập, 1 workspace, 1 bài hard-code, màn Duyệt, bấm Duyệt, đăng thật lên FB gic2026 và IG @busibuggers, app hiện ID bài. Thứ tự đã chốt: Ngân viết xong script nhập Page token và báo "script sẵn sàng" (không cần chờ N4 xong hết); bạn làm bước 1–2 bên dưới; sau đó Ngân chạy đăng thật cùng bạn.

**Làm:**
1. Lấy Page token trong Graph API Explorer như hướng dẫn G0/G1 bước 3 và 5. Thời hạn token và cách lấy token dài hạn: kiểm tài liệu Meta hiện hành.
2. Chạy script của Ngân. Token chỉ đặt vào biến môi trường lúc chạy hoặc ô nhập của app. Không dán vào chat, file, Drive.
3. Trên app: mở bài hard-code, người duyệt bấm **Duyệt**, rồi mới bấm đăng. **Không bao giờ đăng bài chưa duyệt.**
4. Kiểm bài trên gic2026 và @busibuggers; ghi ID bài (ID không phải bí mật).
5. Bấm đăng lại một lần: không được ra bài trùng. Tắt 1 kênh: kênh kia vẫn đăng.

**Không làm:** sửa code của Ngân; thử token trên Page thật của studio.
**Xong khi:** đủ "Xong khi" của G0.5 trong GIC_04; báo đội và luồng Lập trình.

## 5. Việc Business quá hạn 29/11

### B05: giọng văn, bài mẫu, brief (~45 phút)
**Làm:** rà `GIC_02` mục 4.2 và `GIC_10` (đã có giọng văn, brief, 2 bài mẫu hư cấu). Bổ sung 1–2 bài mẫu đã công khai nếu cần, và chọn 1–2 bài mẫu Ecomdy Media (ghi link). Không dữ liệu cá nhân khách. Theo **D18**: không tên, không logo studio thật trong bài mẫu và brief.
**Xong khi:** đưa Ngân để seed (C06).

### B04n: 3 thông báo TikTok cho bộ M1 nhỏ (~20 phút)
**Làm:** chọn khoảng 3 thông báo công khai của TikTok.
**Xong khi:** bảng `GIC_03` 4.1 có 3 dòng, có link và ngày.

### B04a: rubric M1 bản ngắn (Long + Thùy, ~20 phút)
**Làm:** định nghĩa 5 trạng thái, mỗi trạng thái 1 ví dụ.
**Xong khi:** rubric viết xong trước khi gán độc lập (B06, 01/12). GIC_04 ước B04n + B04a + B06 khoảng 1 giờ.

### B07a: khung Executive Brief (~30 phút nếu còn cần)
GIC_04 đang ghi "chờ Long xác nhận còn cần Executive Brief không". **Long trả lời: còn cần Executive Brief không? (Có / Không)**
- Có: làm khung đủ mục `GIC_01` mục 14, chừa ô trống cho số (M1–M5, chi phí). Xong khi có khung 2 trang, ô trống đánh dấu rõ, không điền số ước.
- Không: ghi câu trả lời vào báo cáo để Tổng quản lý cập nhật B07a, B08.

---

## Báo cáo cuối ngày

Cuối 30/11, thêm một mục vào cuối `docs/lap-trinh/BAO_CAO_LONG.md` theo mẫu `docs/lap-trinh/GIAO_THUC.md` mục 3: việc nào xong, bằng chứng, việc nào kẹt, câu trả lời B07a. Không dán token, khóa. Sau đó gửi file MD báo cáo vào luồng **Cập nhật thông tin đội**.
