# K0 — Đề xuất chốt kiến trúc PostPilot

**Ngày:** 28/11/2026 (v1.1: gộp Q-09) · **Luồng:** Kiến trúc & kỹ thuật sản phẩm · **Trạng thái:** ✅ **ĐÃ CHỐT** — họp team 14:30 28/11/2026, Long chốt kiến trúc và công cụ đề xuất → D17. Phần RAG + luật nội dung: xem `K1_RAG_VA_LUAT_NOI_DUNG.md`
**Căn cứ:** GIC_01 §8, GIC_03 (stack đã chốt 27/11), D16, GIC_04 (C03–C22), quan-ly/GIC_09 §2.

---

## Tóm tắt một dòng

**Một app web duy nhất (Next.js + TypeScript) chạy trên Vercel, dữ liệu và ảnh ở Supabase, "đồng hồ báo giờ đăng bài" là Supabase Cron gọi vào app mỗi phút.** Giữ khung code hiện có. Thùy và Ngân mỗi người một nhóm thư mục riêng.

## Hình dung tổng thể

```
 Người dùng (trình duyệt)
        │
        ▼
 ┌─────────────── App PostPilot (Next.js, chạy trên Vercel) ───────────────┐
 │  Giao diện: Tạo nội dung · Bảng duyệt · Lịch · Kho media · Số liệu    │
 │  Phần server (cùng app): gọi Gemini · chỉnh ảnh (sharp) · đăng Meta   │
 │  /api/cron/publish  ← chỉ chạy khi có khóa bí mật                       │
 └───────┬──────────────────────┬──────────────────────┬──────────────────┘
         │                      │                      │
         ▼                      ▼                      ▼
   Supabase                 Gemini API          Meta Graph API v27
   (Postgres, Auth,         (4 bước JSON)       (FB Page, IG)
    kho ảnh riêng tư)
         │
         └── Supabase Cron: mỗi 1 phút gọi /api/cron/publish
```

---

## 5 điểm cần Long chốt

### 1. Frontend và backend: một app hay tách riêng?

**Khuyến nghị: MỘT app Next.js** (giao diện + phần server chung một dự án).

- Nói đơn giản: giống một cửa hàng có cả quầy bán và kho phía sau trong cùng một tòa nhà. Một repo, một lần deploy, một chỗ cấu hình.
- Lý do: 9 ngày, 2 người code, bàn giao cho doanh nghiệp dễ (một thứ để chạy). Khóa Gemini/token Meta vẫn chỉ nằm ở phần server, không xuống trình duyệt.
- Tách riêng (ví dụ backend Express/NestJS) chỉ đáng khi có đội lớn hoặc nhiều app gọi chung một backend. Ta chưa có nhu cầu đó; tách ra tốn thêm ~1–1,5 ngày dựng + deploy 2 nơi.

**Ngôn ngữ:** TypeScript toàn bộ. **Database:** Postgres của Supabase. **Đăng nhập:** Supabase Auth (email + mật khẩu).

### 2. Job đăng bài theo lịch chạy thế nào?

**Khuyến nghị: Supabase Cron (pg_cron) mỗi 1 phút gọi `/api/cron/publish` kèm khóa bí mật. Dự phòng: dịch vụ cron-job.org miễn phí gọi cùng địa chỉ.**

- Đã kiểm (tài liệu Vercel, cập nhật 15/07/2026): gói **Vercel Hobby (miễn phí) chỉ cho cron chạy 1 lần/ngày**, lệch tới ±59 phút; đặt mỗi phút sẽ **lỗi deploy**. Gói Pro mới chạy mỗi phút → **không dùng cron Vercel**.
- Supabase Cron chạy được tới mức mỗi giây, gọi được địa chỉ HTTP. Lợi: nằm luôn trong Supabase ta đã dùng, doanh nghiệp nhận bàn giao không phải đăng ký thêm dịch vụ.
- ⚠ Chưa xác nhận trong tài liệu là Supabase Cron có trên **gói Free**. Thùy kiểm ở C03 (bật extension `pg_cron` + `pg_net` trong dashboard). Nếu không có → dùng cron-job.org, đổi mất ~15 phút.
- Cách job làm việc: mỗi phút quét bài "Đã lên lịch" đến giờ → kiểm lại ở server bài đã "Đã duyệt" (D6) → đăng → lưu ID nền tảng. Có `idempotency_key` để chạy lại không ra bài trùng.
- Cho buổi demo: thêm nút "Chạy job ngay" (chỉ Quản trị thấy) để không phải chờ đồng hồ trên sân khấu. Tốn ~30 phút, nằm trong C14.

