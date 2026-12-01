# Giấy giao việc: Long (30/11 tối và 01/12)

**Phiên bản:** 1.6 · 30/11/2026 18:35 (giờ VN) · **Người nhận:** Long (tự làm, có thể giao Antigravity phần viết file)
Người soạn: luồng Giao việc (Claude) · Quản lý rà: Đạt 30/11 18:36
**Căn cứ:** giấy 1.5 (30/11 13:20); `GIC_04` nhật ký 30/11 đến 18:30 (mục 0, mục 1 giấy 1.5 xong; PR #16 đến #20 gộp 18:27, `main` `5732d0b`; D38, D39, D40); báo cáo Thùy `THUY_30-11-2026.md` và `THUY_30-11-2026_T10-T14.md`; `GIC_01` (§5, §6, §10, §14, D38, D39); `GIC_02` mục 8; `GIC_07` mục 6, mục 9; `noi-dung/B04_BO_DANH_GIA_M1.md`; `tien-do/AI_USAGE_LOG.md`; đề cuộc thi (`greenwich_industry_challenge_2026_overview_agenda.md`); hàng chờ việc mục "Long, giấy 01–03/12".

**Bối cảnh tối nay:** bạn đang rảnh, chờ Ngân (C04, C05, C13/C15 lõi, script cho L4). Giấy này xếp 6 việc giấy tờ để làm ngay. Khi Ngân báo, dừng việc giấy tờ và làm việc của Ngân trước (cổng G0.5).

**Luật chung:**
- Không dán token, khóa, mật khẩu vào chat, file, Drive hay GitHub. Gặp lỗi thì chỉ gửi thông báo lỗi.
- Không bao giờ đăng bài chưa duyệt.
- Không tên, không logo studio thật ở bất kỳ đâu (D18). Gọi là "một studio kỷ yếu tại Đà Nẵng (dữ liệu thật, ẩn danh)".
- Không bịa số đo, phản hồi người dùng hay lời Ecomdy. Điều chưa có nguồn thì ghi nhãn [Giả định khóa].
- Việc tay chân (đọc file trong thư mục, chép, tạo, thêm, xóa file) có thể giao Antigravity CLI để giảm token, theo GIC_09 mục 5.6. Mỗi lần dùng gọi skill `anthropic-skills:antigravity-cli`. Chỉ sửa, xóa file nằm trong việc của giấy này. Đọc lại kết quả sau khi làm. Việc quyết định, chấm, duyệt thì bạn tự làm.

## Đổi gì (1.5 → 1.6)

- **Bỏ việc đã xong:** mục 0 (GIC_01 D30 đến D37 và 3 giấy lên repo, commit `a360c39`, 17:46); mục 1 (`maxDuration = 300`, PR #15, đã kiểm Vercel); gộp PR #16 đến #20 của Thùy (18:27, `main` `5732d0b`); D04 bước 1 (bạn đã trả lời: cho phép dùng ảnh học sinh cho demo nội bộ, ảnh đã chọn không lộ mặt).
- **Thêm 6 việc giấy tờ cho tối nay và 01/12, theo thứ tự:** (1) B06 phần của bạn; (2) B07; (3) B11 AI Usage Declaration (D38); (4) B01 và `GIC_03` mục 1; (5) D06 chuẩn bị; (6) B09 nháp chi phí mỗi bài từ số đo thật của Thùy.
- **Giữ, chờ người khác:** L4 (khi Ngân báo "script sẵn sàng"); gộp PR của Ngân (C04 → C05 → C13/C15 lõi); D04 phần còn lại của bạn (chép ảnh, kiểm chia sẻ); gộp PR T16, T17 của Thùy khi Thùy báo (giấy Thùy 1.9, D40).
- **B06:** nay mỗi người làm phần riêng. Bạn làm phần của bạn tối nay. Bước thống nhất làm sau khi cả hai xong.
- **Mục "Báo cáo":** giữ quy tắc GIC_09 mục 5.7. Xong việc nào báo ngay luồng Quản lý tiến độ công việc.

## Tài liệu ở đâu

| Tài liệu | Đường dẫn (thư mục dự án; repo nếu có) |
|---|---|
| Bộ đánh giá M1, bảng chấm mục 3 (B06) | `noi-dung/B04_BO_DANH_GIA_M1.md` (đã lên repo trong commit `a360c39`) |
| Kịch bản demo 4 phút (B07) | `GIC_02_SCENARIO.md` mục 8; cấu trúc deck `GIC_01` §14 |
| Nhật ký dùng AI (B11) | `tien-do/AI_USAGE_LOG.md` |
| Checklist AI Usage Declaration (B11) | `qa-qc/GIC_07_TEST_CASES.md` mục 6 (repo `docs/qa-qc/`) |
| Yêu cầu nộp bài, tiêu chí chấm | `greenwich_industry_challenge_2026_overview_agenda.md` mục 2, 3, 7 |
| Problem statement, người dùng (B01) | `GIC_01` §5, §6 (D39); `GIC_03` mục 1 (repo `docs/`) |
| Kiểm thử khả dụng (D06) | `GIC_01` §9 "Kiểm thử khả dụng"; `GIC_03` mục 6 |
| Số token, chi phí thật (B09) | `bao-cao-cong-viec/thanh-vien/THUY_30-11-2026.md`, `THUY_30-11-2026_T10-T14.md`; công thức `GIC_01` §10 |
| Bảng việc, "Xong khi" | `tien-do/GIC_04_TIEN_DO.md` (repo `docs/`) |

## Thứ tự trong ngày

| Giờ gợi ý | Việc | Ai đang chờ |
|---|---|---|
| Ngay 18:40 tối 30/11 | 1. B06 phần của bạn: chấm 15 ô, lưu `B06_CHAM_LONG.md`, có dấu thời gian | Thùy (B06, TB chấm M1 01/12), C19, cổng G4 |
| Tối 30/11 | 2. B07 kịch bản demo + lời nói 4 phút | Cổng G3, quay video dự phòng (C21) |
| Tối 30/11 hoặc sáng 01/12 | 3. B11 AI Usage Declaration (bản nháp) | Cổng G5 (05/12) |
| Sáng 01/12 | 4. B01 problem statement + `GIC_03` mục 1 | Deck, Executive Brief (B08 03/12) |
| 01/12 | 5. D06 chuẩn bị người thử, lời xin phép | D06 ngày 04/12 |
| 01/12 | 6. B09 nháp chi phí mỗi bài | B09 (03/12, cùng Thùy), B08 |
| Bất cứ lúc nào Ngân báo | Ưu tiên: gộp PR C04 → C05 → C13/C15 lõi; L4 khi có "script sẵn sàng" | Cổng G0.5 (tối 30/11), Thùy (phần lưu DB) |
| Khi Thùy báo | Gộp PR T16, T17 (giấy Thùy 1.9) | Thùy |
| Tối 30/11 hoặc sáng 01/12 | D04 phần còn lại: chép ảnh vào `_CHO_SOAT`, kiểm chia sẻ, nhắn Ngân | Ngân (soát ảnh 01/12) |

Đang làm việc giấy tờ mà Ngân báo thì lưu file, dừng lại, làm việc của Ngân. Riêng B06: làm xong một mạch rồi mới dừng (~20 phút), để dấu thời gian rõ.

---

## 1. B06 phần của bạn: tự chấm 15 ô M1 (~20 đến 30 phút, ước)

**Bối cảnh:** M1 đo công cụ có chia đúng tệp khách không (chỉ số anh Nguyên coi là quan trọng nhất). Bạn và Thùy mỗi người tự chấm 3 thông báo × 5 tệp = 15 ô, không xem bản của nhau, rồi mới thống nhất (TC-MEAS-01). Bảng đáp án phải có **trước** lần chạy công cụ đầu tiên của C19 (Thùy làm TB 01/12). Thông báo 1 (Smart+) đã chạy bước 2 khi làm công cụ (T9, T11), nên dòng 1 không "mù" hoàn toàn. Vì thế M1 báo hai cách: 15 ô và 10 ô bỏ Smart+ (QA R12, `B04` mục 2).

**Làm từng bước:**
1. Mở `B04_BO_DANH_GIA_M1.md`, đọc lại mục 0 (5 tệp S1 đến S5) và mục 2 (luật chấm 5 trạng thái, 4 luật phụ).
2. Tạo file riêng `B06_CHAM_LONG.md`. Chép bảng mục 3 vào. Dòng đầu ghi: "Người chấm: Long · Bắt đầu: <ngày giờ> · Chưa xem bản của Thùy, chưa xem kết quả C19".
3. Mở 3 bài gốc theo link ở `B04` mục 1. Chấm **theo đúng chữ trong thông báo**, không theo hiểu biết riêng và không theo kết quả bước 2 bạn đã thấy trong báo cáo Thùy.
4. Mỗi ô chọn đúng 1 trạng thái: Áp dụng / Có điều kiện / Không áp dụng / Áp dụng sản phẩm khác / Chưa rõ.
5. Dưới bảng, mỗi ô 1 dòng lý do dạng `1-S1: …`, kèm trích ngắn từ thông báo.
6. Lưu có dấu thời gian, chọn một trong hai cách:
   - **Cách A (gợi ý):** repo, nhánh riêng `cham/b06-long`, file `docs/noi-dung/B06_CHAM_LONG.md`. Commit `docs: B06 cham M1 Long`, push nhánh. **Không gộp vào `main`** cho tới khi Thùy cũng đã commit bản của Thùy. Thời điểm commit là dấu thời gian.
   - **Cách B:** lưu ở ổ D, thư mục báo cáo của bạn, rồi chụp màn hình thư mục có cột "Ngày sửa". Gửi ảnh chụp cho luồng Quản lý tiến độ công việc.
7. Nhắn Thùy: "Long đã chấm xong B06, đã commit lúc <giờ>. Thùy chấm bản của mình vào `B06_CHAM_THUY.md`, đừng mở bản của Long." Nhắc Thùy: TB (C19) chỉ chạy sau khi cả hai bản đã có dấu thời gian.
8. Bước thống nhất (sau khi Thùy xong, ~15 phút): so 2 bảng, bàn ô lệch bằng lý do, ghi bảng thống nhất vào `B04` mục 3 hoặc file `B06_THONG_NHAT.md`. Chép 3 dòng vào `GIC_03` mục 4.1.

**Không làm:** mở bản của Thùy hay fixture `step2.json` trước khi lưu xong bản của bạn; sửa ô sau khi đã commit (sai thì ghi chú dưới bảng, có giờ); đổi 3 thông báo sau khi đã thấy kết quả.
**Xong khi:** `B06_CHAM_LONG.md` đủ 15 ô, mỗi ô có lý do; có dấu thời gian (commit hoặc ảnh chụp) trước lần chạy C19 đầu tiên; Thùy đã nhận tin.
**Test QA:** TC-MEAS-01, TC-MEAS-02 (`GIC_07` mục 9).

## 2. B07: kịch bản demo + lời nói 4 phút (~1 đến 2 giờ, ước)

**Bối cảnh:** demo chiếm 4:00 trong 10 phút pitch (slide 6, `GIC_01` §14). Kịch bản đã có khung 7 đoạn ở `GIC_02` mục 8. Demo phải đi đủ 9 bước P0 (D20, cổng G3). Phần kịch bản B (Nắng Sân Trường Studio) không đăng thật. B07 cũng là kịch bản để quay video dự phòng (C21, 05/12).

**Làm từng bước:**
1. Tạo `docs/noi-dung/B07_KICH_BAN_DEMO.md`.
2. Phần "Chuẩn bị trước" chép từ `GIC_02` mục 8: chạy sẵn A1 đến A3, 2 cửa sổ đăng nhập sẵn (Mai, Tuấn), Page và Instagram test mở sẵn trên điện thoại. Thêm: mạng dự phòng, video dự phòng mở sẵn.
3. Bảng 4 cột: Thời gian · Màn hình · Thao tác (bấm gì) · Lời nói (câu nói đúng nguyên văn). Giữ đủ 7 mốc của `GIC_02` mục 8 (0:00, 0:30, 1:15, 2:00, 2:30, 3:00, 3:30 đến 4:00).
4. Lời nói: câu ngắn, mỗi mốc 2 đến 4 câu. Câu về Ecomdy chỉ dùng lời đã có trong `GIC_01` mục 2 [Xác nhận]. Câu về NST nói "dữ liệu thật, ẩn danh", không tên studio thật.
5. Cuối bảng, thêm cột hoặc dòng đánh dấu bước P0 nào đã được thấy trong demo (đủ 9 bước D20).
6. Thêm mục "Nếu lỗi": Gemini chậm thì mở kết quả chạy sẵn; mạng lỗi thì chiếu video và nói tiếp; đăng lỗi thì mở bài đã đăng trước đó.
7. Đọc to, bấm giờ 1 lần. Quá 4:00 thì cắt lời, không cắt bước duyệt và đăng thật.

**Không làm:** hứa tính năng ngoài 9 bước P0; nói số M1 đến M5 khi chưa đo (để chỗ trống, điền sau C19, C20); đăng thật bài kịch bản B.
**Xong khi:** khớp `GIC_02` mục 8 (7 mốc, đủ 4:00); đọc to một lần ≤ 4:00; có mục "Nếu lỗi".
**Test QA:** `GIC_07` mục 6, dòng "demo 4:00 khớp GIC_02 mục 8"; mục 7 (bộ hồi quy demo).

## 3. B11: AI Usage Declaration (~45 phút, ước; hạn trước G5 05/12)

**Bối cảnh:** D38 (30/11 15:39): nộp đủ 4 bài theo đề, gồm AI Usage Declaration. Đề yêu cầu nộp bài này và nhắc: AI có thể hỗ trợ, nhưng đội chịu trách nhiệm hoàn toàn về độ chính xác, tính nguyên bản và bản quyền (đề mục 7). File đề trong dự án không có mẫu chi tiết, nên dùng checklist `GIC_07` mục 6. `AI_USAGE_LOG.md` hiện còn thiếu: dòng Antigravity ghi "Chưa dùng" nhưng L1b đã làm với Antigravity; chưa có các lần gọi Gemini thật 29/11 đến 30/11 (T1, T9, T11, T12, T14).

**Làm từng bước:**
1. Cập nhật `AI_USAGE_LOG.md` trước. Thêm dòng cho từng việc còn thiếu: công cụ, model hiển thị trong công cụ, việc (ID), phần AI làm, ai kiểm. Hỏi Thùy, Ngân model họ đã chọn trong Antigravity. Chưa rõ thì ghi "chờ xác nhận", không đoán.
2. Tạo `docs/nop-bai/AI_USAGE_DECLARATION.md`. Mục gợi ý theo `GIC_07` mục 6:
   - (a) AI trong sản phẩm: Gemini `gemini-3.8-flash`; gói miễn phí hay trả phí cho từng loại lời gọi (lời gọi ảnh dùng khóa trả phí, R28, D36); dữ liệu gửi đi (văn bản nguồn công khai; ảnh đã xóa EXIF/GPS và thu nhỏ).
   - (b) AI trong lúc làm: Antigravity và model đã chọn; việc nào chủ yếu do agent viết; ai kiểm.
   - (c) Claude: lập kế hoạch, tài liệu, sơ đồ, QA/QC. Công cụ AI khác nếu có dùng cho ảnh, slide.
   - (d) Câu cam kết: đội đã đọc lại, chịu trách nhiệm về độ chính xác và bản quyền.
3. Mỗi dòng trong bản khai phải khớp một dòng trong `AI_USAGE_LOG.md`. Không thêm công cụ chưa dùng, không bớt công cụ đã dùng.
4. Rà ẩn danh: không tên, logo studio; không khóa, mật khẩu, token, link nội bộ.
5. Nhờ Thùy hoặc Ngân đọc chéo (người không viết).
6. Nếu BTC gửi mẫu riêng cho AI Usage Declaration, chuyển nội dung sang mẫu đó.

**Không làm:** chép khóa hay ID bí mật vào bản khai; ghi số chi phí hay số đo chưa có trong báo cáo; khóa bản cuối trước khi đọc chéo.
**Xong khi:** đủ mọi ô của checklist AI Usage Declaration ở `GIC_07` mục 6; khớp nhật ký; đã đọc chéo; xong trước G5 (05/12).
**Test QA:** `GIC_07` mục 6; TC-ANON-09.

## 4. B01: problem statement + `GIC_03` mục 1 (~30 phút, ước; hạn gốc 27/11, đang trễ)

**Bối cảnh:** problem statement hiện ở `GIC_01` §5 chỉ nói team marketing Ecomdy và doanh nghiệp, thương hiệu Ecomdy hỗ trợ. D39 (30/11) mở rộng người dùng. `GIC_03` mục 1 còn trống kỹ năng của Thùy, Ngân và người trình bày pitch. Đề chấm "Interdisciplinary Integration" 10 điểm; đội toàn Computing nên phải nói rõ ai đảm nhận Design, Business.

**Làm từng bước:**
1. Đọc `GIC_01` §5 và §6. Chốt problem statement 2 đến 4 câu. Nhắc đủ các nhóm người dùng: team marketing Ecomdy; thương hiệu Ecomdy hỗ trợ; **chủ doanh nghiệp**; **team marketing của thương hiệu khác**; **cá nhân** làm nội dung một mình.
2. Giữ ghi chú: dựa trên 2 nguồn từ Ecomdy và kiểm thử với người dùng thay thế; chưa phỏng vấn nhân viên Ecomdy làm hằng ngày. Phần nói về nhóm ngoài Ecomdy chưa có bằng chứng thì gắn [Giả định khóa].
3. Nếu sửa câu ở §5, ghi thay đổi vào nhật ký quyết định `GIC_01` (luồng Quản lý tiến độ hoặc Tổng quản lý ghi D mới).
4. `GIC_03` mục 1: hỏi Thùy, Ngân kỹ năng chính (ngôn ngữ, framework, công cụ), điền cột "Kỹ năng chính". Ghi người đảm nhận Design và Business.
5. Chốt cột "Trình bày trong pitch?": ai dẫn, ai demo, ai trả lời Q&A kỹ thuật.
6. Xem `GIC_03` mục 2 còn ô nào trống (GIC_04 "Xong khi" cần cả mục 1, 2).

**Không làm:** viết như sự thật điều chưa có nguồn; đổi lời trích của anh Nguyên hay mentor.
**Xong khi:** problem statement đã chốt, nhắc đủ 5 nhóm người dùng; `GIC_03` mục 1 đủ kỹ năng 3 người và người trình bày; mục 2 không còn ô trống bắt buộc.

## 5. D06: chuẩn bị kiểm thử khả dụng (~30 phút, ước; buổi thử 04/12)

**Bối cảnh:** D06 cần 3 đến 5 người thử, có thời gian làm tay so với dùng công cụ, tỷ lệ hoàn thành, chỗ kẹt (`GIC_04`). Đề yêu cầu xin phép trước khi khảo sát hay phỏng vấn (đề mục 7). Đây là **người dùng thay thế**, không phải nhân viên Ecomdy.

**Làm từng bước:**
1. Tạo `docs/kiem-thu/D06_KE_HOACH.md`.
2. Chọn 3 đến 5 người theo vai trò (`GIC_03` mục 6): nhân viên marketing, chủ shop online, sinh viên quản lý fanpage. Nên có 1 người thuộc nhóm "cá nhân làm nội dung một mình" (D39). Chỉ ghi mã P1 đến P5 và vai trò. Không ghi họ tên, số điện thoại, email vào file.
3. Hẹn giờ ngày 04/12 (30 phút mỗi người, ước).
4. Lời xin phép (nói hoặc nhắn trước buổi thử): "Nhóm mình đang thử một công cụ cho cuộc thi. Mình xin ghi màn hình trong lúc bạn dùng, không quay mặt, không ghi tên. Video chỉ để nhóm xem lại chỗ khó dùng, xóa sau cuộc thi. Bạn đồng ý không?" Ghi "P1 đồng ý lúc <giờ>" vào file. Ai không đồng ý thì không ghi màn hình, chỉ ghi chép tay.
5. Nhiệm vụ (`GIC_01` §9): "Từ link này, tạo bài Facebook và Instagram, gửi duyệt, lên lịch." Mốc làm tay: cùng người làm tay 1 bài FB + IG từ cùng nguồn, bấm giờ.
6. Bảng ghi: mã người · vai trò · phút làm tay · phút dùng công cụ · hoàn thành (có/không) · chỗ kẹt.
7. Chuẩn bị tài khoản thử riêng trên app (không dùng tài khoản Người duyệt thật của đội).

**Không làm:** ghi dữ liệu cá nhân ngoài mức cần; ghi màn hình khi chưa có đồng ý; cho người thử bấm đăng thật.
**Xong khi:** có danh sách 3 đến 5 người (mã + vai trò) đã hẹn giờ; có lời xin phép; có bảng ghi trống sẵn để điền `GIC_03` mục 6 ngày 04/12.

## 6. B09: nháp chi phí mỗi bài từ số đo thật (~45 phút, ước; làm cùng Thùy 03/12)

**Bối cảnh:** `GIC_01` §10: chi phí mỗi bài = token Gemini (4 lần gọi nội dung + 1 lần gọi vùng ảnh, D35) + lưu ảnh + hosting. `GIC_04` "Xong khi" của B09: dùng giá Gemini chính thức, ghi nguồn bảng giá; tính cả token suy nghĩ; số lấy từ log thật (TC-FACT-09); không dùng số ước. Chi phí Thùy ghi là **ước theo giá trong Sheet** ($0,75 / 1M token vào, $3,75 / 1M token ra), giả định token suy nghĩ tính như token ra. Bạn cần đối chiếu bảng giá chính thức.

**Làm từng bước:**
1. Tạo `docs/kinh-doanh/B09_CHI_PHI_NHAP.md`.
2. Ghi đơn vị: "1 lần tạo nội dung = 1 nguồn → bộ bản nháp đủ kênh, đủ tệp".
3. Chép số đo thật vào bảng dưới (đã lấy từ báo cáo Thùy). Mọi lần gọi dưới đây ở mức suy nghĩ LOW, token suy nghĩ = 0.

| Bước | Lần đo dùng | Token vào | Token ra | Token suy nghĩ | Nguồn |
|---|---|---|---|---|---|
| Smart+ (Cập nhật) bước 1 | T9 lần 5 (20 dữ kiện) | 2.162 | 2.910 | 0 | `THUY_30-11-2026.md`, mục "T9 bổ sung" |
| Smart+ bước 2 | T16 (chỉ dẫn "Chưa rõ", D40; thay số T11) | 1.973 | 509 | 0 | `THUY_30-11-2026_T16-T17.md`, mục T16 |
| Smart+ bước 3 (10 bản) | T12 lần 1 | 3.611 | 5.168 | 0 | `..._T10-T14.md`, mục T12 |
| Smart+ bước 4 (bộ A5) | T14 lần 1 | 2.995 | 555 | 0 | `..._T10-T14.md`, mục T14 |
| Gọi vùng ảnh (C09b, D35) | chưa đo | | | | |
| NST (Chiến dịch) bước 3 (2 bản) | T12 lần 2 | 1.803 | 828 | 0 | `..._T10-T14.md`, mục T12 |
| NST bước 4 (bộ B2) | T14 lần 1 | 1.555 | 2.781 | 0 | `..._T10-T14.md`, mục T14 |
| NST bước 1, 2 | chưa đo (chưa rõ chế độ Chiến dịch có gọi bước 1, 2 không) | | | | |

4. Cộng từ 4 dòng Smart+ đã đo (không gồm ảnh): vào 10.687, ra 9.162, suy nghĩ 0. Ghi rõ "chưa gồm gọi vùng ảnh".
5. Điền đơn giá chính thức của `gemini-3.8-flash` (vào, ra, suy nghĩ) từ trang bảng giá Google hiện hành: **cần kiểm tài liệu hiện hành**, ghi link và ngày xem. Chưa kiểm được thì để ô trống.
6. Lưu ảnh, hosting: để ô trống tới khi có số thật từ Supabase, Vercel.
7. Đơn giá giờ công marketing (nếu so với làm tay): phải có nguồn, hoặc ghi [Giả định khóa].
8. Ghi giới hạn: mỗi bước mới đo 1 lần trên 1 nguồn; lần thử lại khi 429/503 làm tăng chi phí; chưa có số gọi ảnh.

**Không làm:** ước số cho ô chưa đo; dùng giá Sheet làm số cuối mà không ghi rõ; trộn số của prompt cũ và prompt mới mà không ghi chú.
**Xong khi:** bản nháp có bảng token với nguồn từng số; ô thiếu để trống và ghi "chưa đo"; có chỗ cho đơn giá chính thức. B09 đầy đủ làm cùng Thùy 03/12.
**Test QA:** TC-FACT-09.

---

## 7. Việc chờ người khác (giữ từ giấy 1.5)

### Gộp PR của Ngân, rồi T16, T17 của Thùy (khi họ báo, ~10 phút mỗi PR, ước)

**Thứ tự:** (1) `feat/c04-schema-db-media` (có migration 0004, sửa `lib/types/db.ts`); (2) PR C05 (đăng nhập, workspace, vai trò); (3) PR C13 lõi và C15 lõi; (4) PR T16, T17 của Thùy (giấy 1.9, D40). PR #16 đến #20 của Thùy đã gộp 18:27.

**Làm (mỗi PR):**
1. Đọc mô tả PR và mục báo cáo đi kèm.
2. Xem danh sách file: chỉ nằm trong thư mục của người mở PR. PR C04 sửa `lib/types/db.ts` (dùng chung): kiểm Ngân đã nhắn Thùy. File khác ngoài thư mục thì hỏi người giữ trước khi gộp.
3. Không có `.env.local`, khóa, token trong diff.
4. `npm run check` và `npm run build` xanh. Đỏ thì báo người mở PR kèm thông báo lỗi.
5. Gộp xong: `git checkout main`, `git pull`, nhắn người kia "đã gộp PR #…". Gộp C04, C05 thì nhắn cả Thùy (Thùy chờ để lưu DB và khóa Server Function bằng `requireMembership`).

**Không làm:** gộp PR đỏ; sửa code của Ngân, Thùy.
**Xong khi:** PR đã gộp, `main` xanh, người liên quan đã được nhắn.

### L4: Page token và đăng thật lần đầu, cổng G0.5 (~45 phút, ước, tối 30/11)

**Làm:**
1. Chờ Ngân nhắn **"script sẵn sàng"**. Chưa có câu này thì chưa làm bước 2.
2. Lấy Page token trong Graph API Explorer (scope ở `GIC_03` mục 2.1; thời hạn token và cách lấy token dài hạn: cần kiểm tài liệu Meta hiện hành), chạy script của Ngân. Token chỉ đặt vào biến môi trường lúc chạy hoặc ô nhập của app.
3. Cùng Ngân đăng thật: mở bài hard-code, đăng nhập tài khoản Người duyệt (Tuấn), bấm **Duyệt**, rồi mới bấm "Đăng ngay". **Không bao giờ đăng bài chưa duyệt.**
4. Kiểm bài trên gic2026 và @busibuggers; ghi ID bài vào `GIC_03` mục 2.1 (C22 cần để xóa bài test ngày 06/12).
5. Bấm đăng lại một lần: không ra bài trùng. Tắt 1 kênh: kênh kia vẫn đăng.

**Không làm:** sửa code của Ngân; thử token trên Page thật của studio.
**Xong khi:** đủ "Đạt khi" của G0.5; đổi trạng thái G0.5 trong GIC_04; báo luồng Quản lý tiến độ công việc (mã G0.5, ID bài từng kênh).
**Test QA:** bộ G0.5 ở `GIC_07` (TC-PUB-01 đến TC-PUB-05).

### D04 phần còn lại: ảnh cho kịch bản B (~15 phút, ước)

**Bối cảnh:** bạn đã cho phép dùng ảnh học sinh cho demo nội bộ (ảnh đã chọn không lộ mặt). Ngân vẫn soát D04, D18 ngày 01/12.

**Làm:**
1. Tự chép 7 ảnh NST và poster vào `G:\My Drive\PostPilot\05_Noi_dung\_CHO_SOAT`. Không đưa thư mục gốc có tên thật của studio. Không tiện thì gửi riêng 1-1 cho Ngân. (Việc chép có thể giao Antigravity CLI.)
2. Kiểm thư mục Drive "PostPilot" chỉ chia sẻ riêng 3 người (Long, Thùy, Ngân); không bật "ai có link cũng xem".
3. Nhắn Ngân "ảnh đã ở `_CHO_SOAT`".

**Không làm:** đưa ảnh vào repo; chia sẻ thư mục ra ngoài 3 người.
**Xong khi:** ảnh nằm trong `_CHO_SOAT`; thư mục chỉ 3 người xem được; Ngân đã nhận tin.
**Test QA:** TC-ANON-02 (Ngân soát).

## 8. Việc sắp tới (chưa làm trong giấy này)

- **C18 (từ 02/12):** đăng 2 đến 4 bài thật lên trang test để dashboard có số. Mỗi bài phải qua duyệt trên app. Xong khi có ≥ 2 bài có số liệu trước 05/12.
- **B08 Executive Brief (03/12):** điền số thật vào khung `brief/EXECUTIVE_BRIEF_KHUNG.md`. Nhắc đủ nhóm người dùng mở rộng (D39): chủ doanh nghiệp, team marketing của thương hiệu khác, cá nhân.
- **D07 deck (05/12):** 10 đến 12 slide theo `GIC_01` §14. Nhắc đủ nhóm người dùng mở rộng như B08. Mỗi tiêu chí chấm của đề có ít nhất một slide.
- **D06 (04/12):** chạy buổi thử theo file chuẩn bị ở việc 5.
- **Nếu Thùy hoặc Ngân không kịp G2:** tối 01/12 họ báo bạn. Bạn quyết cắt theo GIC_04 mục 6; C09b là ứng viên cắt đầu tiên.

---

## Báo cáo

1. **Xong việc nào thì báo ngay** luồng **Quản lý tiến độ công việc** (GIC_09 mục 5.7): mã việc (B06, B07, B11, B01, D06, B09, G0.5, số PR), kết quả, file, điều bạn đã duyệt hoặc chốt. Không chờ cuối ngày. Riêng B06: gửi kèm giờ commit hoặc ảnh chụp dấu thời gian.
2. Thùy, Ngân không vào được các luồng Claude. Khi họ báo bạn xong một việc, bạn chuyển ngay sang luồng Quản lý tiến độ công việc theo cùng mẫu (mã việc, kết quả, file, điều đã duyệt).
3. Cuối ngày, thêm một mục vào cuối `docs/lap-trinh/BAO_CAO_LONG.md` theo `docs/lap-trinh/GIAO_THUC.md` mục 3: việc nào xong, bằng chứng (ID bài, số PR, giờ commit B06), việc nào kẹt. Push trước 21:00 (báo cáo 30/11 đã lên lúc 18:19; việc làm sau 18:19 ghi thành mục bổ sung).
4. Gửi file MD báo cáo của bạn, kèm file báo cáo Thùy, Ngân gửi trong ngày, vào luồng **Cập nhật thông tin đội**. Kéo `main`, báo luồng Lập trình "đã kéo bản mới".
5. Không dán token, khóa vào báo cáo hay tin nhắn.
