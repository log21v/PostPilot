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

## 30/11/2026 — C04 bổ sung theo giấy giao việc 1.7, mục (a)

- Nhánh `feat/c04-schema-db-media`. Đã triển khai cục bộ. Chưa push thay đổi này hoặc mở PR.1. 
- Thay đổi hợp đồng: có. Migration `supabase/migrations/0004_align_pipeline.sql` và `lib/types/db.ts` đồng bộ các trường sau:
  - segment_assessments: đổi applicable thành applies, thêm not_applicable, conditions, open_questions, updated_by, specialist_note_by, specialist_note_at.
  - facts: type, qualifiers. sources: title, publisher, published_date.
  - variants: subject, cta, fact_ids_used. audience_segments: code duy nhất trong workspace.
  - checks: thêm category grounding, structure, voice, image và cột detected_by. Trả lời Q-AG-3: evidence, explanation, suggestion đã có từ 0001.
- 0004 chạy trong một transaction, chuyển trạng thái cũ trước khi thêm ràng buộc. Với dòng nhóm khách cũ thiếu code, dùng UUID đầy đủ để tránh trùng tiền tố.
- Tự kiểm: npm run check đạt (typecheck, lint, 224 test qua, 2 expected fail). npm run build gặp lỗi Turbopack trên máy này ở app/globals.css.css: “node process exited before we could connect to it with exit code: 0”. Đã thử ngoài sandbox, cùng lỗi. npm run build -- --webpack đạt, sinh 24/24 trang.
- Cần xác minh ở bước (c): chạy migration hai lần trên Postgres, kiểm RLS và quyền anon theo TC-SEC-01/02. Chưa chạy trên DB chung. Cần báo Long lỗi build mặc định và báo Thùy phần hợp đồng.

### C04 mục (c) — Kết quả Ngân kiểm trên Supabase SQL Editor

- Query 1: cả 5 điều kiện đều đúng. Có bảng workspaces, hai bảng knowledge_documents và knowledge_chunks, bucket media riêng tư và cột facts.qualifiers.
- Query 2: đủ 18/18 bảng dự án bật RLS, mỗi bảng có 0 policy.
- Query 3: ràng buộc segment_assessments.status có đủ 5 giá trị, gồm applies và not_applicable. Ràng buộc checks.category có đủ 6 giá trị, gồm grounding, structure, voice và image.
- Nguồn xác nhận: kết quả SQL Editor do Ngân gửi. Chờ ghi giờ chạy và kết quả lượt 2 của 0002, 0004; chưa có kết quả kiểm REST bằng khóa anon cho hai bảng tri thức mới.
Ngân xác nhận lượt chạy thứ hai của cả 0002 và 0004 đều Success. 
Ngân xác nhận kiểm REST bằng khóa anon, không đăng nhập: knowledge_documents và knowledge_chunks đều trả HTTP 200 với 0 dòng. Đạt tiêu chí không trả dữ liệu cho hai bảng mới ở mục (c).

## N2 – C05, 30/11/2026, giấy giao việc 1.7

- Nhánh feat/c05-auth-workspace dựa trên main sau PR C04 #21.
- Nối Supabase Auth vào màn đăng nhập, làm mới phiên qua proxy, đăng xuất. Danh sách thương hiệu lấy từ membership của người dùng đã xác minh. Helper server requireWorkspace(slug, roles?) ở lib/auth/workspaces.ts dành cho các Server Function. Truy cập chéo workspace bị từ chối. Vai trò reviewer/admin thấy phần duyệt trên giao diện mẫu.
- Thay đổi hợp đồng: bổ sung helper và biến SEED_PASSWORD cho script seed, giữ chữ ký requireMembership. Seed 2 thương hiệu và 5 tài khoản demo bằng node --env-file=.env.local supabase/seed-c05.mjs; chạy lại dùng tài khoản và membership hiện có.
- Kiểm tra: typecheck, lint, 249 test đạt, 1 expected fail. npm run build mặc định Turbopack đạt, 12/12 trang. Có 3 test mới cho phiên, vai trò và workspace ngoài quyền.
- Chưa xác minh trên Supabase chung: chạy seed hai lần, đăng nhập Mai/Vy/Tuấn/Hạnh, kiểm màn duyệt và đổi URL. SEED_PASSWORD chưa có lúc kiểm. API duyệt thật thuộc C13; TC-AUTH-02 đầu cuối chờ C13.
