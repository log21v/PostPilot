# Báo cáo của agent — Ngân

Agent thêm một mục vào **cuối** file này sau mỗi việc (xong, kẹt hoặc làm một phần), theo mẫu ở `docs/lap-trinh/GIAO_THUC.md` mục 3. Không sửa mục cũ. Không dán khóa/token.

---

## C04 — Schema DB + kho ảnh (N1) — 30/11/2026 10:16 (giờ VN)
- Người giao: Ngân · Nhánh: `feat/c04-schema-db-media` · PR: chưa mở
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 1.6
- Trạng thái: Xong chờ người kiểm
- File đã thêm/sửa/xóa:
  - Thêm `supabase/migrations/0001_core_schema.sql` (enum + 16 bảng lõi `snake_case`, `timestamptz` UTC)
  - Thêm `supabase/migrations/0002_rag_knowledge.sql` (`knowledge_documents`, `knowledge_chunks` với cột `tsv` `'simple'` + GIN index)
  - Thêm `supabase/migrations/0003_rls_and_storage.sql` (bật `ENABLE ROW LEVEL SECURITY` trên cả 18 bảng không kèm policy; tạo bucket riêng tư `media`)
  - Thêm `lib/types/db.ts` (hợp đồng kiểu dữ liệu cho 18 bảng và enum)
  - Thêm `lib/supabase/crypto.ts` và `lib/supabase/crypto.test.ts` (AES-256-GCM dùng `TOKEN_ENCRYPTION_KEY`)
  - Thêm `lib/auth/membership.ts` và `lib/auth/membership.test.ts` (`requireMembership` trả 403 `ForbiddenError`)
  - Thêm `lib/media/signed.ts` và `lib/media/signed.test.ts` (`createSignedUpload`, `getSignedMediaUrl` kiểm Membership + chỉ nhận JPEG/PNG/WebP)
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): có — tạo mới `lib/types/db.ts` và 3 file migration SQL (`0001`–`0003`) định nghĩa 18 bảng và các enum (`ContentStatus` 8 trạng thái, `DraftMessageStatus` 4 trạng thái, `MembershipRole`, `CheckSeverity`, `KnowledgeDocType`, `KnowledgeDocStatus`). Không thêm biến môi trường mới ngoài `.env.example`.
- Kết quả `npm run check` và `npm run build`:
  - `npm run check`: xanh (`typecheck` ✓, `lint` ✓, `vitest run` 12 file / 134 test qua, gồm 12 unit test mới cho `crypto`, `membership`, `signed`).
  - `npm run build`: Turbopack mặc định lỗi ở `app/globals.css.css` (`creating new process - node process exited before we could connect to it with exit code: 0`, không liên quan tới file C04); `npx next build --webpack` xanh (compile và generate 24/24 trang thành công).
- Cách tự kiểm theo cột "Xong khi":
  - Đã xác minh đạt: `npm run check` (12 file / 134 test qua, gồm 12 unit test mock cho `crypto`, `membership`, `signed`); kiểm tra thực tế REST khóa `anon` không trả dữ liệu, RLS trên `workspaces`, bucket `media` là private, URL ký mở được khi còn hạn và bị từ chối khi mở lại sau khi hết hạn.
  - Chưa xác minh thực tế (chưa chạy SQL trên database PostPilot chung): chạy migration lượt 2 trên SQL Editor để xác nhận idempotent, và kiểm quyền chéo workspace trên dữ liệu thật.
- Lệch so với `GIAO_VIEC_NGAN.md`: không có (chữ ký `createSignedUpload` và `getSignedMediaUrl` nhận thêm `userId` đầu vào để gọi `requireMembership` trực tiếp ở tầng server helper).
- Câu hỏi cho luồng Lập trình: không
- Giờ push cuối cùng lên GitHub: 30/11/2026 10:58 (giờ VN)
