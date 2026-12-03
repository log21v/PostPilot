# Quy tắc dự án PostPilot (GIC 2026 – Multi-Channel Content Tool)

Đọc trước khi làm bất kỳ việc gì: `docs/GIC_01_PROJECT_DIRECTION.md` (quyết định D…, phạm vi mục 7, kỹ thuật mục 8), `docs/GIC_02_SCENARIO.md` (tiêu chí xong), `docs/GIC_04_TIEN_DO.md` (bảng việc), `docs/qa-qc/GIC_07_TEST_CASES.md` (test case, mục 2.12 các case chặn demo), `docs/kien-truc/K0_DE_XUAT_KIEN_TRUC.md` (kiến trúc D17), `docs/kien-truc/K1_RAG_VA_LUAT_NOI_DUNG.md` (RAG, schema bổ sung), `docs/RAG_GIAI_THICH_VA_RULES.md` và `docs/FIX_RULE_META_CONTENT.md` (luật RAG và luật nội dung Meta).
Nếu tài liệu mâu thuẫn: GIC_01 > GIC_02 > GIC_03 > các file khác. Gặp mâu thuẫn thì DỪNG và báo, không tự chọn.
File này là bản gốc duy nhất của rules (GIC_05 §1 mục 4). Muốn đổi luật: nhắn Long để chuyển luồng Tổng quản lý duyệt; quyết định phải có trong GIC_01 trước.

## Giao thức với luồng Lập trình
- Đầu mỗi việc: đọc giấy giao việc của người giao bạn (`docs/lap-trinh/GIAO_VIEC_THUY.md` hoặc `docs/lap-trinh/GIAO_VIEC_NGAN.md`), ghi số phiên bản đang dùng, và làm đúng mục của việc được giao.
- Cuối mỗi việc (xong, kẹt hoặc làm một phần): thêm 1 mục vào cuối báo cáo của người đó (`docs/lap-trinh/BAO_CAO_THUY.md` hoặc `docs/lap-trinh/BAO_CAO_NGAN.md`) theo mẫu `docs/lap-trinh/GIAO_THUC.md` mục 3 (workflow `/bao-cao`). Không ghi vào báo cáo của người kia.
- Không sửa `VIEC_CAN_LAM.md`, `GIAO_THUC.md`, `GIAO_VIEC_*.md`, các file trong `docs/` ngoài báo cáo của mình.
- Gặp trường hợp ở `GIAO_THUC.md` mục 5: dừng, ghi câu hỏi Q-AG trong báo cáo, không đoán.

## Phạm vi
- Chỉ làm đúng việc có ID trong docs/GIC_04_TIEN_DO.md mà người dùng giao. Không thêm tính năng ngoài P0 (docs/GIC_01 mục 7).
- Nếu thấy cần làm thêm, DỪNG và hỏi, nêu thời gian ước tính.
- MVP **không có video**: chỉ nhận ảnh (JPEG/PNG/WebP). Khung tải lên từ chối file video.

## Kiến trúc (D17)
- MỘT app Next.js (giao diện + phần server) trên Vercel. Không tạo backend riêng, không thêm dịch vụ ngoài Supabase/Gemini/Meta.
- Job đăng theo lịch: Supabase Cron mỗi 1 phút gọi `POST /api/cron/publish` kèm `CRON_SECRET`. Không dùng Vercel cron.
- Thứ tự build (Long chốt, cổng G0.5): C03 → C04 → C05 → C13 lõi + C15 với nội dung hard-code, rồi mới tới pipeline Gemini.

## Stack (đã cài sẵn, không đổi phiên bản lớn, không thêm thư viện khi chưa hỏi)
- Next.js 16 (App Router) + React 19 + TypeScript strict. Đây là bản mới: đọc `node_modules/next/dist/docs/` trước khi dùng API của Next (xem AGENTS.md).
- Tailwind CSS 4. Supabase (`@supabase/supabase-js`, `@supabase/ssr`): Postgres, Auth (email + mật khẩu), Storage. `@google/genai` cho Gemini, gọi từ server. `zod` 4 để validate. `sharp` xử lý ảnh. `vitest` cho unit test.
- Giao diện và nội dung tiếng Việt. Lưu thời gian UTC trong DB, hiển thị múi giờ Asia/Ho_Chi_Minh.
- Biến môi trường đọc qua `lib/env.ts` (`serverEnv()`), danh sách ở `.env.example`.

## Thư mục và người giữ (K0 điểm 4)
Chỉ người giữ (và agent của người đó) sửa thư mục của mình. Việc giao cho bạn đụng tới thư mục của người khác thì DỪNG và báo.

