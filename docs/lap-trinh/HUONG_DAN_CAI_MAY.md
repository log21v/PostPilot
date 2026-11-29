# Hướng dẫn cài máy làm PostPilot (Windows)

**Phiên bản:** 1.0 — 28/11/2026 · **Người soạn:** luồng Lập trình (Claude) · **Trạng thái:** chờ Quản lý duyệt
**Dành cho:** Thùy và Ngân (làm một lần). Mỗi bước có "Đã đúng khi" để bạn tự kiểm. Phần cuối có lỗi thường gặp.
**Ghi chú:** đây là hướng dẫn cho Windows. Tên menu của GitHub, Supabase, Vercel, Antigravity có thể đổi theo bản; nếu không thấy đúng chữ, tìm mục gần giống hoặc hỏi Long.

Thư mục Drive "PostPilot": https://drive.google.com/drive/folders/1Rc3rON5ttqtRFCVZg0IuAFnhidmYD_L7 · Repo: https://github.com/log21v/PostPilot (riêng tư)

---

## Bước 1 — Cài Node.js

1. Vào https://nodejs.org, tải bản **LTS** (khuyến nghị bản 22 LTS; dự án cần Node từ 20.9 trở lên) và cài với mặc định.
2. Mở **PowerShell** (bấm Start, gõ PowerShell) và gõ:
   ```
   node -v
   npm -v
   ```
**Đã đúng khi:** `node -v` hiện `v22.…` (hoặc từ `v20.9` trở lên) và `npm -v` hiện một số phiên bản.

## Bước 2 — Cài Git

1. Tải **Git for Windows** ở https://git-scm.com/download/win, cài với mặc định.
2. Mở PowerShell **mới** và gõ (thay tên và email của bạn):
   ```
   git --version
   git config --global user.name "Tên của bạn"
   git config --global user.email "email-dùng-cho-github@..."
   ```
**Đã đúng khi:** `git --version` hiện `git version 2.…`.

## Bước 3 — GitHub: đăng nhập và nhận lời mời

1. Đăng nhập (hoặc tạo tài khoản) ở https://github.com. Gửi Long **tên đăng nhập GitHub** của bạn nếu Long chưa có.
2. Long đã mời bạn vào repo `log21v/PostPilot`. Mở email "invitation to collaborate" hoặc vào https://github.com/log21v/PostPilot/invitations và bấm **Accept invitation**.
**Đã đúng khi:** mở https://github.com/log21v/PostPilot thấy nội dung repo (không phải trang 404).

## Bước 4 — Lấy mã về máy (clone)

Chọn một thư mục có đường dẫn **không dấu, không khoảng trắng** (ví dụ `C:\Dev`):
```
cd C:\Dev
git clone https://github.com/log21v/PostPilot.git
cd PostPilot
```
Lần đầu Git sẽ mở cửa sổ đăng nhập GitHub; đăng nhập đúng tài khoản đã nhận lời mời.
**Đã đúng khi:** thư mục `C:\Dev\PostPilot` có các thư mục `app`, `lib`, `docs`, `.agent`.

## Bước 5 — Cài thư viện và chạy thử

```
npm install
npm run dev
```
Mở trình duyệt vào http://localhost:3000. Dừng bằng `Ctrl + C`.
Rồi chạy kiểm tra:
```
npm run check
npm run build
```
**Đã đúng khi:** trang hiện chữ "PostPilot"; `npm run check` và `npm run build` kết thúc không có chữ `error`. (Dòng cảnh báo "No test files found" là bình thường ở bản đầu.)

## Bước 6 — Tạo file `.env.local` (khóa bí mật của riêng máy bạn)

```
copy .env.example .env.local
```
Mở `.env.local` bằng Notepad hoặc VS Code và điền từng dòng. **File này không bao giờ được đưa lên GitHub, Drive hay dán vào chat/Antigravity.** (`.gitignore` đã chặn; vẫn luôn kiểm bằng `git status` trước khi commit.)

