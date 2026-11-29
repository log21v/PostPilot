# Việc cần làm — PostPilot (luồng Lập trình theo dõi)

**Phiên bản:** 1.5 — 28/11/2026 · **Luồng soạn:** Lập trình · **Trạng thái:** 1.5 chờ Quản lý duyệt
**Cách dùng:** file này giữ hiện trạng repo, việc của Long và tổng thể đợt. Việc của Thùy và Ngân nằm ở `GIAO_VIEC_THUY.md`, `GIAO_VIEC_NGAN.md` (Long gửi cho từng người). Giao thức: `GIAO_THUC.md`.

**Đổi gì (1.5, theo Quản lý):** thêm L1c (Vercel do Long làm); migration chạy bằng SQL Editor (Quản lý đã chốt).

**Đổi gì (1.4 → 1.5):** thêm `HUONG_DAN_CAI_MAY.md` (dùng chung) và `TIN_NHAN_GUI_KEM_29-11.md` (tin Long dán gửi Thùy, Ngân; soạn bởi luồng Giao việc, nằm ở Drive `01_Giao_viec`, không nằm trong repo); L2 gửi bản 1.5 kèm hai file này, sau khi push.

**Đổi gì (1.3 → 1.4):** Thùy, Ngân chỉ có repo, Sheet và Drive "PostPilot": giấy giao việc của họ lên 1.4, tự đủ, mọi tài liệu ghi đường dẫn repo và thư mục Drive; L2 nhắc gửi bản 1.4.

**Đổi gì (1.2 → 1.3):** Long tự làm khung repo và giao diện khung trước (`GIAO_VIEC_LONG.md`); L1 tách thành lần đẩy 1 và lần đẩy 2; Thùy, Ngân bắt đầu sau lần đẩy 1.

**Đổi gì (1.1 → 1.2):** Long đổi cách phối hợp 28/11 17:04: mỗi người làm trên máy riêng, đẩy GitHub cuối ngày; tách việc Thùy, Ngân ra giấy giao việc riêng; báo cáo tách `BAO_CAO_THUY.md`, `BAO_CAO_NGAN.md` để không đụng nhau khi gộp; thêm việc của Long.

---

## 1. Hiện trạng repo (luồng Lập trình cập nhật sau mỗi báo cáo)

| Phần | Có gì | Ghi chú |
|---|---|---|
| Khung app | Next.js 16 App Router, React 19, TS strict, Tailwind 4, ESLint, vitest | Build và check xanh 28/11 (máy luồng Lập trình) |
| Thư viện | `@supabase/supabase-js`, `@supabase/ssr`, `@google/genai`, `zod` 4, `sharp`, `server-only` | Chưa dùng ở đâu |
| `lib/env.ts` | `serverEnv()` đọc + kiểm biến môi trường bằng zod | Danh sách biến ở `.env.example` |
| `app/api/cron/publish/route.ts` | Chỉ kiểm `Authorization: Bearer CRON_SECRET`, trả `published: 0` | Logic đăng làm ở C14/C15 |
| `app/globals.css` | Design token v0.2 (D21) | |
| Thư mục rỗng | `lib/*`, `components/ui`, `supabase/migrations`, `app/(app)/[workspace]/*` | Mỗi thư mục có README ghi người giữ |
| Chưa có | git, `node_modules`, Supabase project, Vercel, bất kỳ bảng DB nào | Việc C03 |

## 2. Việc của Long

| ID | Việc | Hạn | Xong khi |
|---|---|---|---|
| L1 | Lần đẩy 1: khung repo lên GitHub, mời Thùy, Ngân (chi tiết `GIAO_VIEC_LONG.md`) | **Sáng 29/11**, trước khi Thùy và Ngân bắt đầu (ước ~0,5 giờ) | Thùy, Ngân clone được; `git ls-files` không có `.env.local` |
| L1b | Lần đẩy 2: giao diện khung 6 màn tĩnh G1–G5 (`GIAO_VIEC_LONG.md`) | **Hết ngày 29/11**; PR G3 gộp **trước sáng 30/11** (ước ~6,5 giờ, chưa kiểm chứng) | `main` có G1–G4; báo Thùy, Ngân "đã đẩy lần 2" |
| L1c | Nhập repo vào Vercel của bạn, điền biến môi trường (Thùy gửi giá trị qua tin nhắn riêng), gửi link deploy cho Thùy, Ngân (`GIAO_VIEC_LONG.md`) | 29/11, sau khi Thùy tạo Supabase | Link `.vercel.app` mở được |
| L2 | Gửi `GIAO_VIEC_THUY.md` cho Thùy, `GIAO_VIEC_NGAN.md` cho Ngân (bản 1.5 + hướng dẫn cài máy + tin nhắn gửi kèm) | 29/11 | Hai người xác nhận đã nhận |
| L3 | Thêm vai trò app Meta cho Thùy, Ngân (C01 còn lại, GIC_04 nhật ký 28/11) | trước 30/11 | Hai người thấy app PostPilot Demo |
| L4 | Chạy script nhập Page token vào `ChannelConnection` (Ngân viết ở N4), rồi bấm đăng thật lần đầu FB gic2026 + IG @busibuggers | 30/11 | Cổng G0.5 |
| L5 | Cuối mỗi ngày: gộp PR, kéo `main` về máy này, nhắn luồng Lập trình "đã kéo bản mới" | hằng ngày | Luồng Lập trình đã rà và cập nhật file này |

## 3. Tổng thể đợt 1: cột sống đăng bài (G1 29/11, G0.5 tối 30/11)

Thứ tự bắt buộc (D20): **C03 → C04 → C05 → C13 lõi → C15 lõi.**

| Ngày | Long | Thùy | Ngân |
|---|---|---|---|
| 29/11 | L1, L2 | T1 C03 (đẩy ngay khi xong); còn giờ thì TC-1, TC-2 (tùy chọn) | N1 C04 (migration làm ngay), N2 C05 |
| 30/11 | L3, L4 | T2 hỗ trợ C15 | N3 C13 lõi, N4 C15 lõi |

**Bàn giao giữa hai người:** bảng "Bàn giao giữa Thùy và Ngân" có giống nhau ở cả hai giấy giao việc. Long cần gộp ngay 2 PR "đẩy ngay" trong ngày 29/11: C03 của Thùy và `feat/c04-types` của Ngân.

**Rủi ro:** Ngân phụ thuộc C03 của Thùy trong cùng ngày 29/11. Nếu Thùy chỉ đẩy cuối ngày, Ngân kẹt phần `lib/media/` của C04. Cách giảm: Thùy đẩy C03 ngay khi xong (đã ghi trong giấy giao việc).

**Q-08 (shadcn/ui) còn mở bên Long:** component tự viết ở G1 là tạm; Thùy, Ngân không thêm thư viện component cho tới khi có câu trả lời.

**Đã chốt (Quản lý):** Ngân chạy migration Supabase bằng cách dán SQL vào SQL Editor theo thứ tự tên file, không dùng Supabase CLI.

## 4. Trả lời câu hỏi của agent (Q-AG)

Chưa có.
