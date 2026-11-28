# Giấy giao việc — Thùy

**Phiên bản:** 1.3 — 28/11/2026 · **Người soạn:** luồng Lập trình (Claude) · **Người giao:** Long · **Trạng thái:** Quản lý duyệt 28/11
**Bạn giữ thư mục:** `lib/pipeline/`, `lib/knowledge/`, `lib/checks/`, `lib/sources/`, `lib/metrics/`, `lib/export/`, màn `tao-noi-dung/`, `so-lieu/`
**Không được đụng:** `supabase/migrations/`, `lib/supabase/` (trừ ngoại lệ T1), `lib/auth/`, `lib/media/`, `lib/image/`, `lib/approval/`, `lib/publish/` (chỉ khi Ngân nhờ ở T2), `lib/scheduler/`, `app/api/cron/` (trừ ngoại lệ T1), màn `duyet/`, `lich/`, `kho-media/`, `cai-dat/` (của Ngân). Dùng chung `lib/types/`, `components/ui/`, `lib/env.ts`: sửa phải báo Ngân trước.
Luật gốc: `.agent/rules/postpilot.md` · Bảng việc: `docs/GIC_04_TIEN_DO.md` · Test: `docs/qa-qc/GIC_07_TEST_CASES.md` (bộ G0.5 ở dòng 14)

**Đổi gì (1.2 → 1.3):** Long dựng trước khung repo và giao diện khung (`GIAO_VIEC_LONG.md`: lần đẩy 1 sáng 29/11, lần đẩy 2 hết ngày 29/11, PR G3 gộp trước sáng 30/11). **Không tạo `page.tsx` trong các thư mục màn hình cho tới khi Long báo "đã đẩy lần 2"**; sau đó nối dữ liệu vào chính file của Long. Component dùng chung tạm do Long tự viết; không ai thêm thư viện component (Q-08 shadcn/ui còn mở).

## Cách làm việc (đọc một lần)

1. Làm trên máy của bạn, trong bản clone repo PostPilot trên GitHub (Long mời bạn vào repo riêng tư). Mỗi việc một nhánh `feat/[id]-[ten-ngan]`, mở Pull Request, không đẩy thẳng `main`.
2. Antigravity tự đọc luật ở `.agent/rules/postpilot.md`. Khi giao việc, dùng `/giao-viec`, dán nguyên mục việc trong file này, ghi "theo GIAO_VIEC_THUY.md phiên bản 1.3".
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

**Phần Thùy tự làm (không giao agent):** clone repo; `npm install`; tạo Supabase project (mời Long và Ngân vào); nhập repo vào Vercel; điền biến môi trường trên Vercel và `.env.local` của mình (gửi khóa cho Ngân qua kênh riêng, không qua file/chat nhóm); bật extension `pg_cron` + `pg_net` trong Supabase dashboard và ghi kết quả (có trên gói Free không) vào báo cáo.

**Ngoại lệ thư mục (Quản lý duyệt 28/11):** `lib/supabase/` và `app/api/cron/` là thư mục của Ngân. Ở việc này Thùy (và agent của Thùy) được tạo trước 3 file dưới đây; từ C04 Ngân giữ, Thùy không sửa tiếp.

**Phần giao agent:**
1. Thêm `lib/supabase/server.ts`: hàm `createAdminClient()` dùng service role, chỉ chạy ở server (`import "server-only"`). Thêm `lib/supabase/auth.ts`: client `@supabase/ssr` đọc phiên đăng nhập từ cookie (chỉ dùng cho Auth, không truy vấn bảng). Đọc tài liệu `@supabase/ssr` hiện hành cho Next 16 trước khi viết.
2. Thêm 1 test vitest mẫu cho route cron: thiếu/sai khóa → 401, đúng khóa → 200 (mock `serverEnv`).

**Không làm:** bảng DB (C04), đăng nhập UI (C05).
**Xong khi:** cột "Xong khi" C03 trong GIC_04; `npm run check` có ít nhất 1 test chạy và xanh.

### Việc T2 — hỗ trợ C15 lõi (30/11)

Ngân giữ `lib/publish/`. Bạn hỗ trợ theo cách Ngân nhờ (rà PR, viết test mock HTTP). Nếu bạn sửa file trong `lib/publish/`, ghi rõ trong báo cáo và để Ngân duyệt PR.

### Việc làm trước nếu còn giờ (TÙY CHỌN, 29–30/11)

Chỉ làm khi T1 đã gộp và T2 không cần bạn. Lý do: 01–02/12 bạn có 5 việc pipeline (C07, C08, C10, C11, C12), làm trước phần không cần DB sẽ đỡ dồn. Ghi trong báo cáo là "làm trước, chưa nối DB".

**TC-1 — C08 phần không cần DB:**
1. `lib/pipeline/gemini.ts`: hàm gọi Gemini dùng `@google/genai`, model từ `GEMINI_MODEL`, structured output theo JSON schema; tự thử lại khi 429/503 (chờ tăng dần, tối đa ~4 lần), hết lượt thì báo lỗi rõ. Tra tài liệu `@google/genai` hiện hành cho tham số mức suy nghĩ, không đoán.
2. `lib/pipeline/extractFacts.ts`: schema bước 1 (GIC_01 §8) bằng zod, ép ID `^F\d+$` (hoặc chuẩn hóa `fact_1` → `F1`); code kiểm mỗi `quote` là chuỗi con của nguồn (chuẩn hóa khoảng trắng, dấu nháy), không khớp thì gắn cờ.
3. Cache theo hash đầu vào ở `.cache/gemini/` khi phát triển. Test dùng dữ liệu cache/mock, không gọi Gemini thật trong test.
4. Kiểu dữ liệu tạm đặt trong `lib/pipeline/`; **không** sửa `lib/types/` (Ngân giữ). Khi `lib/types/db.ts` của Ngân đã gộp, ghi Q-AG nếu cần khớp lại.

**TC-2 — C12 phần hàm kiểm tra thuần (không AI, không DB):**
1. `lib/checks/platform.ts` + `lib/checks/content.ts`: các luật CNT-01…08 trong `docs/FIX_RULE_META_CONTENT.md` làm được bằng code (độ dài caption, hashtag ≤ 30, @tag ≤ 20, từ cấm có dấu và không dấu, …). Mỗi cờ trả `severity` (`block|review|info`), `rule_id`, `overridable` theo D24.
2. Mỗi luật một unit test.

**Xong khi:** `npm run check` xanh; báo cáo ghi rõ luật nào đã làm, luật nào chưa.

## Việc đợt sau (01–03/12, sẽ có giấy giao việc phiên bản mới)

Màn `tao-noi-dung/` (W1, W2) và `so-lieu/` (W5) đã có bản tĩnh của Long: bạn nối dữ liệu vào chính file đó, không dựng lại giao diện (ước tính tiết kiệm ~1–2 giờ, chưa kiểm chứng).

C07, C08, C10, C11, C12 (pipeline Gemini), C16, C17. Ghi chú sẵn cho C08 (từ G0): retry 429/503 có backoff; ép ID `^F\d+$`; tra tham số mức suy nghĩ của `@google/genai` hiện hành trước khi đặt.