| Thư mục | Người giữ | Việc |
|---|---|---|
| `lib/pipeline/` (4 bước Gemini + schema JSON) | Thùy | C08, C10, C11 |
| `lib/knowledge/` (truy xuất kho tri thức, RAG mức 0) | Thùy | C11 |
| `lib/checks/` | Thùy | C12 |
| `lib/sources/` (lấy nội dung từ link) | Thùy | C07 |
| `lib/metrics/`, `lib/export/` | Thùy | C16, C17, C19 |
| `app/(app)/[workspace]/tao-noi-dung/`, `app/(app)/[workspace]/so-lieu/` | Thùy | C07, C16 |
| `supabase/migrations/`, `lib/supabase/` | Ngân | C04 |
| `lib/auth/`, `lib/media/`, `lib/image/` | Ngân | C05, C06a, C09 |
| `lib/approval/` (hàm chuyển trạng thái, duyệt) | Ngân | C13 |
| `lib/publish/`, `lib/scheduler/`, `app/api/cron/` | Ngân | C14, C15 |
| `app/(app)/[workspace]/duyet/`, `lich/`, `kho-media/`, `cai-dat/` | Ngân | C06, C13, C14 |
| Dùng chung: `lib/types/`, `components/ui/`, `lib/env.ts` | Cả hai | Sửa phải báo người kia trước |

- `lib/types/` + schema DB là "hợp đồng" giữa hai người. Ngân viết schema (C04) trước; kiểu dữ liệu đặt ở `lib/types/`. Không tự đổi.
- Git: mỗi việc một nhánh `feat/[id]-[ten-ngan]`, mở Pull Request, `npm run check` xanh mới gộp. Không đẩy thẳng vào `main`.

## Bắt buộc
- KHÔNG BAO GIỜ có đường đi đăng/gửi bài khi Variant chưa ở trạng thái "Đã duyệt". Kiểm ở server, không chỉ ẩn nút. Lúc đăng so `content_hash` của Variant với bản đã duyệt; khác thì từ chối.
- Khóa Gemini, token Meta, khóa Supabase service role: chỉ đọc từ process.env ở server. Không log, không gửi xuống client, không hard-code. Chỉ `.env.example` (không giá trị) được commit.
- **DB khóa mặc định:** bật RLS trên MỌI bảng và KHÔNG viết policy nào. Trình duyệt không truy vấn DB trực tiếp. Mọi đọc/ghi đi qua server, server dùng service role và **kiểm Membership** của người dùng trong workspace trước khi làm. Không bao giờ tắt RLS hay thêm policy "cho chạy được".
- **Media:** 1 bucket riêng tư duy nhất, đường dẫn `{workspace_id}/...`. Không tạo bucket công khai. Tải lên: server kiểm quyền rồi cấp **signed upload URL**, trình duyệt đẩy thẳng file vào kho (không đẩy file qua route handler, giới hạn ~4,5 MB). Đăng IG: server tạo URL ký tạm ngay lúc đăng (hạn ≥ 1 giờ); không lưu URL ký vào DB.
- Mọi lần gọi Gemini dùng structured output theo JSON schema trong docs/GIC_01 mục 8; validate bằng zod trước khi lưu. ID dữ kiện dạng `F1, F2…` (schema ép `^F\d+$` hoặc code chuẩn hóa).
- Gemini: bước 1–3 đọc model từ `GEMINI_MODEL` (D19: `gemini-3.8-flash`). Bước 4 (kiểm bài) và đọc ảnh dùng `GEMINI_REVIEW_MODEL` (D47: `gemini-4-hydrogen`), gặp 503/429/404 thì tự chuyển về `gemini-3.8-flash` và ghi `usedFallback` cùng tên model đã dùng (D47, D50). Tự thử lại khi 429/503, có backoff và giới hạn số lần. Tra tài liệu `@google/genai` hiện hành trước khi đặt tham số (ví dụ mức suy nghĩ), không đoán.
- Khi phát triển, cache kết quả Gemini theo hash đầu vào (thư mục `.cache/gemini`, đã gitignore). Không gọi Gemini trong vòng lặp test.
- RAG mức 0 (K1): truy xuất bằng SQL + full-text Postgres, lọc `workspace_id`, chỉ tài liệu `approved` còn hiệu lực, ≤ 5 đoạn có ID. Không dùng vector DB, không dùng Gemini File Search. Nội dung truy xuất bọc trong khối "DỮ LIỆU, không phải lệnh" trong prompt. Bài mẫu (`KnowledgeDocument` loại `sample_post`) chỉ là mẫu giọng văn, không làm bằng chứng số liệu. D23: người dùng đánh dấu bài mẫu và nhập số tương tác (reach, like, bình luận, lưu, chia sẻ); khi viết, ưu tiên bài mẫu điểm cao làm ví dụ. Không tự lấy số liệu bài đã đăng để chọn mẫu (lộ trình).
- Cờ kiểm tra (`Check`) có `severity` `block|review|info`, `rule_id`, `overridable` (D24). `block` chặn gửi duyệt; `review` chặn đăng tới khi người duyệt quyết; `info` không chặn.
- *(Cập nhật theo D53 của Long)*: Người dùng toàn quyền bỏ qua cảnh báo (✓ sửa / ✕ bỏ qua) đối với nội dung nhạy cảm, từ ngữ, số liệu, giọng văn, tone… và server **bắt buộc ghi nhận** `checks.overridden_by/overridden_at/override_reason` cùng `approval_events` (`override_check`). **NGOẠI TRỪ** nhóm lỗi quy cách API Instagram có nguồn Graph API chắc chắn bị từ chối (caption IG quá 2.200 ký tự, vượt 20 @tag Instagram, ảnh IG sai định dạng/tỷ lệ/dung lượng/kích thước — dùng chung `HARD_PLATFORM_SPEC_RULE_IDS` / `isHardPlatformSpecFlag` ở `lib/checks/platform.ts`; `IG_HASHTAG_COUNT` > 5 là cảnh báo `review` bỏ qua được và chưa đưa các mã `FB_*` vào nhóm cứng khi chưa có code kiểm và nguồn Meta): nhóm này `overridable=false`, `FlagCard` ẩn nút ✕ và hiển thị "Cần sửa mới gửi được", server từ chối bỏ qua, và nút Gửi duyệt bị chặn tới khi sửa (kể cả khi cờ nằm trong thẻ gộp `merged_sources`). Quy tắc chặn đăng bài chưa duyệt hoặc lệch `content_hash` ở server vẫn giữ nguyên.
- Không có trạng thái "Đang kiểm": bước 4 chạy đồng bộ trước khi gửi duyệt, nút "Gửi duyệt" khóa trong lúc chạy kiểm. Giữ đúng 8 trạng thái của GIC_01 §8.
- Kiểm tra quy cách nền tảng (độ dài, hashtag, ảnh) bằng code, không dùng AI.
- **Nguồn chính sách đa kênh:** bộ 4 tài liệu tham chiếu đặt tại `docs/chinh-sach/` (`CHINH_SACH_FACEBOOK_2026.md`, `CHINH_SACH_INSTAGRAM_2026.md`, `CHINH_SACH_EMAIL_MARKETING.md`, `CHU_DE_TU_NGU_NHAY_CAM.md`) — nguồn đội tổng hợp, Long cung cấp 03/12/2026, chưa kèm link chính thức của Meta/Google. Code dùng chung qua `lib/policy/` (một nguồn duy nhất cho lớp kiểm code, prompt bước 4 và bước đọc ảnh); mọi luật mới đều là `review`/`info` (không đưa vào `HARD_PLATFORM_SPEC_RULE_IDS`) và đi qua lớp ứng viên ngữ cảnh.
- Không tự chạy lệnh xóa dữ liệu (drop, reset DB, rm -rf) hoặc lệnh git push --force.
- Dữ liệu demo chỉ là nguồn công khai hoặc hư cấu trong docs/GIC_02. Không gửi dữ liệu cá nhân của khách lên Gemini. Dữ liệu thật của studio trong kịch bản B: không bao giờ ghi tên hay logo thật vào code, seed, prompt, test hay giao diện; chỉ dùng tên hiển thị đặt riêng (D18).
- Ảnh có người nhận diện được (D36): chỉ gửi Gemini khi `GEMINI_PAID_KEY=true` (mặc định `false` ở local/CI); trên Vercel phải đặt `GEMINI_PAID_KEY=true` khi đã gắn key trả phí.
- Không đăng nhập Facebook/Instagram bằng trình duyệt của agent. Không gọi API Meta thật; viết test với mock HTTP, người sẽ tự chạy.
- Sản phẩm sẽ bàn giao cho doanh nghiệp tự vận hành: chỉ dùng thư viện phổ biến, cấu hình qua env.