### 3. Kho media: xác nhận D16?

**Khuyến nghị: giữ nguyên D16** — mỗi workspace một kho riêng tư trên Supabase Storage, khóa bằng RLS; lúc đăng, server tạo URL ký tạm (hạn ≥ 1 giờ), không lưu URL ký.

- Đã thử thật 28/11: Instagram nhận ảnh từ bucket riêng tư qua URL ký → **không cần phương án dự phòng kỹ thuật**.
- Dự phòng cho ngày thi (không phải đổi kiến trúc): video demo quay sẵn (C21) nếu mạng/Meta trục trặc.
- Video: chỉ lưu, không xử lý (D10).

**Gộp Q-09 (từ rà soát độc lập X-11 của luồng Quản lý) — cách làm rẻ hơn mà vẫn an toàn:**
- **1 bucket riêng tư duy nhất**, mỗi workspace một thư mục (`{workspace_id}/...`). Vẫn đúng D16 "riêng tư theo workspace", đỡ phải tạo bucket mỗi khi thêm khách.
- **Kiểm quyền ở server:** mọi đọc/ghi dữ liệu đi qua phần server của app; server kiểm "người này có Membership trong workspace này không" rồi mới làm.
- **Điều chỉnh so với Q-09 gốc (quan trọng):** Supabase mở sẵn một cổng truy cập DB từ trình duyệt. Nếu bảng **tắt** RLS, ai có khóa công khai của app cũng đọc được hết dữ liệu. Vì vậy: **bật RLS trên mọi bảng nhưng không viết luật nào** (= khóa cửa mặc định, tốn 1 dòng SQL mỗi bảng); chỉ server dùng khóa service role đi vào. Rẻ hơn cả "RLS tối thiểu cho Membership + Storage" vì không phải viết luật nào.
- **Tải ảnh/video lên:** server kiểm quyền rồi cấp **URL tải lên có ký** (signed upload URL), trình duyệt đẩy thẳng file vào kho. Lý do: hàm server trên Vercel giới hạn dung lượng gửi lên khoảng 4,5 MB, video sẽ vượt.
- Tiết kiệm ước tính (theo X-11): ~0,5–1 ngày của Ngân ở C04/C06a.
- Khi trình bày: nói "kho riêng tư, DB khóa mặc định, mọi truy cập qua server kiểm quyền". **Không** nói "phân quyền bằng RLS".

### 4. Cấu trúc thư mục và ranh giới Thùy / Ngân

**Khuyến nghị: chia theo thư mục, ai giữ thư mục nào thì chỉ người đó (và agent của người đó) sửa.** Khớp bảng việc GIC_04.

| Thư mục | Chủ | Việc GIC_04 |
|---|---|---|
| `lib/pipeline/` (4 bước Gemini + schema JSON) | Thùy | C08, C10, C11 |
| `lib/checks/` (kiểm quy cách + kiểm Gemini) | Thùy | C12 |
| `lib/sources/` (lấy nội dung từ link) | Thùy | C07 |
| `lib/metrics/`, `lib/export/` | Thùy | C16, C17, C19 |
| `app/(app)/[workspace]/tao-noi-dung/`, `.../so-lieu/` | Thùy | C07, C16 |
| `supabase/migrations/`, `lib/supabase/` (schema, RLS, client) | Ngân | C04 |
| `lib/auth/`, `lib/media/` (kho, URL ký), `lib/image/` (sharp) | Ngân | C05, C06a, C09 |
| `lib/publish/` (Meta Graph), `lib/scheduler/`, `app/api/cron/` | Ngân | C14, C15 |
| `app/(app)/[workspace]/duyet/`, `lich/`, `kho-media/`, `cai-dat/` | Ngân | C06, C13, C14 |
| **Dùng chung:** `lib/types/` (kiểu dữ liệu), `components/ui/`, `lib/env.ts` | Cả hai | Sửa phải báo người kia trước |

