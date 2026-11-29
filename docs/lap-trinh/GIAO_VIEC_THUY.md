# Giấy giao việc: Thùy (30/11 và 01/12)

> **Lần đầu: làm theo `01_Giao_viec/HUONG_DAN_CAI_MAY` (trong repo: `docs/lap-trinh/HUONG_DAN_CAI_MAY.md`) trước khi làm việc nào ở dưới.**

**Phiên bản:** 1.6 · 29/11/2026 21:00 (giờ VN) · **Áp dụng:** 30/11 và 01/12 · **Người giao:** Long
Người soạn: luồng Giao việc (Claude) · Quản lý rà: Đạt 29/11
**Căn cứ:** giấy 1.5 (28/11); báo cáo Thùy trên `main` (C03, TC-2, TC-1); `GIC_04` bản 29/11; hàng chờ việc của luồng Giao việc (29/11 19:30).
**Bạn giữ thư mục:** `lib/pipeline/`, `lib/knowledge/`, `lib/checks/`, `lib/sources/`, `lib/metrics/`, `lib/export/`, màn `tao-noi-dung/`, `so-lieu/`, và file mới `scripts/thu-extract-facts.ts` (việc T1).
**Không được đụng:** `supabase/migrations/`, `lib/supabase/`, `lib/auth/`, `lib/media/`, `lib/image/`, `lib/approval/`, `lib/publish/` (chỉ khi Ngân nhờ ở T2), `lib/scheduler/`, `app/api/cron/`, màn `duyet/`, `lich/`, `kho-media/`, `cai-dat/` (của Ngân). Dùng chung `lib/types/`, `components/ui/`, `lib/env.ts`: sửa phải báo Ngân trước.
Luật gốc: `.agent/rules/postpilot.md` · Bảng việc: `docs/GIC_04_TIEN_DO.md` · Test: `docs/qa-qc/GIC_07_TEST_CASES.md`