| Biến | Là gì | Lấy ở đâu / hỏi ai |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Địa chỉ và khóa của project Supabase | Thùy tạo project (xem Phần riêng cho Thùy), rồi gửi **Ngân và Long qua kênh riêng** (nhắn tin riêng, không dán vào nhóm chung, không để trên Drive) |
| `GEMINI_API_KEY` | Khóa Gemini | Google AI Studio (https://aistudio.google.com), tạo khóa của chính bạn. Thùy đã thử khóa ở bước C02 |
| `GEMINI_MODEL` | Tên model | Điền `gemini-3.8-flash` |
| `META_GRAPH_VERSION` | Phiên bản Graph API | Giữ `v27.0` |
| `META_APP_ID`, `META_APP_SECRET` | App Meta "PostPilot Demo" | Hỏi **Long** (Long là chủ app). Chưa cần ở ngày 29/11 |
| `TOKEN_ENCRYPTION_KEY` | Khóa mã hóa token Meta lưu trong DB | **Cả nhóm dùng chung một giá trị.** Thùy tạo bằng lệnh bên dưới rồi gửi Ngân, Long qua kênh riêng |
| `CRON_SECRET` | Mật khẩu để job lịch gọi vào app | Thùy tạo (cùng lệnh) và gửi qua kênh riêng |
| `APP_TIMEZONE` | Múi giờ | Giữ `Asia/Ho_Chi_Minh` |

Lệnh tạo giá trị ngẫu nhiên (chạy ở PowerShell, mỗi lần ra một giá trị):
```
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
Ngân sẽ thêm biến `SEED_PASSWORD` ở việc C05 (mật khẩu cho 5 tài khoản demo); khi đó `.env.example` có dòng mới, bạn chép thêm dòng đó vào `.env.local`.

**Đã đúng khi:** `npm run dev` vẫn chạy. Biến thiếu thì app báo "Thiếu hoặc sai biến môi trường: …" kèm **tên** biến (không in giá trị).

## Bước 7 — Mở dự án trong Antigravity

1. Mở Antigravity, chọn mở thư mục (Open Folder) `C:\Dev\PostPilot`.
2. Agent tự đọc luật ở `.agent/rules/postpilot.md` và có các lệnh nhanh ở `.agent/workflows/`: `/giao-viec` (mẫu giao một việc), `/kiem-tra` (chạy check + build), `/bao-cao` (ghi báo cáo cuối việc). Nếu Antigravity bản của bạn không tự đọc, vào phần Settings/Customizations của nó để bật Rules/Workflows theo thư mục `.agent`; nếu vẫn không được, hỏi Long.
3. Cài đặt an toàn: chế độ chạy lệnh terminal chọn **hỏi trước** (không "luôn tự chạy"); việc lớn dùng chế độ có **kế hoạch để bạn duyệt**; **không** để agent đăng nhập Facebook/Instagram bằng trình duyệt của nó; **không** dán khóa vào khung chat với agent.
**Đã đúng khi:** bạn gõ `/kiem-tra` trong Antigravity thì agent chạy typecheck, lint, test, build.

## Bước 8 — Cách làm một việc và đẩy lên GitHub

Quy tắc: **không bao giờ đẩy thẳng vào `main`**. Mỗi việc một nhánh, rồi mở Pull Request (PR).

1. Lấy bản mới nhất: `git checkout main` rồi `git pull`.
2. Tạo nhánh theo tên việc trong giấy giao việc, ví dụ `git checkout -b feat/c03-khung-supabase`.
3. Giao việc cho agent bằng `/giao-viec`, dán nguyên mục việc trong giấy giao việc, duyệt kế hoạch, để agent code.
4. Kiểm: `npm run check` và `npm run build` xanh; agent ghi báo cáo vào file của bạn trong `docs/lap-trinh/` (`BAO_CAO_THUY.md` hoặc `BAO_CAO_NGAN.md`).
5. **Trước khi commit:** chạy `git status`. Trong danh sách file chuẩn bị đưa lên **không được có** `.env.local` hay bất kỳ file `.env` nào khác ngoài `.env.example`. Có thì dừng, báo Long.
6. Đưa lên:
   ```
   git add .
   git commit -m "C03: khung Supabase và test cron"
   git push -u origin feat/c03-khung-supabase
   ```
7. Vào https://github.com/log21v/PostPilot, bấm **Compare & pull request**, ghi 1–2 câu mô tả, tạo PR. Nhắn Long để gộp.
8. Việc ghi "đẩy ngay" trong giấy giao việc thì đẩy và nhắn Long ngay khi xong; việc khác đẩy **cuối ngày**.
**Đã đúng khi:** thấy PR của bạn trên trang GitHub, mục Files changed không có file `.env`.

---

## Phần riêng cho Thùy (việc C03)

**1. Supabase (cơ sở dữ liệu, đăng nhập, kho ảnh)**
1. Vào https://supabase.com, đăng nhập (bằng GitHub được), **New project**, chọn gói **Free**, chọn vùng gần Việt Nam (ví dụ Singapore), đặt mật khẩu database (lưu ở nơi riêng).
2. Lấy 3 giá trị ở **Project Settings → API**: `Project URL`, `anon` key, `service_role` key → điền `.env.local`, gửi Ngân và Long qua kênh riêng. `service_role` là khóa quyền cao nhất: không đưa lên GitHub/Drive/chat nhóm.
3. Mời Ngân và Long vào project/organization (mục Team/Members; tên menu có thể khác).
4. Bật extension cho job lịch: **Database → Extensions**, bật `pg_cron` và `pg_net`. Ghi vào báo cáo: có bật được trên gói Free không (việc C03 yêu cầu).

**2. Vercel (đưa app lên mạng)**
1. Vào https://vercel.com, đăng nhập bằng GitHub, **Add New → Project**, chọn repo `PostPilot`.
2. Điền biến môi trường (**Environment Variables**) giống `.env.local` rồi Deploy.
3. **Cần kiểm:** repo thuộc tài khoản cá nhân của Long và là repo riêng tư. Một số gói miễn phí của Vercel có giới hạn với repo riêng của người khác, và mình chưa kiểm tài liệu Vercel hiện hành. Nếu Vercel không cho bạn import repo này, báo Long: Long (chủ repo) sẽ tạo project Vercel và mời bạn. Đừng đổi sang cách khác khi chưa hỏi.
**Đã đúng khi:** có đường link `https://….vercel.app` mở được trang PostPilot.

## Phần riêng cho Ngân (việc C04, C05, C13, C15)

- Bạn dùng chung project Supabase Thùy tạo; chờ Thùy gửi 3 giá trị Supabase, `TOKEN_ENCRYPTION_KEY`, `CRON_SECRET`.
- Việc C04 cần chạy migration lên Supabase: cách chạy (dán SQL vào SQL Editor của Supabase hay dùng công cụ dòng lệnh của Supabase) chưa được nhóm chốt. Hỏi Long trước khi chọn; **không** thêm thư viện mới khi chưa hỏi.
- Phần đăng thật lên Facebook/Instagram (C15): token của Page do Long giữ. Bạn viết code và test, **Long** chạy đăng thật; không xin token qua chat.

---

## Lỗi thường gặp

| Dấu hiệu | Cách xử lý |
|---|---|
| `npm : File ... cannot be loaded because running scripts is disabled` (PowerShell) | Chạy `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, chọn Y, mở PowerShell mới. Hoặc dùng **Command Prompt** thay PowerShell |
| `'git' is not recognized` / `'node' is not recognized` | Đóng hết cửa sổ terminal, mở lại. Vẫn lỗi: cài lại Git/Node |
| `npm install` báo `EBADENGINE` hoặc lỗi phiên bản | Node quá cũ: cài lại bản LTS ở Bước 1 |
| `git clone` báo `Repository not found` hoặc 404 | Chưa accept lời mời, hoặc đang đăng nhập GitHub sai tài khoản. Làm lại Bước 3 |
| `Port 3000 is in use` | Chạy `npm run dev -- -p 3001`, mở http://localhost:3001 |
| Cảnh báo `LF will be replaced by CRLF` khi `git add` | Bình thường, bỏ qua |
| App báo "Thiếu hoặc sai biến môi trường: TÊN_BIẾN" | Điền biến đó vào `.env.local`, chạy lại `npm run dev` |
| `git push` bị từ chối vì nhánh `main` | Bạn đang ở nhánh `main`. Tạo nhánh mới (Bước 8), đẩy nhánh đó |
| Lỡ `git add` file `.env.local` | Chưa commit: `git restore --staged .env.local`. Đã commit hoặc đã push: **dừng và báo Long ngay** (phải thay mọi khóa trong file đó) |
| Mọi thứ khác | Chụp màn hình thông báo lỗi (che khóa nếu có) gửi Long |