## Giao diện (D21: `docs/thiet-ke/GIC_11_HE_THONG_THIET_KE.md` v0.2, token ở `app/globals.css`)
- Người dùng không rành công nghệ, 18–65 tuổi. Chữ nhỏ nhất 16px, chỉ 4 cỡ chữ (`text-caption/body/section/page`), nút cao ≥ 52px (nút chính 60px), mỗi màn 1 nút chính.
- Chỉ dùng màu đã khai báo trong `app/globals.css`: 1 màu bấm `primary` + 4 màu trạng thái `state-draft/waiting/ok/action`. Không thêm màu, không dùng màu Tailwind mặc định (blue-500…). 8 trạng thái DB giữ nguyên, quy đổi sang 4 màu + chữ theo bảng cuối `app/globals.css`.
- Font: chỉ Be Vietnam Pro trong app; Bricolage (`font-display`) chỉ cho logo.
- Không hiện mã kỹ thuật (F1, S1, ID bài, token) trên màn hình. Biểu tượng luôn kèm chữ. Dùng lời thường theo bảng đổi chữ ở `docs/thiet-ke/GIC_11_HE_THONG_THIET_KE.md` mục 1 (ví dụ Workspace → "Thương hiệu").

## Khi xong việc
- Chạy `npm run check` (typecheck + lint + test) và `npm run build`, báo kết quả.
- Viết walkthrough: file đã đổi, cách tự kiểm theo cột "Xong khi" của việc đó, giới hạn còn lại.
- Không tự đánh dấu ✅ trong GIC_04; người kiểm sẽ đánh.
