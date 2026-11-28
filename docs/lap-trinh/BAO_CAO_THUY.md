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
