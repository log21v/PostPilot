# Giấy giao việc — Thùy

> **Lần đầu: làm theo `docs/lap-trinh/HUONG_DAN_CAI_MAY.md` (Drive: `01_Giao_viec`) trước khi làm việc nào ở dưới.**

**Phiên bản:** 1.5 — 28/11/2026 · **Người soạn:** luồng Lập trình (Claude) · **Người giao:** Long · **Trạng thái:** 1.5 chờ Quản lý duyệt
**Bạn giữ thư mục:** `lib/pipeline/`, `lib/knowledge/`, `lib/checks/`, `lib/sources/`, `lib/metrics/`, `lib/export/`, màn `tao-noi-dung/`, `so-lieu/`
**Không được đụng:** `supabase/migrations/`, `lib/supabase/` (trừ ngoại lệ T1), `lib/auth/`, `lib/media/`, `lib/image/`, `lib/approval/`, `lib/publish/` (chỉ khi Ngân nhờ ở T2), `lib/scheduler/`, `app/api/cron/` (trừ ngoại lệ T1), màn `duyet/`, `lich/`, `kho-media/`, `cai-dat/` (của Ngân). Dùng chung `lib/types/`, `components/ui/`, `lib/env.ts`: sửa phải báo Ngân trước.
Luật gốc: `.agent/rules/postpilot.md` · Bảng việc: `docs/GIC_04_TIEN_DO.md` · Test: `docs/qa-qc/GIC_07_TEST_CASES.md` (bộ G0.5 ở dòng 14; xem bảng "Tài liệu ở đâu")

**Đổi gì (1.5, theo Quản lý):** Vercel chuyển cho Long (L1c); "kênh riêng" ghi cụ thể là tin nhắn riêng một-một và xóa sau khi lưu.

**Đổi gì (1.4 → 1.5):** thêm dòng "Lần đầu: làm theo HUONG_DAN_CAI_MAY" ở đầu; cách làm việc trỏ tới hướng dẫn cài máy (nhánh, PR, đẩy GitHub).

**Đổi gì (1.3 → 1.4):** mỗi việc có "Bối cảnh" và "Xong khi" chép đủ (không còn "xem cột trong GIC_04"); thêm bảng "Tài liệu ở đâu" (repo và Drive); đường dẫn đầy đủ cho mọi tài liệu nhắc tới.

**Đổi gì (1.2 → 1.3):** Long dựng trước khung repo và giao diện khung (`GIAO_VIEC_LONG.md`: lần đẩy 1 sáng 29/11, lần đẩy 2 hết ngày 29/11, PR G3 gộp trước sáng 30/11). **Không tạo `page.tsx` trong các thư mục màn hình cho tới khi Long báo "đã đẩy lần 2"**; sau đó nối dữ liệu vào chính file của Long. Component dùng chung tạm do Long tự viết; không ai thêm thư viện component (Q-08 shadcn/ui còn mở).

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

## Cách làm việc (đọc một lần)

1. Làm trên máy của bạn, trong bản clone repo PostPilot trên GitHub (Long mời bạn vào repo riêng tư). Mỗi việc một nhánh `feat/[id]-[ten-ngan]`, mở Pull Request, không đẩy thẳng `main`.
2. Antigravity tự đọc luật ở `.agent/rules/postpilot.md`. Khi giao việc, dùng `/giao-viec`, dán nguyên mục việc trong file này, ghi "theo GIAO_VIEC_THUY.md phiên bản 1.5".
3. Duyệt Implementation Plan của agent trước khi cho code. Code xong: `npm run check` và `npm run build` phải xanh, tự kiểm dòng "Xong khi".
4. Cuối mỗi việc (xong, kẹt hay làm một phần): agent thêm một mục vào cuối **`docs/lap-trinh/BAO_CAO_THUY.md`** theo mẫu ở `docs/lap-trinh/GIAO_THUC.md` mục 3 (gọi `/bao-cao`). Chỉ ghi vào file của mình để không đụng file của người khác khi gộp.
5. Đẩy nhánh lên GitHub **cuối ngày**, trừ việc có ghi "đẩy ngay". Ghi giờ push cuối cùng vào báo cáo. Long gộp, kéo về, và chuyển cho luồng Lập trình rà.
6. Gặp chỗ không chắc (đổi `lib/types/`, schema, biến môi trường; đụng thư mục của người kia; tài liệu mâu thuẫn; cần thư viện mới): dừng, ghi câu hỏi Q-AG vào báo cáo, nhắn Long. Không đoán.
7. Không dán khóa, token, mật khẩu vào file, chat với agent hay báo cáo.

## Bàn giao giữa Thùy và Ngân (đợt 1)

GitHub là bản gốc của code. Mỗi bàn giao là một PR đã gộp vào `main`; người nhận kéo `main` rồi mới làm phần phụ thuộc.

