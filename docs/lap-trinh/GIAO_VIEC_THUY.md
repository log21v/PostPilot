# Giấy giao việc: Thùy (30/11 chiều tối và 01/12)

> **Lần đầu: làm theo `01_Giao_viec/HUONG_DAN_CAI_MAY` (trong repo: `docs/lap-trinh/HUONG_DAN_CAI_MAY.md`) trước khi làm việc nào ở dưới.**

**Phiên bản:** 1.8 · 30/11/2026 13:20 (giờ VN) · **Áp dụng:** 30/11 chiều tối và 01/12 · **Người giao:** Long
Người soạn: luồng Giao việc (Claude) · Quản lý rà: chờ
**Căn cứ:** giấy 1.7 (30/11 00:45); báo cáo Thùy 30/11 (T8, T8 bổ sung, T9, T9 bổ sung, T6, T7); `main` mới nhất `10074fa` (đã gộp PR #11 đến #14); `GIC_01` bản Drive: D35, D36, D37 (Long đồng ý cả 5 đề xuất Q-AG-9 đến 13, 30/11 13:18).
**Bạn giữ thư mục:** `lib/pipeline/`, `lib/knowledge/`, `lib/checks/`, `lib/sources/`, `lib/metrics/`, `lib/export/`, màn `tao-noi-dung/` (trừ dòng `maxDuration` trong `page.tsx`, Long đặt), `so-lieu/`, các script `scripts/thu-extract-facts.ts`, `scripts/chay-smart-plus.ts` và script mới của T14.
**Không được đụng:** `supabase/migrations/`, `lib/supabase/`, `lib/auth/`, `lib/media/`, `lib/image/`, `lib/approval/`, `lib/publish/` (chỉ khi Ngân nhờ ở T2), `lib/scheduler/`, `app/api/cron/`, màn `duyet/`, `lich/`, `kho-media/`, `cai-dat/` (của Ngân). Dùng chung `lib/types/`, `components/ui/`, `lib/env.ts`: sửa phải báo Ngân và Long trước.
Luật gốc: `.agent/rules/postpilot.md` · Bảng việc: `docs/GIC_04_TIEN_DO.md` · Test: `docs/qa-qc/GIC_07_TEST_CASES.md`

**Tối nay 30/11 cả đội ưu tiên cổng G0.5 (phần của Ngân và Long).** Ngân nhờ hỗ trợ C15 (T2) thì làm T2 trước mọi việc khác.

## Đổi gì (1.7 → 1.8)

- **Đã xong, bỏ khỏi giấy:** T8, T9 (kể cả T9 bổ sung), phần không cần DB của T6 (C11) và T7 (C12). PR #11 đến #14 đã gộp, `main` ở `10074fa`. Còn giữ: dòng kiểm T8 trên Vercel (gộp vào T15).
- **D37 (Long đồng ý cả 5 câu hỏi của bạn, 30/11 13:18):**
  - Q-AG-9: máy tự ngắt sau 45 giây (lỗi hủy, không mã) tính như 504, thử lại 1 lần, dùng chung lượt 504 → **T10**.
  - Q-AG-10: sửa chỉ dẫn bước 2 (truyền sản phẩm chính) để S2 ra `other_product`, chạy lại 1 lần (~0,004 USD) → **T11**.
  - Q-AG-11: bước 3 viết bài dùng `LOW`, chạy thật 2 lần (Smart+ và brief Nắng Sân Trường Studio, ~0,04 USD) → **T12**.
  - Q-AG-12: nối bước 3 + bước 4 vào màn Tạo nội dung ngay (hiện bản nháp + cờ); màn Duyệt C13 của Ngân làm riêng → **T13**.
  - Q-AG-13: đo tỷ lệ bắt thật của bước 4, 3 lần gọi (~0,06 USD), cho thêm 1 script chạy tay → **T14**.
  - Tổng chi phí thử < 0,15 USD (D37).
- **T15 mới:** thử trên Vercel sau khi Long deploy.
- **`maxDuration`:** Long đặt `export const maxDuration = 300` ở `app/(app)/[workspace]/tao-noi-dung/page.tsx` (giấy Long 1.5). Bạn không sửa dòng này.
- **Phần cần Membership** (D33: khóa các Server Function gọi Gemini) chờ Ngân gộp C05 tối nay.
- **C09b phần Gemini trả vùng ảnh (D35, D36):** làm sau G0.5, ứng viên cắt đầu tiên. Thử ở máy bằng key Free thì **không** dùng ảnh học sinh thật.
- TB giữ từ 1.7 (B06 ngày 01/12, chấm M1 độc lập).

**Đã xong (không làm lại):** C03, TC-1, TC-2 (giấy 1.5); T0, T1, T3, T4, T5 phần không cần DB (giấy 1.6, PR #7 đến #10); T8 (PR #11, 132 test), T9 và T9 bổ sung (PR #12: A2 đạt ở `LOW`, bước 2 đúng 4/5 tệp, sai S2; 6 lần gọi, ~0,048 USD), T6 phần không cần DB (PR #13), T7 phần không cần DB (PR #14, 211 test + 2 lỗi đã biết của T9 ghi bằng `it.fails`).

## Tài liệu ở đâu

Bạn chỉ có repo GitHub, Google Sheet và thư mục Drive "PostPilot" (https://drive.google.com/drive/folders/1Rc3rON5ttqtRFCVZg0IuAFnhidmYD_L7). Mọi tài liệu giấy này nhắc đều nằm ở một trong hai nơi này:

| Tài liệu | Trong repo | Thư mục Drive |
|---|---|---|
| GIC_01 hướng dự án: D…, §8 "Pipeline Gemini" | `docs/GIC_01_PROJECT_DIRECTION.md` (bản repo mới tới D29) | `02_Dinh_huong` (có D30 đến D37). Đọc D35, D36, D37 ở bản Drive |
| GIC_02 kịch bản A/B, tiêu chí A1 đến A10 (bảng A3 cho S1 đến S5) | `docs/GIC_02_SCENARIO.md` | `02_Dinh_huong` |
| GIC_04 bảng việc và cổng G0…G6 (C09b) | `docs/GIC_04_TIEN_DO.md` | `02_Dinh_huong` |
| K1 RAG và schema bổ sung | `docs/kien-truc/K1_RAG_VA_LUAT_NOI_DUNG.md` | `03_Ky_thuat` |
| Giải thích RAG (RAG-TEST); luật nội dung Meta (CNT, FIX) | `docs/RAG_GIAI_THICH_VA_RULES.md`, `docs/FIX_RULE_META_CONTENT.md` | `03_Ky_thuat` |
| GIC_11 hệ thống thiết kế, wireframe W1 đến W6 | `docs/thiet-ke/GIC_11_HE_THONG_THIET_KE.md` | `04_Thiet_ke` |
| GIC_10 giọng văn, brief, bài mẫu kịch bản B | không có trong repo | `05_Noi_dung` |
| B05 giọng văn và bài mẫu Nắng Sân Trường Studio | `docs/noi-dung/B05_BO_SUNG_GIONG_VAN_VA_BAI_MAU.md` | `05_Noi_dung` |
| B04 bộ đánh giá M1 (cho TB) | không có trong repo | `05_Noi_dung/B04_BO_DANH_GIA_M1` |
| GIC_07 test case (TC-GEN, TC-CHK, TC-SEG, mục 2.11) | `docs/qa-qc/GIC_07_TEST_CASES.md` | `06_Kiem_thu` |
| Giấy giao việc, giao thức báo cáo, hướng dẫn cài máy | `docs/lap-trinh/` | `01_Giao_viec` |

## Cách làm việc (đọc một lần)

1. Làm trong bản clone repo PostPilot. Mỗi việc một nhánh `feat/[id]-[ten-ngan]`, mở Pull Request, không đẩy thẳng `main`. Trước mỗi việc: `git checkout main`, `git pull`.
2. Giao Antigravity bằng `/giao-viec`, dán nguyên mục việc trong file này, ghi "theo GIAO_VIEC_THUY.md phiên bản 1.8".
3. Duyệt Implementation Plan của agent trước khi cho code. Code xong: `npm run check` và `npm run build` phải xanh, tự kiểm dòng "Xong khi".
4. Cuối mỗi việc (xong, kẹt hay làm một phần): agent thêm một mục vào cuối `docs/lap-trinh/BAO_CAO_THUY.md` theo mẫu `docs/lap-trinh/GIAO_THUC.md` mục 3 (gọi `/bao-cao`). Chỉ ghi vào file của mình.
5. Đẩy nhánh trước 21:00, trừ việc ghi "đẩy ngay". Mở PR xong nhắn Long số PR.
6. Gặp chỗ không chắc (đổi `lib/types/`, schema, biến môi trường; đụng thư mục của người khác; tài liệu mâu thuẫn; cần thư viện mới): dừng, ghi câu hỏi Q-AG vào báo cáo, nhắn Long. Không đoán.
7. Không dán khóa, token, mật khẩu vào file, chat với agent hay báo cáo. Test không gọi Gemini thật. Lần gọi thật chỉ trong script chạy tay, đúng số lần D37 cho.
8. Dữ liệu demo chỉ là nguồn công khai hoặc hư cấu. Không ghi tên hay logo thật của studio kịch bản B vào code, prompt, test, fixture (D18); chỉ dùng "Nắng Sân Trường Studio".

## Bàn giao

| Bàn giao | Từ → đến | Lúc nào | Bạn làm gì trong lúc chờ |
|---|---|---|---|
| PR C04 (`lib/types/db.ts` có cột mới của migration 0004, `lib/auth/membership.ts`) | Ngân → Long gộp → Thùy | Tối 30/11 | Làm T10 đến T14 (không cần DB) |
| PR C05 (đăng nhập, `requireMembership` dùng được) | Ngân → Thùy | Tối 30/11 | Như trên |
| `maxDuration = 300` ở `tao-noi-dung/page.tsx` | Long | 30/11 | Không chờ; T15 kiểm sau deploy |
| PR của T10 đến T14 | Thùy → Long | Khi xanh | Làm việc kế |
| Kiểu cờ `CheckFlag` (đã có `detected_by`, 4 `category` mới) | Thùy → Ngân | Đã trên `main` | Ngân khớp bảng `checks` ở migration 0004 |
| Hàm kiểm ảnh theo quy cách IG (C09/C15) | Ngân → Thùy | 02/12 | C12 nhận cờ ảnh qua `imageFlags` |

## Việc theo thứ tự

| Thứ tự | ID | Hạn | Cần xong trước |
|---|---|---|---|
| (ưu tiên) | T2 hỗ trợ Ngân C15 lõi | Tối 30/11, khi Ngân nhờ | không |
| 1 | T10 lỗi hủy sau 45 giây tính như 504 (D37 ý 9) | 30/11 | không |
| 2 | T11 sửa chỉ dẫn bước 2, chạy lại 1 lần (D37 ý 10) | 30/11 | không |
| 3 | T12 bước 3 ở `LOW`, chạy thật 2 lần (D37 ý 11) | 30/11 hoặc 01/12 | không |
| 4 | T13 nối bước 3 + 4 vào màn Tạo nội dung (D37 ý 12) | 01/12 | T12 nên xong trước để có số đo |
| 5 | T14 script đo tỷ lệ bắt bước 4, 3 lần gọi (D37 ý 13) | 01/12 | không |
| 6 | T15 thử trên Vercel sau deploy | Sau mỗi lần Long deploy | Long gộp PR và deploy |
| 7 | TB B06 chấm M1 độc lập | 01/12 | không |
| Chờ | Phần cần DB và Membership (D33, T3, T4, T5, T6, T7) | Khi Ngân gộp C04, C05 | Ngân |
| Sau G0.5 | C09b phần Gemini trả vùng ảnh | 01/12 | A6 bản thường chạy được |

## Nếu không kịp G2

Tối 01/12, trước 21:00: thấy không kịp T13 hoặc phần DB trước 02/12 thì báo Long ngay. Long dùng phương án cắt ở GIC_04 mục 6 (C09b là ứng viên cắt đầu tiên). Bạn không tự cắt.

---

### Việc T2: hỗ trợ Ngân ở C15 lõi (tối 30/11, giữ từ 1.7)

**Bối cảnh:** cổng G0.5 tối nay: đăng thật 1 bài lên Page Facebook gic2026 và Instagram @busibuggers. Ngân giữ phần code đăng bài.
**Làm:** hỗ trợ theo cách Ngân nhờ (rà PR, viết test mock HTTP). Sửa file trong `lib/publish/` thì ghi rõ trong báo cáo và để Ngân duyệt PR.
**Không làm:** đăng thật (Long và Ngân làm); đụng token Meta.
**Xong khi:** Ngân xác nhận phần bạn hỗ trợ đã gộp hoặc không còn cần.
**Test QA phải qua:** theo phần Ngân nhờ (TC-PUB-01 đến TC-PUB-05 là của Ngân).

### Việc T10: lỗi hủy sau 45 giây tính như 504 (D37 ý 9)

**Bối cảnh:** T8 thấy khi bộ đếm phía máy ngắt sau 45 giây, SDK `@google/genai` ném lỗi hủy (`AbortError`) không có `status`, nên hiện không thử lại. D37: tính lỗi này như 504, thử lại 1 lần, dùng chung lượt 504.

**Làm:**
1. Trong `lib/pipeline/gemini.ts`, `generateWithRetry()`: lỗi hủy do hết thời gian chờ được xếp chung nhóm với 504. Tổng số lần bị 504 hoặc lỗi hủy là 2 lần gọi (`MAX_504_ATTEMPTS`), không cộng riêng.
2. Chỉ tính lỗi hủy do hết giờ. Lỗi hủy vì lý do khác (nếu phân biệt được) giữ như cũ. Không phân biệt được thì ghi rõ trong báo cáo.
3. Test mock: lỗi hủy rồi thành công → 2 lần gọi; lỗi hủy rồi 504 → dừng sau 2 lần gọi, màn hình báo "phản hồi quá lâu" và vẫn cho soạn tay (E10); 503 liên tục vẫn dừng sau 4 lần.
4. Ghi trong báo cáo thời gian xấu nhất mới của nhóm 504/lỗi hủy (khoảng 2 × 45 giây).

**Không làm:** đổi số lần thử lại của 429/503; đổi `REQUEST_TIMEOUT_MS`.
**Xong khi:** test trên xanh; `npm run check`, `npm run build` xanh.
**Test QA phải qua:** TC-FACT-08, TC-PUB-08 (phần "vẫn soạn tay").

### Việc T11: sửa chỉ dẫn bước 2, chạy lại 1 lần (D37 ý 10)

**Bối cảnh:** T9 bổ sung: S2 ra "Áp dụng" thay vì "Áp dụng sản phẩm khác" (GMV Max), vì bước 2 không biết sản phẩm chính của bài là Smart+. S1 nhắc Catalog Ads nhưng không ghi "Suy luận" (TC-SEG-03).

**Làm:**
1. Trong `lib/pipeline/assessSegments.ts`: truyền tiêu đề nguồn / sản phẩm chính vào prompt; định nghĩa rõ `other_product` = tệp chỉ hợp với sản phẩm khác sản phẩm chính; nhắc ghi "Suy luận:" khi gợi ý sản phẩm mà nguồn không gắn với tệp đó.
2. Chạy bước 2 thật **1 lần** ở `LOW` trên fixture `step1.json` (`scripts/chay-smart-plus.ts --buoc2`), lưu fixture `step2.json` mới.
3. So bảng A3: S2 phải ra `other_product`, S1 có "Suy luận:". Đạt thì đổi 2 test `it.fails` thành test thường.
4. Ghi số đo (thời gian, token, chi phí ước) vào báo cáo.

**Không làm:** chạy quá 1 lần (cần thêm thì hỏi Long).
**Xong khi:** fixture mới; S2 đúng hoặc báo cáo ghi rõ còn sai gì; `npm run check` xanh.
**Test QA phải qua:** TC-SEG-01, TC-SEG-03.

### Việc T12: bước 3 ở `LOW`, chạy thật 2 lần (D37 ý 11)

**Bối cảnh:** T6 xong phần code bước 3 nhưng chưa gọi Gemini thật. D31 chỉ chốt bước 1, 2; D37 chốt bước 3 cũng dùng `LOW`.

**Làm:**
1. Thêm hằng số mức suy nghĩ bước 3 = `ThinkingLevel.LOW` trong `lib/pipeline/thinking.ts`, chú thích "D37".
2. Chạy thật **2 lần** bằng script chạy tay: (1) Smart+ chế độ Cập nhật trên fixture bước 1, 2; (2) brief Nắng Sân Trường Studio chế độ Chiến dịch (brief và bài mẫu theo `GIC_10` và B05, dùng bản đã ẩn danh).
3. Kiểm: A4 (4 email S1 đến S4, 4 tin nhắn, S5 không có bản), `fact_ids_used`, `[Tên khách]`, nguồn + ngày, `evidence[]`; B2 (giọng Nắng Sân Trường Studio khác Ecomdy, giống bài mẫu).
4. Lưu fixture đầu ra; ghi bảng số đo (thời gian, token vào/ra/suy nghĩ, chi phí ước) vào báo cáo.

**Không làm:** chạy quá 2 lần; ghi tên studio thật vào brief, prompt, fixture.
**Xong khi:** 2 fixture bước 3; báo cáo có số đo và kết quả kiểm A4, B2.
**Test QA phải qua:** TC-GEN-01 đến TC-GEN-04; TC-GEN-05 (test tay) ghi nhận xét.

### Việc T13: nối bước 3 + bước 4 vào màn Tạo nội dung (D37 ý 12)

**Bối cảnh:** nút "Đúng rồi, viết bài" ở màn Tạo nội dung hiện vẫn là mẫu. D37: nối ngay, hiện bản nháp + cờ. Màn Duyệt (C13) là của Ngân, làm riêng.

**Làm:**
1. Trong `app/(app)/[workspace]/tao-noi-dung/actions.ts`: thêm Server Function cho bước 3 (`generateVariants`) và bước 4 (`reviewDrafts`). **Mỗi bước là một Server Function riêng**, màn hình gọi lần lượt. Lý do: mỗi bước có thể chờ tới ~189 giây khi 429/503 liên tục (T8 bổ sung); gộp 2 bước vào 1 lần gọi có thể quá giới hạn 300 giây của trang.
2. Màn hình: hiện bản nháp theo ma trận tệp × kênh; dưới mỗi bản hiện cờ (mức, bằng chứng, giải thích, gợi ý). Còn cờ Chặn thì ghi rõ "chưa gửi duyệt được".
3. Lỗi Gemini: thông báo + "Thử lại" + "Tự soạn tay" (E10), giữ nội dung đã nhập.
4. Chưa có C05 thì các action mới làm như 3 action hiện có (D33: bật trên Vercel cho 3 thành viên). Ghi trong chú thích đầu file: thêm kiểm đăng nhập + `requireMembership` khi C05 gộp.
5. Test mock cho 2 action mới (không gọi Gemini thật).

**Không làm:** lưu `Variant`, `Check` vào DB (chờ C04); nút gửi duyệt, màn Duyệt (Ngân); sửa dòng `maxDuration` trong `page.tsx`.
**Xong khi:** chạy `npm run dev`, từ Smart+ đi tới bản nháp + cờ trên màn hình; `npm run check`, `npm run build` xanh.
**Test QA phải qua:** TC-GEN-01, TC-CHK-01 (hiển thị đúng cờ), TC-PUB-08.

### Việc T14: script đo tỷ lệ bắt thật của bước 4 (D37 ý 13)

**Bối cảnh:** T7 xong code bước 4 với Gemini giả lập. GIC_07 mục 2.11 cần đo tỷ lệ bắt thật: F-B2-04, 05, 07b, 08, 09, 10 và A5 dòng 1, 3; chạy 3 lần.

**Làm:**
1. Thêm 1 script chạy tay `scripts/do-ty-le-bat-buoc4.ts` (không nằm trong `npm test`). Script gọi `reviewDrafts()` trên fixture `a5_smart_plus.ts` và `b2_nst.ts`, **3 lần**, tắt cache.
2. In và ghi vào báo cáo: mỗi lỗi mẫu bị bắt mấy lần trên 3; số cờ Chặn thừa; thời gian, token, chi phí ước mỗi lần; mức suy nghĩ đã dùng.
3. Không lưu khóa, không in biến môi trường.

**Không làm:** chạy quá 3 lần; đưa script vào `npm run check`.
**Xong khi:** báo cáo có bảng tỷ lệ bắt 3 lần cho từng lỗi mẫu.
**Test QA phải qua:** TC-CHK-01, TC-CHK-02, TC-CHK-10 (phần Gemini thật).

### Việc T15: thử trên Vercel sau deploy

**Bối cảnh:** dòng kiểm Vercel của T8 còn treo. Long gộp PR, đặt `maxDuration = 300` rồi deploy.

**Làm:** sau mỗi lần Long báo đã deploy: mở link Vercel, chạy bước 1 trên đoạn văn hư cấu ngắn; khi T13 đã lên `main` thì chạy tới bước 4. Ghi kết quả (chạy được, lỗi gì, mất bao lâu) vào báo cáo, không kèm khóa.
**Không làm:** chia sẻ link Vercel ra ngoài 3 thành viên trước C05 (D33).
**Xong khi:** báo cáo có dòng kiểm Vercel cho T8 và T13.
**Test QA phải qua:** TC-FACT-08 (trên bản deploy).

### Việc TB: B06 chấm M1 độc lập (01/12, giữ từ 1.7)

**Bối cảnh:** bộ đo M1 bản nhỏ (3 thông báo TikTok × 5 tệp = 15 ô) cho cổng G4. File: `05_Noi_dung/B04_BO_DANH_GIA_M1` trên Drive. Gán đáp án phải xong trước khi chạy công cụ (C19).

**Làm:**
1. Trước 01/12 (~15 phút): đọc và duyệt luật chấm ở **mục 2**. Chỗ nào chưa rõ thì nhắn Long trước khi chấm.
2. Ngày 01/12 (~20 phút): chép bảng ở **mục 3** ra file riêng của bạn, tự chấm đủ 15 ô **độc lập** (không xem bản của Long). Gửi file cho Long; sau đó hai người so và thống nhất.

**Không làm:** xem bản chấm của Long trước khi nộp bản của mình; chạy công cụ trên bộ này trước khi có bảng thống nhất.
**Xong khi:** có 2 bảng gốc (Thùy, Long) + 1 bảng thống nhất trước khi chạy công cụ. Mỗi file chấm có dấu thời gian (ngày giờ lưu hoặc commit) **trước** lần chạy công cụ đầu tiên (C19).
**Test QA phải qua:** TC-MEAS-01.

### Phần chờ Ngân gộp C04/C05

Khi `lib/types/db.ts` (có cột mới của migration 0004), `lib/auth/membership.ts` và đăng nhập đã lên `main`, làm ngay (mỗi phần một nhánh, ghi báo cáo):
- **D33:** thêm kiểm đăng nhập + `requireMembership` vào `fetchSourceAction()`, `extractFactsAction()`, `assessSegmentsAction()` và 2 action mới của T13. Việc này đứng đầu, vì khóa Gemini trả phí đang mở trên Vercel.
- **T3:** lưu `Source` (có `title`, `publisher`, `published_date`).
- **T4:** lưu `Fact` (có `type`, `qualifiers`); khớp `Fact`, `FactFlag` với `lib/types/db.ts` (Q-AG-5).
- **T5:** lưu trạng thái đã sửa và góp ý chuyên môn kèm người nhập + thời điểm (TC-SEG-04).
- **T6:** truy xuất thật bằng SQL + full-text Postgres (lọc `workspace_id`, `approved`, hiệu lực); lưu `Variant` (có `subject`, `cta`, `fact_ids_used`). Cách viết full-text cho tiếng Việt: cần kiểm tài liệu hiện hành của Postgres/Supabase.
- **T7:** lưu `Check`; khớp `CheckFlag` với bảng `checks` (Q-AG-3).
- Kiểu cần sửa trong `lib/types/` thì báo Ngân trước, không tự sửa.

### C09b phần Gemini trả vùng ảnh (D35, D36), làm SAU G0.5

**Ứng viên cắt đầu tiên nếu thiếu giờ.** Chỉ làm sau khi A6 bản thường (C09 của Ngân) chạy được.

**Bối cảnh:** D35: Gemini đọc ảnh, trả JSON vùng chữ/chủ thể cần giữ; Ngân cắt 4:5 bằng sharp theo vùng đó. Schema JSON vùng ảnh chưa chốt: thống nhất với Ngân trước khi code.

**Làm:**
1. Trong `lib/pipeline/`: 1 lời gọi Gemini nhận ảnh, trả vùng theo schema đã thống nhất, kiểm bằng zod.
2. Test mock (không gọi Gemini thật).
3. **D36:** ảnh Nắng Sân Trường Studio, kể cả ảnh có học sinh, chỉ gửi Gemini bằng **key trả phí trên Vercel**. Thử ở máy bằng key Free thì **không** dùng ảnh học sinh thật; dùng ảnh hư cấu hoặc ảnh không có người.

**Không làm:** OCR kiểm chữ (D26); tạo ảnh từ chữ (lộ trình).
**Xong khi:** theo GIC_04 dòng C09b: đổi tỷ lệ giữ được chữ và chủ thể trên 3 ảnh mẫu; ảnh gốc còn trong kho.
**Test QA phải qua:** TC-IMG-01, TC-IMG-04 (cùng Ngân).

---

## Báo cáo

1. **Xong việc nào thì báo Long ngay**, không chờ cuối ngày (bạn không vào được các luồng Claude). Long chuyển sang luồng **Quản lý tiến độ công việc**: mã việc, kết quả, file, điều đã duyệt.
2. Mỗi việc (xong, kẹt hay làm một phần) có một mục ở cuối `docs/lap-trinh/BAO_CAO_THUY.md` theo `docs/lap-trinh/GIAO_THUC.md` mục 3: nhánh, PR, trạng thái, file đã sửa, `npm run check`/`build`, cách tự kiểm "Xong khi", phần chờ Ngân, câu hỏi Q-AG, số lần gọi Gemini thật và chi phí ước, giờ push cuối.
3. Push nhánh lên GitHub **trước 21:00**, nhắn Long số PR.
4. Gửi Long file MD báo cáo (`BAO_CAO_THUY.md`) qua tin nhắn. Long chỉ biết tiến độ của bạn qua file này, nên ghi đủ, kể cả việc kẹt.
5. Không dán khóa, token vào báo cáo hay tin nhắn.
