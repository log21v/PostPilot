# Hướng dẫn tự cài PostPilot bằng tài khoản riêng của bạn

Dành cho thành viên nhóm Busi Buggers. Từ 08/12/2026, bản PostPilot đang chạy thật (web, cơ sở dữ liệu, Fanpage, khóa API) do Long quản lý riêng. Repo GitHub này giữ nguyên để cả nhóm **đọc code, học và chạy thử**. Muốn chạy được, mỗi người tự dựng một bản riêng bằng tài khoản của mình theo các bước dưới đây.

> Quy tắc an toàn: không dán khóa, token hay mật khẩu vào chat, issue, commit hay tài liệu. Chỉ để trong file `.env.local` (đã bị Git bỏ qua) và trong phần Environment Variables của dịch vụ.

## 0. Cần chuẩn bị
- Máy Windows hoặc Mac có Node.js 20 trở lên, Git. Chi tiết cài máy: `docs/lap-trinh/HUONG_DAN_CAI_MAY.md`.
- Tài khoản miễn phí: GitHub, Supabase, Google AI Studio (Gemini). Tùy chọn: Vercel (đưa web lên mạng), Meta for Developers (đăng thử Facebook/Instagram), TikTok for Developers.

## 1. Lấy code và cài thư viện
```powershell
git clone https://github.com/log21v/PostPilot.git
cd PostPilot
npm install
copy .env.example .env.local
```
Mở `.env.local` và điền dần theo các bước sau.

## 2. Supabase (cơ sở dữ liệu riêng của bạn)
1. Vào supabase.com, tạo project mới (vùng gần bạn nhất). Ghi nhớ mật khẩu database, không chia sẻ.
2. Vào Project Settings > API, chép ba giá trị vào `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Khóa `service_role` chỉ dùng ở máy chủ, tuyệt đối không công khai.
3. Vào SQL Editor, chạy lần lượt các file trong `supabase/migrations/` theo thứ tự số (0001 đến 0018, đọc `supabase/migrations/README.md`).
   - Lưu ý: SQL Editor chạy mỗi lần cả file trong một giao dịch. Với file có dòng `ALTER TYPE ... ADD VALUE` (ví dụ 0016), hãy chạy riêng dòng đó trước, sau đó mới chạy cả file, nếu không sẽ gặp lỗi `55P04`.
4. Hẹn giờ đăng bài cần `pg_cron` và `pg_net` (xem phần 6).

## 3. Gemini (AI viết và kiểm bài)
1. Vào aistudio.google.com, tạo API key của riêng bạn.
2. Điền `GEMINI_API_KEY`. Giữ `GEMINI_PAID_KEY=false` nếu dùng key miễn phí.

## 4. Khóa mã hóa và khóa cron (tự tạo)
Chạy hai lần lệnh dưới, mỗi lần chép một kết quả:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
- Kết quả thứ nhất điền `TOKEN_ENCRYPTION_KEY`.
- Kết quả thứ hai điền `CRON_SECRET`.
Đặt `APP_TIMEZONE=Asia/Ho_Chi_Minh`. Đổi `SHARED_CONNECTIONS_WORKSPACE_SLUG` thành slug thương hiệu của bạn đang giữ kết nối kênh (hoặc để mặc định nếu bạn tạo thương hiệu `ecomdy-demo`).

## 5. Tài khoản đăng nhập thử
Điền `SEED_PASSWORD` bằng một mật khẩu thử do bạn tự đặt, rồi chạy script tạo dữ liệu mẫu (`supabase/seed-c05.mjs`, hoặc `scripts/tao-tai-khoan-qc.ts` cho tài khoản kiểm thử). Quyền trên giao diện chỉ có hai loại: Admin và BTV (Biên tập viên).

## 6. Chạy thử trên máy
```powershell
npm run dev
```
Mở http://localhost:3000, đăng nhập bằng tài khoản vừa tạo. Hai lệnh kiểm tra trước khi nộp code: `npm run typecheck` và `npx vitest run --exclude ".claude/**"`.

Hẹn giờ đăng cần Supabase Cron: dùng mẫu `supabase/manual/schedule_cron_setup.sql`. Thay địa chỉ web và `CRON_SECRET` của bạn vào **bản chép riêng trên máy**, đừng commit file chứa khóa thật.

## 7. Đăng thật lên Facebook, Instagram (tùy chọn)
1. Tạo ứng dụng loại Business trên developers.facebook.com, giữ ở chế độ Development, thêm bạn làm quản trị. Điền `META_APP_ID`, `META_APP_SECRET`, `META_GRAPH_VERSION=v27.0`.
2. Dùng một Fanpage và tài khoản Instagram **của riêng bạn để thử**, không dùng Fanpage chung của nhóm.
3. Lấy token Page dài hạn theo hướng dẫn trong `docs/lap-trinh/`, rồi nạp bằng `scripts/import-page-token.mjs` (đặt token vào biến môi trường PowerShell của phiên đó, không ghi vào file).

## 8. TikTok (tùy chọn)
Tạo app trên developers.tiktok.com, bật Login Kit và Content Posting API ở chế độ Sandbox, điền `TIKTOK_CLIENT_KEY` và `TIKTOK_CLIENT_SECRET`. Ở Sandbox chỉ đăng được bài riêng tư và tài khoản phải đặt chế độ Riêng tư. Đăng ảnh lên TikTok cần xác minh tên miền; có thể bỏ qua nếu chỉ học code.

## 9. Đưa lên Vercel (tùy chọn)
Import repo (hoặc bản fork của bạn) vào Vercel, chép toàn bộ biến trong `.env.local` vào Environment Variables, deploy. Vùng chạy hàm nên gần vùng Supabase của bạn.

## 10. Đóng góp code
Bạn chỉ có quyền đọc repo chính. Muốn gửi sửa đổi: fork repo, làm trên nhánh riêng, gửi Pull Request cho Long xem. Nội dung không được chứa khóa, token hay dữ liệu thật của khách.

## Khi gặp lỗi
- Lỗi `55P04` khi chạy migration: xem mục 2, chạy riêng dòng `ALTER TYPE`.
- Web báo thiếu biến môi trường: kiểm tra `.env.local` có đủ các dòng trong `.env.example`.
- Kết quả hoặc đăng bài báo "Cần cấp quyền" hay "Token hết hạn": nạp lại token Page dài hạn (mục 7).
