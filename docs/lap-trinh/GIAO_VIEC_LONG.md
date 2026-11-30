# Giấy giao việc: Long (30/11 chiều tối và 01/12)

**Phiên bản:** 1.5 · 30/11/2026 13:20 (giờ VN) · **Người nhận:** Long (tự làm, có thể giao Antigravity phần viết file)
Người soạn: luồng Giao việc (Claude) · Quản lý rà: chờ
**Căn cứ:** giấy 1.4 (29/11 21:00); báo cáo Thùy 30/11; đối chiếu C04 của Ngân 30/11 13:30; `main` `10074fa` (đã gộp PR #11 đến #14); `GIC_04` nhật ký 30/11; `GIC_01` bản Drive (D35, D36, D37); hàng chờ việc của luồng Giao việc.

**Việc số 1 tối nay: cổng G0.5 (30/11).** Đăng nhập → 1 workspace → 1 bài hard-code → màn Duyệt → bấm Duyệt → đăng thật FB gic2026 + IG @busibuggers → app hiện ID bài. Mọi việc khác của bạn hôm nay xếp sau việc gộp PR của Ngân và L4.

**Luật chung:** không dán token, khóa, mật khẩu vào chat, file, Drive hay GitHub. Gặp lỗi thì chỉ gửi thông báo lỗi. Không bao giờ đăng bài chưa duyệt. Không tên, không logo studio thật ở bất kỳ đâu (D18).

## Đổi gì (1.4 → 1.5)

- **Bỏ việc đã xong:** mục 0 (GIC_01 D26 đến D29 lên repo), L3 (vai trò app Meta, C01 đủ), B05, B04n, B04a, B07a (duyệt 30/11 01:02), Q-AG-2 và Q-AG-4 (đã chốt thành D31 đến D34), gộp PR #7 đến #14 của Thùy, chốt Q-AG-9 đến 13 (D37, 30/11 13:18).
- **Thêm:** gộp PR của Ngân theo thứ tự `feat/c04-schema-db-media` rồi C05; đặt `export const maxDuration = 300` ở `app/(app)/[workspace]/tao-noi-dung/page.tsx`; D04 phần của bạn (xác nhận đồng ý dùng ảnh học sinh cho demo nội bộ, chép ảnh vào `_CHO_SOAT`, kiểm chia sẻ thư mục); đưa GIC_01 bản Drive (D30 đến D37) và 3 giấy mới lên repo.
- **Giữ:** L4 tối nay khi Ngân báo "script sẵn sàng"; B06 (01/12, cùng Thùy); B07 (01/12).
- **Mục "Báo cáo":** báo ngay luồng Quản lý tiến độ công việc sau mỗi việc, và chuyển báo cáo của Thùy, Ngân sang đó.

## Tài liệu ở đâu

| Tài liệu | Trong repo | Thư mục Drive |
|---|---|---|
| GIC_01 (D18, D28, D33, D35, D36, D37, §8 Meta) | `docs/GIC_01_PROJECT_DIRECTION.md` (bản repo mới tới D29) | `02_Dinh_huong` (có D30 đến D37) |
| GIC_03 mục 2.1 (Meta, scope token, ID bài test) | `docs/GIC_03_TEAM_INPUT.md` | chỉ trong repo |
| GIC_04 bảng việc, cổng G0.5, G2, D04, C09b | `docs/GIC_04_TIEN_DO.md` | `02_Dinh_huong` |
| GIC_07 test case (bộ G0.5, TC-ANON-02, TC-MEAS-01) | `docs/qa-qc/GIC_07_TEST_CASES.md` | `06_Kiem_thu` |
| B04 bộ đánh giá M1 (cho B06) | không có | `05_Noi_dung/B04_BO_DANH_GIA_M1` |
| Giấy giao việc Thùy 1.8, Ngân 1.7, Long 1.5; mẫu báo cáo (`GIAO_THUC.md` mục 3) | `docs/lap-trinh/` | `01_Giao_viec` |

## Thứ tự trong ngày

| Giờ gợi ý | Việc | Ai đang chờ |
|---|---|---|
| Ngay chiều 30/11 | 0. Đưa GIC_01 bản Drive và 3 giấy mới lên repo | Agent của Thùy, Ngân (đọc bản trong repo) |
| Chiều 30/11 | 1. Đặt `maxDuration = 300` ở trang Tạo nội dung, deploy | Thùy (T15 thử trên Vercel) |
| Khi Ngân báo | 2. Gộp PR `feat/c04-schema-db-media` trước tiên, rồi C05, rồi C13/C15 lõi | Thùy (cần `lib/types/db.ts`, `requireMembership`), cổng G0.5 |
| Tối 30/11, khi Ngân báo "script sẵn sàng" | 3. L4 nhập Page token, rồi cùng Ngân đăng thật | Cả đội (cổng G0.5) |
| Khi Thùy báo | 4. Gộp PR T10 đến T14 của Thùy | Thùy |
| 30/11 hoặc sáng 01/12 | 5. D04 phần của bạn: xác nhận đồng ý, chép ảnh vào `_CHO_SOAT`, kiểm chia sẻ | Ngân (soát ảnh 01/12) |
| 01/12 | 6. B06 (cùng Thùy), B07 | Cổng G4 (B06), G3 (B07) |

---

## 0. Đưa GIC_01 mới và giấy mới lên repo (~5 phút, ước)

**Bối cảnh:** `docs/GIC_01_PROJECT_DIRECTION.md` trên `main` mới tới D29. Agent của Thùy, Ngân đọc bản trong repo, nên không thấy D35, D36, D37 mà giấy mới dựa vào.

**Làm:** chép GIC_01 từ Drive `02_Dinh_huong` đè lên `docs/GIC_01_PROJECT_DIRECTION.md`; chép `GIAO_VIEC_THUY.md` (1.8), `GIAO_VIEC_NGAN.md` (1.7), `GIAO_VIEC_LONG.md` (1.5) vào `docs/lap-trinh/`; commit `docs: GIC_01 D30-D37, giao viec 30/11 chieu`, push lên `main`.
**Không làm:** gộp chung commit này với code.
**Xong khi:** trên GitHub, `docs/GIC_01_PROJECT_DIRECTION.md` có D37; `docs/lap-trinh/GIAO_VIEC_NGAN.md` ghi phiên bản 1.7.

## 1. `maxDuration` cho trang Tạo nội dung (~10 phút, ước)

**Bối cảnh:** báo cáo T8 bổ sung của Thùy: 3 Server Function ở `app/(app)/[workspace]/tao-noi-dung/actions.ts` chạy trong hàm của trang này. Xấu nhất một lần bấm: ~189 giây (429/503 liên tục), ~91 giây (504), ~40 giây (đọc link). Repo chưa đặt `maxDuration` ở đâu. Nếu giới hạn của Vercel thấp hơn, yêu cầu bị cắt giữa chừng và màn hình chỉ nhận lỗi chung. `page.tsx` là file của bạn, Thùy không sửa.

**Làm:**
1. Mở `app/(app)/[workspace]/tao-noi-dung/page.tsx`, thêm 1 dòng ở đầu file, sau các `import`: `export const maxDuration = 300;`
2. **Cần kiểm tài liệu hiện hành** trước khi gộp (giấy này chưa kiểm được):
   - Giới hạn thời gian chạy hàm của gói Hobby trên Vercel (mặc định và tối đa, có Fluid compute hay không). Trang tài liệu: Vercel Docs, mục Functions → "Configuring Maximum Duration". Nếu gói Hobby tối đa thấp hơn 300 giây thì đặt bằng mức tối đa đó và báo Thùy con số.
   - Next.js 16 (repo dùng `next` 16.4.6, bật `cacheComponents`): `maxDuration` đặt trong `page.tsx` có còn được nhận không, và Server Function gọi từ trang có dùng giới hạn của trang không. Đọc tài liệu Next.js hiện hành, mục Route Segment Config.
3. `npm run check`, `npm run build`; push lên nhánh `fix/max-duration-tao-noi-dung`, tự gộp, deploy.
4. Sau deploy: kiểm trong Vercel (trang deployment, mục Functions) xem hàm của trang Tạo nội dung có giới hạn 300 giây (cách xem: cần kiểm tài liệu hiện hành). Nhắn Thùy "đã deploy, maxDuration = …" để Thùy làm T15.

**Không làm:** sửa `actions.ts` của Thùy; đổi số lần thử lại.
**Xong khi:** `main` có dòng `maxDuration`; build xanh; Vercel hiện đúng giới hạn; Thùy đã nhận tin.

## 2. Gộp PR của Ngân, rồi của Thùy (khi họ báo, ~10 phút mỗi PR, ước)

**Bối cảnh:** Ngân đã đẩy nhánh `feat/c04-schema-db-media` (commit `1ffd034`, chưa mở PR). Gộp thử vào `main` `10074fa`: không xung đột, `npm run check` 224 test qua (+2 lỗi đã biết của Thùy), `npm run build` qua. Ngân sẽ thêm migration 0004 (sửa 7 chỗ lệch schema) và sửa `lib/types/db.ts`, rồi mở PR.

**Thứ tự:** (1) `feat/c04-schema-db-media`; (2) PR C05 (đăng nhập, workspace, vai trò); (3) PR C13 lõi và C15 lõi; (4) PR T10 đến T14 của Thùy.

**Làm (mỗi PR):**
1. Đọc mô tả PR và mục báo cáo đi kèm (`BAO_CAO_NGAN.md` hoặc `BAO_CAO_THUY.md`).
2. Xem danh sách file: chỉ nằm trong thư mục của người mở PR. PR C04 có sửa `lib/types/db.ts` (thư mục dùng chung): kiểm Ngân đã nhắn Thùy. File khác ngoài thư mục (ví dụ `lib/env.ts`, `components/ui/`) thì hỏi người giữ trước khi gộp.
3. Không có `.env.local`, khóa, token trong diff.
4. `npm run check` và `npm run build` xanh. Đỏ thì báo người mở PR kèm thông báo lỗi.
5. Gộp xong: `git checkout main`, `git pull`, nhắn người kia "đã gộp PR #…". Gộp C04, C05 thì nhắn cả Thùy (Thùy chờ để khóa Server Function gọi Gemini bằng `requireMembership`).

**Không làm:** gộp PR đỏ; sửa code của Ngân, Thùy.
**Xong khi:** PR đã gộp, `main` xanh, người liên quan đã được nhắn.

## 3. L4: Page token và đăng thật lần đầu, cổng G0.5 (~45 phút, ước, tối 30/11)

**Bối cảnh:** G0.5 chưa cần Gemini. Thứ tự giống giấy Ngân 1.7, việc (e).

**Làm:**
1. Chờ Ngân nhắn **"script sẵn sàng"**. Chưa có câu này thì chưa làm bước 2.
2. Lấy Page token trong Graph API Explorer (scope ở `GIC_03` mục 2.1; thời hạn token và cách lấy token dài hạn: cần kiểm tài liệu Meta hiện hành), chạy script của Ngân. Token chỉ đặt vào biến môi trường lúc chạy hoặc ô nhập của app. Không dán vào chat, file, Drive.
3. Cùng Ngân đăng thật: mở bài hard-code, đăng nhập tài khoản Người duyệt (Tuấn), bấm **Duyệt**, rồi mới bấm "Đăng ngay". **Không bao giờ đăng bài chưa duyệt.**
4. Kiểm bài trên gic2026 và @busibuggers; ghi ID bài vào `GIC_03` mục 2.1 (ID không phải bí mật; C22 cần để xóa bài test ngày 06/12).
5. Bấm đăng lại một lần: không ra bài trùng. Tắt 1 kênh: kênh kia vẫn đăng.

**Không làm:** sửa code của Ngân; thử token trên Page thật của studio.
**Xong khi:** đủ "Đạt khi" của G0.5; đổi trạng thái G0.5 trong GIC_04; báo luồng Quản lý tiến độ công việc (mã G0.5, ID bài từng kênh).
**Test QA:** bộ G0.5 ở `GIC_07` dòng 14 (TC-PUB-01 đến TC-PUB-05).

## 4. D04 phần của bạn: ảnh cho kịch bản B (~20 phút, ước)

**Bối cảnh:** poster và ảnh đã có, D04 còn chờ người thứ hai soát (Ngân, 01/12). Theo D36, ảnh Nắng Sân Trường Studio, kể cả ảnh có học sinh, được gửi Gemini bằng key trả phí; ẩn danh D18 vẫn áp dụng.

**Làm:**
1. **Xác nhận lại:** bạn có đồng ý dùng ảnh học sinh cho demo nội bộ không. Ghi câu trả lời vào `BAO_CAO_LONG.md` và báo luồng Quản lý tiến độ công việc.
2. Tự chép 7 ảnh Nắng Sân Trường Studio và poster vào `G:\My Drive\PostPilot\05_Noi_dung\_CHO_SOAT` (thư mục tạm). Không đưa thư mục gốc có tên thật của studio. Không tiện thì gửi riêng 1-1 cho Ngân.
3. Kiểm thư mục Drive "PostPilot" chỉ chia sẻ riêng 3 người (Long, Thùy, Ngân); không bật "ai có link cũng xem".
4. Nhắn Ngân "ảnh đã ở `_CHO_SOAT`".

**Không làm:** đưa ảnh vào repo; chia sẻ thư mục ra ngoài 3 người.
**Xong khi:** đã trả lời câu đồng ý; ảnh nằm trong `_CHO_SOAT`; thư mục chỉ 3 người xem được; Ngân đã nhận tin.
**Test QA:** TC-ANON-02 (Ngân soát).

## 5. Việc 01/12

### B06: gán đáp án M1 độc lập (cùng Thùy, ~20 phút, ước)
**Làm:** bạn và Thùy mỗi người tự chấm 15 ô ở mục 3 của `05_Noi_dung/B04_BO_DANH_GIA_M1` (3 thông báo × 5 tệp), không xem bảng của nhau, rồi thống nhất.
**Xong khi:** có 2 bảng gốc + bảng thống nhất **trước** khi chạy công cụ (C19). Mỗi file chấm có dấu thời gian (ngày giờ lưu hoặc commit) trước lần chạy công cụ đầu tiên.
**Test QA:** TC-MEAS-01.

### B07: kịch bản demo + lời nói 4 phút (~1–2 giờ, ước)
**Làm:** viết theo `GIC_02` mục 8 và 9 bước P0 của G3 (D20). Bước 9 (kịch bản B) không đăng thật.
**Xong khi:** khớp `GIC_02` mục 8.

## 6. Việc sắp tới (chưa làm trong giấy này)

- **C18 (từ 02/12):** đăng 2 đến 4 bài thật lên trang test để dashboard có số. Mỗi bài phải qua duyệt trên app. Xong khi có ≥ 2 bài có số liệu trước 05/12.
- **B09 (03/12, cùng Thùy):** chi phí mỗi bài từ số token thật (gồm token suy nghĩ); số đo T1, T9 của Thùy là số đầu tiên.
- **D06 (04/12):** kiểm thử khả dụng 3 đến 5 người.
- **Nếu Thùy hoặc Ngân không kịp G2:** tối 01/12 họ báo bạn. Bạn quyết cắt theo GIC_04 mục 6; C09b là ứng viên cắt đầu tiên.

---

## Báo cáo

1. **Xong việc nào thì báo ngay** luồng **Quản lý tiến độ công việc**: mã việc, kết quả, file, điều bạn đã duyệt hoặc chốt (quy tắc 29/11, GIC_09 mục 5.7). Không chờ cuối ngày.
2. Thùy, Ngân không vào được các luồng Claude. Khi họ báo bạn xong một việc, bạn chuyển ngay sang luồng Quản lý tiến độ công việc theo cùng mẫu (mã việc, kết quả, file, điều đã duyệt).
3. Cuối ngày, thêm một mục vào cuối `docs/lap-trinh/BAO_CAO_LONG.md` theo `docs/lap-trinh/GIAO_THUC.md` mục 3: việc nào xong, bằng chứng (ID bài, số PR), việc nào kẹt, câu trả lời về ảnh học sinh (mục 4). Push trước 21:00.
4. Gửi file MD báo cáo của bạn, kèm file báo cáo Thùy, Ngân gửi trong ngày, vào luồng **Cập nhật thông tin đội** (giữ như giấy 1.4). Kéo `main`, báo luồng Lập trình "đã kéo bản mới".
5. Không dán token, khóa vào báo cáo hay tin nhắn.