| Bàn giao | Từ → đến | Qua | Lúc nào | Người nhận làm gì trong lúc chờ |
|---|---|---|---|---|
| Khung repo (lần đẩy 1) | Long → cả hai | `main` trên GitHub | Sáng 29/11 | — |
| Giao diện khung 6 màn tĩnh + `components/ui` (lần đẩy 2) | Long → cả hai | `main` trên GitHub, Long nhắn "đã đẩy lần 2" | Hết ngày 29/11 (G3 gộp trước sáng 30/11) | Làm các việc không dính giao diện (migration, C03, test mock...) |
| `lib/supabase/server.ts`, `lib/supabase/auth.ts`, test route cron (C03) | Thùy → Ngân | PR `feat/c03-...`, **đẩy và nhờ Long gộp ngay khi xong**, không chờ cuối ngày | Trưa 29/11 | Ngân làm bước 1–6 của C04 (migration, RLS, bucket), không cần file của Thùy |
| `lib/types/db.ts` (C04 bước 8) | Ngân → Thùy | PR riêng `feat/c04-types`, đẩy ngay khi bảng chốt | 29/11 | Thùy chưa cần trong đợt 1; từ đợt 2 (pipeline) Thùy chỉ đọc file này, muốn đổi thì nhắn Ngân |
| `lib/auth/membership.ts` (C04 bước 9) | Ngân → Thùy | cùng PR C04 | 29/11 | Đợt 2 Thùy gọi hàm này trong mọi hàm server của mình |
| C13 lõi xong (Duyệt + `lib/approval/`) | Ngân → Thùy | PR `feat/c13-...` | 30/11 | Thùy viết sẵn test mock HTTP cho C15 theo mục N4 |

Song song được: migration C04 với C03; màn Duyệt C13 dựng bằng dữ liệu seed trong khi chờ C05 gộp (chỉ phần giao diện, kiểm vai trò làm sau khi C05 gộp); test mock C15 (Thùy) với C13 (Ngân).

## Việc đợt 1 (29–30/11, theo thứ tự)

| Thứ tự | ID | Hạn | Cần xong trước |
|---|---|---|---|
| T1 | C03 phần còn lại | 29/11 | Long đẩy khung repo lên GitHub |
| T2 | Hỗ trợ Ngân ở C15 lõi (đọc phần N4 trong `GIAO_VIEC_NGAN.md`) | 30/11 | Ngân xong C13 lõi |

### Việc T1 — C03 phần còn lại (hạn 29/11, **đẩy lên GitHub ngay khi xong, không chờ cuối ngày**: Ngân cần để làm C04)

**Bối cảnh:** phục vụ cổng G1 (29/11: app chạy online, đăng nhập được) và cổng G0.5 (tối 30/11: đăng bài thật). Đây là hạ tầng, người dùng cuối không thấy; Ngân cần `lib/supabase/server.ts` để làm C04 nên phải đẩy sớm. Kiến trúc đã chốt (D17): một app Next.js trên Vercel, Supabase, job đăng theo lịch do Supabase Cron mỗi phút gọi `/api/cron/publish` kèm khóa bí mật (không dùng cron của Vercel vì gói Hobby chỉ chạy 1 lần/ngày). Đọc thêm: `docs/kien-truc/K0_DE_XUAT_KIEN_TRUC.md`.

**Phần Thùy tự làm (không giao agent):** clone repo; `npm install`; tạo Supabase project (mời Long và Ngân vào); điền `.env.local` của mình. **Vercel do Long làm** (việc L1c: Long là chủ repo nên nhập repo vào Vercel và điền biến môi trường; bạn gửi Long các giá trị cần điền qua kênh riêng, và chờ link deploy). Khóa gửi cho Ngân và Long qua **kênh riêng = tin nhắn riêng một-một (Zalo/Messenger), không nhóm chung, không Drive/GitHub; lưu vào `.env.local` xong thì xóa tin**; bật extension `pg_cron` + `pg_net` trong Supabase dashboard và ghi kết quả (có trên gói Free không) vào báo cáo.

**Ngoại lệ thư mục (Quản lý duyệt 28/11):** `lib/supabase/` và `app/api/cron/` là thư mục của Ngân. Ở việc này Thùy (và agent của Thùy) được tạo trước 3 file dưới đây; từ C04 Ngân giữ, Thùy không sửa tiếp.

**Phần giao agent:**
1. Thêm `lib/supabase/server.ts`: hàm `createAdminClient()` dùng service role, chỉ chạy ở server (`import "server-only"`). Thêm `lib/supabase/auth.ts`: client `@supabase/ssr` đọc phiên đăng nhập từ cookie (chỉ dùng cho Auth, không truy vấn bảng). Đọc tài liệu `@supabase/ssr` hiện hành cho Next 16 trước khi viết.
2. Thêm 1 test vitest mẫu cho route cron: thiếu/sai khóa → 401, đúng khóa → 200 (mock `serverEnv`).

