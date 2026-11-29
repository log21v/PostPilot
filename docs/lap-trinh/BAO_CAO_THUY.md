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