**Đã xong (không làm lại):** C03 phần còn lại (PR #1), TC-2 (PR #5), TC-1 (PR #6). `npm run check` trên `main` xanh, 63/63 test. Long đã đẩy lần 2 (giao diện khung) và đã sửa `lib/env.ts` (Q-AG-1: `GEMINI_API_KEY` giờ là tùy chọn, chỉ đường gọi Gemini đòi qua `requireGeminiKey()`).

## Đổi gì (1.5 → 1.6)

- Bỏ việc đã xong: T1 cũ (C03), TC-1, TC-2.
- Thêm T0: kiểm link Vercel, ghi 1 dòng xác nhận vào báo cáo C03.
- T1 mới: script chạy tay thử `extractFacts()` với Gemini thật, để chốt Q-AG-4 (mức suy nghĩ).
- Thêm việc pipeline đợt 2 theo thứ tự phụ thuộc: C07, C08 đủ, C10, C11, C12 phần Gemini, hướng tới cổng G2 (02/12). Phần cần DB ghi "chờ Ngân gộp C04".
- Giữ T2 (hỗ trợ Ngân C15, 30/11). Thêm B04a, B06 cùng Long.
- Q-08 đã chốt thành **D27** (28/11): không dùng thư viện UI (shadcn/ui, lucide-react), component tự viết theo token. Giấy 1.5 còn ghi "Q-08 còn mở" là cũ.
- Đã có lần đẩy 2: từ giờ bạn được sửa `page.tsx` trong `tao-noi-dung/` và `so-lieu/`, nối dữ liệu vào chính file của Long.
- Thêm mục "Báo cáo cuối ngày".

## Tài liệu ở đâu

Bạn chỉ có repo GitHub, Google Sheet và thư mục Drive "PostPilot" (https://drive.google.com/drive/folders/1Rc3rON5ttqtRFCVZg0IuAFnhidmYD_L7). Mọi tài liệu giấy này nhắc đều nằm ở một trong hai nơi này:

| Tài liệu | Trong repo | Thư mục Drive |
|---|---|---|
| GIC_01 hướng dự án: quyết định D…, phạm vi, kỹ thuật (§8 "Pipeline Gemini") | `docs/GIC_01_PROJECT_DIRECTION.md` | `02_Dinh_huong`. Bản repo có thể chưa có D26–D28; thiếu thì đọc bản Drive và báo Long |
| GIC_02 kịch bản A/B, nhân vật, tiêu chí A1–A10 | `docs/GIC_02_SCENARIO.md` | `02_Dinh_huong` |
| GIC_04 bảng việc và cổng G0…G6 | `docs/GIC_04_TIEN_DO.md` | `02_Dinh_huong`. Google Sheet là bản xem nhanh; lệch thì GIC_04 đúng, hỏi Long |
| K0 kiến trúc D17, K1 RAG và schema bổ sung | `docs/kien-truc/K0_DE_XUAT_KIEN_TRUC.md`, `docs/kien-truc/K1_RAG_VA_LUAT_NOI_DUNG.md` | `03_Ky_thuat` |
| Giải thích RAG (RAG-TEST-01…12); luật nội dung Meta (CNT, FIX) | `docs/RAG_GIAI_THICH_VA_RULES.md`, `docs/FIX_RULE_META_CONTENT.md` | `03_Ky_thuat` |
| GIC_11 hệ thống thiết kế, wireframe W1–W6 | `docs/thiet-ke/GIC_11_HE_THONG_THIET_KE.md` | `04_Thiet_ke` |
| GIC_10 giọng văn, brief, bài mẫu kịch bản B (cần cho C11, C12) | không có trong repo | `05_Noi_dung` |
| GIC_07 test case (TC-SRC, TC-FACT, TC-SEG, TC-GEN, TC-CHK) | `docs/qa-qc/GIC_07_TEST_CASES.md` | `06_Kiem_thu` |
| Giấy giao việc, giao thức, báo cáo | `docs/lap-trinh/` | `01_Giao_viec` |

## Cách làm việc (đọc một lần)

1. Làm trên máy của bạn, trong bản clone repo PostPilot. Mỗi việc một nhánh `feat/[id]-[ten-ngan]`, mở Pull Request, không đẩy thẳng `main`. Trước mỗi việc: `git checkout main`, `git pull`.
2. Khi giao Antigravity, dùng `/giao-viec`, dán nguyên mục việc trong file này, ghi "theo GIAO_VIEC_THUY.md phiên bản 1.6".
3. Duyệt Implementation Plan của agent trước khi cho code. Code xong: `npm run check` và `npm run build` phải xanh, tự kiểm dòng "Xong khi".
4. Cuối mỗi việc (xong, kẹt hay làm một phần): agent thêm một mục vào cuối `docs/lap-trinh/BAO_CAO_THUY.md` theo mẫu `docs/lap-trinh/GIAO_THUC.md` mục 3 (gọi `/bao-cao`). Chỉ ghi vào file của mình.
5. Đẩy nhánh lên GitHub cuối ngày, trước 21:00, trừ việc có ghi "đẩy ngay". Mở PR xong thì nhắn Long số PR để Long gộp.
6. Gặp chỗ không chắc (đổi `lib/types/`, schema, biến môi trường; đụng thư mục của người khác; tài liệu mâu thuẫn; cần thư viện mới): dừng, ghi câu hỏi Q-AG vào báo cáo, nhắn Long. Không đoán.
7. Không dán khóa, token, mật khẩu vào file, chat với agent hay báo cáo. Test không gọi Gemini thật.
8. Dữ liệu demo chỉ là nguồn công khai hoặc hư cấu. Không ghi tên hay logo thật của studio kịch bản B vào code, prompt, test, fixture (D18); chỉ dùng tên "Nắng Sân Trường Studio".

## Bàn giao (đợt 2)

GitHub là bản gốc của code. Mỗi bàn giao là một PR đã gộp vào `main`; người nhận kéo `main` rồi mới làm phần phụ thuộc.

| Bàn giao | Từ → đến | Lúc nào | Bạn làm gì trong lúc chờ |
|---|---|---|---|
| `lib/types/db.ts` + `lib/auth/membership.ts` (C04 bước 8, 9) | Ngân → Thùy | Chưa gộp (29/11 tối) | Làm phần không cần DB trước. Kiểu tạm đặt trong `lib/pipeline/`, `lib/sources/`, `lib/checks/`; không sửa `lib/types/` |
| C13 lõi (Duyệt + `lib/approval/`) | Ngân → Thùy | 30/11 | Viết sẵn test mock HTTP cho C15 theo N4 nếu Ngân nhờ (T2) |
| Kết quả T1 (mức suy nghĩ, thời gian, số token) | Thùy → Long | 30/11 | Long chốt Q-AG-4 |
| Kiểu cờ `CheckFlag` và hàm kiểm (C12) | Thùy → Ngân | 02/12 | Ngân dùng ở Bảng duyệt (C13 đủ) để chặn gửi duyệt khi còn cờ Chặn |
| Hàm kiểm ảnh theo quy cách IG (C09/C15) | Ngân → Thùy | 02/12 | C12 chỉ gọi hàm của Ngân, không tự viết lại |

## Việc theo thứ tự

| Thứ tự | ID | Hạn | Ước giờ (ước) | Cần xong trước |
|---|---|---|---|---|
| T0 | Xác nhận link Vercel (C03) | 30/11 sáng | 5 phút | Long đã gửi link |
| T1 | Script thử `extractFacts()` với Gemini thật (Q-AG-4) | 30/11 | ~1 giờ | Có khóa Gemini trong `.env.local` |
| T2 | Hỗ trợ Ngân ở C15 lõi | 30/11 | ~1–2 giờ, theo Ngân nhờ | Ngân xong C13 lõi |
| T3 | C07 nhập nguồn | 01/12 | ~3 giờ | không (phần lưu DB chờ Ngân gộp C04) |
| T4 | C08 đủ | 01/12 | ~2 giờ | T1, T3 |
| T5 | C10 phân tệp | 02/12 | ~3 giờ | T4 |
| T6 | C11 sinh phiên bản + truy xuất | 02/12 | ~6 giờ (gồm +4 giờ của K1) | T5; phần truy xuất chờ Ngân (C04, C06) |
| T7 | C12 phần Gemini | 02/12 | ~3 giờ | T6 |
| TB | B04a, B06 cùng Long | B04a quá hạn 29/11; B06 01/12 | ~40 phút | Long chọn xong B04n |

**Cảnh báo giờ:** GIC_04 tính mỗi bạn ~5 giờ/ngày. T3–T7 cộng lại (ước ~17 giờ) vượt 30/11–02/12. Tối 01/12 nếu chưa xong T3 và T4, báo Long ngay để dùng phương án cắt ở GIC_04 mục 6 (cắt trước: ưu tiên bài mẫu điểm cao trong C11; sau đó: link → chỉ dán văn bản). Bạn không tự cắt.

---

### Việc T0: xác nhận link Vercel cho C03 (5 phút, sáng 30/11)

**Bối cảnh:** báo cáo C03 của bạn còn ghi "chờ link deploy Vercel của Long". Long đã làm L1c và đã sửa biến môi trường (Q-AG-1), nên cần một dòng xác nhận để đóng C03.

**Làm:**
1. Mở link app trên Vercel Long đã gửi. Kiểm trang `/dang-nhap` mở được.
2. Thêm một mục ngắn vào cuối `docs/lap-trinh/BAO_CAO_THUY.md` (không sửa mục cũ), ví dụ: "C03 bổ sung 30/11 [giờ]: link Vercel mở được, trang /dang-nhap hiện đúng." Nếu không mở được, ghi thông báo lỗi trên trang (không kèm khóa) và nhắn Long.
3. Đưa dòng này vào cùng PR của T1, không cần PR riêng.

**Không làm:** sửa cài đặt Vercel (việc của Long).
**Xong khi:** báo cáo có dòng xác nhận C03 kèm giờ kiểm.

### Việc T1: script thử `extractFacts()` với Gemini thật (~1 giờ, 30/11)

**Bối cảnh:** TC-1 đã có `extractFacts()` nhưng chưa chạy với Gemini thật. Câu hỏi Q-AG-4 của bạn còn mở: chưa biết `gemini-3.8-flash` nên chạy bước trích dữ kiện ở mức suy nghĩ nào. Kết quả việc này giúp Long chốt Q-AG-4 và cho số token thật cho B09 (chi phí mỗi bài phải tính cả token suy nghĩ, không dùng số ước).

**Khóa Gemini:** ưu tiên dùng khóa miễn phí của chính bạn (tạo ở Google AI Studio bằng tài khoản Google của bạn). Chỉ khi thật cần (ví dụ khóa miễn phí bị giới hạn lượt gọi) thì nhắn Long để Long gửi khóa qua tin nhắn riêng một-một (Zalo/Messenger, không nhóm, không Drive, không GitHub). Lưu vào `.env.local` (`GEMINI_API_KEY=...`) xong thì xóa tin. Khóa của Long là gói trả phí (Tier 1): mỗi lần gọi tính tiền, nên chạy ít lần (khoảng 4–6 lần là đủ).

**Làm:**
1. Trong `lib/pipeline/extractFacts.ts`: thêm tùy chọn `thinkingLevel` vào `options` của `extractFacts()` và chuyển xuống `callGeminiJson()` (hàm này đã nhận `thinkingLevel`). Thêm 1 test mock kiểm tùy chọn được chuyển đúng.
2. Tạo `scripts/thu-extract-facts.ts`, chạy tay, **không** đưa vào `npm test` (không đặt tên `.test.ts`). Script:
   - dùng 1 đoạn nguồn mẫu **hư cấu** ngắn (khoảng 150–250 chữ, tiếng Anh hoặc tiếng Việt, có ít nhất 1 số liệu kèm điều kiện và 1 ngày công bố), viết thẳng trong script; không dùng dữ liệu khách, không tên studio thật;
   - tắt cache (`{ cache: false }` ở tham số `deps`) để đo thời gian thật;
   - gọi `extractFacts()` 2 lần: mức mặc định (không truyền `thinkingLevel`) và `LOW`;
   - in mỗi lần: số dữ kiện, danh sách ID, các cờ `quote_not_in_source` (và cờ khác nếu có), thời gian gọi (ms); nếu lấy được số token (SDK có `usageMetadata`, trong đó có `thoughtsTokenCount`) thì in thêm token vào, ra, suy nghĩ. Lấy số token cần đổi `gemini.ts`: chỉ làm nếu đổi nhỏ và có test; không thì ghi "chưa lấy được";
   - **không in khóa**, không in biến môi trường.
3. Cách chạy: file `lib/env.ts` và `lib/pipeline/*` có `import "server-only"` và dùng đường dẫn `@/`, nên chạy thẳng bằng Node sẽ lỗi. Cách đề xuất (cần kiểm tài liệu hiện hành của Node và tsx): `npx tsx --conditions=react-server --env-file=.env.local scripts/thu-extract-facts.ts`. Không thêm gói nào vào `package.json`. Chạy không được thì dừng, ghi Q-AG kèm thông báo lỗi.
4. Ghi kết quả vào báo cáo: bảng 2 dòng (mặc định, LOW) với số dữ kiện, ID, số cờ, thời gian, token; và **đề xuất** mức suy nghĩ cho bước 1 kèm lý do. Long chốt, bạn không tự đặt mặc định trong code.

**Không làm:** gọi Gemini trong test; chạy trên nguồn Smart+ thật nhiều lần; ghi đầu ra Gemini vào repo.
**Xong khi:** script chạy được trên máy bạn; báo cáo có bảng so sánh 2 mức và đề xuất cho Q-AG-4; `npm run check` và `npm run build` xanh; `git diff` không có khóa, không có `.env.local`.
**Test QA phải qua:** TC-FACT-09 (một phần: có số token thật nếu lấy được).

### Việc T2: hỗ trợ Ngân ở C15 lõi (30/11, giữ nguyên từ 1.5)

**Bối cảnh:** cổng G0.5 (tối 30/11): đăng thật 1 bài lên Page Facebook gic2026 và Instagram @busibuggers. Ngân giữ phần code đăng bài; bạn hỗ trợ để kịp hạn.

**Làm:** Ngân giữ `lib/publish/`. Bạn hỗ trợ theo cách Ngân nhờ (rà PR, viết test mock HTTP). Nếu bạn sửa file trong `lib/publish/`, ghi rõ trong báo cáo và để Ngân duyệt PR.
**Không làm:** đăng thật (Long và Ngân làm); đụng token Meta.
**Xong khi:** Ngân xác nhận phần bạn hỗ trợ đã gộp hoặc không còn cần.

### Việc T3: C07 nhập nguồn (hạn 01/12)

**Bối cảnh:** bước A1 của kịch bản A (GIC_02 mục 5). Mai dán link TikTok Newsroom về Smart+ (công bố 07/10/2024, link ở GIC_02 mục 5); hệ thống lấy nội dung chính, bỏ menu/footer, lưu `Source` gồm tiêu đề, nhà phát hành, ngày, URL. Link hỏng thì không chặn luồng: hiện ô dán văn bản. Màn `tao-noi-dung/` đã có bản tĩnh của Long (`page.tsx` và `_components/CreateContentFlow.tsx`): bạn nối dữ liệu vào chính file đó, không dựng lại giao diện.

**Làm (phần không cần DB, làm trước):**
1. `lib/sources/`: hàm lấy nội dung từ link ở server (bỏ menu, footer, script), trả `{ title, publisher, published_date, url, text }`. Không tìm được ngày thì trả ngày rỗng kèm cảnh báo.
2. Hàm làm sạch văn bản nguồn: bỏ ký hiệu chú thích dạng `(2)`, `[1]`, số mũ ¹ ² trước khi trích (TC-SRC-04); không xóa số liệu thật.
3. Cần thư viện đọc HTML: thử bằng code có sẵn trước. Cần thêm thư viện thì dừng, ghi Q-AG, hỏi Long (luật: không thêm thư viện khi chưa hỏi).
4. Trên màn `tao-noi-dung/`: ô dán link; lỗi link → báo bằng tiếng Việt và hiện ô dán văn bản (E1); thiếu ngày → cảnh báo và ô nhập ngày tay (E2).
5. Unit test bằng HTML mẫu lưu trong repo (tự viết, không tải trang thật trong test).

**Phần chờ Ngân gộp C04:** lưu `Source` vào DB và kiểm `requireMembership` trước khi lưu. Trong lúc chờ, giữ kết quả trong bộ nhớ của trang.

**Không làm:** chế độ "ý tưởng + ảnh" chọn từ kho media (cần C06a của Ngân, làm khi kho đã gộp); lưu video.
**Xong khi:** **A1**: link Smart+ ra nội dung chính + ngày 07/10/2024; link hỏng → hiện ô dán văn bản (E1); thiếu ngày → cảnh báo, nhập tay (E2); bỏ ký hiệu chú thích dạng `(n)` khỏi văn bản nguồn trước khi trích.
**Test QA phải qua:** TC-SRC-01, TC-SRC-02, TC-SRC-03, TC-SRC-04.

### Việc T4: C08 đủ (hạn 01/12)

**Bối cảnh:** bước A2. Gemini bước 1 trả danh sách dữ kiện, mỗi dữ kiện có trích dẫn gốc. Với Smart+, đáp án mong đợi là ~F1–F9 (bảng A2 trong GIC_02 mục 5); F3 (ROAS 52%) và F8 (GMV 30%) phải giữ đủ điều kiện đi kèm. Nguồn viết "three campaign objectives" nhưng liệt kê bốn loại: phải có cờ. TC-1 đã làm phần gọi Gemini, schema, chuẩn hóa ID, kiểm trích dẫn, thử lại 429/503.

**Làm:**
1. Đặt mức suy nghĩ theo câu Long chốt Q-AG-4 (sau T1).
2. Chạy bước 1 trên văn bản Smart+ đã làm sạch (từ T3), lưu đầu ra làm fixture cố định cho test sau (`lib/pipeline/` hoặc thư mục fixture của bạn), không gọi Gemini trong test.
3. Kiểm F3, F8 có đủ `qualifiers`. Thiếu thì chỉnh prompt, chạy lại (ít lần).
4. Cờ "three vs bốn loại": schema bước 1 ở GIC_01 §8 không có trường cảnh báo. Đề xuất làm ở bước 4 (loại `source_inconsistency`, việc T7). Muốn thêm trường vào schema bước 1 thì ghi Q-AG trước, không tự đổi.
5. Khi Gemini lỗi liên tục: màn hình báo rõ và vẫn cho soạn tay (E10).
6. Ghi log số token mỗi lần gọi (vào, ra, suy nghĩ) nếu T1 đã lấy được (TC-FACT-09, phục vụ B09).

**Phần chờ Ngân gộp C04:** lưu `Fact` vào DB; khớp kiểu `Fact`, `FactFlag` với `lib/types/db.ts` (Q-AG-5).

**Không làm:** sửa `lib/types/`.
**Xong khi:** **A2**: có ~F1–F9; mọi `quote` là chuỗi con của nguồn (code kiểm); F3, F8 giữ đủ `qualifiers`; có cờ "three vs bốn loại"; id dữ kiện được chuẩn hóa dù Gemini trả `fact_1`/`F01`/trùng/thiếu (TC-FACT-07); lỗi 503/429 tự thử lại có giới hạn, lỗi liên tục báo rõ và vẫn cho soạn tay (TC-FACT-08, E10).
**Test QA phải qua:** TC-FACT-01, TC-FACT-02, TC-FACT-03 (cùng T7), TC-FACT-04, TC-FACT-05, TC-FACT-07, TC-FACT-08.

### Việc T5: C10 phân tệp (hạn 02/12)

**Bối cảnh:** bước A3. Gemini bước 2 đánh giá từng tệp khách S1–S5. Đáp án Smart+ (GIC_02 mục 5, bảng A3): S1 Áp dụng (suy luận về Catalog Ads phải ghi rõ là suy luận), S2 Áp dụng sản phẩm khác (GMV Max), S3 Áp dụng, S4 Áp dụng, S5 Chưa rõ kèm câu hỏi mở. Huy (Người góp ý chuyên môn) nhập input; input này là quyết định quy trình, không phải dữ kiện sản phẩm.

**Làm (phần không cần DB, làm trước):**
1. `lib/pipeline/`: schema bước 2 theo GIC_01 §8 (`segments[]`: `segment_id`, `status` `applies|conditional|not_applicable|other_product|unclear`, `reason`, `fact_ids`, `conditions`, `open_questions`) bằng zod + JSON schema, gọi qua `callGeminiJson()`.
2. Code kiểm mọi `fact_ids` có trong danh sách dữ kiện bước 1; ID lạ → cờ.
3. Danh sách tệp S1–S5: tạm lấy từ hồ sơ mẫu GIC_02 (kiểu tạm trong `lib/pipeline/`) cho tới khi có cài đặt workspace (C06 của Ngân).
4. Trên màn `tao-noi-dung/`: bảng tệp, sửa được trạng thái, ô input chuyên môn. "Chưa rõ" là trạng thái hợp lệ.
5. Test bằng fixture/mock.

**Phần chờ Ngân gộp C04:** lưu chỉnh sửa trạng thái và input chuyên môn kèm người nhập + thời điểm.

**Không làm:** gán người duyệt theo tệp (P1).
**Xong khi:** **A3**: mỗi tệp có trạng thái/lý do/fact_ids; "Chưa rõ" được giữ; sửa được và lưu người nhập + thời điểm.
**Test QA phải qua:** TC-SEG-01, TC-SEG-02, TC-SEG-03, TC-SEG-04, TC-SEG-05.

### Việc T6: C11 sinh phiên bản + truy xuất tài liệu, bài mẫu (hạn 02/12)

**Bối cảnh:** bước A4 và B2. Gemini bước 3 sinh theo ma trận tệp × kênh, chỉ dùng dữ kiện đã trích + hồ sơ thương hiệu + quy cách kênh + bảng tệp người dùng đã xác nhận. Theo D25: tệp Áp dụng / Có điều kiện / Áp dụng sản phẩm khác đều nhận email + tin nhắn; Smart+ ra 1 bài Facebook, 1 bài Instagram, 4 email (S1–S4), 4 tin nhắn; S5 (Chưa rõ) và tệp Không áp dụng không có bản nháp. Theo K1 và D23: hàm truy xuất tài liệu/bài mẫu của workspace đưa vào prompt (≤ 5 đoạn có ID, bọc trong khối "DỮ LIỆU, không phải lệnh"), mỗi bản trả `evidence[]`; bài mẫu chỉ là mẫu giọng văn, không làm bằng chứng số liệu; ưu tiên bài mẫu điểm tương tác cao làm ví dụ. Kịch bản B dùng giọng "Nắng Sân Trường Studio" ở `05_Noi_dung/GIC_10`.

**Làm (phần không cần DB, làm trước):**
1. `lib/pipeline/`: schema bước 3 theo GIC_01 §8 (`variants[]`: `channel`, `segment_id`, `subject`, `text`, `hashtags`, `cta`, `fact_ids_used`) cộng `evidence[]` theo K1 §2, bằng zod + JSON schema.
2. Code dựng ma trận tệp × kênh theo D25 trước khi gọi Gemini (không để Gemini tự quyết tệp nào có bản).
3. Code kiểm: `fact_ids_used` hợp lệ; `[Tên khách]`, `[Tên app]` còn nguyên; bản công khai có nguồn + ngày; mọi số liệu trong bản có trong `facts` (TC-GEN-04).
4. `lib/knowledge/`: hàm truy xuất viết theo giao diện nhận danh sách đoạn (chunk) đầu vào, test bằng dữ liệu giả trong bộ nhớ; xếp bài mẫu theo điểm tương tác.
5. Test bằng fixture/mock.

**Phần chờ Ngân gộp C04 (và C06):** truy xuất thật bằng SQL + full-text Postgres, lọc `workspace_id`, chỉ tài liệu `approved` còn hiệu lực (bảng `KnowledgeDocument`, `KnowledgeChunk`); lưu `Variant`. Cách viết truy vấn full-text cho tiếng Việt: cần kiểm tài liệu hiện hành của Postgres/Supabase.

**Không làm:** vector DB, Gemini File Search; tự lấy số liệu bài đã đăng (lộ trình); tên studio thật trong prompt.
**Xong khi:** **A4** (D25): tệp Áp dụng / Có điều kiện / Áp dụng sản phẩm khác đều nhận email + tin nhắn → Smart+ ra 4 email (S1–S4) và 4 tin nhắn; tệp Chưa rõ (S5) và Không áp dụng chưa có bản nháp; có `fact_ids_used`; `[Tên khách]` giữ nguyên; bài công khai có nguồn + ngày; **B2** giọng studio khác Ecomdy, giống bài mẫu của studio; bản nháp không nhắc tên studio thật; mỗi bản có `evidence[]` trỏ tới chunk thật; 2 bài mẫu khác điểm → bài điểm cao được chọn làm ví dụ.
**Test QA phải qua:** TC-GEN-01 đến TC-GEN-06, TC-SEG-06, RAG-TEST-01, RAG-TEST-03, RAG-TEST-04.

### Việc T7: C12 phần Gemini và kiểm ID (hạn 02/12)

**Bối cảnh:** bước A5 và B2. TC-2 đã làm phần luật bằng code (độ dài caption, hashtag, @tag, từ cấm có dấu và không dấu, claim tuyệt đối, PII). Còn lại: kiểm bám nguồn, khái quát hóa, nhạy cảm bằng Gemini; kiểm `chunk_id`/`fact_id` hợp lệ; gộp cờ. Không OCR chữ trong ảnh (D26): người duyệt xem preview. Cờ Chặn còn mở thì không gửi duyệt được; phần chặn ở server do Ngân làm (C13 đủ), bạn trả cờ đúng `severity`, `rule_id`, `overridable`.

**Làm (phần không cần DB, làm trước):**
1. `lib/pipeline/` hoặc `lib/checks/`: schema bước 4 theo GIC_01 §8 (`checks[]`: `variant_ref`, `severity`, `rule_id`, `overridable`, `type`, `excerpt`, `explanation`, `suggestion`), gọi qua `callGeminiJson()`.
2. Code kiểm `fact_id`, `chunk_id` trong bản có nằm trong tập vừa truy xuất; ID bịa → cờ.
3. Hàm gộp cờ: code trước, Gemini sau. Cờ ảnh lấy từ hàm kiểm ảnh của Ngân khi đã gộp; chưa có thì ghi "chờ Ngân".
4. Fixture cố định 6 bản lỗi mẫu của bảng A5 (GIC_02 mục 5) và bộ fixture B2 (GIC_07 mục 2.11, bản lỗi ở `05_Noi_dung/GIC_10` mục 7). Cách làm fixture cho phần do Gemini bắt (ví dụ "52% ROAS" khái quát hóa) để kết quả ổn định: cần kiểm tài liệu hiện hành (GIC_07 mục 2.12 và FIX-06).
5. Q-AG-2 (từ cấm workspace block nhưng `overridable=true`): giữ như hiện tại cho tới khi Long chốt.

**Phần chờ Ngân gộp C04:** lưu `Check`; khớp `CheckFlag` với bảng `Check` (Q-AG-3).

**Không làm:** OCR; chặn gửi duyệt ở server (Ngân).
**Xong khi:** **A5**: bắt đủ 6 lỗi mẫu trong bảng A5 (fixture cố định); **B2** (Nắng Sân Trường Studio): chặn claim cấm, ngày/mức ưu đãi khác đầu vào, so sánh hạ thấp đơn vị khác; cờ Chặn còn mở → không gửi duyệt được; id bịa → cờ; RAG-TEST-06, 07, 09 và 5 lớp chuẩn bản nháp FIX-01…12.
**Test QA phải qua:** TC-CHK-01, TC-CHK-02, TC-CHK-03, TC-CHK-05, TC-CHK-10, TC-FACT-03, RAG-TEST-06, RAG-TEST-07, RAG-TEST-09.

### Việc TB: B04a và B06 cùng Long (~40 phút)

**Bối cảnh:** bộ đo M1 bản nhỏ (~3 thông báo TikTok × 5 tệp = ~15 ô) cho cổng G4. Rubric phải có trước khi gán; gán đáp án phải xong trước khi chạy công cụ (C19), để số đo không bị lệch.

**Làm:**
1. B04a (quá hạn 29/11, ~20 phút): cùng Long viết rubric bản ngắn: định nghĩa 5 trạng thái (Áp dụng, Có điều kiện, Không áp dụng, Áp dụng sản phẩm khác, Chưa rõ), mỗi trạng thái 1 ví dụ.
2. B06 (hạn 01/12, ~20 phút): sau khi Long chọn xong 3 thông báo (B04n), bạn và Long gán đáp án **độc lập** (không xem bảng của nhau), rồi thống nhất.

**Không làm:** chạy công cụ trên bộ này trước khi có bảng thống nhất.
**Xong khi:** B04a: rubric viết xong trước khi gán. B06: có 2 bảng gốc + bảng thống nhất, trước khi chạy công cụ.

---

## Báo cáo cuối ngày (30/11 và 01/12)

1. Mỗi việc làm trong ngày (xong, kẹt hay làm một phần) có một mục ở cuối `docs/lap-trinh/BAO_CAO_THUY.md`, theo mẫu `docs/lap-trinh/GIAO_THUC.md` mục 3: nhánh, PR, trạng thái, file đã sửa, `npm run check`/`build`, cách tự kiểm "Xong khi", phần "chờ Ngân gộp C04", câu hỏi Q-AG, giờ push cuối.
2. Push nhánh lên GitHub **trước 21:00**, nhắn Long số PR.
3. Gửi Long file MD báo cáo (`BAO_CAO_THUY.md`) qua tin nhắn. Long chỉ biết tiến độ của bạn qua file này, nên ghi đủ, kể cả việc kẹt.
4. Không dán khóa, token vào báo cáo hay tin nhắn.
