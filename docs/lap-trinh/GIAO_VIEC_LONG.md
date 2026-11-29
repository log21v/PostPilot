# Giấy giao việc — Long (khung repo và giao diện khung)

**Phiên bản:** 1.2 — 28/11/2026 · **Người soạn:** luồng Lập trình (Claude) · **Người giao:** Long (tự làm với Antigravity) · **Trạng thái:** Quản lý duyệt 28/11
**Mục tiêu:** đẩy lên GitHub **2 lần** để Thùy và Ngân bắt đầu việc của họ.
- **Lần đẩy 1 (khung repo):** hạn **sáng 29/11**; ước tính ~0,5 giờ. Thùy và Ngân bắt đầu được ngay (C03, migration C04).
- **Lần đẩy 2 (giao diện khung):** hạn **hết ngày 29/11**, và **PR G3 phải gộp trước sáng 30/11** (Ngân bắt đầu C13 lõi, màn `duyet/`, ngày 30/11). Ước tính (luồng Lập trình, chưa kiểm chứng): G1 ~1,5 giờ, G2 ~1 giờ, G3 ~3 giờ, G4 ~0,5 giờ, G5 ~0,5 giờ, tổng ~6,5 giờ gồm thời gian bạn duyệt plan. 6 màn hình dựng tĩnh theo wireframe W1–W6, dữ liệu mẫu cố định, chưa nối DB. Thùy và Ngân sau đó chỉ việc nối dữ liệu vào màn của mình.

Luật gốc: `.agent/rules/postpilot.md` · Thiết kế: `docs/thiet-ke/GIC_11_HE_THONG_THIET_KE.md` (mục 1, 4, 5) và `app/globals.css` · Tài liệu kịch bản: `docs/GIC_02_SCENARIO.md`

## Tài liệu ở đâu