**Không làm:** bảng DB (C04), đăng nhập UI (C05).
**Xong khi:** `npm run build` xanh; link deploy trên Vercel (do Long tạo, L1c) mở được và bạn đã kiểm trang chạy; `git ls-files` chỉ ra `.env.example` trong các file có chữ env (không có `.env.local`); đã kiểm Supabase Cron (`pg_cron` + `pg_net`) có trên gói Free không, ghi kết quả vào báo cáo (không có thì dùng dịch vụ cron-job.org gọi cùng địa chỉ, có khóa bí mật); `npm run check` có ít nhất 1 test chạy và xanh.

### Việc T2 — hỗ trợ C15 lõi (30/11)

**Bối cảnh:** cổng G0.5 (tối 30/11): đăng thật 1 bài lên Page Facebook gic2026 và Instagram @busibuggers. Ngân giữ phần code đăng bài; bạn hỗ trợ để kịp hạn.

Ngân giữ `lib/publish/`. Bạn hỗ trợ theo cách Ngân nhờ (rà PR, viết test mock HTTP). Nếu bạn sửa file trong `lib/publish/`, ghi rõ trong báo cáo và để Ngân duyệt PR.

### Việc làm trước nếu còn giờ (TÙY CHỌN, 29–30/11)

**Bối cảnh:** phục vụ cổng G2 (02/12: pipeline AI chạy được kịch bản A). Chỉ làm khi T1 đã gộp và T2 không cần bạn. Lý do: 01–02/12 bạn có 5 việc pipeline (C07, C08, C10, C11, C12), làm trước phần không cần DB sẽ đỡ dồn. Ghi trong báo cáo là "làm trước, chưa nối DB".

**TC-1 — C08 phần không cần DB:**
1. `lib/pipeline/gemini.ts`: hàm gọi Gemini dùng `@google/genai`, model từ `GEMINI_MODEL`, structured output theo JSON schema; tự thử lại khi 429/503 (chờ tăng dần, tối đa ~4 lần), hết lượt thì báo lỗi rõ. Tra tài liệu `@google/genai` hiện hành cho tham số mức suy nghĩ, không đoán.
2. `lib/pipeline/extractFacts.ts`: schema bước 1 (GIC_01 §8) bằng zod, ép ID `^F\d+$` (hoặc chuẩn hóa `fact_1` → `F1`); code kiểm mỗi `quote` là chuỗi con của nguồn (chuẩn hóa khoảng trắng, dấu nháy), không khớp thì gắn cờ.
3. Cache theo hash đầu vào ở `.cache/gemini/` khi phát triển. Test dùng dữ liệu cache/mock, không gọi Gemini thật trong test.
4. Kiểu dữ liệu tạm đặt trong `lib/pipeline/`; **không** sửa `lib/types/` (Ngân giữ). Khi `lib/types/db.ts` của Ngân đã gộp, ghi Q-AG nếu cần khớp lại.
5. Cấu trúc JSON của 4 bước pipeline nằm ở `docs/GIC_01_PROJECT_DIRECTION.md` §8 "Pipeline Gemini" (Bước 1: `source` + `facts[]` gồm `id`, `statement_vi`, `quote`, `type`, `qualifiers`).

**TC-2 — C12 phần hàm kiểm tra thuần (không AI, không DB):**
1. `lib/checks/platform.ts` + `lib/checks/content.ts`: các luật CNT-01…08 trong `docs/FIX_RULE_META_CONTENT.md` làm được bằng code (độ dài caption, hashtag ≤ 30, @tag ≤ 20, từ cấm có dấu và không dấu, …). Mỗi cờ trả `severity` (`block|review|info`), `rule_id`, `overridable` theo D24.
2. Mỗi luật một unit test.

**Xong khi:** `npm run check` xanh; báo cáo ghi rõ luật nào đã làm, luật nào chưa.

## Việc đợt sau (01–03/12, sẽ có giấy giao việc phiên bản mới)

Màn `tao-noi-dung/` (W1, W2) và `so-lieu/` (W5) đã có bản tĩnh của Long: bạn nối dữ liệu vào chính file đó, không dựng lại giao diện (ước tính tiết kiệm ~1–2 giờ, chưa kiểm chứng).

C07, C08, C10, C11, C12 (pipeline Gemini), C16, C17. Ghi chú sẵn cho C08 (từ G0): retry 429/503 có backoff; ép ID `^F\d+$`; tra tham số mức suy nghĩ của `@google/genai` hiện hành trước khi đặt.
