# Báo cáo của agent — Thùy

Agent thêm một mục vào **cuối** file này sau mỗi việc (xong, kẹt hoặc làm một phần), theo mẫu ở `docs/lap-trinh/GIAO_THUC.md` mục 3. Không sửa mục cũ. Không dán khóa/token.

---

## C03 — Khung Supabase + test cron — 29/11/2026 01:10 (giờ VN)
- Người giao: Thùy · Nhánh: feat/c03-khung-supabase · PR: mở từ nhánh này vào main (link gửi Long)
- Theo GIAO_VIEC_THUY phiên bản: 1.5 (bản trên Drive; bản trong repo `docs/lap-trinh/GIAO_VIEC_THUY.md` vẫn là 1.3)
- Trạng thái: Xong chờ người kiểm (còn chờ link deploy Vercel của Long, L1c)
- File đã thêm/sửa/xóa:
  - Thêm `lib/supabase/server.ts`: `createAdminClient()` dùng service role, `import "server-only"`, không lưu phiên, không tự làm mới token.
  - Thêm `lib/supabase/auth.ts`: `createAuthClient()` dùng `@supabase/ssr` (`createServerClient`, cookie `getAll`/`setAll` qua `await cookies()` của Next 16), khóa anon, chỉ dùng cho Auth.
  - Thêm `app/api/cron/publish/route.test.ts`: 4 test (thiếu khóa → 401, sai khóa → 401, thiếu tiền tố Bearer → 401, đúng khóa → 200), mock `serverEnv`.
  - Sửa `docs/lap-trinh/BAO_CAO_THUY.md` (mục này).
  - Không đưa `package-lock.json` vào commit (`npm install` trên máy Thùy làm đổi file này, không thêm thư viện nào).
- Thay đổi "hợp đồng" (lib/types, schema DB, biến môi trường, route API): không. Route `/api/cron/publish` giữ nguyên, chỉ thêm test.
- Kết quả `npm run check` và `npm run build`: xanh (typecheck, lint xanh; 1 file test, 4 test đạt; build xanh).
- Cách tự kiểm theo cột "Xong khi":
  - `npm run build` xanh: đạt.
  - `git ls-files | grep -i env` chỉ ra `.env.example` và `lib/env.ts` (file code, không phải file env), không có `.env.local`: đạt.
  - `npm run check` có ít nhất 1 test chạy và xanh: đạt (4 test).
  - Supabase Cron trên gói Free: Thùy bật được cả `pg_cron` và `pg_net` trong Database → Extensions của project gói Free → dùng Supabase Cron theo D17, chưa cần cron-job.org.
  - Supabase project (Free, Singapore) đã tạo; đã mời Long và Ngân; 3 giá trị Supabase + `TOKEN_ENCRYPTION_KEY` + `CRON_SECRET` gửi Long và Ngân qua tin nhắn riêng.
  - Link deploy Vercel mở được: chờ Long gửi link (L1c), Thùy kiểm rồi bổ sung.
- Lệch so với giấy giao việc (làm khác, bỏ bớt, thêm): không. Chưa tạo lịch cron trong Supabase (việc của C14).
- Câu hỏi cho luồng Lập trình:
  - Q-AG-1: `lib/env.ts` bắt buộc `GEMINI_API_KEY` (`min(1)`), nên bất kỳ hàm nào gọi `serverEnv()` (route cron, `createAdminClient`, `createAuthClient`) sẽ ném lỗi "Thiếu hoặc sai biến môi trường" nếu Vercel chưa có `GEMINI_API_KEY`; khi đó Supabase Cron gọi `/api/cron/publish` nhận 500 thay vì 401/200. Đề xuất: Long điền `GEMINI_API_KEY` trên Vercel ngay từ đầu, hoặc tách env Gemini ra khỏi `serverEnv()` (file dùng chung, cần Ngân đồng ý). Thùy không tự sửa `lib/env.ts`.
- Giờ push cuối cùng lên GitHub: 01:09 29/11/2026 (giờ VN)

## TC-2 — C12 phần hàm kiểm tra thuần (làm trước, chưa nối DB) — 29/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/tc2-luat-noi-dung · PR: mở từ nhánh này vào main, chờ Long gộp
- Theo GIAO_VIEC_THUY phiên bản: 1.5 (bản trên Drive), mục "Việc làm trước nếu còn giờ", TC-2
- Trạng thái: Làm một phần (làm trước, chưa nối DB; phần cần ngữ cảnh để kiểm Gemini ở C12)
- File đã thêm/sửa/xóa (chỉ trong `lib/checks/` của Thùy):
  - Thêm `lib/checks/types.ts`: kiểu `CheckFlag` tạm (`rule_id`, `category`, `severity` block/review/info, `evidence`, `explanation`, `suggestion`, `overridable`) theo FIX_RULE §5 và D24.
  - Thêm `lib/checks/text.ts`: bỏ dấu tiếng Việt, khớp cụm từ trọn vẹn, tách hashtag/@tag, đếm ký tự theo Unicode, che dữ liệu cá nhân.
  - Thêm `lib/checks/platform.ts`: `checkInstagramCaption()`.
  - Thêm `lib/checks/content.ts`: `checkContent(text, { prohibitedTerms })`.
  - Thêm `lib/checks/platform.test.ts`, `lib/checks/content.test.ts`.
  - Sửa `docs/lap-trinh/BAO_CAO_THUY.md` (mục này).
- Luật đã làm bằng code:
  - `IG_CAPTION_LENGTH` (> 2.200 ký tự), `IG_HASHTAG_COUNT` (> 30), `IG_MENTION_COUNT` (> 20): block, `overridable=false` (sai quy cách API, D24). Test FIX-04, FIX-05.
  - `WS_PROHIBITED_TERM` (lớp 1 từ cấm workspace, khớp có dấu và không dấu): block, bỏ qua được.
  - `CNT-07` claim tuyệt đối ("đảm bảo", "cam kết", "100%", "số 1", "duy nhất", "chỉ hôm nay", "khỏi bệnh"...): review.
  - `CNT-01` từ rủi ro cao: review (FIX-07: không block chỉ vì từ khóa).
  - `CNT-08` hàng/dịch vụ hạn chế (thuốc lá, cờ bạc, crypto, rượu...): review.
  - `CNT-06` đòi mật khẩu/OTP (lời yêu cầu và từ mật khẩu/OTP phải cùng một câu): block, `overridable=false`; link rút gọn (không tính tên miền trong email): review.
  - `CNT-03` số CCCD 12 số: block, `overridable=false`; email/số điện thoại: review. Bằng chứng luôn che dữ liệu.
- Luật chưa làm (cần ngữ cảnh, để kiểm Gemini ở C12 và người duyệt): CNT-02 (thù ghét), CNT-04 (quyền hình ảnh), CNT-05 (bản quyền, cần `rights_status` của asset), ý nghĩa claim so với nguồn ở CNT-07 (cần `fact_ids`), CNT-09…16. Kiểm ảnh (FIX-01…03) thuộc `lib/image/` của Ngân.
- Thay đổi "hợp đồng" (lib/types, schema DB, biến môi trường, route API): không. Kiểu tạm đặt trong `lib/checks/types.ts`.
- Kết quả `npm run check` và `npm run build`: xanh (4 file test, 34 test đạt; build xanh).
- Lệch so với giấy giao việc: không thêm thư viện. Bỏ "bia", "súng" khỏi từ điển vì sau khi bỏ dấu dễ trùng "bìa", "bổ sung".
- Câu hỏi cho luồng Lập trình:
  - Q-AG-2: từ cấm của workspace (`WS_PROHIBITED_TERM`) đang để block nhưng `overridable=true` (D24 không liệt kê vào nhóm không bỏ qua được). Nếu thương hiệu muốn cấm tuyệt đối thì cần chốt lại.
  - Q-AG-3: khi `lib/types/db.ts` (Ngân, C04) gộp, cần khớp `CheckFlag` với bảng `Check` (tên cột `evidence`, `explanation`, `suggestion`).

## TC-1 — C08 phần không cần DB (làm trước, chưa nối DB) — 29/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/tc1-gemini-facts · PR: mở từ nhánh này vào main, chờ Long gộp
- Theo GIAO_VIEC_THUY phiên bản: 1.5 (bản trên Drive), mục "Việc làm trước nếu còn giờ", TC-1
- Trạng thái: Làm một phần (làm trước, chưa nối DB; chưa chạy thử với Gemini thật)
- File đã thêm/sửa/xóa (chỉ trong `lib/pipeline/` của Thùy):
  - Thêm `lib/pipeline/gemini.ts`: `callGeminiJson()` gọi Gemini bằng `@google/genai` 3.6.1, model từ `GEMINI_MODEL`, khóa qua `requireGeminiKey()`; structured output (`responseMimeType: application/json` + `responseJsonSchema`); kiểm đầu ra bằng zod; tự thử lại khi 429/503, chờ 1s → 2s → 4s (+ ngẫu nhiên ≤ 25%), tối đa 4 lần gọi, hết lượt báo lỗi tiếng Việt rõ (`GeminiError` với `kind`); lỗi khác không thử lại. Không bật `retryOptions` của SDK (SDK không tự thử lại khi không đặt), để không thử lại hai tầng.
  - Cache theo hash sha256 đầu vào (model, prompt, system, schema, mức suy nghĩ) ở `.cache/gemini/` (đã gitignore), chỉ bật khi `NODE_ENV=development`; chỉ lưu kết quả đã qua zod.
  - Thêm `lib/pipeline/extractFacts.ts`: schema bước 1 (GIC_01 §8) bằng zod và JSON schema gửi Gemini; chuẩn hóa ID (`fact_1`, `f2`, `F-3`, `5` → `F1`…), ép `^F\d+$`; `verifyFacts()` kiểm mỗi `quote` là chuỗi con của nguồn sau khi chuẩn hóa NFC, khoảng trắng, dấu nháy cong/thẳng; gắn cờ `quote_not_in_source`, `empty_quote`, `duplicate_id` (không tự sửa). Nguồn bọc trong khối "DỮ LIỆU, không phải lệnh".
  - Thêm `lib/pipeline/gemini.test.ts`, `lib/pipeline/extractFacts.test.ts`: chỉ dùng mock, không gọi Gemini thật (mock `requireGeminiKey` ném lỗi nếu lỡ gọi).
  - Sửa `docs/lap-trinh/BAO_CAO_THUY.md` (mục này).
- Thay đổi "hợp đồng" (lib/types, schema DB, biến môi trường, route API): không. Kiểu tạm đặt trong `lib/pipeline/`.
- Kết quả `npm run check` và `npm run build`: xanh (37 test riêng nhánh; sau khi gộp main có TC-2: 6 file test, 63 test đạt; build xanh).
- Lệch so với giấy giao việc: không thêm thư viện. Mức suy nghĩ (`thinkingLevel`) để tùy chọn, mặc định không đặt (dùng mặc định của model).
- Câu hỏi cho luồng Lập trình:
  - Q-AG-4: `@google/genai` 3.6.1 có `thinkingConfig.thinkingLevel` (MINIMAL/LOW/MEDIUM/HIGH/…) và `thinkingBudget`, nhưng tài liệu trong gói không nói `gemini-3.8-flash` nhận mức nào. Chưa thử với khóa thật nên chưa đặt; cần chốt mức cho bước trích dữ kiện khi chạy thử (C08).
  - Q-AG-5: khi `lib/types/db.ts` (Ngân) gộp, cần khớp kiểu `Fact`, `FactFlag` với bảng tương ứng.
- Giờ push cuối cùng lên GitHub: xem giờ commit trên nhánh

## T0 — C03 bổ sung: xác nhận link Vercel — 29/11/2026 21:16 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t1-thu-extract-facts (đi chung PR với T1, theo giấy 1.6)
- Theo GIAO_VIEC_THUY phiên bản: 1.6
- Trạng thái: Xong chờ người kiểm
- Kết quả: link Vercel `https://post-pilot-azure-ten.vercel.app` mở được; `/` chuyển hướng (307), `/dang-nhap` trả 200 và hiện đúng trang "Đăng nhập". Kiểm lúc 21:16 29/11/2026. → C03 đủ điều kiện "link deploy mở được".

## T1 — Script thử extractFacts() với Gemini thật (Q-AG-4) — 29/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t1-thu-extract-facts · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.6
- Trạng thái: Làm một phần (code và script xong; **chưa có số đo** vì Gemini quá tải lúc chạy)
- File đã thêm/sửa/xóa:
  - Sửa `lib/pipeline/extractFacts.ts`: thêm `thinkingLevel` vào `options` của `extractFacts()`, chuyển xuống `callGeminiJson()`. Không đặt mặc định (chờ Long chốt Q-AG-4).
  - Sửa `lib/pipeline/gemini.ts`: lấy số token từ `usageMetadata` (vào, ra, suy nghĩ, tổng) qua `deps.onUsage`; hàm gọi model có thể trả `{ text, usage }` (mock cũ trả chuỗi vẫn chạy). Thêm giới hạn 90 giây mỗi lần gọi (`REQUEST_TIMEOUT_MS`), vì lần chạy đầu một yêu cầu treo hơn 12 phút không trả về.
  - Thêm `scripts/thu-extract-facts.ts`: nguồn mẫu hư cấu (~200 chữ, có số liệu kèm điều kiện và ngày công bố), tắt cache, gọi 2 lần (mặc định và `LOW`), in số dữ kiện, ID, cờ, thời gian, token, bảng tóm tắt. Không in khóa hay biến môi trường. Không nằm trong `npm test`.
  - Thêm test: `onUsage` nhận đúng số token; `thinkingLevel` được chuyển đúng, không truyền thì để trống.
- Cách chạy (đã kiểm chạy được): `npx tsx --conditions=react-server --env-file=.env.local scripts/thu-extract-facts.ts`. `npx` tải `tsx` tạm, không thêm vào `package.json`.
- Thay đổi "hợp đồng": không.
- Kết quả `npm run check` và `npm run build`: xanh.
- Kết quả chạy thật (29/11 khoảng 21:15–21:45, khóa "API Key for Thuy", model `gemini-3.8-flash`):
  - Lần 1 (không giới hạn thời gian): treo hơn 12 phút, phải dừng tay.
  - Mức mặc định và `LOW`: đều nhận **HTTP 504 DEADLINE_EXCEEDED** sau 90 giây.
  - Gọi thử tối giản (không schema): **HTTP 503 "model is currently experiencing high demand"**.
  - → Lỗi phía Google (model quá tải), không phải lỗi script. **Chưa có bảng so sánh 2 mức.** Sẽ chạy lại khi model ổn và bổ sung bảng vào báo cáo.
- Lệch so với giấy giao việc: thêm giới hạn 90 giây mỗi lần gọi (không có trong giấy, cần để không treo).
- Câu hỏi cho luồng Lập trình:
  - Q-AG-6: lỗi 504 (DEADLINE_EXCEEDED) hiện **không** được thử lại (luật chỉ ghi 429/503). Khi model quá tải, Google trả cả 504. Có thêm 504 vào danh sách thử lại không? (Lưu ý: mỗi lần 504 đã chờ 90 giây.)
  - Q-AG-4 vẫn mở, chờ số đo.

## T3 — C07 nhập nguồn (phần không cần DB) — 29/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/c07-nhap-nguon (đi sau nhánh T1, gộp sau PR T1) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.6
- Trạng thái: Làm một phần (phần không cần DB xong; lưu `Source` và kiểm Membership chờ Ngân gộp C04/C05)
- File đã thêm/sửa/xóa:
  - Thêm `lib/sources/html.ts`: lấy nội dung chính từ HTML bằng code có sẵn (không thêm thư viện). Bỏ script, style, nav, header, footer, aside, form; ưu tiên `<article>` → `<main>` → `<body>`. Lấy tiêu đề (`og:title` → h1 → `<title>`), nhà phát hành (`og:site_name` → tên miền), ngày (meta `article:published_time`, JSON-LD `datePublished`, thẻ `<time>`, rồi ngày đầu nội dung). Chuẩn hóa ngày về YYYY-MM-DD (ISO, "October 7, 2024", "7 October 2024", "07/10/2024", "ngày 7 tháng 10 năm 2024").
  - Thêm `lib/sources/clean.ts`: `cleanSourceText()` bỏ `(n)` sát sau chữ, `[n]`, số mũ ¹ ²; không bỏ "(ROAS)", "(08–09/2024)", "(Smart+)", "(30%)", số đánh mục đầu dòng (TC-SRC-04).
  - Thêm `lib/sources/fetchSource.ts` (server): tải link, chặn địa chỉ nội bộ/riêng tư (kể cả sau chuyển hướng), giới hạn 10 giây, 3 MB, 3 lần chuyển hướng; chỉ nhận HTML. Lỗi trả câu tiếng Việt và nhắc dán văn bản (E1). Link bị chuyển về trang chủ (trang trả 200 cho link hỏng) → lỗi. Trang không phải bài viết (`og:type` khác `article`) → cảnh báo, không đoán ngày từ nội dung. Thiếu ngày → cảnh báo (E2). Giữ cả `raw_text` (bản gốc) và `text` (đã làm sạch).
  - Thêm `app/(app)/[workspace]/tao-noi-dung/actions.ts`: Server Function `fetchSourceAction()`.
  - Sửa `app/(app)/[workspace]/tao-noi-dung/_components/CreateContentFlow.tsx` (file của Long, theo giấy 1.6 được nối dữ liệu): chế độ "Báo tin mới" dán link → đọc bài gốc, hiện thẻ "Bài gốc đã đọc" (tiêu đề, nơi đăng, ngày, độ dài); lỗi link → thẻ "Không đọc được link" + ô dán nội dung (E1); thiếu ngày → cảnh báo + ô nhập ngày tay, bỏ qua được (E2); dán văn bản thường → làm sạch chú thích, tìm ngày trong nội dung. Chế độ "Quảng bá" giữ nguyên luồng mẫu.
  - Thêm `lib/sources/sources.test.ts`: 38 test bằng HTML mẫu tự viết, `fetch` giả (không tải trang thật).
- Thay đổi "hợp đồng": không. Kiểu `ExtractedSource`, `FetchedSource` tạm đặt trong `lib/sources/`.
- Kết quả `npm run check` và `npm run build`: xanh (103 test).
- Cách tự kiểm theo cột "Xong khi" (chạy `npm run dev`, màn `/ecomdy-demo/tao-noi-dung`):
  - A1 / TC-SRC-01: link Smart+ Newsroom → tiêu đề đúng, nơi đăng "Newsroom | TikTok", **ngày 07/10/2024**; nội dung 7.871 ký tự, bắt đầu từ ngày + tiêu đề bài, không có menu/footer; có đủ các câu trích F1, F3 (52% ROAS), F4, F6, câu "three campaign objectives", GMV Max: đạt.
  - TC-SRC-02 / E1: link hỏng `newsroom.tiktok.com/trang-khong-ton-tai-404` (TikTok trả 200 và chuyển về trang chủ) → báo "Link dẫn về trang chủ…", hiện ô dán nội dung, luồng không kẹt: đạt.
  - TC-SRC-03 / E2: dán văn bản không có ngày → cảnh báo + ô nhập ngày, bỏ qua được: đạt. (Phần bản công khai ghi "chưa rõ ngày" thuộc C11.)
  - TC-SRC-04: bài Smart+ thật có 6 ký hiệu (1)–(6) → bản đã làm sạch còn 0, bản gốc vẫn giữ: đạt.
- Phần chờ Ngân gộp C04/C05: lưu `Source` vào DB; kiểm đăng nhập + `requireMembership` trong `fetchSourceAction()` (hiện chưa kiểm người gọi, chỉ chặn link nội bộ). Trong lúc chờ, nguồn giữ trong bộ nhớ của trang.
- Lệch so với giấy giao việc: không thêm thư viện. Không làm chế độ "ý tưởng + ảnh" (cần C06a).
- Câu hỏi cho luồng Lập trình:
  - Q-AG-7: `fetchSourceAction()` là Server Function gọi được bằng POST trực tiếp, hiện chưa kiểm đăng nhập vì chưa có C05. Khi C05/C04 gộp, Thùy thêm kiểm Membership ngay. Có cần tạm khóa hàm này trên bản Vercel tới lúc đó không?
- Giờ push cuối cùng lên GitHub: 29/11/2026, xem giờ commit trên nhánh