Bạn chỉ có repo GitHub, Google Sheet và thư mục Drive "PostPilot" (https://drive.google.com/drive/folders/1Rc3rON5ttqtRFCVZg0IuAFnhidmYD_L7). Mọi tài liệu giấy này nhắc đều nằm ở một trong hai nơi này:

| Tài liệu | Trong repo | Thư mục Drive |
|---|---|---|
| GIC_01 hướng dự án: quyết định D…, phạm vi, kỹ thuật (§8) | `docs/GIC_01_PROJECT_DIRECTION.md` | `02_Dinh_huong` |
| GIC_02 kịch bản A/B, nhân vật, tiêu chí xong | `docs/GIC_02_SCENARIO.md` | `02_Dinh_huong` |
| GIC_03 thông tin đội (quyết định kỹ thuật 27/11) | `docs/GIC_03_TEAM_INPUT.md` | không lên Drive, chỉ trong repo |
| GIC_04 bảng việc và cổng G0…G6 | `docs/GIC_04_TIEN_DO.md` | `02_Dinh_huong`. Google Sheet là bản xem nhanh, cập nhật mỗi tối; lệch với GIC_04 thì GIC_04 đúng, hỏi Long |
| K0 kiến trúc D17, K1 RAG và schema bổ sung | `docs/kien-truc/K0_DE_XUAT_KIEN_TRUC.md`, `docs/kien-truc/K1_RAG_VA_LUAT_NOI_DUNG.md` | `03_Ky_thuat` |
| Giải thích RAG và luật; luật nội dung Meta (CNT, FIX) | `docs/RAG_GIAI_THICH_VA_RULES.md`, `docs/FIX_RULE_META_CONTENT.md` | `03_Ky_thuat` |
| Sơ đồ kiến trúc vận hành, luồng nhập, sản phẩm đầu ra | không có trong repo | `03_Ky_thuat` |
| GIC_11 hệ thống thiết kế, bảng đổi chữ, wireframe W1–W6 | `docs/thiet-ke/GIC_11_HE_THONG_THIET_KE.md` | `04_Thiet_ke` |
| Token màu, cỡ chữ (đã nằm trong `app/globals.css`) | `docs/thiet-ke/tokens.css` | `04_Thiet_ke` |
| Wireframe dạng ảnh (PDF) | không có trong repo | `04_Thiet_ke` |
| GIC_07 test case, bộ G0.5 ở dòng 14 | `docs/qa-qc/GIC_07_TEST_CASES.md` | `06_Kiem_thu` |
| GIC_10: giọng văn và brief thương hiệu demo kịch bản B (Thùy cần cho C11) | không có trong repo | `05_Noi_dung` |
| Giấy giao việc và báo cáo | `docs/lap-trinh/` | `01_Giao_viec` |

Luật cho agent nằm ở `.agent/rules/postpilot.md` trong repo. Khi một giấy hay tài liệu nhắc "GIC_01 §8" thì hiểu là file ở dòng đầu bảng này.

---

## Lần đẩy 1 — khung repo (L1)

Làm tay, không cần agent. Trong `D:\Greenwich Industry Challenge\Web_Product_Pilot`:

1. `npm install`, rồi `npm run check` và `npm run build`. Cả hai phải xanh. Lỗi thì dán nguyên thông báo (không kèm khóa) cho luồng Lập trình.
2. Xóa file `docs/lap-trinh/BAO_CAO_AGENT.md` (không dùng nữa từ bản 1.2).
3. Tạo `.env.local` từ `.env.example` (`copy .env.example .env.local`), **chưa cần điền giá trị** ở bước này.
4. `git init`, đặt nhánh `main`. **Trước commit đầu:** chạy `git status`, rồi sau `git add .` chạy `git ls-files`. Trong danh sách chỉ được có `.env.example`, **không** có `.env.local` hay `.env*` nào khác, không có `node_modules`, `.next`, `.cache`. Có thì dừng, sửa `.gitignore`, `git rm --cached`, chạy lại. Lộ khóa một lần là phải xóa lịch sử git.
5. Commit đầu: "Khung dự án PostPilot".
6. Tạo repo GitHub **riêng tư** (không thêm README/.gitignore từ GitHub để khỏi xung đột), `git remote add origin ...`, `git push -u origin main`.
7. Mời Thùy và Ngân làm collaborator (quyền Write). Nếu gói GitHub cho phép: Settings → Branches → bảo vệ `main` (bắt buộc Pull Request).
8. Gửi cho Thùy `GIAO_VIEC_THUY.md`, cho Ngân `GIAO_VIEC_NGAN.md` (bản 1.5 kèm hướng dẫn cài máy và tin nhắn) kèm link repo, và nhắn họ: **bắt đầu được ngay với C03 (Thùy) và migration C04 (Ngân); màn hình sẽ có ở lần đẩy 2**.

**Xong khi:** Thùy và Ngân clone được; `git ls-files` không có `.env.local`; `main` có đúng 1 commit khung.

---

## Vercel (L1c) — bạn là chủ repo nên bạn làm

Vercel gói Hobby có thể hạn chế khi người khác triển khai repo riêng thuộc tài khoản cá nhân của bạn (chưa kiểm chứng), nên bạn làm bước này:

1. Vào https://vercel.com, đăng nhập bằng GitHub của bạn, Add New → Project, chọn repo `PostPilot`.
2. Điền biến môi trường (Environment Variables) theo `.env.example`. Giá trị Supabase, `TOKEN_ENCRYPTION_KEY`, `CRON_SECRET` do Thùy gửi **tin nhắn riêng một-một** (xóa tin sau khi lưu). Không dán khóa vào chat nhóm, Drive, GitHub.
3. Deploy, gửi link `https://….vercel.app` cho Thùy và Ngân.

**Xong khi:** link mở được trang PostPilot; Thùy xác nhận. Làm sau khi Thùy tạo xong Supabase (trong ngày 29/11, trước giờ Thùy cần báo xong C03).

---

## Lần đẩy 2 — giao diện khung (L1b)

Giao Antigravity bằng `/giao-viec` (dán từng mục G1–G5 là một việc, một nhánh `feat/l2-g1-...`, một PR). Làm theo thứ tự. Mỗi việc đưa Implementation Plan cho bạn duyệt trước.

**Ngoại lệ thư mục (Quản lý duyệt 28/11, điều kiện: PR G3 gộp trước sáng 30/11):** các thư mục màn hình `app/(app)/[workspace]/*` thuộc Thùy hoặc Ngân. Ở lần đẩy 2 bạn tạo trước **bản tĩnh** của từng màn; sau khi PR G3 gộp, bạn **không sửa tiếp**, chủ thư mục nối dữ liệu và sửa.

**Quy tắc chung cho cả 5 việc:**
- Không thêm thư viện mới (kể cả shadcn/ui, lucide-react): tự viết component bằng Tailwind và token trong `app/globals.css`. Quyết định thư viện component để sau, không chặn lần đẩy này.
- Chỉ dùng màu đã khai báo trong `app/globals.css` (1 màu bấm + 4 màu trạng thái). Không dùng màu Tailwind mặc định. Chữ nhỏ nhất 16px, nút cao ≥ 52px (nút chính 60px), mỗi màn đúng 1 nút chính, biểu tượng luôn có chữ đi kèm (✎ ⏳ ✓ !).
- Chữ trên giao diện theo bảng đổi chữ ở `docs/thiet-ke/GIC_11` mục 1. Không hiện mã F1/S1/ID bài/token.
- Dữ liệu mẫu cố định, tiếng Việt, ghi rõ trên màn: "Mẫu giao diện, chưa nối dữ liệu thật". Nội dung Smart+ lấy từ `docs/GIC_02` (nguồn công khai), không bịa thêm số liệu. Nhân vật Mai, Tuấn, Huy, Vy, Hạnh, thương hiệu "Ecomdy (demo)" và "Nắng Sân Trường Studio" là [Hư cấu demo] theo GIC_02 §3. **Không** dùng tên hay logo thật của studio (D18).
- Ô số liệu ở màn Kết quả để trống ("—"), không điền số giả.
- Không viết logic gọi DB, Supabase, Gemini, Meta. Không có nút Đăng ở bài chưa duyệt.
- Dữ liệu mẫu đặt trong thư mục riêng `app/(app)/[workspace]/_demo/data.ts` (thư mục có `_` không thành đường dẫn); khi nối dữ liệu thật thì xóa.
- Đọc `node_modules/next/dist/docs/` trước khi dùng API của Next (bản 16: `params` của trang và layout là bất đồng bộ).

### G1 — Thành phần dùng chung (`components/ui/`)

**Làm:**
1. `Button` (kiểu chính xanh `primary` cao 60px, kiểu phụ viền cao 52px, trạng thái vô hiệu), `Card`, `Badge` trạng thái, `Notice` (khung vàng/đỏ/xanh kèm biểu tượng + chữ), `Field` (ô nhập có nhãn).
2. `components/ui/status.ts`: hàm thuần `statusView(status)` quy đổi 8 trạng thái hệ thống (`Nháp`, `Chờ duyệt`, `Cần sửa`, `Đã duyệt`, `Đã lên lịch`, `Đang đăng`, `Đã đăng`, `Lỗi – cần xử lý`) sang `{tone, icon, label}` theo bảng cuối `app/globals.css`/`docs/thiet-ke/tokens.css`. Có thể có tham số tên người (ví dụ "Chờ Tuấn duyệt").
3. `components/ui/status.test.ts`: kiểm đủ 8 trạng thái ra đúng tone và chữ.

**Không làm:** thêm thư viện, đổi token.
**Xong khi:** `npm run check` có test chạy xanh; không có chữ < 16px hay nút < 52px; chỉ có màu trong token.

### G2 — Khung chung của app và đăng nhập tĩnh

**Làm:**
1. `app/(app)/[workspace]/layout.tsx`: thanh trên cùng gồm chọn thương hiệu. **Có đổi được:** danh sách mẫu cố định 2 thương hiệu, "Ecomdy (demo)" (`ecomdy-demo`) và "Nắng Sân Trường Studio" (`nang-san-truong-studio`); chọn thì chỉ đổi đường dẫn sang thương hiệu đó, **không** có dữ liệu riêng, **không** kiểm quyền (C05 thay danh sách mẫu bằng danh sách thương hiệu người dùng là thành viên), nút **＋ Tạo bài mới**, **Chờ duyệt** (kèm số mẫu), **Lịch đăng**, **Kết quả**, **Cài đặt**, theo GIC_11 §4. Dùng liên kết giữa các màn. Trên điện thoại thanh này gọn lại được (dùng được, không cần đẹp).
2. `app/dang-nhap/page.tsx`: form email + mật khẩu, 1 nút **Đăng nhập**, **chưa gọi gì** (Ngân nối Supabase Auth ở C05). Tiếng Việt, theo luật giao diện.
3. `app/page.tsx` chuyển hướng tới `/dang-nhap`.
4. `app/(app)/[workspace]/page.tsx` chuyển hướng tới màn Tạo bài mới của thương hiệu đó (mặc định `ecomdy-demo`).

**Không làm:** kiểm đăng nhập thật, kiểm Membership, phân vai (C05).
**Xong khi:** `npm run dev`, vào `/dang-nhap` và `/ecomdy-demo/tao-noi-dung` mở được; bấm các mục trên thanh chuyển đúng màn.

### G3 — 5 màn hình tĩnh (W1–W5)

Tạo `page.tsx` trong từng thư mục (chủ thư mục sẽ nối dữ liệu sau). Theo bảng wireframe `docs/thiet-ke/GIC_11` mục 4:
- `tao-noi-dung/` — **W1 + W2** (Thùy): "Bạn muốn đăng gì?" 2 thẻ to (báo tin mới / quảng bá, khuyến mãi) → ô dán link hoặc ghi điều muốn quảng bá → chọn Facebook, Instagram → nút **Viết bài giúp tôi**. Bước 2 "Kiểm tra nhanh trước khi viết": 4 ý chính (có "Xem cả 9 ý"), 5 dòng "gửi riêng cho nhóm nào" (✓ / ⏳), nút **Đúng rồi, viết bài**. Làm 2 bước bằng trạng thái trên trang (không cần chuyển trang).
- `duyet/` — **W3** (Ngân): khung đỏ "Còn 1 việc phải sửa" + nút **Sửa giúp tôi**, xem trước bài 3 tab (Facebook, Instagram, gửi riêng), nút **Gửi cho Tuấn duyệt** (vô hiệu khi còn việc đỏ). Thêm một khối mẫu thứ hai "góc nhìn người duyệt": **✓ Duyệt, cho phép đăng** và **Nhờ Mai sửa**. Màn **không có nút Đăng**.
- `lich/` — **W4** (Ngân): 3 lựa chọn to (giờ quen thuộc / chọn giờ khác / đăng ngay) + nút **Hẹn giờ đăng**; lịch tháng tĩnh chỉ 3 màu.
- `so-lieu/` — **W5** (Thùy): "Bài đã đăng được bao nhiêu người xem?", 3 ô số to để "—", danh sách bài mẫu trống.
- `cai-dat/` — **W6** (Ngân): 4 tab Giọng văn · Nhóm khách · Facebook & Instagram (có mẫu khung đỏ "Mất kết nối" + nút **Đăng nhập lại**) · Người trong nhóm.

**Không làm:** logic duyệt thật, hẹn giờ thật, kết nối Meta.
**Xong khi:** cả 5 màn mở được, mỗi màn đúng 1 nút chính nền xanh, đếm màu ≤ 1 màu bấm + 4 màu trạng thái, không chữ < 16px / nút < 52px; tự kiểm theo `GIC_11` mục 5 (đưa một người 50+ xem 5 giây rồi hỏi "Bài này đang ở đâu? Bạn cần làm gì tiếp?").

### G4 — Rà lại và build

**Làm:** `npm run check`, `npm run build`, mở từng màn ở 2 cỡ: máy tính và điện thoại (thu hẹp cửa sổ). Chụp màn hình 5 màn gửi luồng Lập trình để rà.
**Xong khi:** hai lệnh xanh; ảnh chụp đủ 5 màn.

### G5 — Báo cáo và đẩy

**Làm:** agent ghi mục báo cáo vào `docs/lap-trinh/BAO_CAO_LONG.md` (tạo file giống `BAO_CAO_THUY.md`, mẫu ở `GIAO_THUC.md` mục 3). Mở PR từng việc, gộp vào `main`, `git push`. Nhắn Thùy, Ngân: kéo `main` để có giao diện khung.
**Xong khi:** `main` trên GitHub có G1–G4; luồng Lập trình được báo "đã đẩy lần 2".

---

## Bàn giao sau lần đẩy 2

| Màn | Người nối dữ liệu | Việc |
|---|---|---|
| Đăng nhập | Ngân | C05 |
| Duyệt, Lịch, Cài đặt | Ngân | C13, C14, C06 |
| Tạo bài mới, Kết quả | Thùy | C07–C11, C16 |

Chủ màn nối dữ liệu **vào chính file `page.tsx` bạn đã tạo**, thay dữ liệu mẫu bằng dữ liệu thật, xóa `_demo/data.ts` khi không còn dùng. Thùy và Ngân không tạo `page.tsx` trong các thư mục màn hình cho tới khi bạn báo "đã đẩy lần 2".

Component tự viết ở G1 là **tạm**: câu hỏi dùng shadcn/ui (Q-08) vẫn mở; cho tới khi có câu trả lời, không ai thêm thư viện component.