Quy tắc làm việc:
- **Git + GitHub** (repo riêng tư). Mỗi việc một nhánh (`c08-trich-du-kien`), mở Pull Request, chạy `npm run check` xanh mới gộp vào `main`. Không ai đẩy thẳng vào `main`.
- **"Hợp đồng" giữa hai người là `lib/types/` + schema DB.** Ngân viết schema (C04) trước, Thùy đọc kiểu dữ liệu từ đó. Muốn đổi thì nhắn nhau, không tự sửa.
- Long duyệt/gộp PR, hoặc giao Thùy duyệt PR của Ngân và ngược lại (nhanh hơn).

### 5. Giữ hay làm lại khung `Web_Product_Pilot`?

**Khuyến nghị: GIỮ.** Khung đã build xanh (Next.js 16, React 19, TS, Tailwind 4, Supabase, Gemini SDK, sharp, zod, vitest), có sẵn rules cho Antigravity và kiểm biến môi trường.

Việc cần làm ngay khi K0 đạt (≈ 1 giờ, phần của C03):
1. `git init`, tạo repo GitHub riêng tư, đẩy lên; `npm install` trên máy.
2. Sửa dòng 4 file rules về đúng thứ tự GIC_01 > GIC_02 > GIC_03 (M3); thêm bảng chủ thư mục ở điểm 4.
3. Chép lại `docs/` từ bản gốc mới nhất (GIC_01–05).
4. Tạo sẵn thư mục rỗng theo bảng điểm 4 để agent không tự đặt chỗ khác.
5. Deploy Vercel, bật Supabase Cron (hoặc cron-job.org), đặt biến `CRON_SECRET`.

Rủi ro nhỏ: Next.js 16 mới, agent AI đôi khi viết theo kiểu bản cũ → rules đã bắt agent đọc tài liệu Next trong `node_modules` trước khi code.

---

## Các điểm phụ theo mặc định (không cần chốt, ghi để biết)

- **Token Meta:** lưu trong bảng `ChannelConnection`, mã hóa bằng khóa ở biến môi trường. Demo dùng Page token của đội.
- **Gemini:** model Flash, gọi từ server, structured output, cache kết quả khi phát triển (đã có trong rules). Model/giá ghi ở GIC_03 2.2 sau C02.
- **Múi giờ:** lưu UTC trong DB, hiển thị Asia/Ho_Chi_Minh.
- **Bàn giao doanh nghiệp:** doanh nghiệp chỉ cần tài khoản Supabase + Vercel (hoặc máy chủ Node bất kỳ) + khóa Gemini + app Meta của họ; mọi cấu hình qua `.env`. Không phụ thuộc dịch vụ trả phí khác.

## Chi phí: 0 đồng cho demo

Vercel Hobby, Supabase Free, Gemini free tier (D7: chỉ dữ liệu công khai/hư cấu), Meta Development mode — đều miễn phí. Lưu ý Supabase Free tạm dừng dự án nếu 7 ngày không dùng (không ảnh hưởng tới 07/12 nếu đội làm hằng ngày).

---

## Câu chốt đề xuất cho D17

> **D17 — Kiến trúc:** một app Next.js + TypeScript (giao diện + server) trên Vercel; Supabase (Postgres, Auth, Storage riêng tư theo D16: **1 bucket riêng tư, thư mục theo workspace**; RLS bật trên mọi bảng không kèm luật (khóa mặc định), **mọi truy cập qua server kiểm Membership**; tải file lên bằng URL tải lên có ký — gộp Q-09); job đăng theo lịch do **Supabase Cron mỗi 1 phút** gọi endpoint có khóa bí mật (dự phòng cron-job.org; không dùng cron Vercel vì gói Hobby chỉ 1 lần/ngày); giữ khung `Web_Product_Pilot`; chia thư mục Thùy (pipeline, checks, sources, metrics, export) / Ngân (DB, auth, media, image, publish, scheduler), dùng chung `lib/types`; Git + PR, không đẩy thẳng `main`. *Long chốt [ngày].*

## Nguồn đã kiểm

- [Vercel — Cron jobs usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing) (Hobby: 1 lần/ngày, ±59 phút; Pro: mỗi phút)
- [Supabase Cron](https://supabase.com/docs/guides/cron) (pg_cron, mỗi giây tới mỗi năm, gọi được HTTP)
- [Supabase — pg_net](https://supabase.com/docs/guides/database/extensions/pg_net)