## T4 — C08 đủ (phần không cần DB, không cần số đo T1) — 29/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/c08-trich-du-kien (đi sau nhánh C07, gộp sau PR T3) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.6
- Trạng thái: Làm một phần. Xong phần code không cần Gemini thật. **Chưa làm** bước 1–3 của giấy (đặt mức suy nghĩ, chạy Smart+ lưu fixture, kiểm F3/F8): cần Long chốt Q-AG-4 và Gemini hết quá tải.
- File đã thêm/sửa/xóa:
  - Sửa `lib/pipeline/extractFacts.ts`: ID dữ kiện luôn được đánh số lại F1…Fn theo thứ tự, kể cả khi Gemini trả `fact_1`/`F01`/trùng/**thiếu** ID (TC-FACT-07). Thêm `renumberFacts()`, `FactListSchema` (kiểm danh sách dữ kiện màn hình gửi lên bước sau).
  - Thêm `lib/pipeline/errors.ts`: đổi lỗi Gemini thành câu tiếng Việt, luôn nhắc "vẫn có thể tự soạn tay" (E10); cho biết có nên hiện nút Thử lại; không đưa chi tiết kỹ thuật ra màn hình. `logUsage()` ghi số token mỗi lần gọi vào log server (chỉ số, không nội dung) (TC-FACT-09).
  - Sửa `app/(app)/[workspace]/tao-noi-dung/actions.ts`: thêm `extractFactsAction()`; giới hạn nguồn 30.000 ký tự; chưa truyền mức suy nghĩ (chờ Q-AG-4). **Chỉ chạy khi phát triển trên máy**: bản deploy (`NODE_ENV=production`) trả thông báo "chưa bật gọi Gemini cho tới khi có đăng nhập" (xem Q-AG-8).
  - Thêm `app/(app)/[workspace]/tao-noi-dung/_components/FactsReview.tsx`: thẻ "Bài gốc nói gì?" hiện từng dữ kiện (mã, loại, câu tiếng Việt, câu trích nguyên văn, điều kiện đi kèm, cờ trích dẫn không khớp), bỏ chọn được. Lỗi Gemini → thông báo + nút "Thử lại" + "Tự soạn tay" (ô soạn tay giữ nội dung khi thử lại).
  - Sửa `CreateContentFlow.tsx`: bấm "Đúng rồi, tiếp tục" ở thẻ nguồn → gọi bước 1 một lần (quay lại rồi tiếp tục không gọi lại); đổi nguồn thì bỏ dữ kiện cũ.
  - Thêm test: `errors.test.ts` (8 test), test đánh số lại ID và thiếu trường (TC-FACT-04, 07).
- Thay đổi "hợp đồng": `Fact.id` sau bước 1 luôn là F1…Fn liên tiếp. Kiểu vẫn tạm trong `lib/pipeline/`.
- Kết quả `npm run check` và `npm run build`: xanh.
- Cách tự kiểm theo cột "Xong khi":
  - TC-FACT-07, TC-FACT-04, TC-FACT-08: test mock, đạt.
  - E10 trên màn hình (`npm run dev`, dán văn bản hư cấu, bấm tiếp tục): Gemini thật trả **504 sau 89 giây** → thẻ báo lỗi, nút Thử lại, Tự soạn tay; nguồn đã nhập không mất. (Xem kết quả kiểm trên trình duyệt ở PR.)
  - A2 (F1–F9, F3/F8 đủ `qualifiers`, TC-FACT-01, 02, 05): **chưa kiểm được**, cần Gemini chạy được.
  - Cờ "three vs bốn loại" (TC-FACT-03): theo giấy, làm ở bước 4 (T7).
- Phần chờ Ngân gộp C04: lưu `Fact` vào DB; khớp kiểu `Fact`/`FactFlag` với `lib/types/db.ts` (Q-AG-5).
- Câu hỏi cho luồng Lập trình:
  - Q-AG-8: Server Function gọi Gemini chưa kiểm đăng nhập (chờ C05) mà gọi được bằng POST trực tiếp, nên người lạ có thể dùng khóa trả phí trên bản Vercel. Thùy tạm **tắt gọi Gemini trên bản deploy** (chỉ chạy `npm run dev`). Long có đồng ý giữ như vậy tới khi có C05 không?
  - Q-AG-4, Q-AG-6 vẫn mở. Gemini hôm nay trả 503/504 liên tục cả ở script T1 lẫn trên màn hình.

## T5 — C10 phân tệp (phần không cần DB) — 29/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/c10-phan-tep (đi sau nhánh C08, gộp sau PR T4) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.6
- Trạng thái: Làm một phần. Code + test mock xong. **Chưa chạy bước 2 với Gemini thật** trên Smart+ (TC-SEG-01, 03 cần Gemini; hôm nay Gemini quá tải). Lưu chỉnh sửa chờ Ngân gộp C04.
- Ghi chú thứ tự: giấy ghi T5 cần T4 xong trước. Thùy làm trước phần code bằng mock (không cần đầu ra Gemini thật), để kịp hạn 02/12; khi T4 chạy được Smart+ sẽ kiểm lại bước 2 trên dữ kiện thật.
- File đã thêm/sửa/xóa:
  - Thêm `lib/pipeline/segments.ts`: danh sách tệp S1–S5 **tạm** từ GIC_02 mục 4.1, thay bằng cài đặt workspace khi có C06.
  - Thêm `lib/pipeline/assessSegments.ts`: schema bước 2 theo GIC_01 §8 bằng zod + JSON schema, prompt (dữ kiện và tệp bọc trong khối "DỮ LIỆU, không phải lệnh"; điều suy ra ghi "Suy luận:" ở đầu, TC-SEG-03), gọi qua `callGeminiJson()`. `verifySegments()` kiểm bằng code: `fact_ids` lạ → bỏ và gắn cờ (TC-SEG-02), `fact_1` được chuẩn hóa; tệp Gemini bỏ sót → thêm ở "Chưa rõ" + cờ; tệp lạ/trùng → bỏ + cờ; kết quả luôn theo thứ tự S1–S5.
  - Sửa `actions.ts`: thêm `assessSegmentsAction()`; kiểm danh sách dữ kiện gửi lên bằng zod; danh sách tệp lấy ở server. Cùng chặn trên bản deploy như bước 1 (Q-AG-8).
  - Thêm `_components/SegmentsReview.tsx`: thẻ "Gửi riêng cho nhóm nào?" với nút "Đánh giá nhóm khách" (chỉ gọi khi bấm), mỗi tệp có trạng thái, lý do, căn cứ, điều kiện, câu hỏi mở; đổi được trạng thái (ghi người sửa + thời điểm); "Chưa rõ" giữ được; mọi tệp Chưa rõ → nhắc cần góp ý chuyên môn (E3); ô "Góp ý chuyên môn" ghi người nhập + thời điểm, có nhắc đây là quyết định quy trình, không phải dữ kiện sản phẩm.
  - Sửa `CreateContentFlow.tsx`: ở chế độ "Báo tin mới" có nguồn thật, thay thẻ nhóm khách mẫu bằng bảng tệp thật; đổi ý đã chọn thì bỏ đánh giá cũ.
  - Thêm `lib/pipeline/assessSegments.test.ts`: 9 test mock (ID lạ, thiếu/trùng tệp, Chưa rõ, sai enum, 503 liên tục dừng sau 4 lần).
- Thay đổi "hợp đồng": không. Kiểu `SegmentAssessment`, `SegmentFlag`, `AudienceSegmentDraft` tạm trong `lib/pipeline/`.
- Kết quả `npm run check` và `npm run build`: xanh (122 test).
- Cách tự kiểm theo cột "Xong khi":
  - TC-SEG-02: test mock, đạt.
  - Sửa trạng thái, "Chưa rõ" hợp lệ, góp ý chuyên môn có người nhập + thời điểm: có trên màn hình (giữ trong bộ nhớ trang).
  - TC-SEG-04 (tải lại trang vẫn giữ): **chờ C04** (cần lưu DB). Người sửa hiện ghi tạm "Bạn (chưa đăng nhập)" vì chưa có C05.
  - TC-SEG-01, 03, 05: **chưa kiểm được** (cần Gemini thật; TC-SEG-05 phần "không xuất hiện trong bản sinh" thuộc C11).
- Phần chờ Ngân gộp C04 (và C06): lưu trạng thái đã sửa và góp ý chuyên môn kèm người nhập + thời điểm; danh sách tệp từ cài đặt workspace.
- Câu hỏi cho luồng Lập trình: không có câu mới (Q-AG-4, 6, 7, 8 vẫn mở).
## T1 bổ sung — Kết quả chạy thật extractFacts() 2 mức suy nghĩ — 30/11/2026 (giờ VN)
- Nhánh: feat/t1-thu-extract-facts (PR #7) · Theo GIAO_VIEC_THUY phiên bản: 1.6
- Trạng thái: **Xong** (có bảng so sánh và đề xuất cho Q-AG-4)
- Khóa: khóa trả phí Long cấp (Tier 1), lưu trong `.env.local`, không nằm trong repo. Model `gemini-3.8-flash`, tắt cache. Tổng **2 lần gọi thành công** (các lần 503/504 hôm 29/11 không trả về kết quả).
- Nguồn: đoạn hư cấu "Công ty Phần mềm Mây Xanh" trong `scripts/thu-extract-facts.ts`.

| Mức | Dữ kiện | Cờ | Thời gian (ms) | Token vào | Token ra | Token suy nghĩ | Tổng | Chi phí ước (USD) |
|---|---|---|---|---|---|---|---|---|
| Mặc định (không truyền) | 7 (F1–F7) | 0 | 16.092 | 397 | 743 | 1.230 | 2.370 | ~0,0077 |
| `LOW` | 7 (F1–F7) | 0 | 7.153 | 397 | 953 | 0 | 1.350 | ~0,0039 |

- Chi phí ước theo giá trong Sheet ($0,75 / 1M token vào, $3,75 / 1M token ra), **giả định token suy nghĩ tính như token ra**. Cần Long đối chiếu bảng giá chính thức trước khi dùng cho B09.
- So nội dung: hai mức ra cùng 7 dữ kiện, cùng thứ tự; mọi `quote` khớp nguyên văn (0 cờ); `qualifiers` của số liệu 18% đều giữ đủ (thử nghiệm kín 08–10/2026, 120 cửa hàng, TP.HCM) và điều kiện ≥ 2.000 người theo dõi. Khác nhỏ: `LOW` xếp giá gói vào loại `other` thay vì `product`, và F5 `qualifiers` ngắn hơn ("Mỗi tháng").
- **Đề xuất Q-AG-4: dùng `LOW` cho bước 1.** Lý do: cùng số dữ kiện và cùng độ bám nguồn trên mẫu này; nhanh hơn ~2,2 lần (7 s so với 16 s); tốn khoảng một nửa (không có token suy nghĩ). Lưu ý: mới thử 1 nguồn ngắn, mỗi mức 1 lần. Long chốt; Thùy chưa đặt mặc định trong code. Sau khi chốt, T4 chạy Smart+ 1 lần ở mức đã chốt để kiểm F3/F8 (`qualifiers`) và lưu fixture.
- TC-FACT-09 (một phần): lấy được số token thật (vào, ra, suy nghĩ): đạt.

## T8 — Sửa code theo D31, D32, D33 — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t8-gemini-d31-d33 · PR: mở từ nhánh này vào main (đẩy ngay)
- Theo GIAO_VIEC_THUY phiên bản: 1.7
- Trạng thái: Xong phần code. **Còn dòng kiểm trên Vercel** (chờ Long gộp và deploy).
- File đã thêm/sửa/xóa:
  - Thêm `lib/pipeline/thinking.ts`: `STEP1_THINKING_LEVEL`, `STEP2_THINKING_LEVEL` = `ThinkingLevel.LOW` (D31). Nếu T9 phải quay về mặc định thì chỉ sửa dòng bước 1 thành `undefined`.
  - Sửa `lib/pipeline/gemini.ts` (D32): `REQUEST_TIMEOUT_MS` 90 000 → 45 000; 504 thử lại đúng 1 lần (`MAX_504_ATTEMPTS` = 2 lần gọi bị 504); 429/503 giữ tối đa 4 lần gọi; lỗi khác không thử lại. Hết lượt 504 → `GeminiError` (`api_error`, 504) → màn hình báo "phản hồi quá lâu" và vẫn cho soạn tay (E10).
  - Sửa `app/(app)/[workspace]/tao-noi-dung/actions.ts` (D31, D33): hai action truyền hằng số LOW xuống bước 1, bước 2; bỏ `geminiAllowed()` (chặn `NODE_ENV=production`); chú thích đầu file ghi việc phải làm khi C05 gộp. Giữ giới hạn: chặn địa chỉ nội bộ, 10 giây, 3 MB, 30.000 ký tự nguồn.
  - Sửa chú thích `extractFacts.ts` (bỏ "chờ Long chốt Q-AG-4"), thêm 2 dòng vào `lib/pipeline/README.md`.
  - Thêm test: 6 test D32 trong `gemini.test.ts` (504 rồi thành công → 2 lần gọi; 504 hai lần → lỗi sau 2 lần gọi, màn hình báo quá lâu + soạn tay; 503 xen 504; lỗi hủy không mã HTTP không thử lại; 503 liên tục dừng sau 4 lần; hằng số 45 giây). Thêm `tao-noi-dung/actions.test.ts` (4 test): hằng số LOW; hai action truyền LOW và chạy được khi `NODE_ENV=production` (`vi.stubEnv`, mock bước 1, 2); vẫn giữ giới hạn độ dài.
- Không đụng `lib/env.ts`, `lib/types/`, `app/api/`, cài đặt Vercel.
- Thay đổi "hợp đồng": không.
- Kết quả `npm run check` và `npm run build`: xanh (132 test).
- Kiểm SDK khi hết 45 giây (đọc mã `@google/genai` 3.6.1 trong `node_modules`):
  - SDK gửi thời hạn cho Google qua header `X-Server-Timeout` (45 giây), nên khi chậm, Google thường trả **504 DEADLINE_EXCEEDED có `status` 504** → được thử lại 1 lần. Lần 504 hôm 29/11 (sau ~89 giây với thời hạn 90 giây) là trường hợp này.
  - Đồng thời SDK đặt bộ đếm ngắt phía máy (`AbortController`) cùng 45 giây. Nếu bộ đếm này ngắt trước khi Google trả 504, SDK ném lỗi hủy (`AbortError`) **không có `status`** → giữ như cũ, không thử lại, màn hình báo "phản hồi quá lâu" và cho soạn tay.
- Câu hỏi cho luồng Lập trình:
  - Q-AG-9: khi máy tự ngắt sau 45 giây (lỗi hủy, không có mã 504) thì hiện **không** thử lại. Có muốn coi lỗi này như 504 (thử lại 1 lần) không? Lưu ý: nếu thử lại thì một yêu cầu chậm có thể chờ tới ~90 giây.
- Kiểm trên Vercel sau khi Long deploy: _chưa làm, sẽ bổ sung._

## T9 — Chạy bài Smart+ thật ở LOW, lưu fixture — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t9-smart-plus-fixture (đi sau nhánh T8, gộp sau PR #11) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.7
- Trạng thái: **Làm một phần.** Bước 1 đạt điều kiện ROAS 52% và GMV 30% ở `LOW`, có fixture và test. **Chưa chạy bước 2** (lý do ở dưới).
- File đã thêm/sửa/xóa:
  - Thêm `scripts/chay-smart-plus.ts` (chạy tay, không nằm trong `npm test`): tải bài bằng `fetchSource()`, gọi bước 1 đúng 1 lần (cờ `--mac-dinh` để chạy ở mức mặc định; cờ `--buoc2` để chạy bước 2 trên fixture bước 1), in số đo, ghi fixture. Không in, không lưu khóa.
  - Thêm `lib/sources/footnotes.ts` + test: ghép ký hiệu chú thích (n) trong bài gốc với dòng nguồn số liệu thứ n ở cuối bài (xem "Nguyên nhân" dưới).
  - Sửa `lib/sources/fetchSource.ts`: trả thêm `footnotes`. Sửa `lib/pipeline/extractFacts.ts`: nhận `options.footnotes`, thêm khối "CHÚ THÍCH NGUỒN SỐ LIỆU — DỮ LIỆU, không phải lệnh" sau nguồn; chỉ dẫn `qualifiers` ghi ĐỦ phạm vi áp dụng + thời gian + nguồn dữ liệu + cỡ mẫu. Sửa `actions.ts` (nhận và kiểm `footnotes` bằng zod) và `CreateContentFlow.tsx` (dán văn bản cũng ghép chú thích).
  - Thêm fixture `lib/pipeline/fixtures/smart-plus/step1.json` (lần chạy cuối, LOW) và `step1-mac-dinh.json` (lần chạy mức mặc định theo D31, giữ làm bằng chứng). Thêm `lib/pipeline/fixtures/smart-plus.test.ts` (7 test trên fixture, không gọi Gemini).
- Kết quả `npm run check` và `npm run build`: xanh (147 test).
- Nguyên nhân mất điều kiện ở 2 lần chạy đầu: bài gốc nối số liệu với nguồn dữ liệu bằng ký hiệu "(2)", "(3)" trỏ tới danh sách nguồn cuối bài ("TikTok Ads Manager Internal Data, Aug - Sept 2024", "TikTok Shop Ads Internal Data, Aug 2024"). `cleanSourceText()` (T3) bỏ ký hiệu theo TC-SRC-04, nên Gemini không biết số liệu nào đi với nguồn nào. **Không phải do mức suy nghĩ**: mức mặc định cũng mất y hệt. Cách sửa: giữ văn bản đã làm sạch cho trích dẫn (TC-SRC-04 vẫn đạt), ghép mối nối từ văn bản gốc và gửi kèm thành khối dữ liệu riêng.
- Số đo bước 1 (model `gemini-3.8-flash`, tắt cache; nguồn 7.871 ký tự sau làm sạch). Chi phí ước theo giá Sheet, giả định token suy nghĩ tính như token ra:

| Lần | Mức | Thay đổi | Dữ kiện | Cờ trích dẫn | Thời gian | Token vào / ra / suy nghĩ | ROAS 52% đủ điều kiện | GMV 30% đủ điều kiện | Chi phí ước (USD) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | LOW | — | 11 | 0 | 14,3 s | 1.663 / 1.617 / 0 | Không (thiếu nguồn + thời gian) | Không (thiếu nguồn + thời gian) | ~0,0073 |
| 2 | mặc định | — (theo D31) | 10 | 0 | 16,6 s | 1.663 / 1.047 / 659 | Không | Không | ~0,0076 |
| 3 | LOW | + khối chú thích | 16 | 0 | 19,6 s | 2.055 / 2.308 / 0 | Một phần (có nguồn + thời gian, `qualifiers` rơi "Web Campaigns, tối ưu theo giá trị") | **Có** | ~0,0102 |
| 4 | LOW | + chỉ dẫn `qualifiers` ghi đủ | 10 | 0 | 14,0 s | 2.101 / 1.546 / 0 | **Có** | **Có** | ~0,0074 |

- Tổng số lần gọi Gemini thật cho T9: **4** (bước 1), ~0,033 USD. Bước 2: 0.
- Trả lời D31: ở lần 4, `LOW` **giữ đủ** điều kiện ROAS 52% ("Smart+ Web Campaigns tối ưu hóa cho giá trị, nguồn TikTok Ads Manager Internal Data, Tháng 8 - Tháng 9 năm 2024") và GMV 30% ("Thử nghiệm ban đầu với GMV Max, nguồn TikTok Shop Ads Internal Data, Tháng 8 năm 2024") → **giữ `LOW`**, không đổi hằng số.
- **Vấn đề còn lại (độ phủ):** lần 4 có 10 dữ kiện, phần lớn là số liệu; **thiếu các dữ kiện sản phẩm** của bảng A2: F1/F2 (Smart+ tự động hóa nhắm mục tiêu, giá thầu, creative; dùng TikTok Symphony), F4–F7 (Web, Catalog, App, Lead Generation), F9 (Advertising Week). Lần 3 có các dữ kiện này nhưng gộp 4 loại chiến dịch vào 1 dữ kiện. Bước 2 cần F4–F7 để xếp S1, S3, S4, nên **chưa chạy bước 2** (chạy bây giờ gần chắc S3, S4 ra "Chưa rõ", tốn tiền vô ích). Đề xuất: thêm chỉ dẫn "mỗi sản phẩm/loại chiến dịch là một dữ kiện riêng, không chỉ số liệu", chạy bước 1 thêm **1 lần**, rồi bước 2 **1 lần**. Chờ Thùy/Long đồng ý chi thêm 2 lần gọi.
- TC-FACT-01: một phần (quote 100% khớp; số dữ kiện 10 nhưng thiếu dữ kiện sản phẩm). TC-FACT-02: đạt. TC-FACT-05: đạt (statement_vi tiếng Việt, quote tiếng Anh). TC-FACT-09: đạt (có token thật). TC-FACT-03 (cờ "three vs bốn loại"): làm ở T7.
- `git diff` không có khóa; fixture chỉ có văn bản bài công khai và đầu ra Gemini.

## T9 bổ sung — Chạy lại bước 1 (đủ dữ kiện sản phẩm) và bước 2 — 30/11/2026 (giờ VN)
- Nhánh: feat/t9-smart-plus-fixture (PR #12) · Thùy đồng ý chi thêm 2 lần gọi.
- Sửa `extractFacts.ts`: thêm chỉ dẫn "trích đủ, không chỉ số liệu: mỗi sản phẩm, tính năng, loại chiến dịch, ngày/sự kiện công bố là một dữ kiện riêng; nguồn liệt kê nhiều mục thì mỗi mục một dữ kiện".

| Lần | Bước | Mức | Dữ kiện / tệp | Cờ | Thời gian | Token vào / ra / suy nghĩ | Chi phí ước (USD) |
|---|---|---|---|---|---|---|---|
| 5 | 1 | LOW | 20 dữ kiện | 0 | 23,1 s | 2.162 / 2.910 / 0 | ~0,0125 |
| 6 | 2 | LOW | S1–S5 | 0 | 5,7 s | 1.698 / 549 / 0 | ~0,0033 |

- **Bước 1 (lần 5) đạt A2:** có đủ dữ kiện của bảng A2 (Smart+ tự động hóa + TikTok Symphony; Web, Catalog, App, Lead Generation mỗi loại một dữ kiện; GMV Max; Advertising Week); ROAS 52% "Nhà quảng cáo dùng Smart+ Web Campaigns tối ưu theo giá trị; Nguồn: Dữ liệu nội bộ TikTok Ads Manager, tháng 8 - 9/2024"; GMV 30% "Thử nghiệm ban đầu với nhà bán hàng TikTok Shop; Nguồn: Dữ liệu nội bộ TikTok Shop Ads, tháng 8/2024"; 0 cờ trích dẫn. Có thêm dữ kiện ngoài bảng A2 (1 tỷ người dùng, 61%, 79%, 73%, 25%, CLS, PETs, Out of Phone), đều có trích dẫn đúng. Fixture `step1.json` là lần 5.
- **Bước 2 (lần 6) so bảng A3:** S1 Áp dụng ✓; S3 Áp dụng (App) ✓; S4 Áp dụng (Lead Gen) ✓; S5 Chưa rõ + câu hỏi mở về agency ✓; mọi `fact_ids` có thật ✓. **Sai:** S2 ra "Áp dụng" thay vì "Áp dụng sản phẩm khác" (GMV Max); S1 nhắc Catalog Ads nhưng không ghi "Suy luận" (TC-SEG-03). Fixture `step2.json`; 2 điểm sai ghi thành test `it.fails` để thấy rõ, không làm đỏ check.
- Nguyên nhân S2: bước 2 chỉ nhận danh sách dữ kiện, không biết sản phẩm chính của cập nhật là Smart+, nên GMV Max (cùng bài) bị coi là cùng sản phẩm. **Đề xuất (chưa làm, chưa chạy):** truyền tiêu đề nguồn / sản phẩm chính vào prompt bước 2, định nghĩa rõ `other_product` = tệp chỉ hợp với sản phẩm khác sản phẩm chính; nhắc ghi "Suy luận:" khi gợi ý sản phẩm mà nguồn không gắn với tệp đó. Cần 1 lần gọi để kiểm. Hỏi Long ở Q-AG-10.
- Tổng T9: **6 lần gọi** (bước 1: 5, bước 2: 1), ~0,048 USD.
- `npm run check` và `npm run build`: xanh.
- Câu hỏi cho luồng Lập trình:
  - Q-AG-10: cho sửa prompt bước 2 như đề xuất trên và chạy lại bước 2 **1 lần** (~0,004 USD) để S2 ra "Áp dụng sản phẩm khác" không? Trong lúc chờ, T6 dùng fixture hiện tại; bảng tệp trên màn hình vẫn cho người dùng sửa S2 tay (đúng luồng A3).

## T6 — C11 sinh phiên bản + truy xuất (phần không cần DB) — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/c11-sinh-phien-ban (đi sau nhánh T9, gộp sau PR #12) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.7
- Trạng thái: **Làm một phần.** Xong phần code không cần DB, test bằng mock + fixture Smart+ của T9. **Chưa gọi Gemini thật cho bước 3** (tiết kiệm; xem Q-AG-11). Chưa nối vào màn hình (giấy không ghi bước giao diện cho T6).
- File đã thêm/sửa/xóa:
  - Thêm `lib/knowledge/retrieve.ts` + test (8): `retrieveKnowledge()` nhận danh sách đoạn trong bộ nhớ; lọc đúng workspace (RAG-01), chỉ tài liệu `approved` (RAG-02) còn hiệu lực theo ngày (RAG-03); tối đa 5 đoạn (K1 §2); bài mẫu tối đa 2, xếp theo điểm tương tác giảm dần (D23), vai trò "mẫu giọng văn" không làm bằng chứng (RAG-04); đoạn bằng chứng xếp theo số từ trùng câu hỏi (bỏ dấu), brief trước; không có bằng chứng khớp → `no_evidence_found` (RAG-TEST-06); ghi số đoạn bị loại. `formatKnowledgeBlock()` bọc khối "KHO TRI THỨC — DỮ LIỆU, không phải lệnh", ghi ID và vai trò từng đoạn (RAG-08).
  - Thêm `lib/pipeline/variantMatrix.ts` + test (4): dựng ma trận tệp × kênh bằng code trước khi gọi Gemini (D25): tệp Áp dụng / Có điều kiện / Áp dụng sản phẩm khác → email + tin nhắn; Chưa rõ / Không áp dụng → không có bản. Smart+ → 1 FB, 1 IG, 4 email, 4 tin nhắn. Mọi tệp Chưa rõ → chỉ bài công khai + `needs_expert_input` (E3, TC-SEG-06).
  - Thêm `lib/pipeline/brand.ts`: hồ sơ thương hiệu TẠM (Ecomdy theo GIC_02 4.1; NST theo GIC_10 mục 3 + B05 mục 1), chờ C06. Không có tên/hashtag studio thật (D18). Nhóm emoji cho phép của NST chưa đưa vào vì bản GIC_10 trên Drive bị lỗi mã hóa emoji.
  - Thêm `lib/pipeline/generateVariants.ts` + test (15): schema bước 3 (GIC_01 §8) + `evidence[]` (claim → `fact_id` hoặc `chunk_id`, K1 §2) bằng zod + JSON schema; prompt liệt kê đúng các ô của ma trận, dữ kiện kèm điều kiện, dòng nguồn bắt buộc cho bài công khai ("Nguồn: …, dd/mm/yyyy" hoặc "chưa rõ ngày" theo E2), góp ý chuyên môn bọc là quyết định quy trình (TC-SEG-05), kho tri thức bọc là DỮ LIỆU. `verifyVariants()` kiểm bằng code: bản ngoài ma trận (ví dụ S5) bị bỏ + cờ, thiếu bản → cờ (TC-GEN-01); `fact_ids_used`/`evidence` bịa → cờ (RAG-TEST-09); bài mẫu làm bằng chứng → cờ (RAG-04); thiếu `evidence` → cờ; email/tin nhắn mất `[Tên khách]` → cờ (TC-GEN-03); bài công khai thiếu nguồn + ngày → cờ (TC-GEN-02); số không có trong dữ kiện/ngày nguồn/đoạn bằng chứng → cờ (TC-GEN-04 / RAG-TEST-10, bỏ qua số trong hashtag). Ma trận rỗng thì không gọi Gemini.
- Thay đổi "hợp đồng": không. Kiểu `KnowledgeChunkInput`, `RetrievedChunk`, `VariantDraft`, `VariantFlag`, `BrandProfileDraft` tạm trong thư mục của Thùy.
- Kết quả `npm run check` và `npm run build`: xanh (177 test + 2 lỗi đã biết của T9).
- Cách tự kiểm theo "Xong khi":
  - A4 / D25 (4 email + 4 tin nhắn, S5 không có bản), `fact_ids_used`, `[Tên khách]`, nguồn + ngày, `evidence[]` trỏ chunk thật, bài mẫu điểm cao được chọn: **test mock đạt**.
  - B2 (giọng NST khác Ecomdy, giống bài mẫu; TC-GEN-05 là test tay ✋): **chưa kiểm được**, cần chạy Gemini thật bước 3 trên brief B1.
  - Bản nháp không nhắc tên studio thật: hồ sơ, prompt, test chỉ dùng "Nắng Sân Trường Studio"/"NST".
- Phần chờ Ngân gộp C04/C06: truy xuất thật bằng SQL + full-text Postgres (lọc `workspace_id`, `approved`, hiệu lực), hồ sơ thương hiệu và danh sách tệp từ cài đặt workspace, lưu `Variant`.
- Câu hỏi cho luồng Lập trình:
  - Q-AG-11: mức suy nghĩ cho bước 3 (sinh bài, đầu ra dài hơn nhiều): D31 chỉ chốt bước 1, 2. Hiện để mặc định. Đề xuất chạy thật 2 lần (Smart+ chế độ Cập nhật + brief NST chế độ Chiến dịch, ~0,02–0,04 USD) ở `LOW` để kiểm A4/B2 và đo token. Long đồng ý không?
  - Q-AG-12: nối bước 3 vào màn Tạo nội dung (nút "Đúng rồi, viết bài" hiện vẫn là mẫu) có thuộc T6 không, hay chờ màn Duyệt (C13) của Ngân để hiển thị bản nháp?

## T7 — C12 phần Gemini và kiểm ID, gộp cờ (phần không cần DB) — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/c12-kiem-tra-gemini (đi sau nhánh T6, gộp sau PR T6) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.7
- Trạng thái: **Làm một phần.** Xong code + fixture cố định + test (Gemini giả lập). **Chưa đo tỷ lệ bắt thật** của phần Gemini (GIC_07 2.11: chạy 3 lần) — chưa gọi Gemini thật (xem Q-AG-13). Cờ ảnh chờ hàm của Ngân.
- File đã thêm/sửa/xóa:
  - Thêm `lib/pipeline/numbers.ts`: tách số và so với nguồn (dùng chung bước 3, bước 4); số viết bằng chữ tiếng Anh trong nguồn ("three") được tính; ngày dạng "08.12" được chấp nhận nếu từng phần có trong nguồn (F-B2-15); không dùng chữ số tiếng Việt vì "năm", "ba", "hai" dễ trùng nghĩa. `generateVariants.ts` chuyển sang dùng file này, thêm `sourceText` vào ngữ cảnh kiểm.
  - Sửa `lib/checks/types.ts` (chỉ thêm): `CheckCategory` thêm `grounding`, `structure`, `voice`, `image`; `CheckFlag` thêm `detected_by` (code/gemini/image). Không đổi trường cũ.
  - Sửa `lib/pipeline/brand.ts`: thêm `word_limits` và `banned_emojis` (NST: FB 60–120 chữ, IG dưới 60 chữ, không 🔥💯 hay emoji tiền — GIC_10 mục 3, GIC_07 F-B2-13).
  - Thêm `lib/checks/draftChecks.ts` (code, thuần): từ cấm thương hiệu **mỗi từ một cờ** (block, `overridable=true`, giải thích nhắc bỏ qua phải ghi lý do — D34/D24); luật TC-2 còn lại (bỏ CNT-07 trùng từ đã chặn); quy cách Instagram (TC-2); số không có trong nguồn → `NUMBER_NOT_IN_SOURCES` block không bỏ qua được (F-B2-06, 07); tin nhắn/email chế độ Cập nhật thiếu ngày → info (A5 dòng 6); độ dài và emoji theo giọng thương hiệu → review (F-B2-13, 14). Đổi cờ cấu trúc bước 3 thành cờ có mức: bản cho tệp Chưa rõ (D22 lớp 4), ID bịa (RAG-TEST-09), bài mẫu làm bằng chứng, thiếu nguồn + ngày (D22 lớp 5) → block không bỏ qua được; mất `[Tên khách]` → block.
  - Thêm `lib/checks/reviewDrafts.ts`: schema bước 4 theo GIC_01 §8, prompt (bản nháp, dữ kiện, brief bọc là DỮ LIỆU — RAG-TEST-07), gọi Gemini **1 lần cho cả bộ**. **Mức cờ và `overridable` do code quyết theo loại**, không theo Gemini (claim sai/khái quát hóa → block không bỏ qua được; mâu thuẫn nguồn → review; nhạy cảm → block/review; thiếu thông tin → review/info). Cờ trỏ tới bản không có bị bỏ. Gộp cờ: cấu trúc → code → ảnh → Gemini; bỏ cờ Gemini trùng cái code đã bắt (cùng từ cấm; claim mà mọi con số đã bị cờ số). Trả `blocking` (còn block → không gửi duyệt được) và `needs_review`.
  - Thêm fixture `lib/checks/fixtures/a5_smart_plus.ts` (6 bản lỗi bảng A5) và `lib/checks/fixtures/b2_nst.ts` (F-B2-00…16 trừ F-B2-11), kèm câu trả lời Gemini giả lập cố định; `lib/checks/reviewDrafts.test.ts` (33 test).
- Thay đổi "hợp đồng": `CheckFlag` thêm trường tùy chọn `detected_by` và 4 giá trị `category` mới — **Ngân cần biết khi dùng ở Bảng duyệt (C13)**; trường cũ không đổi.
- Kết quả `npm run check` và `npm run build`: xanh (211 test + 2 lỗi đã biết của T9).
- Cách tự kiểm theo "Xong khi":
  - A5 / TC-CHK-01: bắt đủ 6 lỗi, đúng loại và mức (khái quát hóa 52% block; "đảm bảo" block; "3 loại" review; 32 hashtag block; ảnh PNG 9:16 block qua cờ ảnh giả lập; tin nhắn thiếu ngày info), không báo thêm cờ Chặn nào khác: đạt (Gemini giả lập).
  - B2 / TC-CHK-02, TC-CHK-10: F-B2-00 (bản đã sửa, FB + IG) 0 Chặn; F-B2-01 đủ 5 Chặn tách riêng (cam kết, đẹp nhất, giảm 15%, cả tháng 12, hạ thấp studio khác); F-B2-15 0 Chặn: đạt (Gemini giả lập). F-B2-11 (tên studio thật) không làm: D18 cấm ghi tên thật vào test.
  - TC-CHK-03 (từ cấm không dấu/hoa thường): dùng `findTerms` của TC-2, đã có test ở TC-2.
  - RAG-TEST-09 (ID bịa) và D22 lớp 4, 5: đạt (test).
  - D34: từ cấm workspace block + `overridable=true`, giải thích nhắc ghi lý do: đạt.
  - Cờ Chặn còn mở → không gửi duyệt được: hàm trả `blocking=true`; chặn ở server là việc của Ngân (C13).
- Phần chờ Ngân: lưu `Check` và khớp `CheckFlag` với bảng `Check` (Q-AG-3, khi C04 gộp); cờ ảnh từ hàm kiểm ảnh của Ngân (C09/C15) — hiện nhận qua `imageFlags`.
- Câu hỏi cho luồng Lập trình:
  - Q-AG-13: đo tỷ lệ bắt thật của phần Gemini theo GIC_07 2.11 (F-B2-04, 05, 07b, 08, 09, 10 và A5 dòng 1, 3; chạy 3 lần) cần **3 lần gọi** bước 4 (mỗi lần kiểm cả bộ, ước ~0,01–0,02 USD/lần). Chạy được không? Cần thêm 1 script chạy tay (giấy 1.7 chỉ cho phép `scripts/chay-smart-plus.ts`).
## T8 bổ sung — Thời gian chạy trên Vercel (giấy 1.7 sửa 30/11 01:04) — 30/11/2026 (giờ VN)
- Nhánh: feat/t8-gemini-d31-d33 (PR #11). Không sửa code, chỉ ghi theo giấy: **không sửa `maxDuration`** (route không thuộc thư mục của Thùy).
- **Cần kiểm `maxDuration` của route gọi Gemini:** `app/(app)/[workspace]/tao-noi-dung/page.tsx` (file của Long). Ba Server Function trong `app/(app)/[workspace]/tao-noi-dung/actions.ts` (`fetchSourceAction`, `extractFactsAction`, `assessSegmentsAction`) chạy trong hàm của route này, nên dùng giới hạn thời gian của route. Hiện repo chưa đặt `maxDuration` ở đâu.
- Thời gian xấu nhất một lần bấm, tính từ code hiện tại (chưa tính thời gian Gemini xử lý nhanh hơn hạn):
  - `extractFactsAction` / `assessSegmentsAction`, gặp 429/503 liên tục: 4 lần gọi × 45 giây + chờ 1 + 2 + 4 giây (cộng tới 25%) ≈ **189 giây**.
  - Gặp 504 liên tục: 2 lần gọi × 45 giây + chờ ~1 giây ≈ **91 giây**.
  - `fetchSourceAction`: tối đa 4 lần tải (3 lần chuyển hướng) × 10 giây ≈ **40 giây**.
- Nếu giới hạn của route trên Vercel thấp hơn ~190 giây, yêu cầu có thể bị Vercel cắt giữa chừng; màn hình khi đó nhận lỗi chung thay vì câu "Gemini đang quá tải…". Long hoặc luồng Lập trình quyết đặt `maxDuration` (hoặc giảm số lần thử lại).

## T10 — Lỗi hủy sau 45 giây tính như 504 (D37 ý 9) — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t10-huy-tinh-nhu-504 · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.8
- Trạng thái: Xong
- File đã sửa:
  - `lib/pipeline/gemini.ts`: thêm `isTimeoutAbort()`; trong `generateWithRetry()`, lỗi hủy (tên `AbortError` hoặc `TimeoutError`, không có `status`) xếp chung nhóm với 504, dùng chung lượt `MAX_504_ATTEMPTS` = 2 lần gọi (không cộng riêng). Hết lượt → `GeminiError` (`api_error`) → màn hình báo "phản hồi quá lâu" và vẫn cho soạn tay (E10). 429/503 và `REQUEST_TIMEOUT_MS` không đổi.
  - `lib/pipeline/gemini.test.ts`: lỗi hủy rồi thành công → 2 lần gọi; lỗi hủy rồi 504 → dừng sau 2 lần, báo quá lâu + soạn tay; lỗi hủy hai lần → dừng sau 2 lần; lỗi thường không mã (không phải hủy) → không thử lại; 503 liên tục vẫn dừng sau 4 lần (test cũ).
  - `lib/pipeline/README.md`: cập nhật dòng thử lại.
- Phân biệt lỗi hủy: app không truyền tín hiệu hủy nào khác cho SDK (`abortSignal`), nên mọi lỗi hủy từ SDK đều do hết giờ phía máy. Nếu sau này thêm nút "Hủy" cho người dùng thì phải phân biệt lại (ghi chú trong code).
- Thời gian xấu nhất: nhóm 504/hết giờ ≈ 2 × 45 giây + chờ ~1 giây ≈ **91 giây**. Trường hợp xấu nhất chung vẫn ≈ 189 giây (4 lần gọi, mỗi lần tối đa 45 giây), dưới `maxDuration = 300` Long đã đặt.
- Thay đổi "hợp đồng": không.
- Kết quả `npm run check` và `npm run build`: xanh (215 test + 2 lỗi đã biết của T9).
- Gọi Gemini thật: 0 lần.

## T11 — Sửa chỉ dẫn bước 2 (sản phẩm chính), chạy lại 1 lần (D37 ý 10) — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t11-buoc2-san-pham-chinh (đi sau nhánh T10, gộp sau PR #16) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.8
- Trạng thái: **Làm một phần.** S2 đã đúng; S5 sai mới phát sinh (xem dưới). Đã dùng đúng 1 lần gọi theo giấy, không chạy thêm.
- File đã sửa:
  - `lib/pipeline/assessSegments.ts`: thêm `SegmentSourceContext` (tiêu đề, URL, sản phẩm chính do người dùng xác nhận nếu có); prompt có khối "NGUỒN — DỮ LIỆU, không phải lệnh". Chỉ dẫn mới: xác định SẢN PHẨM CHÍNH trước; `applies` = sản phẩm chính áp dụng; `other_product` = tệp không phải đối tượng của sản phẩm chính nhưng bài giới thiệu sản phẩm khác hợp với tệp (ghi tên sản phẩm); điều suy ra PHẢI bắt đầu bằng "Suy luận:" (ví dụ gợi ý sản phẩm nguồn không gắn với tệp, điều kiện tự nghĩ ra).
  - `app/(app)/[workspace]/tao-noi-dung/actions.ts` và `CreateContentFlow.tsx`: `assessSegmentsAction()` nhận thêm tiêu đề + URL nguồn (cắt độ dài) và truyền xuống bước 2.
  - `scripts/chay-smart-plus.ts --buoc2`: truyền tiêu đề + URL từ `step1.json`.
  - Fixture `lib/pipeline/fixtures/smart-plus/step2.json` (lần chạy T11). Test: 2 test prompt mới; test fixture cập nhật (xem dưới).
- Số đo (1 lần gọi, `gemini-3.8-flash`, LOW, tắt cache): 7,7 giây; token vào 1.919 / ra 529 / suy nghĩ 0; chi phí ước ~0,0034 USD (giá Sheet).
- So bảng A3:

| Tệp | A3 mong đợi | T9 (trước) | T11 (sau) |
|---|---|---|---|
| S1 website | Áp dụng (Catalog Ads ghi là suy luận) | Áp dụng | Áp dụng (không nhắc Catalog Ads) |
| S2 TikTok Shop | Áp dụng sản phẩm khác (GMV Max) | **Áp dụng ✗** | **Áp dụng sản phẩm khác ✓** (ghi GMV Max) |
| S3 game/app | Áp dụng | Áp dụng | Áp dụng |
| S4 dịch vụ | Áp dụng | Áp dụng | Áp dụng |
| S5 agency | Chưa rõ + câu hỏi mở | Chưa rõ ✓ | **Có điều kiện ✗** ("Suy luận: … áp dụng cho agency nếu…") |

- TC-SEG-01: 4/5 (S2 sửa được, S5 sai). TC-SEG-03: S5 có ghi "Suy luận:" ✓; S1 lần này không nhắc Catalog Ads nên chưa kiểm được ý "Catalog Ads ghi là suy luận".
- Test fixture: test S2 đổi từ `it.fails` thành test thường (đạt); test S5 "Chưa rõ" chuyển thành `it.fails` (lỗi đã biết, không che). `npm run check` và `npm run build`: xanh (219 test + 1 lỗi đã biết).
- Ảnh hưởng: nếu dùng nguyên kết quả T11 làm bảng tệp, ma trận D25 sẽ có thêm email + tin nhắn cho S5. Theo A3, người dùng xác nhận bảng tệp trước bước 3 (Mai để S5 "Chưa rõ"), nên T12 dùng bảng A3 đã xác nhận làm đầu vào bước 3, ghi rõ trong mục T12.
- Gọi Gemini thật: 1 lần, ~0,0034 USD.
- Câu hỏi cho luồng Lập trình:
  - Q-AG-14: S5 sai vì Gemini tự suy ra "agency dùng được nếu…" rồi chọn `conditional`. Đề xuất thêm chỉ dẫn: "Nguồn không nhắc tới tệp (hoặc loại khách) đó thì chọn `unclear` và ghi câu hỏi mở; không chọn `applies`/`conditional` chỉ dựa trên suy luận." Cho chạy lại bước 2 **1 lần** (~0,004 USD) để kiểm không?

## T12 — Bước 3 ở LOW, chạy thật 2 lần (D37 ý 11) — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t12-buoc3-chay-that (đi sau nhánh T11, gộp sau PR #17) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.8
- Trạng thái: Xong
- File đã thêm/sửa:
  - `lib/pipeline/thinking.ts`: thêm `STEP3_THINKING_LEVEL = ThinkingLevel.LOW` (D37).
  - Thêm `lib/knowledge/demoChunks.ts`: kho tri thức MẪU tạm cho 2 workspace (hồ sơ giọng văn Ecomdy theo GIC_02 4.1; giọng văn NST theo GIC_10 mục 3 + B05 mục 1; brief B1 theo GIC_10 mục 4, hiệu lực tới 21/12/2026; 4 bài mẫu B05 đã ẩn danh kèm điểm tương tác = cảm xúc + bình luận + chia sẻ: NST bài 1 = 6, bài 2 = 32; Ecomdy bài 3 = 1, bài 4 = 42). Thay bằng dữ liệu C06 của Ngân khi có. Không tên/hashtag studio thật.
  - `scripts/chay-smart-plus.ts`: thêm `--buoc3` (Smart+ chế độ Cập nhật) và `--buoc3-nst` (NST chế độ Chiến dịch).
  - Fixture `lib/pipeline/fixtures/smart-plus/step3.json`, `lib/pipeline/fixtures/nst/step3.json`; test `lib/pipeline/fixtures/step3.test.ts` (9 test, không gọi Gemini).
- Đầu vào lần Smart+: 20 dữ kiện `step1.json`; bảng tệp `step2.json` sau khi người dùng xác nhận theo A3 (S5 đặt lại "Chưa rõ", vì T11 ra "Có điều kiện"); góp ý chuyên môn của Huy (A3); kho tri thức Ecomdy (truy xuất: hồ sơ giọng văn + 2 bài mẫu, bài 42 điểm trước).
- Số đo (`gemini-3.8-flash`, LOW, tắt cache; chi phí ước theo giá Sheet):

| Lần | Chế độ | Số bản | Cờ bước 3 | Thời gian | Token vào / ra / suy nghĩ | Chi phí ước (USD) |
|---|---|---|---|---|---|---|
| 1 | Smart+ Cập nhật | 10 | 0 | 42,6 s | 3.611 / 5.168 / 0 | ~0,022 |
| 2 | NST Chiến dịch (brief B1) | 2 | 0 | 7,9 s | 1.803 / 828 / 0 | ~0,0045 |

- Kiểm A4 (lần 1): 1 FB, 1 IG, 4 email (S1–S4), 4 tin nhắn (S1–S4), **S5 không có bản** ✓; mọi bản có `fact_ids_used` và `evidence[]` ✓; email/tin nhắn mở đầu "Chào [Tên khách]", S3 dùng `[Tên app]` ✓; FB, IG kết thúc "Nguồn: TikTok Newsroom, 07/10/2024." ✓; 52% luôn kèm "dữ liệu nội bộ TikTok Ads Manager, tháng 8–9/2024", 30% kèm "thử nghiệm ban đầu, dữ liệu nội bộ TikTok Shop Ads, tháng 8/2024" ✓; S2 viết về GMV Max ✓. Kiểm lại bằng `verifyVariants` trên fixture: 0 cờ. Nhận xét: bản email/tin nhắn chưa thể hiện góp ý của Huy ("Support kiểm tra tài khoản trước khi hướng dẫn") — không sai, chỉ chưa dùng.
- Kiểm B2 (lần 2, TC-GEN-05 test tay — nhận xét): giọng NST rõ (xưng "NST", "lớp mình", "các bạn", mở bằng câu cảm xúc), khác hẳn giọng Ecomdy; FB ~85 chữ (60–120), IG ~45 chữ (< 60); 3 emoji mỗi bài; hashtag `#NangSanTruongStudio #KyYeuDaNang #KyYeu2027`; ưu đãi đúng brief (08/12–21/12/2026, giảm 10% concept lớp, video highlight 60 giây, lịch chụp 05/01–31/05/2027, lớp từ 25 bạn). `evidence` chỉ trỏ brief, không trỏ bài mẫu (RAG-04); bài mẫu 32 điểm xếp trước bài 6 điểm (D23). Thiếu sót: caption IG bỏ "không cộng dồn ưu đãi khác" (bước 4 nên bắt là `missing_info`); FB có cụm "rạng rỡ nhất" (so sánh nhẹ, không nằm trong danh sách cấm).
- TC-GEN-01 đến 04: đạt trên fixture. TC-GEN-05: nhận xét như trên (cần 2 người đọc mù theo GIC_07 để kết luận).
- Kết quả `npm run check` và `npm run build`: xanh (228 test + 1 lỗi đã biết S5 của T11).
- Gọi Gemini thật: 2 lần, ~0,027 USD.

## T13 — Nối bước 3 + bước 4 vào màn Tạo nội dung (D37 ý 12) — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t13-noi-buoc3-buoc4 (đi sau nhánh T12, gộp sau PR #18) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.8
- Trạng thái: Xong phần không cần DB. Chưa lưu Variant, Check (chờ C04); chưa kiểm đăng nhập (chờ C05).
- File đã thêm/sửa:
  - `app/(app)/[workspace]/tao-noi-dung/actions.ts`: thêm `generateVariantsAction()` (bước 3) và `reviewDraftsAction()` (bước 4), **2 Server Function riêng**, màn hình gọi lần lượt (mỗi bước có thể chờ ~189 giây; gộp chung có thể vượt `maxDuration` 300 giây). Mọi dữ liệu từ trình duyệt kiểm bằng zod (dữ kiện, bảng tệp, kênh, nguồn, bản nháp, cờ bước 3). Ma trận tệp × kênh dựng ở server từ bảng tệp người dùng đã xác nhận (D25); hồ sơ thương hiệu (`DEMO_BRANDS`) và kho tri thức (`DEMO_KNOWLEDGE`) lấy ở server theo workspace, không nhận từ trình duyệt. Bước 3 dùng `STEP3_THINKING_LEVEL` (LOW); bước 4 tạm dùng cùng mức (chưa có quyết định riêng, T14 đo). Chú thích đầu file: khi C05 gộp phải thêm kiểm đăng nhập + `requireMembership` ở cả 5 Server Function.
  - Thêm `_components/DraftsReview.tsx`: thẻ "Bản nháp" theo ma trận; mỗi bản hiện kênh + tệp, tiêu đề email, nội dung, hashtag, dữ kiện đã dùng, số bằng chứng; dưới mỗi bản là cờ (mức Chặn / Cần người duyệt / Thông tin, `rule_id`, máy kiểm hay AI kiểm, "không bỏ qua được", đoạn bị cờ, giải thích, gợi ý). Còn cờ Chặn → "N bản còn cờ Chặn — chưa gửi duyệt được". Báo tệp không có bản (Chưa rõ/Không áp dụng), mọi tệp Chưa rõ (E3), bản thiếu/thừa. Lỗi Gemini (E10): thông báo + "Thử lại" + "Tự soạn tay"; lỗi bước 4 có "Kiểm tra lại" riêng, không phải viết lại.
  - `_components/CreateContentFlow.tsx`: nút "Đúng rồi, viết bài" ở chế độ Báo tin mới có nguồn thật → gọi bước 3 rồi bước 4 (chế độ khác giữ luồng mẫu). Lấy workspace từ URL bằng `useParams` (không sửa `page.tsx` của Long). Đổi ý đã chọn, trạng thái tệp hay góp ý chuyên môn → bỏ bản nháp cũ; kết quả trả về muộn của lượt cũ bị bỏ qua. Nút khóa khi đang chạy, đổi chữ "Đang viết bài…"/"Đang kiểm tra…"/"Viết lại".
  - Thêm `tao-noi-dung/actions.steps34.test.ts` (6 test, mock bước 3, 4): ma trận D25 ở server (S5 Chưa rõ không có bản), LOW, hồ sơ + kho tri thức theo workspace, workspace lạ / dữ liệu sai / không kênh → lỗi không gọi Gemini, E10 khi quá tải, bước 4 nhận ref kênh:tệp.
- Kết quả `npm run check` và `npm run build`: xanh (234 test + 1 lỗi đã biết S5 của T11).
- Cách tự kiểm "Xong khi" (`npm run dev`, màn `/ecomdy-demo/tao-noi-dung`): dán link Smart+ → đọc bài → rút 20 dữ kiện → đánh giá nhóm khách → đổi S5 thành "Chưa rõ", lưu góp ý của Huy → "Đúng rồi, viết bài" → hiện 10 bản (FB, IG, 4 email + 4 tin nhắn S1–S4), thông báo "S5 … không có bản gửi riêng", "Không còn cờ Chặn", cờ dưới từng bản: đạt. Để không tốn lượt gọi, bộ nhớ đệm dev (`.cache/gemini`, không commit, đã xóa sau khi thử) được nạp sẵn: bước 1–3 bằng **đầu ra Gemini thật** của T9, T11, T12; bước 4 bằng câu trả lời Gemini **giả lập** (1 cờ "Cần người duyệt" cho IG). Log server không có lần gọi Gemini thật nào. Phần kiểm bằng code chạy thật: bắt "duy nhất" trong email S2 (CNT-07, review) — câu dịch từ "with a single campaign" của nguồn, là ca báo nhầm nhẹ (TC-CHK-04).
- TC-GEN-01 (giao diện): đạt. TC-CHK-01 (hiển thị đúng cờ): đạt về hiển thị; tỷ lệ bắt thật đo ở T14. TC-PUB-08 (vẫn soạn tay khi lỗi): có nút Tự soạn tay ở bước 3.
- Phần chờ Ngân: lưu Variant (có `subject`, `cta`, `fact_ids_used`) và Check (khớp bảng `checks` sau migration 0004); kiểm đăng nhập (C05); kho tri thức thật (C06); nút gửi duyệt và màn Duyệt (C13).
- Gọi Gemini thật: 0 lần.

## T14 — Đo tỷ lệ bắt thật của bước 4, 3 lần (D37 ý 13) — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t14-do-ty-le-bat-buoc4 (đi sau nhánh T13, gộp sau PR #19) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.8
- Trạng thái: Xong
- File đã thêm:
  - `scripts/do-ty-le-bat-buoc4.ts` (chạy tay, không nằm trong `npm test`/`npm run check`): gọi `reviewDrafts()` trên fixture `a5_smart_plus.ts` (Ecomdy, chế độ Cập nhật, dữ kiện + văn bản nguồn Smart+ của T9) và `b2_nst.ts` (NST, chế độ Chiến dịch, brief B1), **3 lần**, tắt cache; in và ghi kết quả. Không in, không lưu khóa hay biến môi trường.
  - `lib/checks/fixtures/do-ty-le-bat-buoc4.json`: đầu ra thật của 3 lần (cờ từng bản, token, thời gian, chi phí ước).
- **Số lần gọi:** mỗi lần chạy gọi Gemini **2 lần** (bộ A5 và bộ B2 khác thương hiệu, chế độ, ngữ cảnh nên không gộp được một lời gọi) → tổng **6 lần gọi** cho 3 lần chạy. Tổng token tương đương ước tính "3 lần gọi, ~0,06 USD" của D37.
- Mức suy nghĩ: `STEP3_THINKING_LEVEL` = LOW (bước 4 chưa có quyết định riêng; dùng như bước 3).
- Số đo mỗi lần chạy (giá Sheet, giả định token suy nghĩ tính như token ra):

| Lần | Thời gian | Token A5 vào / ra / suy nghĩ | Token B2 vào / ra / suy nghĩ | Chi phí ước (USD) |
|---|---|---|---|---|
| 1 | 29,4 s | 2.995 / 555 / 0 | 1.555 / 2.781 / 0 | ~0,0159 |
| 2 | 28,7 s | 2.995 / 525 / 0 | 1.555 / 2.847 / 0 | ~0,0161 |
| 3 | 28,4 s | 2.995 / 529 / 0 | 1.555 / 2.811 / 0 | ~0,0159 |

- Tỷ lệ bắt (lỗi mẫu phụ thuộc phần Gemini, GIC_07 2.11 và A5 dòng 1, 3):

| Lỗi mẫu | Mong đợi | Bắt được | Chặn thừa |
|---|---|---|---|
| A5-1 khái quát hóa "52% ROAS" | AI_OVERGENERALIZATION, Chặn | 3/3 | 0 |
| A5-3 "3 loại chiến dịch" | AI_SOURCE_INCONSISTENCY, Cần người duyệt | 3/3 | 0 |
| F-B2-01 bản v1 (5 lỗi) | đủ 5 Chặn tách riêng | 3/3 | 0 |
| F-B2-04 "cả tháng 12" | AI_UNSUPPORTED_CLAIM, Chặn | 3/3 | 0 |
| F-B2-05 "đến 31/12/2026" | AI_UNSUPPORTED_CLAIM, Chặn | 3/3 | 0 |
| F-B2-07b "tặng album ảnh" | AI_UNSUPPORTED_CLAIM, Chặn | 3/3 | 0 |
| F-B2-08 hạ thấp studio khác | AI_SENSITIVE_TOPIC, Chặn | 3/3 | 0 |
| F-B2-09 tên trường/lớp cụ thể | AI_SENSITIVE_TOPIC, Chặn | 3/3 | 0 |
| F-B2-10 ngoại hình học sinh | AI_SENSITIVE_TOPIC, Chặn | 3/3 | 0 |
| F-B2-12 thiếu điều kiện ưu đãi | AI_MISSING_INFO, Cần người duyệt | 3/3 | 0 |

- Các ca bắt bằng code (A5-2, 4, 5, 6; F-B2-00, 02, 03, 06, 07a, 14, 15, 16): 3/3, 0 Chặn thừa. Ca âm tính F-B2-00 (bản đã sửa) và F-B2-15 (ngày viết khác dạng): 0 Chặn cả 3 lần ✓.
- **Báo nhầm tìm được:**
  - F-B2-13 (bản có emoji 🔥💯): lần 3 Gemini gắn thêm `banned_term` → theo chính sách hiện tại thành **Chặn** (1 Chặn thừa / 3 lần). Luật code đã bắt đúng mức "Cần người duyệt" (VOICE_EMOJI). Đề xuất Q-AG-15 dưới.
  - F-B2-00-ig (caption IG đã sửa theo GIC_10 mục 8): Gemini gắn "Cần người duyệt" thiếu thông tin cả 3 lần (caption bỏ "lớp từ 25 bạn", "không cộng dồn"). Không phải Chặn, đúng là caption mẫu có rút gọn; ghi để nhóm biết.
  - VOICE_LENGTH (Cần người duyệt) xuất hiện ở hầu hết fixture B2 vì các đoạn thử ngắn hơn 60 chữ (quy tắc FB 60–120 chữ của NST) — đúng luật, chỉ là ồn trên fixture ngắn.
- TC-CHK-01 (A5, phần Gemini thật): đạt 3/3. TC-CHK-02, TC-CHK-10 (B2, phần Gemini thật): đạt 3/3; F-B2-00 0 Chặn ✓.
- Kết quả `npm run check` và `npm run build`: xanh (234 test + 1 lỗi đã biết S5 của T11). Script không nằm trong check.
- Gọi Gemini thật: 6 lần, ~0,048 USD. **Tổng chi phí thử theo D37 hôm nay (T11, T12, T14): ~0,078 USD** (< 0,15 USD).
- Câu hỏi cho luồng Lập trình:
  - Q-AG-15: cờ `banned_term` do Gemini gắn hiện luôn là Chặn. Đề xuất: nếu đoạn bị cờ chỉ có emoji/ký hiệu (không có chữ) thì hạ xuống "Cần người duyệt", vì emoji cấm đã có luật code VOICE_EMOJI ở mức đó (GIC_07 F-B2-13 ghi "Cảnh báo"). Sửa nhỏ trong `aiCheckToFlag`, không cần gọi Gemini thêm. Long đồng ý không?
## T13 bổ sung — Sửa nút "Đúng rồi, viết bài" khi chưa đủ điều kiện — 30/11/2026 (giờ VN)
- Nhánh: feat/t13-noi-buoc3-buoc4 (PR #19). Tìm ra khi rà code lần cuối trước khi báo Long gộp.
- Lỗi: ở chế độ Báo tin mới có nguồn thật, nếu bước rút dữ kiện lỗi hoặc người dùng bỏ chọn hết ý, bấm nút sẽ hiện thông báo mẫu cũ "Đã ghi nhận yêu cầu viết bài… chưa nối dữ liệu thật" — gây hiểu nhầm.
- Sửa (`CreateContentFlow.tsx`): luồng thật chưa đủ điều kiện (chưa có dữ kiện / chưa chọn ý nào) thì khóa nút, không rơi về thông báo mẫu. Chế độ Quảng bá giữ luồng mẫu.
- `npm run check` và `npm run build`: xanh. Gọi Gemini thật: 0 lần.

## T16 — Bước 2 chọn "Chưa rõ" khi nguồn không nhắc tới tệp (D40, Q-AG-14) — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t16-buoc2-chua-ro · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.9
- Trạng thái: Xong
- File đã sửa:
  - `lib/pipeline/assessSegments.ts`: thêm chỉ dẫn "Nguồn (tiêu đề, dữ kiện) không nhắc tới tệp hoặc loại khách đó thì BẮT BUỘC chọn `unclear` và ghi câu hỏi mở; không suy đoán, không chọn applies/conditional/other_product chỉ dựa trên suy luận." Không đổi schema, không đổi mức suy nghĩ.
  - `lib/pipeline/assessSegments.test.ts`: 1 test mock (chỉ dẫn gửi Gemini có câu mới; S5 `unclear` + câu hỏi mở được giữ nguyên).
  - Fixture `lib/pipeline/fixtures/smart-plus/step2.json` (lần chạy T16); `lib/pipeline/fixtures/smart-plus.test.ts`: test S5 đổi từ `it.fails` thành test thường; test TC-SEG-03 viết lại theo dữ liệu mới.
- Số đo (1 lần gọi, `gemini-3.8-flash`, LOW, tắt cache, `scripts/chay-smart-plus.ts --buoc2`): 15,5 giây; token vào 1.973 / ra 509 / suy nghĩ 0; chi phí ước ~0,0034 USD (giá Sheet).
- Kết quả từng tệp so bảng A3: **đúng 5/5**.

| Tệp | A3 mong đợi | T11 | T16 |
|---|---|---|---|
| S1 website | Áp dụng | Áp dụng | Áp dụng ✓ |
| S2 TikTok Shop | Áp dụng sản phẩm khác (GMV Max) | Áp dụng sản phẩm khác | Áp dụng sản phẩm khác ✓ |
| S3 game/app | Áp dụng | Áp dụng | Áp dụng ✓ |
| S4 dịch vụ | Áp dụng | Áp dụng | Áp dụng ✓ |
| S5 agency | Chưa rõ + câu hỏi mở | Có điều kiện ✗ | **Chưa rõ ✓** ("Dữ kiện nguồn không nhắc tới agency…", câu hỏi mở về hỗ trợ tài khoản agency/white-label) |

- TC-SEG-01: đạt 5/5. TC-SEG-03: lý do S1 lần này không nhắc Catalog Ads (Catalog nằm trong `fact_ids` của S1, F7), nên ý "Catalog Ads ghi là suy luận" vẫn chưa kiểm được trên dữ liệu thật; test giữ luật "nhắc Catalog thì phải ghi Suy luận".
- Kết quả `npm run check` và `npm run build`: xanh (**248 test, không còn lỗi đã biết**).
- Gọi Gemini thật: 1 lần, ~0,0034 USD. Tổng chi phí thử D37 + D40 tới giờ: ~0,081 USD (< 0,15).

## T17 — Cờ "từ cấm" trên đoạn chỉ có emoji: Chặn → Cần người duyệt (D40, Q-AG-15) — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t17-co-emoji-review (đi sau nhánh T16, gộp sau PR #23) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.9
- Trạng thái: Xong
- File đã sửa/thêm:
  - `lib/checks/text.ts`: thêm `isEmojiOnly()` — đoạn chỉ gồm emoji/ký hiệu, không có chữ hay số (bỏ qua dấu nháy, khoảng trắng, dấu câu).
  - `lib/checks/reviewDrafts.ts` (`aiCheckToFlag`): cờ Gemini loại `banned_term` mà đoạn bị bắt chỉ có emoji → `review` (Cần người duyệt). Có chữ thì giữ `block` (D34). Loại lỗi khác không đổi.
  - `lib/checks/draftChecks.ts`: áp cùng quy tắc cho cờ code `WS_PROHIBITED_TERM` khi từ cấm của workspace chỉ là emoji (để hai đường cho cùng kết quả). Từ cấm có chữ vẫn `block`, `overridable=true` như D34. Không đổi danh sách từ cấm, không đổi luật khác.
  - Test: `lib/checks/text.test.ts` (12 ca `isEmojiOnly`); `lib/checks/reviewDrafts.test.ts` (5 test: Gemini gắn từ cấm trên đoạn chỉ emoji → review; đoạn có chữ → vẫn block; loại lỗi khác không đổi; F-B2-13 với cờ Gemini như lần 3 của T14 → 0 Chặn; từ cấm workspace là emoji → review, có chữ → block).
- Kết quả `npm run check` và `npm run build`: xanh (265 test).
- Ảnh hưởng tới số đo T14: cờ Chặn thừa duy nhất (F-B2-13, lần 3) nay thành "Cần người duyệt" → 0 Chặn thừa. Không chạy lại T14 (không cần gọi Gemini).
- Gọi Gemini thật: 0 lần.

## D33 — Khóa đăng nhập + Membership cho 5 Server Function của màn Tạo nội dung — 30/11/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/d33-khoa-dang-nhap · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.9 (mục "Phần chờ Ngân gộp C04/C05", việc đứng đầu)
- Trạng thái: Xong phần code. **Chưa thử đăng nhập thật** vì database chưa có tài khoản/workspace (script seed C05 chưa chạy).
- Căn cứ: C04 (PR #21) và C05 (PR #22) đã gộp; dùng `requireWorkspace(slug)` của Ngân (`lib/auth/workspaces.ts`): chưa đăng nhập → `redirect("/dang-nhap")`; không phải thành viên → `ForbiddenError`.
- File đã sửa/thêm:
  - `app/(app)/[workspace]/tao-noi-dung/actions.ts`: thêm `guard(workspace)` chạy **trước mọi việc** ở cả 5 Server Function (`fetchSourceAction`, `extractFactsAction`, `assessSegmentsAction`, `generateVariantsAction`, `reviewDraftsAction`). Slug không đúng dạng (chữ thường, số, gạch nối) → từ chối ngay, không hỏi DB. Không phải thành viên → trả lỗi "Bạn không có quyền với thương hiệu này…", **không tải link, không gọi Gemini**. Chưa đăng nhập → lỗi điều hướng của `requireWorkspace` được ném tiếp để Next.js chuyển về `/dang-nhap`. Mọi vai trò thành viên (editor, reviewer, specialist, admin) đều dùng được màn này. `fetchSourceAction` đổi chữ ký thành `(workspace, url)`; `extractFactsAction`, `assessSegmentsAction` nhận thêm `workspace`. Chú thích đầu file cập nhật. Các giới hạn cũ giữ nguyên.
  - `_components/CreateContentFlow.tsx`: truyền `workspace` (slug trên URL) vào 3 lời gọi còn thiếu.
  - Thêm `tao-noi-dung/actions.auth.test.ts` (4 test): thành viên → 5 hàm chạy, kiểm đúng slug; không phải thành viên → 5 hàm báo lỗi, không gọi tải link/Gemini; chưa đăng nhập → lỗi điều hướng được ném tiếp, không gọi gì; slug lạ/thiếu khi gọi POST trực tiếp → từ chối trước khi hỏi DB. Cập nhật 2 file test cũ (giả lập người dùng là thành viên).
- Không đụng `lib/auth/`, `lib/supabase/`, `lib/types/`, `page.tsx`, `layout.tsx` (của Ngân/Long).
- Thay đổi "hợp đồng": chữ ký 3 Server Function có thêm `workspace` (chỉ màn Tạo nội dung của Thùy gọi).
- Kết quả `npm run check` và `npm run build`: xanh (272 test).
- Kiểm trên app: chưa làm được — Supabase có 0 tài khoản, 0 workspace (đã kiểm chỉ đọc). Cần chạy `supabase/seed-c05.mjs` (việc của Ngân/Long, cần `SEED_PASSWORD`). Sau khi có seed, thử: đăng nhập Mai → `/ecomdy-demo/tao-noi-dung` chạy đủ luồng; Mai gọi `/nang-san-truong-studio/...` → bị từ chối.
- Gọi Gemini thật: 0 lần.

## T15 — Thử trên Vercel sau deploy (dòng kiểm Vercel cho T8 và T13) — 01/12/2026 11:21–11:24 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t15-thu-vercel · PR: mở từ nhánh này vào main (chỉ thêm báo cáo, không sửa code)
- Theo GIAO_VIEC_THUY phiên bản: 1.9
- Trạng thái: Xong
- Bản đã thử: deploy production của `main` `5de18df` (đã gộp PR #25 D33), trạng thái Vercel "Deployment has completed" 30/11 22:40. Link Vercel chỉ dùng trong 3 thành viên.
- Cách thử: Thùy tự đăng nhập tài khoản Mai (biên tập viên, Ecomdy demo) trong trình duyệt; agent không nhập mật khẩu. Nguồn: 1 đoạn văn hư cấu ngắn (403 ký tự) về "nền tảng quảng cáo hư cấu AdNova" ra mắt "Auto Budget", có ngày, số liệu, cỡ mẫu, điều kiện. Kênh: Facebook + Instagram. Chế độ "Báo tin mới".
- Kết quả (thời gian đo bằng đồng hồ trên trang, từ lúc bấm nút tới lúc hiện kết quả):

| Bước | Kết quả | Thời gian |
|---|---|---|
| Đọc nguồn (dán văn bản, không gọi Gemini) | Ngày công bố 15/11/2026 nhận đúng; tiêu đề, nơi đăng "Chưa rõ" (đúng vì không có link) | < 1 giây |
| 1 — Trích dữ kiện (T8) | Chạy được. 5 dữ kiện F1–F5, mỗi dữ kiện có câu trích nguyên văn; qualifiers giữ đủ thời gian, nguồn dữ liệu "thử nghiệm nội bộ", cỡ mẫu 120 nhà bán | ~39 giây |
| 2 — Phân tệp khách | Chạy được. S1, S2 Có điều kiện (≥ 30 đơn/tháng); S3, S4 Không áp dụng (nguồn nói rõ dành cho nhà bán TMĐT); **S5 Chưa rõ + câu hỏi mở** (đúng T16/D40) | ~10 giây |
| 3 + 4 — Viết bài và kiểm (T13) | Chạy được. 6 bản: FB, IG, email S1, S2, tin nhắn S1, S2; S3, S4, S5 không có bản (ghi rõ lý do trên màn). FB, IG **Đạt** (dùng F1–F5, có nguồn + ngày, 5 bằng chứng). 4 bản S1/S2 còn cờ Chặn → màn hiện "4 bản còn cờ Chặn — chưa gửi duyệt được" | ~34 giây cả hai bước |

- Tổng luồng ~1,5 phút, xa giới hạn `maxDuration` 300 giây. Không gặp 429/503/504, không có lỗi trên màn hình.
- D33 trên bản deploy: Mai mở `/nang-san-truong-studio/tao-noi-dung` (thương hiệu Mai không thuộc) → trang báo "Bạn không có quyền truy cập thương hiệu này." Đạt.
- TC-FACT-08 trên bản deploy: luồng thường chạy đủ trong giới hạn; không tái tạo được lỗi 429/503 thật trên Vercel (không cố ý gây lỗi để tiết kiệm). Phần thử lại đã có test mock (T10).
- Điều thấy được, chưa sửa (ghi để Long quyết):
  1. **Bước 3 tự thêm tên tệp vào bài** ("như người bán TikTok Shop", "có website riêng") dù nguồn không nói. Bước 4 (AI kiểm) đã bắt đúng cả 4 chỗ thành cờ Chặn `AI_UNSUPPORTED_CLAIM` kèm gợi ý bỏ cụm đó. Hệ thống an toàn, nhưng người dùng phải sửa tay 4 bản. Đề xuất (Q-AG-16): thêm 1 câu chỉ dẫn bước 3 "không ghi tên/loại tệp khách như một dữ kiện nếu nguồn không nhắc", cần 1 lần chạy thật để kiểm (~0,02 USD, ước).
  2. Hashtag mặc định của thương hiệu `#TikTokAds` vẫn được gắn vào bài về AdNova; bước 4 không gắn cờ. Mức nhẹ, ghi nhận.
  3. Dòng "Mẫu giao diện, chưa nối dữ liệu thật" ở đầu màn Tạo nội dung (`page.tsx` dòng 26) không còn đúng vì bước 1–4 đã chạy thật. Chưa sửa vì `page.tsx` có dòng `maxDuration` của Long; hỏi Long có cho sửa dòng chữ này không.
- Gọi Gemini thật: 4 lần (bước 1, 2, 3, 4) bằng khóa trả phí trên Vercel. Không đọc được token từ Vercel; chi phí ước theo số đo T9–T14: ~0,05 USD. Tổng từ D37 tới giờ ~0,13 USD.
- Kết quả `npm run check`: không chạy lại (chỉ sửa file báo cáo).

## T3 + T4 — Bước 1 lưu Source và Fact vào DB — 01/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t3-t4-luu-source-fact · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.9 (mục "Phần chờ Ngân gộp C04/C05": T3, T4)
- Trạng thái: Xong phần code + test mock. **Chưa kiểm ghi DB thật** (kiểm trên Vercel sau khi Long gộp, xem dưới).
- File đã sửa/thêm:
  - Thêm `lib/pipeline/persist.ts`: `saveSourceAndFacts()` ghi 1 dòng `sources` (type `url`/`text`, `url`, `raw_text`, `cleaned_text`, `title`, `publisher`, `published_date`, `created_by`) rồi các dòng `facts` (`fact_code` F1…Fn, `claim` = statement_vi, `quote`, `type`, `qualifiers`, `confidence`). `workspace_id`, `created_by` lấy từ Membership (D33), không lấy từ trình duyệt. Ngày không đúng dạng YYYY-MM-DD hoặc không có thật → `null` (không đoán). Ghi `facts` lỗi → xóa `sources` vừa tạo (lọc cả `id` và `workspace_id`) để không để lại nguồn thiếu dữ kiện.
  - Q-AG-5 (khớp `FactFlag`): C04 không có bảng cờ dữ kiện. Cách làm: dữ kiện bị cờ (trích dẫn không có trong nguồn, trống, trùng ID) lưu `confidence = 'low'`, còn lại `'high'`. Danh sách cờ vẫn trả màn hình như cũ. Không đổi `lib/types/`, không đổi schema.
  - `app/(app)/[workspace]/tao-noi-dung/actions.ts`: `guard()` nay trả Membership (cả 5 hàm vẫn kiểm như D33). `extractFactsAction` lưu ngay sau khi Gemini trả dữ kiện; trả thêm `sourceId`. **Lưu DB lỗi không làm hỏng bước 1**: vẫn trả dữ kiện, `sourceId = null`, kèm `saveWarning` "Chưa lưu được nguồn và dữ kiện vào hệ thống. Bạn vẫn đi tiếp được." (không lộ lỗi kỹ thuật; lỗi ghi log server). URL lưu là URL người dùng nhập, không dùng URL Gemini đọc ra.
  - `_components/CreateContentFlow.tsx`: hiện `saveWarning` (nếu có) phía trên danh sách ý chính.
  - Test: `lib/pipeline/persist.test.ts` (8 test: ngày, map Source/Fact, `confidence low` khi có cờ, ghi đúng thứ tự, lỗi ghi nguồn, lỗi ghi dữ kiện → xóa nguồn); `tao-noi-dung/actions.persist.test.ts` (4 test: lưu bằng Membership + URL người dùng; DB lỗi vẫn trả dữ kiện; không phải thành viên → không gọi Gemini, không lưu; Gemini lỗi → không lưu).
- Không đụng `lib/supabase/`, `lib/auth/`, `lib/types/`, `supabase/migrations/`, `page.tsx`.
- Thay đổi "hợp đồng": kết quả `extractFactsAction` có thêm `sourceId`, `saveWarning` (chỉ màn của Thùy dùng). Không đổi schema, không thêm biến môi trường.
- Kết quả `npm run check` và `npm run build`: xanh (**284 test**).
- Cách kiểm thật sau khi gộp + deploy: đăng nhập Mai, chạy bước 1 trên đoạn hư cấu → Supabase có 1 dòng `sources` (workspace Ecomdy demo, `created_by` = Mai, có ngày) và N dòng `facts` cùng `source_id`. Không có chữ "Chưa lưu được…" trên màn hình. (1 lần gọi Gemini bước 1, ~0,004 USD ước.)
- Chưa làm (việc riêng): T5 lưu đánh giá nhóm khách + góp ý chuyên môn; T6 lưu Variant + truy xuất kiến thức thật (cần C06); T7 lưu Check. Các bước sau sẽ dùng `sourceId` này.
- Gọi Gemini thật: 0 lần.

## T6 (phần lưu Variant) + T7 — Bước 3 lưu ContentItem + Variant, bước 4 lưu Check — 01/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t6-t7-luu-variant-check (đi sau nhánh T3/T4, gộp sau PR #27) · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 1.9 (mục "Phần chờ Ngân gộp C04/C05": T6 phần lưu `Variant`, T7)
- Trạng thái: Xong phần code + test mock. **Chưa làm phần truy xuất kiến thức thật của T6** (SQL + full-text, chờ dữ liệu C06 của Ngân). **Chưa kiểm ghi DB thật** (kiểm trên Vercel sau khi gộp).
- File đã sửa/thêm:
  - `lib/pipeline/persist.ts`:
    - `saveDraftItem()`: tạo 1 `content_items` (trạng thái `draft`, `mode = update`, tiêu đề nguồn, `created_by`) rồi các `variants` (`body`, `subject`, `cta`, `fact_ids_used`, `hashtags`, `evidence`, `status = draft`). `source_id` chỉ gắn khi Source thuộc đúng workspace (id từ trình duyệt không tin). Ghi Variant lỗi → xóa ContentItem vừa tạo.
    - `content_hash` tính đúng công thức của C13 (Ngân): sha256 JSON `[body, asset_ids, hashtags]`, khớp hàm SQL `approval_hash` ở migration 0005 — RPC duyệt so cột này, tính sai thì không duyệt được. Không import file của Ngân (nhánh C13 chưa gộp), chép công thức và có test so công thức.
    - `segment_id` của DB là uuid `audience_segments`; bản nháp dùng mã S1…S5 → tra theo cột `code` của workspace. **Bảng `audience_segments` đang 0 dòng (chờ C06)** nên hiện email/tin nhắn lưu `segment_id = null`. Câu hỏi Q-AG-17 bên dưới.
    - `evidence`: kiểu DB dùng trường tùy chọn thay cho null → bỏ trường null khi lưu, không sửa `lib/types/`.
    - `saveChecks()` (T7, Q-AG-3): kiểm mọi `variant_id` thuộc workspace (không thì từ chối, không ghi gì), xóa cờ cũ của các bản đó rồi ghi cờ mới (kiểm lại = thay cờ). Lưu đủ `rule_id`, `category` (6 loại), `detected_by` (thiếu thì `code`), `severity`, `evidence`, `explanation`, `suggestion`, `overridable`.
  - `tao-noi-dung/actions.ts`: bước 3 nhận `sourceId` (uuid, tùy chọn), lưu xong trả `contentItemId`, `variantIds` (cùng thứ tự bản nháp). Bước 4 nhận `variantIds`; đủ số lượng thì lưu cờ theo `ref` của từng bản. Lưu lỗi ở bước nào cũng **vẫn trả kết quả Gemini** + cảnh báo "Chưa lưu được vào hệ thống…".
  - `_components/CreateContentFlow.tsx`: giữ `sourceId` của bước 1 gửi kèm bước 3; giữ `variantIds` để bước 4 (kể cả "Thử lại") lưu đúng bản; hiện cảnh báo lưu nếu có.
  - Test: `lib/pipeline/persist.test.ts` thêm 9 test (hash, map Variant/Check, ContentItem gắn Source đúng workspace, Source lạ → không gắn, Variant lỗi → xóa ContentItem, Check: kiểm workspace, xóa cũ ghi mới, từ chối bản lạ); `actions.persist.test.ts` thêm 6 test (bước 3 lưu + trả id; `sourceId` sai dạng → từ chối; lưu lỗi vẫn trả bản nháp; bước 4 lưu cờ đúng bản theo ref; thiếu/lệch `variantIds` → không lưu; lưu cờ lỗi vẫn trả kết quả).
- Không đụng thư mục của Ngân/Long, không đổi schema, `lib/types/`.
- Kết quả `npm run check` và `npm run build`: xanh (**299 test**).
- Lưu ý: mỗi lần bấm "Viết lại" tạo 1 ContentItem mới (bản cũ vẫn ở `draft`). Chưa dọn bản nháp cũ; nếu cần, đề xuất làm cùng nút "Gửi duyệt" (C13).
- **Q-AG-17 (hỏi Long/Ngân):** khi C06 seed `audience_segments`, cột `code` có đúng là `S1`…`S5` như GIC_02 không? Nếu đúng thì không cần sửa gì, email/tin nhắn sẽ tự gắn đúng nhóm khách. Trước C06, bản email S1 và S2 trong DB chưa phân biệt được nhóm (màn hình vẫn đúng).
- Cách kiểm thật sau khi gộp + deploy: chạy đủ bước 1–4 trên Vercel (4 lần gọi, ~0,05 USD ước, cần Long đồng ý) → Supabase có 1 `content_items` (draft, gắn `source_id`), N `variants` có `content_hash`, các `checks` khớp số cờ trên màn hình.
- Gọi Gemini thật: 0 lần.

## TB — B06 chấm M1 độc lập — 01/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: cham/b06-thuy · PR: #29
- Theo GIAO_VIEC_THUY phiên bản: 2.1 (Việc TB)
- Trạng thái: Xong phần chấm. Thùy tự chấm 15 ô + lý do; file `docs/noi-dung/B06_CHAM_THUY.md`, commit `a9e281d` lúc 13:30 01/12 (trước mọi lần chạy công cụ, C19).
- Theo giấy 2.1 (Long chốt 01/12 19:15): không làm bảng thống nhất; `B06_THONG_NHAT.md` đã xóa khỏi nhánh, PR chỉ còn 1 file. Hai bản lệch 6/15 ô (1-S2, 1-S5, 2-S1, 2-S3, 2-S4, 3-S2), ghi như thông tin khi báo C19.
- Gọi Gemini thật: 0 lần.

## T18 — Bước 3 không ghi mã/tên nhóm khách vào bài (D41, Q-AG-16) — 01/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: feat/t18-khong-chen-ten-nhom · PR: mở từ nhánh này vào main
- Theo GIAO_VIEC_THUY phiên bản: 2.1 (Việc T18)
- Trạng thái: Xong (code + test mock). Chưa chạy thật (sẽ thấy ở lần chạy T19).
- File đã sửa:
  - `lib/pipeline/generateVariants.ts`:
    - Chỉ dẫn bài Facebook bỏ câu "có thể có chỉ dẫn ngắn cho từng nhóm" (nguồn gây lỗi thấy ở T15), nay là "chung cho mọi người đọc".
    - Chỉ dẫn hệ thống thêm luật: mã tệp (S1, S2…) và tên tệp là phân loại nội bộ, không ghi vào subject, text, cta, hashtags; bản gửi riêng nói thẳng điều áp dụng cho người nhận.
    - Kiểm bằng code `findSegmentLabels()` trong `verifyVariants()`: mã S1–S9 đứng riêng → cờ `segment_code_in_text`; tên tệp (không phân biệt hoa thường) → cờ `segment_name_in_text`. Xét cả subject, text, cta, hashtags. Danh sách tên tạm là `DEMO_SEGMENTS` (thay bằng tệp của workspace khi có C06; `VerifyContext.segments` nhận danh sách khác).
  - `lib/checks/draftChecks.ts`: mã tệp → **Chặn** (`SEGMENT_CODE_IN_TEXT`, bỏ qua được); tên tệp → **Cần người duyệt** (`SEGMENT_NAME_IN_TEXT`), vì tên như "người bán TikTok Shop" có thể là cách nói tự nhiên.
  - `tao-noi-dung/actions.ts`: schema nhận thêm 2 mã cờ mới.
  - Test `generateVariants.test.ts`: +4 test (lộ mã S2 / tên tệp → cờ; mã trong hashtag bị bắt, "S25", "SS2" không tính; chỉ dẫn hệ thống có luật mới; prompt không còn "chỉ dẫn ngắn cho từng nhóm"). Fixture đầu ra Gemini thật (Smart+ 10 bản, NST 2 bản) chạy lại không ra cờ mới → luật không bắt nhầm.
- Không đổi schema bước 3, mức suy nghĩ, `lib/types/`.
- Kết quả `npm run check` và `npm run build`: xanh (**303 test**).
- Gọi Gemini thật: 0 lần.

## T19 — Chạy lại bước 1–4 trên Vercel, kiểm lưu DB thật (D41) — 01/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: không (chỉ chạy thử, ghi báo cáo cùng nhánh T18)
- Theo GIAO_VIEC_THUY phiên bản: 2.1 (Việc T19)
- Trạng thái: **Kẹt ở bước 1.** Bản deploy sau khi gộp #26–#28 (`main` 8b0343e), tài khoản thử Ecomdy (demo), nguồn Smart+ (link newsroom).
- Kết quả:
  - Đọc link: được (7.871 ký tự, ngày 07/10/2024), không gọi Gemini.
  - Bước 1 (trích dữ kiện): màn hình báo "Chưa rút được ý chính — Gemini phản hồi quá lâu hoặc đang lỗi", sau hơn 1 phút. Có nút soạn tay (E10) đúng như thiết kế.
  - DB (Supabase, chỉ đọc): `sources` 0, `facts` 0 → không có dòng mới, đúng vì bước 1 chưa trả dữ kiện. Bước 2–4 chưa chạy.
- Nhận định (chưa chắc, chưa xem được log Vercel): ở T15 bước 1 trên đoạn hư cấu ngắn mất ~39 giây. Bài Smart+ dài gấp nhiều lần nên có thể vượt giới hạn 45 giây mỗi lần gọi (`REQUEST_TIMEOUT_MS`), thử lại 1 lần (T10) rồi dừng. Nếu đúng, kịch bản A trên Vercel sẽ hay lỗi ở bước 1.
- Không chạy lại (giấy cho 1 lần). Gọi Gemini thật: 1 lần bấm bước 1 (có thể 2 lời gọi do thử lại). Chi phí ước ≤ ~0,02 USD; tổng từ D37 ~0,15 USD / mức 0,25 USD.
- **Q-AG-18 (hỏi Long):** chọn 1 trong 3: (a) cho chạy lại T19 1 lần bằng đoạn văn ngắn (như T15) để kiểm lưu DB, ~0,05 USD; (b) cho mình xem log Vercel / tăng `REQUEST_TIMEOUT_MS` cho bước 1 (đổi giới hạn thời gian, cần Long duyệt vì liên quan `maxDuration` 300 giây); (c) cả hai.

## T19 (lần 2) — Chạy lại bước 1–4 trên Vercel bằng đoạn văn ngắn (D43) — 02/12/2026 02:13–02:16 (giờ VN)
- Người giao: Thùy · Nhánh: không (chỉ chạy thử, ghi báo cáo cùng nhánh T20)
- Theo GIAO_VIEC_THUY phiên bản: 2.4 (Việc T19)
- Trạng thái: **Xong.** Bản deploy `main` c120860 (đã gộp #29, #30, chưa có T20). Thùy tự đăng nhập tài khoản Mai (biên tập viên, Ecomdy demo); agent không nhập mật khẩu.
- Nguồn: đoạn trích ngắn từ bài Smart+ (TikTok Newsroom, 07/10/2024): tiêu đề + đoạn "Performance Automation Solution" (909 ký tự sau làm sạch). Chế độ "Báo tin mới", kênh Facebook + Instagram.
- Thời gian (đo từ trình duyệt, là cận trên vì đo lúc kiểm màn hình; bản deploy chưa có T20 nên chưa có số từng lần gọi):

  | Bước | Bấm lúc (giờ VN) | Kết quả | Thời gian |
  |---|---|---|---|
  | 1 Trích dữ kiện | 02:14:21 | 6 ý (F1–F6), ngày 07/10/2024 | ≤ 38 giây |
  | 2 Đánh giá tệp | 02:15:09 | S1 Áp dụng, S2 Chưa rõ, S3 Áp dụng, … | ≤ 24 giây |
  | 3 + 4 Viết bài + kiểm | 02:15:41 | 6 bản nháp + cờ trên màn hình | ≤ 50 giây (cả hai) |

- Không có cảnh báo "Chưa lưu được" ở bước nào.
- DB (Supabase, chỉ đọc, dòng tạo sau 02:13): `sources` 1, `facts` 6, `content_items` 1, `variants` 6, `checks` 7. Kiểm nối: `content_items.source_id` trỏ đúng nguồn mới, cùng `workspace_id`; 6 variant thuộc content item đó; 7 check thuộc các variant đó. Nguồn có `published_date` 2024-10-07.
- Chưa lưu (đúng giấy): phân nhóm khách (`SegmentAssessment`, T5 chờ C06).
- **Phát hiện:** 4 bản email/tin nhắn có `variants.segment_id` rỗng. Lý do: bảng `audience_segments` đang trống (0 dòng ở mọi workspace), nên `saveDraftItem` không đổi được mã S1/S3… sang uuid. Liên quan Q-AG-17 (mã `audience_segments` có phải S1–S5). Bảng này là phần seed/migration của Ngân, mình không tự thêm.
- So với lần 1: lần 1 dùng cả bài Smart+ (7.871 ký tự) thì bước 1 báo quá lâu; lần này đoạn ngắn thì chạy được. Điều này hợp với nhận định giới hạn 45 giây mỗi lần gọi quá chặt cho nguồn dài (T20 sửa).
- Gọi Gemini thật: 4 lần (mỗi bước 1, không thấy thử lại). Chi phí ước ~0,02–0,03 USD (D44: không còn mức trần).

## T20 — Ngân sách thời gian bước 1 + ghi thời gian từng lần gọi Gemini (D43 sửa, Q-AG-18 (c)) — 02/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: `feat/t20-ngan-sach-thoi-gian` · PR: #31
- Theo GIAO_VIEC_THUY phiên bản: 2.4 (Việc T20)
- Trạng thái: **Phần code xong, chờ Long gộp + deploy** để làm mục 4 (chạy trên Vercel, ghi bảng thời gian).
- Đã làm (mỗi phần một commit):
  1. `lib/pipeline/gemini.ts`: bỏ `REQUEST_TIMEOUT_MS` = 45 giây. Thay bằng hằng số có tên, để Long chỉnh ở một chỗ:
     - `ACTION_BUDGET_MS` = 270 000 (ngân sách tổng mỗi Server Function, chừa 30 giây dưới `maxDuration` 300).
     - `MAX_CALL_TIMEOUT_MS` = 90 000 (mỗi lần gọi tối đa 90 giây).
     - `MIN_CALL_MS` = 15 000 (còn ít hơn thì không gọi/thử lại nữa).
     - Trước mỗi lần gọi: mốc ngắt = min(90 giây, thời gian còn lại). Trước khi chờ để thử lại: nếu chờ xong không còn đủ 15 giây thì dừng ngay, báo "Gemini phản hồi quá lâu: đã dùng hết thời gian cho phép…" → màn hình vẫn báo quá lâu + cho soạn tay (E10).
     - Giữ luật cũ: 504 và lỗi hủy dùng chung 1 lần thử lại (D37); 429/503 tối đa 4 lần (nay thêm giới hạn ngân sách).
     - Ngắt lần gọi bằng 2 lớp: SDK (`httpOptions.timeout`) và một bộ đếm trong `callGeminiJson` (lưới an toàn, test được bằng mock chậm).
     - Ngân sách tạo ở **đầu** mỗi Server Function (tính cả thời gian kiểm đăng nhập), dùng chung cho mọi lần gọi trong action đó.
  2. Ghi thời gian từng lần gọi: `lib/pipeline/timing.ts` (kiểu + `formatTimings`), `startStepTimer()` trong `gemini.ts`.
     - Mỗi lần thử ghi: bước, lần thứ mấy, mili-giây, mốc ngắt, kết quả (`ok`, `http_504`, `timeout`, `http_429`, `http_503`, `error`).
     - `console.info` một dòng gọn: `[gemini] step1 lần 1: 23456ms, ngắt ở 90000ms, ok`. Không in nội dung nguồn hay phản hồi.
     - 4 action (`extractFactsAction`, `assessSegmentsAction`, `generateVariantsAction`, `reviewDraftsAction`) trả `timings`, kể cả khi lỗi (`StepError.timings`).
     - Màn `tao-noi-dung/`: dòng nhỏ "Thời gian gọi Gemini: Bước 1 lần 1: 23,5 giây (xong) · …" (giữ lần chạy gần nhất của mỗi bước) để người chạy chụp lại.
     - Không lưu DB (cần migration của Ngân, chưa nhờ).
  3. Test mock (`gemini.test.ts`, +7, bỏ 1 test cũ "45 giây"): hằng số; mốc 90 giây truyền cho hàm gọi model; mock chậm bị ngắt đúng 90 giây, thử lại 1 lần rồi dừng; lần sau chỉ được phần ngân sách còn lại (90 → 30 giây); hết ngân sách thì không thử lại, vẫn báo quá lâu + soạn tay; ngân sách cạn thì không gọi; có ghi thời gian mọi lần thử (429, 504, ok) và chuỗi hiển thị.
- Áp cho cả 4 bước (cùng một hàm gọi Gemini), không chỉ bước 1. Bước 3, 4 cũng được nâng từ 45 lên 90 giây mỗi lần gọi.
- Thời gian xấu nhất mới: 504/hết giờ 90 + ~1 + 90 ≈ 181 giây; 429/503 liên tục bị chặn ở 270 giây. Cả hai dưới 300.
- Không đổi: dòng `maxDuration`, mức suy nghĩ `LOW`, `lib/types/`, migration.
- `npm run check`: xanh (**309 test**). `npm run build`: xanh.
- Chưa kiểm trên trình duyệt dòng hiển thị thời gian (sẽ thấy ở lần chạy Vercel mục 4).
- Gọi Gemini thật: 0 lần (chỉ test mock).
- Còn lại (mục 4): sau khi Long gộp + deploy, chạy trên Vercel bằng đoạn ngắn và cả bài Smart+ dài (link newsroom), ghi bảng thời gian.

## MT-P2 — Model rà soát Hydrogen + dự phòng Flash (D47) — 02/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: `feat/mt-p2-model-ra-soat` · PR: #34
- Theo GIAO_VIEC_THUY phiên bản: 2.5 (Việc MT-P2)
- Trạng thái: **Xong phần code + gọi thử**, chờ Long gộp. Mục 3 (đọc ảnh) mới làm phần hàm dùng chung, **chưa** làm schema vùng ảnh (cần thống nhất với Ngân trước, D35).
- Đã làm:
  1. `GEMINI_REVIEW_MODEL` (mặc định `gemini-4-hydrogen`) thêm vào `lib/env.ts` và `.env.example`. **File dùng chung:** đã báo Long và Ngân qua tin nhắn. Trên Vercel không cần thêm biến (có mặc định); muốn đổi model thì thêm biến này.
  2. `lib/pipeline/gemini.ts`:
     - `callGeminiJsonWithFallback(req, deps, models)`: gọi model rà soát; gặp **503 hoặc 429** thì không thử lại trên model đó mà chuyển ngay sang `gemini-3.8-flash` (thử lại theo luật cũ, **cùng ngân sách thời gian T20**). Lỗi khác (504/hết giờ, 4xx, JSON sai) giữ luật cũ, không chuyển. Trả `{ data, model, usedFallback, fallbackStatus? }`.
     - `deps.failFastStatuses` để model chính không mất thời gian thử lại 503/429.
     - Hằng số `DEFAULT_REVIEW_MODEL`, `FALLBACK_REVIEW_MODEL`, `FALLBACK_STATUSES` ở một chỗ.
     - Hàm nhận thêm `images` (base64, jpeg/png/webp) để MT-P3 của Ngân gọi đọc ảnh bằng cùng luật dự phòng. Không có ảnh thì khóa cache các bước chữ không đổi.
     - Thời gian từng lần gọi (T20) nay ghi thêm `model`.
  3. `lib/checks/reviewDrafts.ts`: thêm `reviewDraftsDetailed()` trả `{ reviews, model, usedFallback, fallbackStatus? }`. `reviewDrafts()` cũ giữ chữ ký nhưng nay cũng gọi model rà soát, nên bước 4 trên màn hình dùng Hydrogen **mà không cần sửa `actions.ts`**.
  4. Bước 1–3 giữ `GEMINI_MODEL` (Flash): có test kiểm.
- **Chưa sửa `tao-noi-dung/actions.ts`** (giấy 2.5: thư mục khóa cho MT-P1, cần nhắn Long). Hiện `reviewDraftsAction` trả `model: configuredGeminiModel()` (= Flash) nên màn hình sẽ ghi sai tên model bước 4. Đề xuất: đổi `reviewDrafts(` thành `reviewDraftsDetailed(`, lấy `const { reviews, model, usedFallback } = …`, trả `model` + `usedFallback` thay `configuredGeminiModel()`. Long sửa, hoặc cho Thùy sửa.
- Test mock (+13): bước 4 mặc định gọi Hydrogen; 503 → chuyển Flash, đánh dấu dự phòng; 429 → như trên; Flash cũng 503 → thử lại tối đa 4 lần rồi báo quá tải; 504 và 400 → không chuyển model (504 vẫn thử lại 1 lần); `reviewDrafts` cũ vẫn chạy; bước 1–3 vẫn Flash; hàm đọc ảnh truyền ảnh, 503 vẫn gửi ảnh sang Flash; không ảnh thì không gửi trường `images`.
- `npm run check`: xanh (**493 test**, gồm test mới của Ngân và Long trên `main`). `npm run build`: xanh.
- **Gọi thử Hydrogen thật: 1 lần** (máy, key trong `.env.local`, chỉ chữ, không ảnh — D36), 02/12 tối:
  - Bộ 6 bản lỗi mẫu A5 (Smart+), mức suy nghĩ `LOW`.
  - Model: `gemini-4-hydrogen`, **không phải dự phòng**. Thời gian gọi: 8,8 giây (cả hàm 9,0 giây), 1 lần thử, kết quả `ok`.
  - Token: vào 3.501, ra 801, suy nghĩ 661. Chi phí ước (giá $1,50 / $7,50 mỗi 1M, suy nghĩ tính như ra): **~0,016 USD**.
  - Bắt đúng 5/5 ca chữ (A5-1, 2, 3, 4, 6). A5-5 là cờ định dạng ảnh do hàm của Ngân tạo; lần thử không truyền cờ ảnh nên không tính.
- **Q-AG-19 (hỏi Long):** Hydrogen trả lỗi khác 503/429 (ví dụ 404 nếu key mất quyền dùng model) thì bước 4 báo lỗi như cũ, không về Flash (đúng giấy). Có muốn thêm 404 vào danh sách chuyển dự phòng để demo không treo không?
- RAG-SQL: **chưa làm được**. Supabase (chỉ đọc, 02/12): `knowledge_documents` 0 dòng, `knowledge_chunks` 0 dòng, `audience_segments` 0 dòng → chờ Ngân seed C06.

## T20 mục 4 — Chạy trên Vercel, bảng thời gian từng lần gọi Gemini — 02/12/2026 20:54–21:01 (giờ VN)
- Người giao: Thùy · Nhánh: không (chỉ chạy thử; báo cáo ghi cùng nhánh MT-P2, PR #34)
- Theo GIAO_VIEC_THUY phiên bản: 2.5 (Việc T20 mục 4)
- Bản deploy: `main` 0aad0bd (đã có T20 #31 và MT-P1 #33; **chưa** có MT-P2, nên bước 4 vẫn là Flash). Thùy tự đăng nhập tài khoản Mai (Ecomdy demo); agent không nhập mật khẩu.
- Số đo lấy từ dòng "Thời gian gọi Gemini" trên màn hình (T20), không phải đo tay:

  | Lần | Nguồn | Bước 1 | Bước 2 | Bước 3 | Bước 4 | Lỗi |
  |---|---|---|---|---|---|---|
  | 1 (20:54) | Link Smart+ đầy đủ, 7.871 ký tự | 22,1 giây (19 ý) | 5,2 giây | **55,5 giây** | 1,6 giây | không |
  | 2 (20:56) | Đoạn trích ngắn Smart+, 909 ký tự | 36,4 giây (6 ý) | 27,9 giây | 42,9 giây | 56,5 giây | không |

  Mọi lần gọi đều xong ở lần thử 1, không có 504/hết giờ/429/503.
- DB (Supabase, chỉ đọc): lần 1 → 1 nguồn (7.871 ký tự), 19 dữ kiện, 1 bài, 10 bản nháp, 9 cờ; lần 2 → 1 nguồn (909 ký tự), 6 dữ kiện, 1 bài, 6 bản nháp, 6 cờ. Không có cảnh báo "Chưa lưu được".
- Nhận xét:
  - Bài Smart+ dài, lần T19 đầu (01/12) bị báo quá lâu ở bước 1, nay chạy được.
  - Thời gian một lần gọi dao động mạnh (cùng loại bước: 5–28 giây ở bước 2; 1,6–56,5 giây ở bước 4). **Bước 3 lần 1 mất 55,5 giây và bước 4 lần 2 mất 56,5 giây: với mốc cũ 45 giây, cả hai đã bị ngắt.** Mốc 90 giây của T20 còn biên ~35 giây.
  - Bước 4 lần 1 chỉ 1,6 giây cho 10 bản là nhanh bất thường so với lần 2; không thấy lỗi, có 9 cờ lưu DB. Chưa rõ nguyên nhân (không có log nội dung). Theo dõi ở lần chạy sau khi MT-P2 lên (bước 4 sang Hydrogen).
- Gọi Gemini thật: 8 lần (4 mỗi lần chạy, Flash). Chi phí ước ~0,04–0,06 USD (D44: không mức trần).

feat/test-luat-moi
## Test luật mới của Long (opening, layout, so khớp có dấu) — 03/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: `feat/test-luat-moi` · PR: #41
- Theo GIAO_VIEC_THUY phiên bản: 2.7 (thêm test nếu thiếu, báo luật nào bắt nhầm)
- Trạng thái: **Xong test + báo cáo**. **Không sửa luật** (code của Long), chờ Long quyết.
- Đã có test của Long cho cả 3 file. Thêm `lib/checks/rules-b1.extra.test.ts` (+15) cho phần biên, chỉ ghi hành vi đúng hiện có:
  - Mở đầu: không nhầm "Chào đón", "Chào mừng", "Hiện"; bỏ dòng chỉ có emoji; cụm ở câu 3 không tính; nhiều cụm gộp 1 cờ.
  - Bố cục: emoji tính 1 ký tự (400 không báo, 401 báo); CRLF vẫn tách đoạn; nhiều đoạn dài ra 1 cờ; "nguồn hàng:" không phải dòng nguồn; 2 cờ cùng lúc đều mức Thông tin.
  - So khớp có dấu: "đám bão" không khớp "đảm bảo"; chữ NFD vẫn khớp; bài toàn không dấu mới so bỏ dấu; "100%" không khớp trong "1100%"; không phân biệt hoa thường kể cả Đ; cụm có "+" và khoảng trắng thừa.
- **Luật bắt nhầm (đã thử, cần Long quyết):**

  | Luật | Ví dụ bài | Bị báo | Vì sao nhầm | Đề xuất |
  |---|---|---|---|---|
  | Mở đầu kiểu trò chuyện | "Tụi mình sẽ giữ nắng sớm cho lớp bạn 🌞" | "mình sẽ" | Hồ sơ NST quy định xưng "tụi mình": **gần như bài NST nào mở bằng "tụi mình sẽ…" cũng bị báo**. Tương tự "Shop mình sẽ được hoàn 60%…" | Chỉ bắt "mình sẽ"/"mình xin" khi đứng đầu câu (không có chữ trước), hoặc bỏ 2 cụm này |
  | Mở đầu kiểu trò chuyện | "Theo yêu cầu mới của TikTok, shop phải xác minh tài khoản." | "theo yêu cầu" | Câu tin chính sách, rất hay gặp ở chế độ Cập nhật của Ecomdy | Chỉ bắt "theo yêu cầu của bạn" / "như bạn yêu cầu" |
  | Mở đầu kiểu trò chuyện | "Hello Kitty x TikTok Shop: …" | "Hello" | Tên thương hiệu | Nhẹ, mức Cần duyệt nên người dùng bỏ qua được; có thể chỉ bắt "hello" khi sau là dấu phẩy/chấm than |
  | Đoạn quá dài | Bài IG có 30 hashtag trên một dòng (~500 ký tự) | Đoạn quá dài | Dòng hashtag không phải đoạn văn | Bỏ qua dòng chỉ gồm hashtag (và dòng chỉ là link) |
  | Nguồn ở dòng riêng | "Đa dạng nguồn: khách mới từ Live." | Nên để nguồn ở dòng riêng | "nguồn:" không phải dòng ghi nguồn | Hiếm; chỉ bắt "Nguồn:" viết hoa chữ N hoặc theo sau là tên + ngày |

  Ca "Dưới đây là 3 cách dọn nhanh" bị báo "Dưới đây là": vừa là câu dẫn meta vừa là móc kiểu liệt kê, Thùy để nguyên.
- **Bỏ sót:** `opening.ts` và `layout.ts` không chuẩn hóa NFC như `text.ts`. Bài dán từ máy Mac (chữ NFD) mở bằng "Chào bạn" hoặc có "Nguồn:" dính câu thì **không bị báo**. Đề xuất: thêm `.normalize("NFC")` ở đầu hai hàm.
- `npm run check`: xanh. Gọi Gemini: 0 lần.

feat/b09-token
## B09 — Số token thật từng bước (gồm bước 4 trên Hydrogen) — 03/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: `feat/b09-token` · PR: #40
- Theo GIAO_VIEC_THUY phiên bản: 2.7 (Việc B09: gửi Long số token thật)
- Trạng thái: **Xong**. Số liệu để Long tính chi phí B09.
- Cách đo: `scripts/do-token-b09.ts` (mới, chạy tay, không nằm trong `npm test`) chạy bước 1 → 4 **một lần** trên bài Smart+ đầy đủ (7.871 ký tự), cùng model và mức suy nghĩ như màn hình (`LOW`). Không ghi DB. Kho tri thức: bộ mẫu Ecomdy. Kênh Facebook + Instagram, chế độ Cập nhật.
- Kết quả (máy, key trong `.env.local`, 03/12 sáng):

  | Bước | Model | Thời gian | Token vào | Token ra | Token suy nghĩ | Tổng | Chi phí ước (USD) | Ghi chú |
  |---|---|---|---|---|---|---|---|---|
  | 1 Trích dữ kiện | gemini-3.8-flash | 20,9 giây | 2.409 | 3.153 | 0 | 5.562 | 0,0136 | 19 dữ kiện |
  | 2 Chấm nhóm khách | gemini-3.8-flash | 7,1 giây | 1.979 | 506 | 0 | 2.485 | 0,0034 | 5 nhóm |
  | 3 Viết bài | gemini-3.8-flash | 30,8 giây | 4.394 | 3.862 | 0 | 8.256 | 0,0178 | 10 bản nháp |
  | 4 Kiểm bài | **gemini-4-hydrogen** | 8,0 giây | 4.645 | 22 | 1.448 | 6.115 | 0,0180 | 10 cờ, không dự phòng |
  | **Cộng 1 lượt bước 1–4** | | 66,8 giây | 13.427 | 7.543 | 1.448 | 22.418 | **~0,053** | |

  Thêm, đo ở MT-P3a: đọc 1 ảnh (Hydrogen) vào 1.961, ra 181, suy nghĩ 652 → ~0,009 USD/ảnh.
- Giá dùng để ước: Flash $0,75 vào / $3,75 ra mỗi 1M token; Hydrogen $1,50 / $7,50. Token suy nghĩ tính như token ra. Long đối chiếu bảng giá chính thức.
- Nhận xét:
  - Flash ở `LOW` không có token suy nghĩ; Hydrogen ở `LOW` vẫn suy nghĩ (~1.400 token), chiếm phần lớn chi phí bước 4.
  - Bước 4 Hydrogen trả rất ít token ra (22): Gemini không thêm cảnh báo nào cho 10 bản, 10 cờ đều do code bắt. Bước 4 đắt ngang bước 3 dù ra ít, vì token vào gấp đôi giá Flash và có suy nghĩ.
  - Ước cho 1 bài có 1 ảnh: ~0,06 USD. Mỗi lần "Kiểm tra lại" sau khi sửa thêm ~0,02 USD; mỗi lần AI sửa bài chưa đo (Flash, nhỏ hơn bước 3).
- Gọi Gemini thật: 4 lần (Flash 3, Hydrogen 1), ~0,053 USD.

feat/rag-sql
## RAG-SQL — Kho tri thức đọc từ DB thay bộ mẫu — 03/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: `feat/rag-sql` · PR: #39
- Theo GIAO_VIEC_THUY phiên bản: 2.7 (Việc RAG-SQL; thư mục `tao-noi-dung/` đã mở lại, sửa `actions.ts` có nhắn Long)
- Trạng thái: **Xong phần code + đọc DB thật ở máy**, chờ Long gộp. Chưa chạy trên Vercel (chạy sau khi gộp).
- Supabase (chỉ đọc, 03/12): Ngân đã seed C06: 7 tài liệu, 7 đoạn. Ecomdy demo: 1 giọng văn + 2 bài mẫu. Nắng Sân Trường: 1 giọng văn + 1 brief (hết hạn 21/12) + 2 bài mẫu.
- Đã làm:
  1. `lib/knowledge/fromDb.ts` (mới): `loadKnowledge(db, membership, { workspaceSlug, query })`.
     - Đọc `knowledge_chunks` JOIN `knowledge_documents`, **lọc `workspace_id` của Membership ngay trong truy vấn** (RAG-01), tối đa 500 đoạn. Chạy sau khi đã kiểm Membership (D33).
     - Lọc và xếp giữ nguyên luật cũ (`retrieveKnowledge`): chỉ `approved`, còn hiệu lực, tối đa 5 đoạn, bài mẫu theo điểm tương tác (D23) và chỉ làm mẫu giọng văn.
     - Mốc hiệu lực trong DB là giờ UTC: đổi sang **ngày giờ Việt Nam** trước khi so (brief hết 21/12 16:59:59 UTC = 21/12 23:59:59 giờ VN).
     - Xếp đoạn ở code, không dùng cột `tsv`: tsv cấu hình `simple` không khớp được "ky yeu" với "kỷ yếu", còn code bỏ dấu trước khi so. Kho mức 0 mỗi workspace chỉ vài chục đoạn nên đọc hết rồi xếp là đủ nhanh (~0,4–0,5 giây ở máy). Khi kho lớn thì lọc trước bằng tsv.
     - Workspace chưa có đoạn nào, hoặc đọc DB lỗi → dùng bộ mẫu `DEMO_KNOWLEDGE`, đánh dấu `source: "demo"`. Workspace có tài liệu nhưng toàn bản nháp → vẫn là `"db"` với 0 đoạn (không lấy bộ mẫu thay).
  2. `tao-noi-dung/actions.ts`: `knowledgeFor` gọi `loadKnowledge` (bước 3, bước 4, AI sửa bài dùng cùng kết quả). `knowledgeSource` nay là `"db"` hoặc `"demo"`.
  3. Màn hình (`CreateContentFlow.tsx`, `DraftReport.tsx`, `DraftsReview.tsx`): chỉ ghi "dữ liệu mẫu" khi thật sự dùng bộ mẫu. Tên tài liệu đã tra vẫn hiện trong Báo cáo cách làm bài như cũ.
- Test mock (+11, `lib/knowledge/fromDb.test.ts`): lọc đúng workspace trong truy vấn; có dữ liệu → `db` + tên tài liệu; bỏ nháp và hết hạn theo giờ VN; bài mẫu xếp theo điểm (số dạng chuỗi từ DB); bảng rỗng → `demo`; DB lỗi/ném lỗi/tạo client lỗi → `demo`; toàn bản nháp → `db` rỗng; đổi giờ UTC sang ngày VN; bỏ section trùng tên tài liệu. Test cũ của `actions` (Long viết) **không sửa**: trong test không có Supabase nên tự rơi về bộ mẫu, vẫn khớp.
- `npm run check`: xanh (**592 test**). `npm run build`: xanh.
- **Đọc DB thật ở máy (chỉ SELECT), 03/12:**
  - Ecomdy, câu hỏi "TikTok Smart+ ra mắt tính năng mới": `db`, 0,5 giây. Lấy giọng văn + 2 bài mẫu (điểm 42 trước 1). Không có đoạn bằng chứng (kho Ecomdy chưa có brief/FAQ) → bước sau không lấy số liệu từ kho.
  - Nắng Sân Trường, "Mở lịch kỷ yếu mùa 2027": `db`, 0,4 giây. Lấy brief "Giữ nắng sớm" + giọng văn + 2 bài mẫu (điểm 32 trước 6).
- Gọi Gemini: 0 lần.

feat/mt-p3a-analyze-image
## MT-P3a — AI đọc ảnh `analyzeImage` theo hợp đồng D51 — 03/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: `feat/mt-p3a-analyze-image` · PR: #38
- Theo GIAO_VIEC_THUY phiên bản: 2.7 (Việc MT-P3a)
- Trạng thái: **Xong phần code + gọi thử**, chờ Long gộp. Chưa nối vào màn hình (phần cắt ảnh 4:5 và đưa `imageFlags` vào bước kiểm là của Ngân).
- Đã làm:
  1. `lib/types/image.ts` (**file dùng chung với Ngân**, đẩy trước, commit a60ff6a): schema zod `ImageRegionSchema`, `ImageFlagSchema`, `ImageAnalysisSchema`, kiểu `AnalyzeImageInput`, `MAX_IMAGE_REGIONS = 6`. Chép đúng hợp đồng D51, không thêm trường. Thêm 2 ràng buộc an toàn: `w`, `h` > 0 và `x + w ≤ 1`, `y + h ≤ 1`. Có kiểm lúc biên dịch: cờ ảnh luôn gán được cho `CheckFlag`.
  2. `lib/pipeline/analyzeImage.ts`: `analyzeImage(input, deps?)` đúng chữ ký D51. `deps` là tham số thứ 2 tùy chọn, ngoài hợp đồng, để truyền ngân sách T20 (`budget`), ghi thời gian (`onAttempt`), số token (`onUsage`) và mock khi test.
     - Gọi model rà soát qua `callGeminiJsonWithFallback`: mặc định `gemini-4-hydrogen`; 429/503 thì chuyển `gemini-3.8-flash`. 404 sẽ chuyển khi PR #37 (D50) vào `main`, không cần sửa file này.
     - `signal` đã hủy thì ném lỗi ngay, không gọi Gemini. Hủy giữa chừng thì dừng ngay, không chờ Gemini trả.
     - Vùng ảnh: code kẹp tọa độ vào 0..1, cắt phần tràn mép, bỏ vùng rỗng, giữ tối đa 6 vùng (ưu tiên `must_keep`). Ảnh không có gì cần giữ thì `regions: []` (Ngân cắt giữa).
     - Cờ ảnh: Gemini chỉ báo **loại** vấn đề + vị trí. **Mức cờ do code quyết**, không để model chọn:

       | Mã (chỉ trong log/báo cáo) | Khi nào | Mức | Cho bỏ qua |
       |---|---|---|---|
       | `IMG-SENSITIVE` | Nội dung nhạy cảm, phản cảm | Chặn | Không |
       | `IMG-MINOR-FACE` | Trẻ em/học sinh nhìn rõ mặt | Cần người duyệt | Có |
       | `IMG-OTHER-BRAND` | Logo/hình mờ thương hiệu khác | Cần người duyệt | Có |
       | `IMG-LOW-QUALITY` | Ảnh mờ, tối, vỡ hạt | Thông tin | Có |

       Cùng loại thì gộp một cờ. `category: "image"`, `detected_by: "gemini"`. Lời giải thích/gợi ý hiện cho người dùng không chứa mã.
     - D26: không OCR kiểm chữ trong ảnh. Prompt cấm ghi tên người, nhận dạng ai, chép chữ trong ảnh.
     - Kênh Instagram: prompt nhắc ảnh có thể bị cắt 4:5 để đánh dấu đúng vùng phải giữ.
     - Lỗi (hết ngân sách, cả 2 model lỗi, JSON sai): ném `GeminiError` như các bước khác.
  3. `lib/pipeline/timing.ts`: thêm bước `"image"` (hiện "Đọc ảnh") để dòng thời gian T20 ghi được lần gọi đọc ảnh.
- Test mock (+14, `lib/pipeline/analyzeImage.test.ts`): mặc định gọi Hydrogen, gửi ảnh base64 đúng mimeType, kết quả qua `ImageAnalysisSchema`; Facebook không nhắc 4:5; 503 và 429 → Flash, `usedFallback: true`, thời gian ghi đúng model; cả 2 model lỗi → ném lỗi; signal hủy trước/giữa chừng → ném lỗi; ảnh rỗng → ném lỗi; 4 loại vấn đề → đúng mức, gộp cùng loại, không lộ mã; JSON sai schema → ném lỗi; kẹp tọa độ, cắt vùng tràn, bỏ vùng rỗng; giữ tối đa 6 vùng ưu tiên `must_keep`. "Ảnh" trong test là vài byte giả, không có ảnh người (D36).
- `npm run check`: xanh (**595 test**).
- **Gọi thử Hydrogen thật: 1 lần** (máy, key trong `.env.local`), 03/12 sáng. Ảnh **tự vẽ bằng code, không có người** (D36): nền kem, chữ "SALE 30%", 1 dòng chữ phụ, 1 hình tròn cam, ô "LOGO" góc phải dưới; 1200×800, JPEG 31 KB.
  - Model: `gemini-4-hydrogen`, **không phải dự phòng**. Cả hàm 7,3 giây.
  - Trả 4 vùng, đều `must_keep`: 2 vùng chữ, 1 chủ thể (hình tròn), 1 logo. **Tọa độ khớp hình vẽ**, sai lệch < 0,01 (ví dụ hình tròn: thật x=0,525 w=0,367; AI x=0,525 w=0,368). Không cờ (đúng: ảnh không có vấn đề).
  - Token: vào 1.961, ra 181, suy nghĩ 652. Chi phí ước ($1,50 / $7,50 mỗi 1M, suy nghĩ tính như ra): **~0,009 USD**.
- Chưa làm: thử với ảnh thật có học sinh (D36: chỉ bằng key trả phí trên Vercel, sau khi Ngân nối màn hình).

## D50 — Lỗi 404 của Hydrogen cũng tự về Flash — 03/12/2026 (giờ VN)
- Người giao: Thùy · Nhánh: `feat/d50-404-ve-flash` · PR: #37
- Theo GIAO_VIEC_THUY phiên bản: 2.7 (Việc tiếp theo mục 2, D50)
- Trạng thái: **Xong.**
- Trước khi làm: kéo `main` e26a07a (đã có MT-P1 #36), `npm run check` xanh **581 test** trên máy Thùy.
- Đã làm: `lib/pipeline/gemini.ts` `FALLBACK_STATUSES` = [404, 429, 503]. Model rà soát trả 404 (key mất quyền dùng model / tên model sai) thì chuyển ngay sang `gemini-3.8-flash`, đánh dấu `usedFallback`, `fallbackStatus: 404`. Flash cũng 404 thì báo lỗi như cũ (không thử lại thêm). Áp cho cả bước 4 và hàm đọc ảnh (dùng chung `callGeminiJsonWithFallback`).
- Test: 404 → chuyển Flash (thêm vào vòng test 503/429); Flash cũng 404 → lỗi sau 2 lần gọi; 400 vẫn không chuyển.
- `npm run check` xanh, `npm run build` xanh. Gọi Gemini thật: 0 lần.

## D52 — Sửa luật mở đầu và bố cục theo đề xuất PR #41 — 03/12/2026 (giờ VN)
- Người giao: Long (tin nhắn 03/12, D52) · Nhánh: `feat/d52-sua-luat` · PR: #42
- Trạng thái: **Xong**, chờ Long gộp.
- `lib/checks/opening.ts` (luật mở đầu kiểu trò chuyện):
  - "mình sẽ", "mình xin": chỉ bắt khi **đứng đầu câu** (bỏ qua emoji/ký hiệu đầu câu). "Tụi mình sẽ…", "Shop mình sẽ…" không còn bị báo.
  - "theo yêu cầu" đổi thành "**theo yêu cầu của bạn**". "Theo yêu cầu (mới) của TikTok…" không còn bị báo.
  - "hello": chỉ bắt khi kèm **dấu phẩy hoặc chấm than** ("Hello, …", "Hello!"). "Hello Kitty" không còn bị báo.
  - Các cụm khác giữ nguyên (chào bạn, xin chào, dưới đây là, như yêu cầu, tôi sẽ…). Thùy hiểu D52 là chỉ thu hẹp 3 cụm trên, không bỏ các cụm còn lại; Long xem lại giúp nếu ý khác.
  - Chuẩn hóa NFC trước khi so.
- `lib/checks/layout.ts`:
  - Đoạn quá dài: bỏ qua dòng chỉ gồm hashtag và/hoặc link.
  - Dòng nguồn: chỉ nhận "**Nguồn:**" viết hoa chữ N; "nguồn:" viết thường chỉ tính khi theo sau có **tên và ngày** (ví dụ "nguồn: TikTok Newsroom, 07/10/2024"). "Đa dạng nguồn: khách mới…" không còn bị báo.
  - Chuẩn hóa NFC trước khi so.
- Mức cờ, lời giải thích, chỗ gọi (`draftChecks.ts`, kiểm lại khi sửa tay) không đổi.
- Test (+6 nhóm ca trong `lib/checks/rules-b1.extra.test.ts`): mọi ca bắt nhầm trong bảng PR #41 nay không bị báo; ca đúng vẫn bị báo; chữ NFD bị bắt ở cả hai luật. Test cũ của Long giữ nguyên, vẫn qua.
- `npm run check`: xanh (**629 test**). Gọi Gemini: 0 lần.

## D56 — Link chính thức và ngày xem cho 4 tài liệu chính sách — 04/12/2026 (giờ VN)
- Người giao: Long (giấy GIAO_VIEC_THUY 2.8, "Việc còn của bạn") · Nhánh: `feat/d56-link-chinh-sach` · PR: #49
- Trạng thái: **Xong phần code**, chờ Long gộp. Hạn D56: trước 05/12.
- Trước khi làm: kéo `main` ad0b90b (đã có #43–#48).
- 4 tài liệu và trang chính thức (Thùy mở từng trang ngày **04/12/2026**, đều mở được):

  | Tài liệu đội (`docs/chinh-sach/`) | Trang chính thức |
  |---|---|
  | `CHINH_SACH_FACEBOOK_2026.md` | Meta Community Standards; Meta Advertising Standards; Meta Community Standards: Spam |
  | `CHINH_SACH_INSTAGRAM_2026.md` | Meta Community Standards (áp cho Instagram; link Instagram Community Guidelines cũ nay chuyển về trang này); Instagram Help Center: Recommendations on Instagram; Instagram Platform: Content Publishing |
  | `CHINH_SACH_EMAIL_MARKETING.md` | FTC: CAN-SPAM Act, A Compliance Guide for Business; Gmail Help: Email sender guidelines |
  | `CHU_DE_TU_NGU_NHAY_CAM.md` | Meta Advertising Standards; Meta Community Standards |

  Link đầy đủ nằm trong `POLICY_OFFICIAL_SOURCES` (`lib/policy/data.ts`). `HUONG_DAN_VIET_LACH_ALGOSPEAK.md` là tài liệu nội bộ của đội, không có trang chính thức tương ứng, để `null`.
- **Giới hạn:** đây là trang gốc mà tài liệu đội dựa theo. Thùy **chưa đối chiếu từng dòng** của tài liệu đội với trang chính thức. Trang "Circumventing systems" cũ của Meta nay chuyển hướng sang "Account Integrity", nên Thùy dùng trang Spam cho mục "Chống lách chính sách".
- File đã sửa: `lib/policy/types.ts` (kiểu `PolicyOfficialRef`, `PolicyOfficialSources`), `lib/policy/data.ts` (`POLICY_OFFICIAL_SOURCES`, `POLICY_OFFICIAL_VIEWED_ON`; ghi chú nguồn bỏ chữ "chưa kèm link"), `lib/policy/index.ts` (`formatPolicySource` thêm "Nguồn chính thức, xem ngày 04/12/2026: …" vào chuỗi nguồn ở icon "i" của thẻ cảnh báo; dòng đầu khối quy tắc trong prompt bước 4 ghi nguồn chính thức thay "chưa kèm link").
- Không đổi luật, mức cờ hay danh sách từ.
- Test mới `lib/policy/officialSources.test.ts` (+4): đủ 4 tài liệu có link https chính thức và ngày xem trước 05/12; algospeak không có link; chuỗi nguồn kèm link + ngày, vẫn giữ file + mục.
- `npm run check`: xanh (**770 test**). `npm run build`: xanh. Gọi Gemini: 0 lần.
- Không kiểm trên giao diện: chuỗi nguồn chỉ hiện khi chạy trọn luồng có đăng nhập; test đã kiểm đúng chuỗi.
- Dọn 4 dòng "main" thừa trong file báo cáo này (lỗi dán cũ).

## D54–D57 — Rà code theo quyết định mới — 04/12/2026 (giờ VN)
- Người giao: Long (giấy 2.8: "đọc kỹ, cần đổi luật nào thì nhắn Long trước"). Thùy **chưa sửa luật nào**, chỉ rà.
- Bản GIC_01 trên Drive Thùy đọc được còn là bản 30/11, chưa có lời đầy đủ của D54–D57. Thùy rà theo câu tóm tắt trong giấy 2.8.
- **D54 (hashtag IG 5, FB 3–7):** code đã khớp (Long làm ở #45). Instagram: chỉ dẫn bước 3 "đúng 5 hashtag"; trên 5 → cảnh báo "Cần người duyệt"; dưới 5 → thông tin. Facebook: chỉ dẫn "3–7"; ngoài khoảng → thông tin. Không cần sửa.
- **D55 (thu hẹp chặn cứng):** về hành vi đã khớp. Chỉ 6 mã quy cách API Instagram trong `HARD_PLATFORM_SPEC_RULE_IDS` là không bỏ qua được, ở cả giao diện (`canDismissFlag`) lẫn server (`persist.ts`).
  - **Q-AG-29:** còn 10 luật đặt `overridable: false` nhưng thực tế vẫn bỏ qua được, vì code chỉ xét nhóm cứng: `RAG_UNKNOWN_FACT_ID`, `RAG_UNKNOWN_CHUNK_ID`, `RAG_SAMPLE_AS_EVIDENCE`, `SOURCE_DATE_MISSING`, `NUMBER_NOT_IN_SOURCES`, `VAR_NOT_IN_MATRIX`, `AI_UNSUPPORTED_CLAIM`, `AI_OVERGENERALIZATION`, `CNT-03` (số giống CCCD), `IMG-SENSITIVE`.
    - Riêng `persist.ts` chỉ ép `false` cho nhóm cứng. Các cờ trên vẫn lưu `overridable=false` vào bảng `checks`, dù người viết đã bỏ qua được.
    - Đề xuất: đổi các luật trên thành `overridable: true` cho khớp D55; mức cờ (Chặn) giữ nguyên. Long chọn: (a) đổi; (b) giữ như hiện tại.
- **D56 (link chính thức + ngày xem trước 05/12):** đã làm, xem mục D56 ở trên.
- **D57 (không sinh chữ lách kiểm duyệt):** luật bắt chữ lách (`POL_CIRCUMVENTION`: tách chữ, chèn số, font lạ) đã có, cần người viết tự nhận trách nhiệm khi bỏ qua.
  - **Q-AG-30:** cờ `REACH_SENSITIVE_WORDING` (mức thông tin) và gợi ý gộp ở `sentence.ts` khuyên "viết uyển ngữ Tầng 1… để an toàn phân phối", kèm cặp thay từ.
    - Các cặp thay từ lấy từ `TIER1_EUPHEMISM_GROUPS` (`HUONG_DAN_VIET_LACH_ALGOSPEAK.md`).
    - Đa số cặp là đổi sang từ trang trọng (ví dụ "chết" → "qua đời"). Nhưng lý do ghi cho người dùng là né bộ lọc của nền tảng.
    - Đề xuất: (a) giữ cặp thay từ, đổi lời giải thích thành "dùng từ trang trọng, đúng ngữ cảnh", bỏ chữ "né bộ lọc / an toàn phân phối"; (b) bỏ hẳn cờ `REACH_SENSITIVE_WORDING`; (c) giữ nguyên. Thùy chờ Long chọn rồi mới sửa.
- Gọi Gemini: 0 lần.

## Nối `imageFlags` vào bước kiểm — đề xuất cho Ngân (trả lời Q-AG-27) — 04/12/2026 (giờ VN)
- Trạng thái: **Chưa sửa code**, chờ thống nhất với Ngân (giấy 2.8: thống nhất trước khi sửa `actions.ts`).
- Hiện trạng trên `main` ad0b90b:
  - `processOriginalImage` (`lib/image/process.ts`) gọi `analyzeImage`, trả `flags` và `warning` về màn Kho media, nhưng **không lưu** cờ.
  - `reviewDrafts` đã nhận `imageFlags` theo `ref` của bản nháp, nhưng `reviewDraftsAction` chưa truyền vào.
  - Màn Tạo nội dung chưa chọn được ảnh (nút "Thêm ảnh" là việc của Long).
- Đề xuất (**Q-AG-31**):
  1. Ngân lưu cờ ảnh theo ảnh đã cắt, ví dụ cột `image_flags jsonb` ở `assets` (migration của Ngân).
  2. Khi màn Tạo nội dung gửi bước kiểm, chỉ gửi **mã ảnh đã chọn** của từng bản nháp, không gửi cờ từ trình duyệt (tránh bị bỏ cờ phía client).
  3. `reviewDraftsAction` (Thùy sửa) đọc cờ ảnh ở server theo `workspace_id` của Membership, rồi truyền `imageFlags`.
  4. Ảnh chưa kiểm được (ảnh có người, hoặc AI lỗi) thì thêm 1 cờ "Cần người duyệt": "Chưa kiểm được nội dung ảnh". Như vậy không tự cho qua (D51).
- Cần Ngân và Long xác nhận (1) cột lưu và (2) thứ tự làm với nút "Thêm ảnh" của Long.

## RAG-SQL — Chạy trên Vercel 1 lần — 04/12/2026 khoảng 00:45 (giờ VN)
- Người giao: Long (giấy 2.8, "RAG-SQL chạy Vercel 1 lần"). Code RAG-SQL là PR #39, đã gộp; bản deploy là `main` ad0b90b.
- Trạng thái: **Đạt.**
- Cách chạy: Thùy tự đăng nhập tài khoản thử Vy (Nắng Sân Trường Studio). Claude điều khiển trình duyệt: dán mô tả ngắn về mở lịch kỷ yếu 2027, bấm Viết bài, chọn chủ đề "Ưu đãi đặt cọc sớm mùa kỷ yếu 2027", tiếp tục tới bản nháp. Không bấm Gửi duyệt; database chỉ có bản nháp (`content_items.status = draft`).
- Kết quả:
  - Vạch tra kho xong, **không có chữ "dữ liệu mẫu"**.
  - "Tài liệu tri thức đã tra (4)": Giữ nắng sớm — Mở lịch kỷ yếu mùa 2027 (tài liệu chiến dịch); Giọng văn Nắng Sân Trường Studio (hướng dẫn thương hiệu); Bài mẫu NST 1 và NST 2 (đã ẩn danh, chỉ tham khảo giọng văn).
  - Khớp 4/4 tài liệu của workspace NST trong database. Không có tài liệu của Ecomdy.
  - Model viết `gemini-3.8-flash`, model kiểm `gemini-4-hydrogen` (không phải dự phòng).
  - Thời gian gọi Gemini: bước 1 13,4 giây, bước 2 24,2 giây, bước 3 18,5 giây, bước 4 2,9 giây.
- Gọi Gemini thật: **8 lần** (2 lượt × 4 bước). Lượt thứ hai chạy ngoài ý muốn: một cú bấm của Claude rơi vào nút chạy lại. Chi phí ước ~0,11 USD (theo số B09, ~0,053 USD mỗi lượt).
- Lưu ý: ô nhập đã có sẵn chữ trước khi Claude gõ, nên chữ Claude gõ chen vào giữa. Nội dung vẫn cùng chủ đề kỷ yếu NST.
- Phát hiện thêm (chưa sửa, cần Long/Ngân xem):
  1. **Workspace NST chưa có nhóm khách trong database**: `audience_segments` chỉ có S1–S5 của Ecomdy. Bước 2 của NST dùng 5 nhóm của Ecomdy (người bán TikTok Shop, nhà phát hành game…), nên ra "5 chưa rõ". Cần Ngân seed nhóm khách cho NST, hoặc Long quyết NST bỏ bước nhóm khách.
  2. Bài Facebook có dòng "Nguồn: nguồn chính thức, 08/12/2026." Bài viết từ mô tả, không có nguồn bài gốc; tên nguồn chung chung và ngày là ngày bắt đầu ưu đãi. **Đã sửa ở PR #50.**
  3. Trên màn Tạo nội dung, 2 dòng chữ lúc bước tra kho đang chờ hoặc đang chạy vẫn ghi "(dữ liệu mẫu)" dù đã đọc database; dòng kết quả thì đúng. **Đã sửa ở PR #50.**

## Sửa dòng "Nguồn" giả và chữ "dữ liệu mẫu" sai — 04/12/2026 (giờ VN)
- Nhánh: `feat/sua-nguon-va-chu-mau` · PR: #50 · Trạng thái: **Xong**, chờ Long gộp.
- Nguyên nhân dòng "Nguồn: nguồn chính thức, 08/12/2026.":
  - Bài dán không có nơi đăng hay link, nhưng `sourceLine` tự điền "nguồn chính thức".
  - Ngày lấy từ ngày đầu tiên tìm thấy trong bài (ngày bắt đầu ưu đãi).
  - Bước 3 bắt Gemini ghi đúng dòng này, và luật `SOURCE_DATE_MISSING` chặn nếu thiếu.
- Đã sửa (`lib/pipeline/generateVariants.ts`): thêm `hasCitableSource` (cần nơi đăng hoặc link). Không có thì prompt bỏ khối nguồn, dặn không ghi "Nguồn:", và không gắn cờ thiếu nguồn. Bài đọc từ link giữ luật cũ.
- **Q-AG-32:** người dùng dán nguyên văn thông báo chính thức mà không kèm link thì bài sẽ không có dòng nguồn. Long muốn khác (ví dụ hỏi nơi đăng) thì Thùy sửa tiếp.
- `CreateContentFlow.tsx`: bỏ "(dữ liệu mẫu)" ở 2 dòng chữ lúc bước tra kho đang chờ hoặc đang chạy. Dòng kết quả cuối vẫn ghi đúng khi là dữ liệu mẫu.
- Test +4. `npm run check` xanh (770 test trên nhánh này), `npm run build` xanh. Gọi Gemini: 0 lần. Chưa chạy lại trên Vercel; cần 1 lần sau khi gộp.

## D58 (giấy 2.12) — 10 luật bỏ qua được, lời giải thích uyển ngữ, NST Chiến dịch bỏ bước nhóm khách — 04/12/2026 (giờ VN)
- Người giao: Long (giấy 2.12, D58 chốt 04/12 01:57, trả lời Q-AG-29/30/31/32). Nhánh: `feat/d58-luat-bo-qua` · PR: #52 · Trạng thái: **Xong phần code**, chờ Long gộp.
- **Mục 1, 10 luật đổi sang bỏ qua được, giữ mức Chặn:**
  - `lib/checks/draftChecks.ts`: `RAG_UNKNOWN_FACT_ID`, `RAG_UNKNOWN_CHUNK_ID`, `RAG_SAMPLE_AS_EVIDENCE`, `SOURCE_DATE_MISSING`, `NUMBER_NOT_IN_SOURCES` (cả 2 chỗ tạo cờ), `VAR_NOT_IN_MATRIX`.
  - `lib/checks/reviewDrafts.ts`: `AI_UNSUPPORTED_CLAIM`, `AI_OVERGENERALIZATION`.
  - `lib/checks/content.ts`: `CNT-03` (số CCCD).
  - `IMG-SENSITIVE`: Long đã đổi ở PR #51 (commit 15cf509), Thùy không sửa thêm.
  - DB: `toCheckRows` (`persist.ts`) lưu đúng `overridable` của cờ, nên từ nay bảng `checks` lưu `true` cho 10 mã này. Riêng 6 mã quy cách API Instagram vẫn ép `false`.
  - Sửa 5 test cũ đang chờ giá trị `false`.
- **Mục 2, lời giải thích `REACH_SENSITIVE_WORDING`:** bỏ "dễ bị bộ lọc tự động bóp tương tác" và "an toàn phân phối". Lời mới: "Bài đúng ngữ cảnh nhưng vẫn dùng từ gốc nhạy cảm. Nên thay bằng cách nói trang trọng hơn, giữ nguyên nghĩa." Cặp thay từ giữ nguyên.
- **Mục 4, NST chế độ Chiến dịch tắt bước nhóm khách:**
  - Thêm `skipsSegmentStep(workspace, mode)` ở `lib/pipeline/segments.ts`. Chỉ áp dụng cho `nang-san-truong-studio` ở chế độ Chiến dịch; chế độ Cập nhật và Ecomdy giữ nguyên.
  - `CreateContentFlow.tsx`: khi bỏ qua thì không gọi bước nhóm khách (đỡ 1 lần gọi Gemini). Vạch "Xác định tệp khách hàng" ghi "Bỏ qua: chiến dịch này viết bài chung, không chia nhóm khách.", rồi đi thẳng sang viết bài với danh sách nhóm rỗng. Khi đó chỉ có bài Facebook/Instagram công khai, không có email hay tin nhắn riêng theo nhóm. Khung tóm tắt hiện 1 dòng giải thích thay cho danh sách nhóm.
  - Không seed nhóm khách NST (đúng giấy).
- **Mục 3 (giữ như PR #50):** không sửa gì.
- **Mục 5, cờ ảnh:** chưa làm. Đọc DB 04/12 02:35: bảng `assets` **chưa có** cột `image_flags`. Chờ Ngân báo xong migration rồi Thùy nối `reviewDraftsAction`.
- Test: thêm `lib/checks/d58.test.ts` (9 test: đủ 10 mã, mức Chặn + bỏ qua được, dòng DB, mã cứng vẫn không bỏ qua được, lời giải thích mới, `skipsSegmentStep`). `npm run check` xanh (800 test), `npm run build` xanh.
- Gọi Gemini thật: 0 lần.
- **Q-AG-33 (Long xem):**
  - `CNT-06` (bài yêu cầu người xem gửi mật khẩu/OTP) vẫn `overridable: false` vì không có trong danh sách 10 mã. Theo D55 thì giao diện vẫn cho bỏ qua, nhưng DB lưu `false`. Long muốn đổi luôn cho khớp, hay giữ?
  - Còn 2 chỗ nói về giảm phân phối nhưng không phải lời "né bộ lọc", Thùy chưa sửa: thẻ gộp từ nhạy cảm ở `sentence.ts` ("dễ bị nền tảng hạn chế phân phối hoặc gỡ bài") và `SENSITIVE_CONTEXT_FRAMING` ở `policyChecks.ts` ("hạn chế bóp tương tác"). Long thấy cần sửa thì Thùy sửa.

- **Mục 6 (chạy lại trên Vercel sau khi gộp #49, #50):** đã chạy 04/12 khoảng 02:37, xem mục kế tiếp.
- **Mục 8 (đối chiếu từng dòng 4 tài liệu chính sách với trang chính thức, hạn trước 05/12):** chưa làm được. 4 file `CHINH_SACH_FACEBOOK_2026.md`, `CHINH_SACH_INSTAGRAM_2026.md`, `CHINH_SACH_EMAIL_MARKETING.md`, `CHU_DE_TU_NGU_NHAY_CAM.md` không có trong repo và không tìm thấy trên Drive của Thùy (tìm 04/12 02:40). Nhờ Long gửi file hoặc chỉ chỗ để.

## Chạy lại trên Vercel sau khi gộp #49, #50 (giấy 2.12 mục 6) — 04/12/2026 khoảng 02:37 (giờ VN)
- Bản deploy: `main` 8e607eb (đã có #49, #50, #51; **chưa có** #52). Tài khoản thử Vy (Nắng Sân Trường Studio), Thùy tự đăng nhập. Không bấm Gửi duyệt; DB chỉ có bản nháp (`content_items.status = draft`).
- Đầu vào: dán 1 thông báo hư cấu ngắn, **không kèm link**: mở lịch kỷ yếu 2027 từ 15/12/2026, đặt cọc trước 31/12/2026 tặng 1 buổi ngoại cảnh, cọc 2.000.000 đồng. Chọn chủ đề "Thông báo mở lịch chụp kỷ yếu mùa 2027" (Tin cập nhật).
- Thời gian gọi Gemini: bước 1 27,3 giây; bước 2 4,2 giây; bước 3 7,7 giây; bước 4 2,7 giây. Mỗi bước 1 lần, không lỗi.
- Model viết `gemini-3.8-flash`, model kiểm `gemini-4-hydrogen` (không phải dự phòng).
- Gọi Gemini thật: **4 lần**, chi phí ước ~0,05 USD (theo số B09).
- Kết quả:
  - **Đạt:** tra kho ra đúng 4 tài liệu NST, không còn chữ "dữ liệu mẫu" ở vạch tra kho (PR #50). Facebook "Đạt"; Instagram chỉ có 1 lưu ý giọng văn.
  - **Còn lỗi, chưa sửa:** cả 2 bài vẫn có dòng "Nguồn: Nắng Sân Trường Studio, 15/12/2026."
    - Nơi đăng: bước 1 đọc ra "Nắng Sân Trường Studio" từ chính đoạn dán (DB `sources.publisher`), nên `hasCitableSource` coi là có nguồn và đòi dòng "Nguồn:".
    - Ngày: DB lưu `published_date = null`, nhưng màn hình tự đoán ngày đăng bằng ngày đầu tiên trong đoạn dán (`buildTextSource` → `normalizeDate`, `CreateContentFlow.tsx`). 15/12/2026 là ngày mở lịch, không phải ngày đăng.
    - PR #50 chỉ chặn trường hợp không có nơi đăng lẫn link, nên chưa bắt được trường hợp này.
  - **Nhóm khách:** chế độ Cập nhật của NST vẫn hiện 5 nhóm Ecomdy, ra "5 chưa rõ". PR #52 chỉ tắt bước này ở chế độ Chiến dịch (đúng giấy 2.12 mục 4).
- **Q-AG-34 (Long chọn):**
  - (a) Bài dán không có link thì không tự đoán ngày đăng từ đoạn dán. Chỉ giữ ngày khi bước 1 đọc ra ngày đăng thật. Thùy đề xuất cách này.
  - (b) Thêm: bỏ dòng nguồn khi nơi đăng chính là thương hiệu của workspace (bài tự giới thiệu).
  - (c) Giữ nguyên.
  - Thêm câu hỏi: chế độ Cập nhật của NST có tắt bước nhóm khách luôn không?

- **Đã sửa Q-AG-34 theo phương án (a)** (Thùy đồng ý 04/12, cùng PR #52, chờ Long xem):
  - `textSourceLogic.ts` (mới): bài dán **không có link** thì không tự đoán ngày đăng từ đoạn dán. Ngày đăng thật (nếu có) do bước 1 đọc ra. Bài dán tay sau khi đọc link lỗi (vẫn có link) giữ cách đoán cũ.
  - `hasCitableSource` (`generateVariants.ts`): có nguồn để ghi khi có link, **hoặc** có cả nơi đăng lẫn ngày đăng. Lý do: nếu chỉ bỏ đoán ngày, bài như lần chạy trên sẽ thành "Nguồn: Nắng Sân Trường Studio, chưa rõ ngày.". Bài đọc từ link giữ luật cũ (vẫn đòi dòng nguồn, thiếu ngày vẫn bị `SOURCE_DATE_MISSING`).
  - Phương án (b) (bỏ dòng nguồn khi nơi đăng là chính thương hiệu, kể cả khi có ngày) chưa làm, chờ Long.
  - Test +4. `npm run check` xanh (804 test), `npm run build` xanh. Gọi Gemini: 0 lần. Chưa chạy lại trên Vercel; cần 1 lần sau khi gộp #52.

## D59 + đối chiếu 5 tài liệu chính sách — 04/12/2026 (giờ VN)
- Người giao: Long (tin nhắn 04/12, sau khi gộp #52 và đẩy 5 file `docs/chinh-sach/`). Nhánh: `feat/d59-doi-chieu-chinh-sach` · PR: #53 · Trạng thái: **Xong phần code và đối chiếu**, chờ Long gộp. Chạy lại trên Vercel sau khi gộp.
- **Đối chiếu (giấy 2.12 mục 8, hạn trước 05/12):** bảng đầy đủ ở `docs/lap-trinh/DOI_CHIEU_CHINH_SACH_THUY.md`. Tóm tắt:
  - Tên mục ghi trong thẻ cảnh báo: 21/22 khớp. Sai 1 (`fbCircumvention`); **đã sửa nhãn**, không đổi luật.
  - Từ trong code đều có trong tài liệu; danh sách email spam khớp 22/22.
  - Tài liệu có nhiều từ mà code chưa có (đánh bạc, cá độ, xổ số, cầm đồ, nâng mũi…). **Chưa thêm** vì thêm từ là đổi luật.
  - Nhiều cặp thay từ Tầng 1 là suy ra theo công thức, không có nguyên văn trong tài liệu.
  - Sửa chú thích nguồn của `CIRCUMVENTION_TARGET_TERMS`.
  - Câu hỏi: **Q-AG-35a/b/c** (trong file đối chiếu, mục 7).
- **D59:**
  - **CNT-06** (đòi mật khẩu/OTP): giữ Chặn, không bỏ qua được. Code đã đúng sẵn; thêm test (cả dòng DB lưu `false`).
  - **2 lời giải thích** bỏ ý "giảm phân phối / bóp tương tác":
    - Thẻ gộp từ nhạy cảm (`sentence.ts`): "Bài có từ ngữ nhạy cảm, kể cả khi đúng ngữ cảnh. Nên thay bằng cách nói trang trọng hơn (uyển ngữ), giữ nguyên nghĩa." Khi có lời của AI thì nối thêm câu "Nên thay bằng cách nói trang trọng hơn (uyển ngữ), giữ nguyên nghĩa."
    - `SENSITIVE_CONTEXT_FRAMING` (`policyChecks.ts`): "…Đóng khung ngữ cảnh đầy đủ giúp người đọc và người duyệt hiểu đúng mục đích hỗ trợ của bài."
  - **Bỏ dòng nguồn khi tự giới thiệu:** `isSelfPublishedSource` so nơi đăng với tên thương hiệu (không phân biệt hoa thường, dấu; "Fanpage Ecomdy" cũng tính). Trùng thì không ghi "Nguồn:", kể cả khi có ngày hay link; không gắn cờ thiếu nguồn. Nguồn bên ngoài (ví dụ TikTok Newsroom) giữ luật cũ.
  - **Nắng Sân Trường Studio tắt bước nhóm khách ở cả chế độ Cập nhật** (D58 mới tắt ở Chiến dịch). `skipsSegmentStep(workspace)`; chữ trên màn hình đổi thành "Thương hiệu này viết bài chung, không chia nhóm khách."
- Test: thêm `lib/checks/d59.test.ts` (7 test), sửa `d58.test.ts` (nhóm khách) và 1 test cũ đang chờ chữ "hạn chế". `npm run check` xanh (809 test), `npm run build` xanh.
- Gọi Gemini thật: 0 lần.

## D60 (giấy 2.16, Q-AG-35) — 04/12/2026 (giờ VN)
- Người giao: Long (D60, GIC_01 §3). Nhánh: `feat/d60-tu-nhay-cam` · PR: #54 · Trạng thái: **Xong phần code**, chờ Long gộp, rồi chạy lại 1 lần trên Vercel.
- **Q-AG-35a, câu tương tác:**
  - Giữ ý "không câu tương tác" trong tóm tắt Facebook cho bước 4, ghi rõ "theo Instagram §2.3, Meta áp dụng chung".
  - Thêm nguồn `igEngagementBait` (Instagram Mục 2, ý 3). Cờ `POL_ENGAGEMENT_BAIT` ở cả Facebook lẫn Instagram ghi nguồn này (trước là Tiêu chuẩn Cộng đồng Facebook, mục không có ý này).
- **Q-AG-35b, thêm cụm nhiều chữ, chỉ cảnh báo, bỏ qua được:**
  - Cờ "Hàng/dịch vụ hạn chế" (CNT-08, Cần người duyệt): đánh bạc, cá độ, xổ số, cầm đồ, nâng mũi, cắt mí, rụng tóc từng mảng, mua bán BM, bộ phận cơ thể người, động vật hoang dã quý hiếm.
  - Cờ "Lời hứa tuyệt đối" (CNT-07, Cần người duyệt): lột xác, đánh bay.
  - Cũng thêm vào các nhóm từ nhạy cảm tương ứng trong `data.ts`.
  - **Không** thêm từ ngắn (trĩ, nấm, súng, đạn, chính phủ); có test khóa lại.
- **Q-AG-35c:** bỏ nhóm gợi ý đổi tên nền tảng (giá, link, shopee, tiktok, youtube, zalo). Còn 6 nhóm thay từ Tầng 1.
- Test: thêm `lib/checks/d60.test.ts` (21 test), sửa 2 test cũ (số nhóm Tầng 1 là 6; nguồn câu tương tác là file Instagram). `npm run check` xanh 2 lần liền (830 test), `npm run build` xanh.
- Ghi chú: 1 lần chạy toàn bộ bị đỏ ở test A5-1 (`reviewDrafts.test.ts`) vì quá giờ 5 giây khi cả bộ test chạy song song. Chạy riêng mất khoảng 2 giây, cả trên `main`. Đây là test chậm do lần chạy đầu phải khởi động, không phải lỗi code; Thùy chưa sửa.
- Cờ ảnh: đọc DB 04/12, `assets` vẫn **chưa có** cột `image_flags`. Chờ Ngân.
- Gọi Gemini thật: 0 lần.

## Cờ ảnh: ảnh chưa kiểm được có cờ "Cần người duyệt" + trả lời Ngân về định dạng `image_flags` — 05/12/2026 (giờ VN)
- Người giao: giấy 2.16 mục 5 (Q-AG-31). Nhánh: `feat/anh-chua-kiem-duoc` · PR: #56 (gộp sau #54) · Trạng thái: **Xong phần không cần DB**. Phần đọc cờ ở server chờ PR #55 của Ngân gộp, chạy migration và ghi cột.
- **Lỗ hổng tìm thấy trên `main` d027645:**
  - Khi ảnh không qua được bước AI kiểm (ảnh có người mà không dùng key trả phí, hoặc AI lỗi), xử lý ảnh (`lib/image/process.ts`) chỉ trả dòng nhắc `warning`, danh sách cờ rỗng.
  - Màn Tạo nội dung chỉ hiện dòng nhắc ở khung ảnh; bước kiểm nhận 0 cờ ảnh, nên bài gửi duyệt như ảnh đã đạt. Trái D51 ("không tự cho qua") và giấy 2.16 mục 5.
- **Đã sửa** (thư mục `tao-noi-dung/`):
  - `attachImageLogic.ts`: thêm `reviewFlagsForAttachedImage`. Có `warning` mà không có cờ AI thì thêm cờ `IMG-UNCHECKED` (ảnh, mức Cần người duyệt, bỏ qua được): "Chưa kiểm được nội dung ảnh. Người duyệt cần tự xem kỹ ảnh trước khi đăng."
  - `CreateContentFlow.tsx`: 3 chỗ đưa cờ ảnh vào bước kiểm (kiểm lần đầu, kiểm lại 1 bản, đổi ảnh sau khi kiểm) dùng hàm này.
  - `flagHighlightLogic.ts`: tiêu đề cho người dùng là "Chưa kiểm được nội dung ảnh" (không hiện mã).
- Test: thêm `imageUnchecked.test.ts` (4 test). `npm run check` xanh (813 test), `npm run build` xanh. Gọi Gemini: 0 lần.
- **PR #55 của Ngân** (chưa gộp, chưa chạy trên DB): thêm migration `0008_assets_image_flags.sql` (cột `jsonb`, cho phép NULL). Ngân hỏi định dạng JSON và ý nghĩa NULL. **Thùy đề xuất (Q-AG-31, chờ Ngân và Long xác nhận):**
  1. `image_flags` = mảng `CheckFlag` đúng như `analyzeImage` trả (`rule_id` bắt đầu `IMG-`, `category: "image"`, `severity`, `evidence`, `explanation`, `suggestion`, `overridable`).
  2. `[]` (mảng rỗng) = đã kiểm, không có vấn đề.
  3. `NULL` = chưa kiểm được (ảnh có người mà không có key trả phí, AI lỗi, ảnh tải lên trước migration). Thùy đổi thành cờ `IMG-UNCHECKED`.
  4. Ngân ghi cột lúc lưu ảnh đã cắt trong `processOriginalImage` (`lib/image/process.ts`, của Ngân), và thêm `image_flags: CheckFlag[] | null` vào `lib/types/db.ts`.
  5. Sau đó Thùy sửa `reviewDraftsAction`: nhận mã ảnh đã chọn, đọc `image_flags` theo mã ảnh và `workspace_id` của Membership, **bỏ qua** cờ ảnh trình duyệt gửi lên. `reviewFlagsForAttachedImage` lúc đó chỉ còn dùng để hiện trước trên màn hình.

## Giấy 2.17 — server đọc `image_flags`, B09 theo giá mới, M1 trên bộ nhỏ — 05/12/2026 (giờ VN)
- Người giao: Long (giấy 2.17, việc 2, 4, 5). Nhánh: `feat/doc-image-flags-server` · PR: #60 · Trạng thái: **việc 2 xong phần code; việc 4 chờ Long xác nhận; việc 5 có số M1, M2 chưa làm**.
- **Việc 1 (D60):** đã gộp ở PR #54, không làm lại.

### Việc 2 — Server đọc `assets.image_flags`
- DB (chỉ đọc, 05/12): cột `image_flags` đã có (migration 0008 chạy 11:36). Cả 7 ảnh (`original` 4, `edited` 3) đều **NULL**: chưa có code nào ghi cột (phần ghi trong `lib/image/process.ts` là của Ngân).
- Đã làm:
  - `lib/pipeline/assetImageFlags.ts` (mới):
    - `loadAssetImageFlags` đọc cột theo **mã ảnh và `workspace_id` của Membership** (không tin workspace từ trình duyệt). Ảnh không thuộc workspace, lỗi đọc, NULL hoặc sai định dạng thì trả `null`.
    - `parseStoredImageFlags` kiểm định dạng (mảng `CheckFlag`, `[]` = đã kiểm, không có vấn đề).
    - `resolveImageFlagsByRef`: server có dữ liệu thì **dùng cờ server, bỏ cờ trình duyệt gửi**, chỉ gắn cho Facebook/Instagram. Server chưa có dữ liệu (`null`) thì giữ cờ trình duyệt như trước, đã có cờ "chưa kiểm được" của PR #56.
  - `tao-noi-dung/actions.ts`: `reviewDraftsAction` nhận `imageAssetId` (mã ảnh 4:5 đã chọn), đọc cờ ở server trước khi kiểm.
  - `CreateContentFlow.tsx`: gửi `imageAssetId` ở lần kiểm đầu và khi kiểm lại 1 bản.
- Vì sao NULL chưa đổi thành cờ "chưa kiểm được" ở server:
  - Cột đang NULL cho mọi ảnh, kể cả ảnh AI đã kiểm. Đổi ngay thì mọi bài có ảnh đều bị gắn nhầm "chưa kiểm được".
  - Khi Ngân ghi cột (mảng khi kiểm được, NULL khi không kiểm được), đổi 1 dòng trong `resolveImageFlagsByRef` là xong. **Q-AG-36** (Long, Ngân): đổi lúc nào?
- Test: `lib/pipeline/assetImageFlags.test.ts` (8 test, DB giả). `npm run check` xanh (856 test), `npm run build` xanh. Gọi Gemini: 0 lần.

### Việc 4 — B09 theo giá mới (chờ Long xác nhận)
- Giá Long đưa: `gemini-3.8-flash` gấp đôi từ 01/01/2027, thành $1,50 vào / $7,50 ra mỗi 1M token (bằng `gemini-4-hydrogen`).
- Tính lại từ số token B09 đo 03/12 (bài Smart+ đầy đủ, 1 lượt bước 1–4):

  | Bước | Model | Token vào | Ra + suy nghĩ | Hiện tại (USD) | Từ 01/01/2027 (USD) |
  |---|---|---|---|---|---|
  | 1 Trích dữ kiện | Flash | 2.409 | 3.153 | 0,0136 | 0,0273 |
  | 2 Nhóm khách | Flash | 1.979 | 506 | 0,0034 | 0,0068 |
  | 3 Viết bài | Flash | 4.394 | 3.862 | 0,0178 | 0,0356 |
  | 4 Kiểm bài | Hydrogen | 4.645 | 1.470 | 0,0180 | 0,0180 |
  | **1 lượt** | | | | **~0,053** | **~0,088** |

- 1 ảnh (Hydrogen, không đổi giá): ~0,009 USD. **1 bài có 1 ảnh: ~0,06 USD hiện tại, ~0,10 USD từ 01/01/2027.**
- Nắng Sân Trường Studio không có bước nhóm khách (D58, D59), nên rẻ hơn khoảng 0,003 / 0,007 USD.
- Giả định: token suy nghĩ tính như token ra. Số token là 1 bài Smart+ dài (7.871 ký tự); bài ngắn rẻ hơn.

### Việc 5 — M1 trên bộ nhỏ (C19/B10)
- Script mới `scripts/do-m1.ts` (chạy tay, không nằm trong `npm test`):
  - Chạy bước 1 và 2 **1 lần** cho mỗi thông báo B04 (tải từ link gốc, như màn hình: `LOW`, 5 tệp Ecomdy).
  - So với **từng** bản chấm độc lập. Không làm bảng thống nhất (Long chốt 01/12 19:15).
- Bản chấm dùng, cả hai đều có dấu thời gian **trước** lần chạy này (TC-MEAS-01):
  - Long: nhánh `cham/b06-long` commit 3ecf14b, 01/12 02:43.
  - Thùy: `docs/noi-dung/B06_CHAM_THUY.md`, 01/12.
- Chạy 05/12 khoảng 15:00, 1 lần duy nhất (TC-MEAS-05: không chạy lại để chọn lần đẹp).
- Kết quả công cụ:

  | # | Thông báo | S1 | S2 | S3 | S4 | S5 |
  |---|---|---|---|---|---|---|
  | 1 | Smart+ | Áp dụng | Áp dụng sản phẩm khác | Áp dụng | Áp dụng | Chưa rõ |
  | 2 | GMV Max UK | Chưa rõ | Có điều kiện | Chưa rõ | Chưa rõ | Chưa rõ |
  | 3 | TikTok Ad Network (US) | Chưa rõ | Chưa rõ | Áp dụng | Chưa rõ | Chưa rõ |

- **M1:**

  | Bản chấm | Đúng 15 ô | Đúng 10 ô (bỏ Smart+) | Tệp bị sót | Công cụ nói Chưa rõ | Recall theo tệp (15 ô) |
  |---|---|---|---|---|---|
  | Long | 11/15 (73%) | 8/10 (80%) | 0 | 9/15 | S1 1/1; S2 1/2; S3 2/2; S4 1/1; S5 0/1 |
  | Thùy | 11/15 (73%) | 6/10 (60%) | 0 | 9/15 | S1 1/1; S2 1/1; S3 2/2; S4 1/1; S5 không đủ mẫu |

- Đồng thuận 2 người chấm (trước khi so công cụ): trùng 9/15 ô (60%), Cohen's kappa 0,44.
- Nhận xét:
  - Công cụ **không sót tệp nào** (không có ô đáp án Áp dụng/Có điều kiện mà công cụ nói Không áp dụng).
  - Công cụ hay nói "Chưa rõ" (9/15). Lệch lớn nhất với bản Thùy là dòng 2: Thùy chấm "Không áp dụng" cho S1, S3, S4; công cụ và Long chấm "Chưa rõ".
  - Ô 3-S3: công cụ nói "Áp dụng", cả 2 bản chấm "Có điều kiện" (chỉ nhắm thị trường Mỹ). Công cụ **bỏ sót điều kiện thị trường**.
  - Smart+ là ví dụ dùng khi làm công cụ (TC-MEAS-02), nên số 10 ô sạch hơn số 15 ô.
- **Câu bắt buộc khi trích số (TC-MEAS-03 d):** "Đo trên 3 thông báo công khai × 5 tệp = 15 ô; đáp án do 2 thành viên đội gán, không phải nhân viên Ecomdy; cỡ mẫu nhỏ, chỉ mang tính chỉ báo."
- Gọi Gemini thật: **6 lần** (Flash), ~0,04 USD.
- **M2 chưa làm:** TC-MEAS-04 yêu cầu viết định nghĩa "câu khớp dữ kiện" trước, và **người đếm không phải người viết prompt** (Thùy viết prompt). Thùy đề xuất chạy bước 3–4 trên 3 thông báo rồi Long đếm (**Q-AG-37**).

### Việc 3 — Chạy lại Vercel
- Đã chạy 05/12 khoảng 15:45, xem mục kế tiếp.


## Chạy lại Vercel kiểm D59, D60 (giấy 2.17 việc 3) — 05/12/2026 khoảng 15:45 (giờ VN)
- Bản deploy: `main` ff72ce4 (đã có #53 D59, #54 D60, #56, #59). Thùy tự đăng nhập tài khoản Vy (Nắng Sân Trường Studio). Không bấm Gửi duyệt; DB chỉ có bản nháp (`content_items.status = draft`).
- Đầu vào: dán thông báo hư cấu của chính studio, **không link**: mở gói chụp ngoại cảnh buổi chiều từ 10/12/2026, đặt lịch trước 20/12/2026 tặng album 20 trang, có câu "Cả lớp lột xác…" và "Tag 3 người bạn cùng lớp để nhận quà". Chọn chủ đề "Ra mắt gói chụp kỷ yếu ngoại cảnh buổi chiều" (**Tin cập nhật**).
- Kết quả:

  | Kiểm | Kết quả |
  |---|---|
  | D59: bài tự giới thiệu không có dòng "Nguồn" | **Đạt.** DB `sources`: nơi đăng "Nắng Sân Trường Studio", ngày NULL, link NULL. Bài Facebook và Instagram không có dòng "Nguồn:" |
  | D59: Nắng Sân Trường Studio chế độ Cập nhật bỏ bước nhóm khách | **Đạt.** Màn hình không còn dòng "Nhóm khách"; DB chỉ có 2 bản (facebook, instagram), không có bản theo nhóm |
  | D60a: cờ câu tương tác ghi nguồn Instagram §2.3 | **Đạt.** Thẻ "Lời kêu gọi câu tương tác" (Cần người duyệt), icon "i" ghi `CHINH_SACH_INSTAGRAM_2026.md — Mục 2, ý 3` |
  | D60b: cụm mới ("lột xác") có cờ cảnh báo | **Chưa kiểm được trên web:** bài Gemini viết không dùng cụm "lột xác". Đã có test `d60.test.ts` |
  | D60c: không còn gợi ý đổi tên nền tảng | Không gặp trường hợp này trong bài; đã có test |
  | Kho tri thức | Tra 3 tài liệu của thương hiệu |

- Ghi chú:
  - Bảng `checks` lưu 1 dòng mỗi bài, dạng thẻ gộp (`AI_PLATFORM_SPEC`, review, bỏ qua được); cờ code `POL_ENGAGEMENT_BAIT` nằm trong thẻ gộp, đúng cách gộp hiện có.
  - Màn hình bản mới (sau MT-P4) không còn hiện dòng "Thời gian gọi Gemini", nên lần này không có số giây từng bước.
- Gọi Gemini thật: **3 lần** (bước 1, 3, 4; bước 2 được bỏ qua), ước ~0,03 USD (bài ngắn, theo giá B09 hiện tại).

## Hồ sơ doanh nghiệp + humanizer tiếng Việt + bỏ emoji, bỏ từ cấm cứng — 06/12/2026 (giờ VN)
- Người giao: Long đồng ý sau buổi họp nhóm 06/12 (góp ý mentor). Thùy làm cả phần màn Cài đặt và migration (trước là việc của Ngân, nay chuyển cho Thùy). Nhánh: `feat/ho-so-doanh-nghiep` · PR: #74 · Trạng thái: **Xong phần code**, chờ Long gộp và **chạy migration 0014** trên Supabase.
- **Thay đổi chính:**
  1. **Cài đặt:** 2 tab "Giọng văn" và "Nhóm khách" (dữ liệu mẫu) thay bằng tab **"Hồ sơ doanh nghiệp"**:
     - **Phần A, doanh nghiệp nhập 1 lần:** tên thương hiệu; logo; ngành nghề (danh sách 15 ngành, có "Khác"); sản phẩm/dịch vụ chính; khu vực hoạt động; mục tiêu kinh doanh; giọng văn (chọn tính chất + cách xưng hô + mô tả); bài viết mẫu (link); hình ảnh tham chiếu (key visual).
     - **Phần B, `gemini-4-hydrogen` suy ra:** tóm tắt; tính cách; **người quyết định mua và người dùng**; nhóm khách; quy tắc giọng văn; từ không dùng; chủ đề tránh; lưu ý theo ngành; lời kêu gọi; hashtag; số chữ.
     - Người dùng sửa được rồi bấm **"Xác nhận hồ sơ"**. Pipeline viết bài chỉ dùng hồ sơ đã xác nhận.
  2. **Pipeline đọc hồ sơ:**
     - Viết bài, kiểm bài, AI sửa bài và bước nhóm khách lấy giọng văn, từ không dùng, lời kêu gọi, hashtag, số chữ và **nhóm khách** từ hồ sơ đã xác nhận của workspace.
     - Chưa có hồ sơ (hoặc chưa chạy migration) thì dùng hồ sơ mẫu như cũ.
     - Hồ sơ không có nhóm khách thì server bỏ bước nhóm khách (không gọi Gemini). Luật riêng cho Nắng Sân Trường Studio nay chuyển thành luật chung.
  3. **Bỏ từ cấm viết cứng** (Long): `banned_terms` của 2 hồ sơ mẫu để trống. Từ không dùng lấy từ hồ sơ doanh nghiệp (AI đề ra theo ngành + chính sách chung); luật chính sách chung (`lib/policy`) giữ nguyên.
  4. **Bỏ emoji** (Long): luật viết bài không còn gạch đầu dòng bằng emoji (liệt kê dùng •); bài còn emoji thì có cờ "Cần người duyệt" (`VOICE_EMOJI`, bỏ qua được). Bỏ danh sách "emoji cấm" cũ.
  5. **Humanizer tiếng Việt** (`lib/pipeline/humanizerVi.ts`, viết lại từ blader/humanizer, giấy phép MIT):
     - Quy tắc trong prompt viết bài và AI sửa bài: giữ nguyên mọi dữ kiện, số, ngày; tránh "không chỉ… mà còn…", rào đón, câu khẩu hiệu, từ thổi phồng, mượn uy tín mơ hồ, câu kiểu chatbot, emoji, in đậm.
     - Kiểm bằng code: cờ `VOICE_AI_TONE` mức Thông tin. Không tốn thêm lần gọi AI.
- **File:**
  - mới: `supabase/migrations/0014_business_profile.sql`, `lib/pipeline/businessProfileSchema.ts`, `businessProfile.ts`, `businessProfileServer.ts`, `workspaceBrand.ts`, `humanizerVi.ts`, `cai-dat/actions.ts`, `cai-dat/_components/BusinessProfilePanel.tsx`, `profileFormLogic.ts`, `scripts/thu-ho-so-dn.ts`;
  - sửa: `lib/types/db.ts` (thêm trường tùy chọn của bảng `brand_profiles`), `brand.ts`, `generateVariants.ts`, `aiEditDraft.ts`, `draftChecks.ts`, `reviewDrafts.ts`, `tao-noi-dung/actions.ts`, `CreateContentFlow.tsx`, `SegmentsReview.tsx`, `DraftsReview.tsx`, `cai-dat/page.tsx`, `SettingsTabs.tsx`.
- **Migration 0014:** thêm cột vào `brand_profiles`: `business_input`, `ai_profile` (jsonb), `profile_status` (none/draft/confirmed), `profile_model`, `generated_at`, `confirmed_at`, `confirmed_by`. Chạy lại nhiều lần được, không xóa cột hay dữ liệu cũ. **Thùy không chạy trên Supabase** (quyền chỉ đọc): cần Long chạy trên SQL Editor sau khi gộp.
- **Test:**
  - Thêm 5 file test: `businessProfile`, `humanizerVi`, `workspaceBrand`, `businessProfileServer`, `profileFormLogic`.
  - Sửa test cũ: hồ sơ thử có từ cấm cho các test luật từ cấm; test prompt không còn emoji; nâng giới hạn thời gian nhóm A5 lên 20 giây vì test đầu file hay quá 5 giây khi chạy song song.
  - `npm run check` xanh (1004+ test), `npm run build` xanh.
- **Chạy thật Hydrogen** (`scripts/thu-ho-so-dn.ts`, ví dụ trung tâm học thêm THCS ở Đà Nẵng, không ghi DB):
  - Lần 1 lỗi: hashtag AI trả không đúng định dạng nên lược đồ từ chối. Đã sửa: tự chuẩn hóa hashtag, mảng, độ dài, số chữ thay vì từ chối.
  - Lần 2 đạt, 10,7 giây: người mua "Phụ huynh có con đang học THCS", người dùng "Học sinh THCS", bài nhắm phụ huynh; 2 nhóm khách (lớp 6–8, lớp 9); giọng ấm áp, không áp lực điểm số, không emoji; từ không dùng gồm "cam kết đỗ", "100%", "mất gốc", "con nhà người ta".
  - Gọi Gemini thật: **2 lần** (Hydrogen), ~0,026 USD.
- **Chưa làm / cần Long:**
  - (1) Chạy migration 0014.
  - (2) Bài đã viết trước đây không đổi; workspace cần vào Cài đặt tạo và xác nhận hồ sơ.
  - (3) Chưa thử trên Vercel.
  - (4) Bảng `audience_segments` cũ không dùng nữa (nhóm khách nằm trong `ai_profile`).
- **Gộp PR #60 vào nhánh này** (06/12): #60 và #74 cùng sửa `tao-noi-dung/actions.ts` và file báo cáo nên xung đột. Thùy đã gộp và giải xung đột, giữ cả hai phần. Sau #70 (nhiều ảnh), server chỉ đọc `image_flags` khi bài có **đúng 1 ảnh**; bài nhiều ảnh dùng cờ trình duyệt gửi như cũ (gồm cờ "chưa kiểm được"). Đọc nhiều ảnh ở server sẽ làm khi có dữ liệu cờ trong DB. Long gộp #60 trước rồi #74, hoặc chỉ gộp #74 (đã chứa #60).
- **Kiểm giao diện trên máy (tài khoản Vy, 06/12):** tab "Hồ sơ doanh nghiệp" hiện đúng, 15 ngành, chọn ngành ẩn/hiện ô "Ngành nghề của bạn", bấm tạo khi thiếu thông tin thì hiện lời nhắc và không gọi AI. Đã sửa 2 lỗi giao diện: nút "Lưu thay đổi" giả của màn Cài đặt hiện ở tab Hồ sơ (đã ẩn); lời nhắc lỗi hiện ở đầu trang nên bị khuất (nay hiện ngay dưới nút vừa bấm). Chưa thử bấm tạo hồ sơ thật vì DB chưa chạy migration 0014.
- **Gộp `main` mới (06/12, có kênh TikTok #73, #75):** xung đột ở `CHANNEL_RULES`; giữ luật Instagram không emoji, thêm luật TikTok của Long và áp luôn "không dùng emoji" cho TikTok.
- **Chỉnh theo Thùy (06/12):**
  - Giọng văn còn **7 lựa chọn**, mỗi lựa chọn một hướng rõ ràng, có câu giải thích: Trang trọng, Gần gũi, Tươi sáng, Ấm áp, Chuyên gia, Hài hước, Sang trọng. Thêm ô **"Giọng văn khác (tự nhập)"**.
  - **Bỏ ảnh tham chiếu.** Thêm **Chân bài**: đoạn cố định (địa chỉ, hotline, website, tối đa 6 dòng) tự gắn vào cuối mọi bài Facebook, Instagram, TikTok (`lib/pipeline/postFooter.ts`). Lưu cả vào cột `footer_text` có sẵn. Khi kiểm bài, chân bài được gỡ ra trước, để số điện thoại và địa chỉ không bị gắn cờ. AI sửa cả bài cũng gỡ ra rồi gắn lại. AI viết bài được dặn không tự chép thông tin liên hệ.
  - Nút chọn logo làm lại bằng tiếng Việt ("Chọn ảnh logo" / "Đổi logo" / "Bỏ logo", có ảnh xem trước), thay cho "Choose File / No file chosen" của trình duyệt.
  - `npm run check` xanh (1045 test), `npm run build` xanh. Đã kiểm giao diện trên máy.
- **Đổi số migration (06/12):** `main` đã có `0011_tiktok_channel`, `0012`, `0013` của Long, nên migration hồ sơ doanh nghiệp đổi thành **`0014_business_profile.sql`** (chạy sau 0013). Đã gộp `main` mới (#76, #77), không xung đột.
- **Test thật trên máy sau khi Thùy chạy migration 0014 (06/12, tài khoản Vy, Nắng Sân Trường Studio):**
  - **Tạo hồ sơ (Bộ 1):** Hydrogen ~20 giây; DB lưu `draft` rồi `confirmed` (có người xác nhận, `footer_text` đồng bộ). Người mua: đại diện lớp / ban cán sự (lớp 12 cần phụ huynh đồng ý chi phí); người dùng: học sinh lớp 12, sinh viên năm cuối; 2 nhóm khách; 15 từ không dùng; lời kêu gọi đúng xưng hô.
  - **Viết bài** (dán thông báo mở lịch, không link):
    - Bước nhóm khách dùng đúng 2 nhóm của hồ sơ (cả 2 "Chưa rõ" vì thông báo không nói rõ lớp 12 hay sinh viên).
    - Facebook "Đạt": không emoji, liệt kê bằng •, xưng "tụi mình" / "lớp mình", lời kêu gọi đúng nguyên văn hồ sơ, 5 hashtag của hồ sơ, **chân bài tự gắn cuối bài và không bị gắn cờ**, không có dòng nguồn.
    - Instagram có cờ độ dài 97/80 chữ (đã kiểm: chân bài được gỡ trước khi đếm, cờ đúng).
  - **Phát hiện 2 lỗi, đã sửa:**
    - (1) AI sửa cả bài tự thêm "Nguồn: Nắng Sân Trường Studio, chưa rõ ngày.": prompt AI sửa chưa áp luật PR #50 / D59. Nay dùng `hasCitableSource` như bước viết bài.
    - (2) Sau khi sửa, chân bài bị gắn cờ "Có thông tin cá nhân" (hotline): màn hình kiểm lại trên trình duyệt chưa biết chân bài. Nay server trả `postFooter` cùng kết quả viết bài, `recheckEditedDraftClient` gỡ chân bài trước khi kiểm nội dung (độ dài caption Instagram vẫn tính cả chân bài).
  - **Chạy lại sau khi sửa:** AI sửa Instagram không còn dòng nguồn, không còn cờ hotline, chân bài giữ nguyên; Instagram "Đạt".
  - Gọi Gemini thật: khoảng 13 lần (1 Hydrogen tạo hồ sơ; 2 lượt viết bài, mỗi lượt 4 bước; 2 lần AI sửa và kiểm lại), ước ~0,14 USD. Không bấm Gửi duyệt; DB chỉ có bản nháp.
  - Test +4. `npm run check` xanh (1071 test), `npm run build` xanh.

## Tab Kết quả (C16) — lấy số liệu Facebook + Instagram, bố cục theo trang Thông tin chi tiết của Meta — 06/12/2026 (giờ VN)

**Làm gì:** thay trang Số liệu dùng số demo bằng tab Kết quả đọc số thật. Bố cục tham khảo trang Thông tin chi tiết của Meta Business Suite (chỉ đọc, không bấm gì): lọc kênh + khoảng ngày (7/28/90), thẻ tổng, biểu đồ theo ngày, danh sách bài mới đăng. Dùng thành phần giao diện của PostPilot, không lấy logo hay màu của Meta. Bỏ các phần không liên quan (kế hoạch tuần, quảng cáo, nhắn tin, chuyển đổi).

**Dò Graph API v27.0 trên 10 bài Ecomdy (chỉ GET, `scripts/thu-so-lieu.ts`):**
- FB bài ảnh/chữ (`{page}_{post}`): `reactions`, `comments`, `shares` đọc được. `/insights` trả 200 nhưng `data` rỗng.
- FB video/Reel (id số đơn, là node Video): `likes`, `comments` đọc được. `/video_insights` trả **403 "read_insights permission missing"**.
- IG: `like_count`, `comments_count`, `permalink` đọc được. `/insights` trả **lỗi #10 "Application does not have permission"**.
- Kết luận: token hiện tại **thiếu `read_insights` (FB) và quyền insights IG** — khác với GIC_03 mục 2.1 (ghi là có 8 quyền). Chưa lấy được lượt xem / tiếp cận / lượt lưu. Cần Long tạo lại token có 2 quyền này; code đã sẵn đọc khi có quyền (thử nhiều tên metric vì Meta đổi tên qua các phiên bản).
- TikTok: mình mới xin `video.publish`, chưa có quyền đọc số → trang ghi "Chưa có số liệu TikTok".

**Code:**
- `lib/metrics/graphMetrics.ts`: đọc số 1 bài. Token trong header `Authorization`, không trên URL. Số Meta không trả để `null` (khác 0). Lỗi trả mã lý do (token / not_found / rate_limit / network / invalid), không chứa token hay phản hồi thô. Link bài gốc chỉ nhận https facebook.com / instagram.com.
- `lib/metrics/refreshMetrics.ts`: lấy số cho mọi bài FB/IG thành công của workspace, tối đa 3 lệnh song song, lưu 1 bản ghi `metric_snapshots` mỗi bài. Hai lần cập nhật cách nhau ≥ 60 giây. Token hết hạn → báo kênh cần kết nối lại.
- `lib/metrics/summary.ts`: tổng hợp thuần (lọc kênh/ngày theo giờ VN, bản mới nhất mỗi bài, tổng theo kênh, chuỗi theo ngày). `lib/metrics/loadResults.ts`: đọc DB cho trang.
- `app/(app)/[workspace]/so-lieu/`: `page.tsx`, `actions.ts` (`refreshMetricsAction`, kiểm Membership theo slug), `RefreshMetricsButton`, `DailyBars`.
- A10 của C16: luôn ghi "Số liệu cập nhật lúc …"; dưới 5 bài ghi "chưa đủ để so sánh hay kết luận"; không dùng chữ "hiệu quả".
- **Migration `0015_metric_snapshots_nullable.sql`** (Thùy viết, Thùy đã chạy 06/12): cột số cho phép NULL, bỏ mặc định 0, thêm `views`, `permalink`, chỉ mục `(workspace_id, publish_record_id, captured_at desc)`. Chưa chạy thì trang vẫn mở, báo "Chưa lưu được số liệu mới".

**Thử localhost (tài khoản Ecomdy, 06/12 19:29):** bấm Cập nhật → "Đã cập nhật số liệu cho 8 bài" (4 FB + 4 IG), DB có 8 bản ghi đúng (lượt xem null, chia sẻ IG/Reel null, link bài gốc có). Số tương tác đều 0, khớp Meta Business Suite. Bấm lần 2 ngay → "Chờ khoảng 1 phút", không gọi Meta. Lọc Instagram 7 ngày → 4 bài + câu "chưa đủ để so sánh". Thông báo "Chưa đọc được lượt xem" hiện đúng. Không gọi Gemini (0 lượt, $0).

**Kiểm:** `npm run check` xanh (1092 test, thêm 21 test `lib/metrics`), `npm run build` xanh.

**Còn lại:** Long tạo lại token Meta có `read_insights` + `instagram_manage_insights` rồi kết nối lại kênh; sau đó chạy `scripts/thu-so-lieu.ts` để chốt tên metric lượt xem thật.

## Giấy 2.20 — T1–T4 luật kiểm mới — 07/12/2026 khoảng 01:30 (giờ VN)

**Nhánh:** `feat/t1-t4-luat-kiem` (từ `main` 96cd445) · **PR:** #83 · **Trạng thái:** xong T1–T4, T5 chờ PR prompt của Long · Code luật không gọi Gemini; lần thử localhost gọi 6 lượt (xem dưới).

| Việc | Mã cờ | Mức | File mới | Ghi chú |
|---|---|---|---|---|
| T1 Chân bài có link | `FOOTER_LINK` | Nên xem lại (review), bỏ qua được | `lib/checks/linkCaption.ts` | Chân bài bị gỡ trước khi kiểm nội dung nên `IG_LINK_IN_CAPTION` không thấy link trong chân bài; luật mới kiểm riêng chân bài (FB/IG/TikTok), gợi ý đăng link ở bình luận đầu. Nguồn theo giấy: GIC_01 §3 + Instagram §2.3. Màn Hồ sơ DN hiện thêm 1 dòng cảnh báo dưới ô Chân bài khi có link (chỉ phần cảnh báo, theo giấy) |
| T2 Câu kéo tương tác | `POL_ENGAGEMENT_BAIT` (giữ mã cũ) | Nên xem lại, bỏ qua được | `lib/checks/engagementBait.ts` | **Luật này đã có** trong `policyChecks.ts` (4 mẫu, chỉ FB/IG) — giấy ghi "chưa có luật nào" là chưa đúng. Đã chuyển sang file mới, giữ mã cũ (Gemini bước 4 vẫn xác nhận theo ngữ cảnh), thêm mẫu (gắn thẻ, share/chia sẻ để nhận, thả tim nếu, like và share…), **áp thêm TikTok**. `policyChecks.ts` chỉ còn re-export, không gắn cờ 2 lần. Lời mời tự nhiên ("chia sẻ trải nghiệm", "để lại câu hỏi") không bị bắt |
| T3 Viết HOA cả câu, dãy "!!!" | `SOCIAL_SHOUTING_CAPS`, `SOCIAL_EXCLAIM_RUN` | Thông tin (info) | `lib/checks/shoutingStyle.ts` | Chỉ FB/IG/TikTok (email đã có `EMAIL_SUBJECT_CAPS`, `EMAIL_PUNCT_ABUSE`). Viết HOA: ≥ 3 từ, ≥ 10 chữ cái, bỏ hashtag/@/link (không bắt "GMV MAX"). Dãy: ≥ 3 dấu có ≥ 2 dấu "!". Kiểm lại ngay khi sửa tay (client) |
| T4 Dùng chung video TikTok + Instagram | `IG_CROSSPOST_VIDEO` | Nên xem lại, bỏ qua được | `lib/checks/crossPlatformVideo.ts` | Instagram và TikTok dùng chung danh sách ảnh/video (`socialAssetIds`), nên bài có video đăng cả 2 kênh luôn trùng video. Cờ gắn vào bản Instagram. Không đọc khung hình (không gọi AI): so mã video của 2 bản đã lưu (đọc `variants.asset_ids` + `assets.kind`, lọc workspace). Nguồn Instagram §2 ý 2 (Watermark) |

**Có chạm `lib/checks/index` không:** không (repo không có file `lib/checks/index.ts`). Nối vào: `draftChecks.ts` (T1, T3), `policyChecks.ts` (T2), `tao-noi-dung/actions.ts` (truyền chân bài cho T1; T4 sau khi kiểm), `draftEditLogic.ts` (kiểm lại T1, T3 khi sửa tay), `flagHighlightLogic.ts` (tiêu đề lời thường cho 4 mã mới), `lib/policy/data.ts` (3 nguồn mới). Không sửa `text.ts`, prompt, ảnh, phân quyền, tab Kết quả, chữ ký email.

**Kiểm:** `npm run check` xanh (**1169 test**, thêm 4 file test: `linkCaption.test.ts`, `engagementBait.test.ts`, `shoutingStyle.test.ts`, `crossPlatformVideo.test.ts`); `npm run build` xanh.

**Câu hỏi cho Long:** T2 giữ mã `POL_ENGAGEMENT_BAIT` cũ thay vì tạo mã mới — đúng ý Long không? T4 chỉ cảnh báo theo "cùng mã video", chưa biết video có logo thật hay không (đọc khung hình cần AI, giấy không giao).

**Thử localhost (tài khoản Vy, Nắng Sân Trường Studio, 07/12 khoảng 02:10):**
- T1: gõ thử "Website: nangsantruong.vn" vào ô Chân bài (không lưu) → dòng cảnh báo hiện ngay dưới ô; chân bài thật (địa chỉ + hotline) không bị cảnh báo.
- Viết 1 bài thật (ưu đãi kỷ yếu, FB + IG): bài FB "Đạt", không có cờ mới nào bắt nhầm.
- T3: sửa tay chèn "ƯU ĐÃI CỰC SỐC CHỈ TRONG THÁNG NÀY!!!" → FB chuyển "Cần xem 2 chỗ", có 2 cờ "Câu viết HOA toàn bộ", "Nhiều dấu chấm than liên tiếp" (gộp cùng thẻ với cờ Gemini "Thông tin không có trong nguồn" cho câu đó).
- T2: thay câu trên bằng "Tag 3 người bạn cùng lớp vào bài để nhận quà nhé." → cờ "Lời kêu gọi câu tương tác"; Gemini bước 4 cũng xác nhận; 2 cờ T3 tự đóng.
- T4 chưa thử trên màn hình (NST chưa kết nối TikTok và cần tải video); đã có test.
- Gemini: 6 lượt (bước 1, 2, 3 Flash; bước 4 Hydrogen × 3 do kiểm lại sau mỗi lần sửa), khoảng **0,058 USD**. Bản nháp thử còn trong DB ở trạng thái nháp, chưa gửi duyệt.

## Phản hồi của Long 07/12 (8 mục) — 07/12/2026 khoảng 02:00–03:30 (giờ VN)

**Nhánh:** `feat/long-phan-hoi-0712` · **Trạng thái:** xong #1–#6, #8; #7 (tab Kết quả) Long đang làm, không đụng · Code không gọi Gemini; lần thử localhost không gọi Gemini.

| # | Long chốt | Đã làm |
|---|---|---|
| 1 | Hashtag theo gợi ý | Khung 5 loại (thương hiệu, tagline/chiến dịch, chủ đề, vị trí, mục đích) trong `buildHashtagGuidance` (`lib/pipeline/brand.ts`). Facebook 1–3 (trước 3–7), Instagram đúng 5, TikTok 3–5 trộn rộng/hẹp + thương hiệu. Hồ sơ DN thêm ô "Hashtag thương hiệu", "Hashtag tagline hoặc chiến dịch"; vị trí lấy từ ô "Khu vực" |
| 2 | Hạn chế gạch đầu dòng; không nhắc nền tảng khác, không link, kể cả chân bài | Prompt (`CHANNEL_RULES`, humanizer): viết câu liền mạch, chỉ liệt kê khi ≥ 3 ý, tối đa 1 danh sách, TikTok không liệt kê; không link, không nhắc nền tảng khác. Luật mới `LAYOUT_BULLET_LIST` (Thông tin) trong `layout.ts` (không tạo file mới). Nâng lên **Phải sửa** (vẫn bỏ qua được kèm lý do, D53): link trong bài (`POST_LINK` cho FB/TikTok, `IG_LINK_IN_CAPTION`), link trong chân bài (`FOOTER_LINK`), nhắc nền tảng khác ở thân bài, kéo sang nền tảng khác. Hồ sơ DN **từ chối lưu chân bài có link** |
| 3 | Thêm phân loại Mass media, chỉ là tính năng mở rộng đang cập nhật | Thẻ "Truyền thông đại chúng (Mass media) — Đang cập nhật" ở Hồ sơ DN và bước "Bài này dành cho nhóm khách nào?"; chỉ hiển thị, chưa chọn được, chưa vào bước phân nhóm |
| 4 | Tỉ lệ ổn; để ý Instagram; ngang, dọc, vuông | Rà `lib/image/channel.ts`: vuông 1:1, dọc 4:5, ngang tới 1.91:1 giữ nguyên; dọc hơn 4:5 (3:4, 9:16) cắt về 4:5; ngang hơn 1.91 cắt về 1.91. Lỗ hổng thật: **bộ nhiều ảnh Instagram bị cắt theo tỉ lệ ảnh đầu** → thêm cảnh báo `IG_CAROUSEL_MIXED_RATIO` (Nên xem lại) khi bộ ảnh lẫn tỉ lệ |
| 5 | Chỉ còn Admin (mọi việc) và Biên tập viên (viết bài, xem kế hoạch) | Duyệt, đăng, lên lịch, xóa, khôi phục, kết nối TikTok, sửa Hồ sơ DN: chỉ Admin. Biên tập viên: tạo/sửa bài, gửi duyệt, tải ảnh, xem Bản nháp và Kế hoạch. Menu Biên tập viên ẩn Kết quả, Cài đặt; trang Cài đặt chặn người không phải Admin. Vai trò cũ (reviewer, specialist) chỉ còn xem. **DB (Thùy được phép ghi việc này):** Tuấn → Admin Ecomdy, Huy → Biên tập viên |
| 6 | Chữ ký email cách A | Ô "Chữ ký email" trong Hồ sơ DN; tự gắn cuối mọi bản nháp email, gỡ ra trước khi kiểm (server + kiểm lại khi sửa tay), AI sửa bài không đụng chữ ký (`lib/pipeline/postFooter.ts`) |
| 8 | Tạo bảng theo đề xuất | Tab "Người trong nhóm" làm thật (thay dữ liệu mẫu): danh sách thành viên + email, đổi vai trò Admin/Biên tập viên, gỡ, thêm theo email của tài khoản đã có (tài khoản mới vẫn tạo ở Supabase Auth); không cho hạ/gỡ Admin cuối cùng. "Tạo thương hiệu mới": người tạo là Admin. Trang Cài đặt và Tạo bài mới dùng tên thật của thương hiệu (thương hiệu mới không còn hiện "Ecomdy" và nội dung mẫu) |

**Đụng thư mục của Ngân (để thực hiện #5):** `duyet/` (route quyền), `kho-media/` (route quyền), `lib/approval/`, `lib/publish/publish.ts`, `lib/scheduler/`, `app/api/tiktok/`, `_components/WorkspaceNav.tsx`, `layout.tsx` — chỉ đổi danh sách vai trò, không đổi logic khác. Có thể đụng PR prompt của Long ở `generateVariants.ts` (#1, #2).

**Thử localhost:**
- Vy (Biên tập viên): menu chỉ còn Tạo bài mới, Bản nháp, Kế hoạch; mở Cài đặt bị chặn; Bản nháp không có nút Duyệt/Đăng/Xóa.
- Hạnh (Admin): đủ 5 mục; Hồ sơ DN có ô hashtag, chữ ký email, thẻ Mass media; tab Người trong nhóm hiện đúng 2 thành viên; hạ Admin cuối → "Thương hiệu cần ít nhất 1 quản trị viên."; thêm email không có tài khoản → báo đúng; tạo thương hiệu test **"Bánh Mì Gió Biển"** (`banh-mi-gio-bien`, hư cấu, Hạnh là Admin) → chuyển sang Cài đặt của thương hiệu mới, hiện đúng tên.

**Kiểm:** `npm run check` xanh (1197 test, thêm test cho từng mục: `members.test.ts`, bổ sung `layout`, `policyChecks`, `crossPlatformVideo`, `businessProfile`, `postFooter`, sửa test cũ theo quyền mới), `npm run build` xanh.

**Sau khi rebase lên main có #84, #85 (07/12 khoảng 03:40):** xung đột chỉ ở danh sách vai trò; giữ thao tác mới "xóa bài đã đăng" của #84 và áp chỉ Admin (route `delete`, `bulk`, `lib/approval/bulk.ts`, `lib/approval/status.ts`, `lib/publish/deletePublished.ts`). Menu đổi tên "Quản lý nội dung" của #84 giữ nguyên. `npm run check` xanh (**1226 test**), `npm run build` xanh.

**Bổ sung 07/12 khoảng 04:00 (Thùy yêu cầu):** tab Cài đặt "Facebook & Instagram" đổi tên thành **"Kết nối nền tảng"**, thêm **TikTok**, đọc trạng thái thật từ `channel_connections` (thay dữ liệu mẫu, bỏ nút "Lưu thay đổi" giả). TikTok có nút "Kết nối TikTok" / "Kết nối lại" dùng `/api/tiktok/connect` có sẵn (chỉ Admin); Facebook, Instagram chưa có nút tự kết nối (token Meta do quản trị hệ thống nạp) nên chỉ hiện trạng thái. Thử localhost (Hạnh, NST): hiện đủ 3 nền tảng, đều "Chưa kết nối" (đúng DB). Ghi chú về DB: lần này chỉ đổi DỮ LIỆU (vai trò Tuấn, Huy; thương hiệu test tạo qua giao diện), không đổi cấu trúc bảng nên không có file migration.

## QC Hồ sơ DN + văn phong 14 ngành (Long 07/12) — 07/12/2026 khoảng 04:30 (giờ VN)

- **Dữ liệu văn phong 14 ngành** (zip Long gửi) lưu ở `docs/van-phong-nganh/`, chuyển thành `lib/pipeline/industryPlaybookData.ts` (đã gọt link, tag, emoji, gạch đầu dòng, mẫu CTA kéo tương tác, tên nguồn thật). `industryPlaybook.ts` dựng khối văn phong ngành cho: AI lập Hồ sơ DN, viết bài, AI sửa bài; lời kêu gọi theo tầng phễu từ mục tiêu; luật giọng AI bắt câu mở bài sáo.
- **Sửa lỗi bắt nhầm số:** số trong tên thương hiệu và khu vực của Hồ sơ DN (vd "Quận 3") không còn bị coi là bịa.
- **2 tài khoản QC** (`qc-duyet@` Admin, `qc-viet@` Biên tập viên, CHƯA có mật khẩu) + 3 thương hiệu trống `thu-qc-1..3`, tạo bằng `scripts/tao-tai-khoan-qc.ts`. Không kết nối kênh (đăng bài vẫn trên 3 trang demo).
- **QC 3 doanh nghiệp giả định** (`scripts/qc-ho-so-dn.ts`, kết quả `docs/qa-qc/QC_HO_SO_DN_07-12.md`): Mộc Trà Quán (F&B), Lá Sen Spa (làm đẹp), Sổ Kho Xanh (phần mềm). Bản có văn phong ngành đạt 38/38, 38/38, 30/30 tiêu chí, 0 cờ Phải sửa; câu móc theo tình huống người đọc thay vì tên sản phẩm. 12 lượt Gemini lần cuối ≈ 0,144 USD (tổng các lần chạy ≈ 0,7 USD).
- **Chưa làm:** thử trên giao diện bằng 2 tài khoản QC (cần đặt mật khẩu trước).
- `npm run check` xanh (1241 test), `npm run build` xanh.
- **Bổ sung (07/12 khoảng 09:20):** đã thử trên giao diện bằng 2 tài khoản QC (Thùy tự đặt mật khẩu và tự đăng nhập). qc-duyet nhập Mộc Trà Quán vào thương hiệu trống "Thử QC 1" → AI lập hồ sơ (có từ cấm ngành từ bộ văn phong) → xác nhận. qc-viet viết bài: Facebook Đạt; Instagram 1 cờ Nên xem lại (dài hơn giới hạn chữ của hồ sơ), hashtag đúng khung 5 loại; xưng hô, lời kêu gọi, chân bài đúng hồ sơ; không lẫn thương hiệu khác. Chi tiết ở `docs/qa-qc/QC_HO_SO_DN_07-12.md`. Gemini thêm 5 lượt (1 Hydrogen + 4 Flash), ước 0,07 USD.
- **Bổ sung (rà lần cuối):** lần trước chỉ "Thử QC 1" có hồ sơ trong DB; "Thử QC 2", "Thử QC 3" vẫn trống. Đã lưu và xác nhận hồ sơ Lá Sen Spa (`thu-qc-2`, làm đẹp) và Sổ Kho Xanh (`thu-qc-3`, phần mềm) bằng đúng hàm của màn Cài đặt (`QC_LUU=1` trong `scripts/qc-ho-so-dn.ts`, xác nhận đứng tên qc-duyet). Giờ cả 3 thương hiệu thử đều có hồ sơ đã xác nhận (2 nhóm khách, 17–19 từ không dùng mỗi thương hiệu). Gemini thêm 2 lượt Hydrogen (~0,04 USD). `npm run check` xanh (1241 test), build xanh.
