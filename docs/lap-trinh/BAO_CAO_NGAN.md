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

## C13 lõi — màn Duyệt cho 1 bài (N3, việc d2) — 01/12/2026 01:45 (giờ VN)
- Người giao: Ngân · Nhánh: `feat/c13-approval-core` · PR: chưa mở
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 1.7
- Trạng thái: Xong phần code, chờ người kiểm chạy migration 0005 + seed + kiểm E2E
- File đã thêm/sửa/xóa:
  - Sửa `app/(app)/[workspace]/duyet/page.tsx` (nối dữ liệu thật, giữ khung W3)
  - Sửa `app/(app)/[workspace]/duyet/_components/ApprovalView.tsx` (tab kênh, xem trước FB/IG, nút Duyệt, form sửa caption, lịch sử)
  - Thêm `app/(app)/[workspace]/duyet/[itemId]/decision/route.ts` + `route.test.ts` (POST duyệt, PATCH sửa caption)
  - Thêm `lib/approval/status.ts` + `status.test.ts` (state machine 8 trạng thái, `canApprove`/`canEdit`)
  - Thêm `lib/approval/hash.ts`, `lib/approval/read.ts`
  - Thêm `supabase/migrations/0005_approval_core.sql` (hàm `approval_hash`, trigger vô hiệu hoá duyệt khi sửa, RPC `approve_content_item`, `edit_variant_caption`)
  - Thêm `supabase/seed-c13.mjs` + `seed-c13.test.ts`, ảnh `supabase/fixtures/c13-demo.jpg` (JPEG 1080×1350, minh hoạ, không có người)
  - Sửa comment đầu `lib/types/db.ts` (0001–0005)
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): có — thêm migration 0005 với 2 RPC + 1 trigger + 1 hàm hash; không đổi bảng/cột, không thêm biến môi trường (SEED_PASSWORD đã có từ C05); thêm route `/[workspace]/duyet/[itemId]/decision` (POST/PATCH).
- Kết quả `npm run check` và `npm run build`:
  - `npm run check`: xanh (typecheck ✓, lint ✓, vitest **27 file / 348 test** qua).
  - `npm run build`: xanh, 12/12 trang; route `ƒ /[workspace]/duyet/[itemId]/decision` xuất hiện trong bảng route.
- Cách tự kiểm theo cột "Xong khi":
  - Unit test: đủ 64 cặp chuyển trạng thái (TC-APR-01); hash đổi khi sửa nội dung/thứ tự ảnh/hashtag; vai trò editor/reviewer/specialist/admin (TC-AUTH-02 phần logic); route trả 403 trước khi ghi DB, 409 khi hash cũ, 400 khi mất dòng chân, 200 khi sửa hợp lệ.
  - Seed: test chạy lại hai lần vẫn chỉ có 1 ContentItem, 1 asset, 2 Variant, giữ trạng thái đã duyệt, ảnh đúng JPEG 1080×1350.
  - **Chưa kiểm E2E** vì chưa chạy migration 0005 và seed trên Supabase chung (cần người làm theo mục dưới).
- Lệch so với `GIAO_VIEC_NGAN.md`:
  - Giao diện: giữ khung W3 (tab kênh, Card, Badge, lịch sử) nhưng bỏ các phần ngoài phạm vi N3 (cờ kiểm tra/"Sửa giúp tôi", nút gửi duyệt, yêu cầu sửa/từ chối); thêm form sửa caption để làm bước 3.
  - `lib/approval/status.ts` chỉ là hàm thuần kiểm tra (`canTransition`, `canApprove`, `canEdit`); việc đổi trạng thái + đổi `content_hash` khi sửa được thực thi ở SQL (trigger + RPC) để không có đường ghi nào bỏ qua kiểm tra.
  - Ảnh seed lưu theo quy ước C04 `{workspace_id}/{asset_id}.jpg` (bản trước dùng `{workspace_id}/c13/{digest}.jpg`).
- Việc người kiểm cần làm (chưa làm được từ agent):
  1. Dán `supabase/migrations/0005_approval_core.sql` vào Supabase SQL Editor, chạy 2 lần, cả hai phải Success.
  2. Thêm `SEED_PASSWORD` vào `.env.local` (không commit), chạy `supabase/seed-c05.mjs` nếu DB còn trống, rồi `supabase/seed-c13.mjs`.
  3. Đăng nhập Mai → không thấy nút Duyệt, gọi thẳng API duyệt phải 403; đăng nhập Tuấn → duyệt được, trạng thái đổi, lịch sử có tên + giờ.
  4. Sửa caption bản đã duyệt → về Chờ duyệt, `content_hash` đổi, lịch sử có dòng "đưa về Chờ duyệt".
- Câu hỏi cho luồng Lập trình: không
- Giờ push cuối cùng lên GitHub: 01/12/2026 01:46 (giờ VN)

## C13 lõi — cập nhật tiến độ, 01/12/2026 07:36 (giờ VN)

- Thay cho các dòng "Chưa kiểm E2E" ở mục C13 phía trên: migration `0005_approval_core.sql` đã chạy trên Supabase và seed C13 đã có dữ liệu.
- Kiểm trực tiếp DB bằng service role:
  - `public.approval_hash` tồn tại; hash JS của seed khớp hash SQL cho cả Facebook và Instagram (`khop = true`).
  - 1 ContentItem "Một buổi chiều bên biển", 2 Variant facebook/instagram, 1 asset JPEG 1080×1350, 0 ApprovalEvent trước khi kiểm.
- Kiểm end-to-end thật qua route `/[workspace]/duyet/[itemId]/decision` bằng phiên đăng nhập của 3 tài khoản:
  - Mai (editor) POST duyệt → 403; Vy (không thuộc ecomdy-demo) → 403; Tuấn (reviewer) duyệt → 200, item và 2 variant chuyển `approved`, sinh 2 ApprovalEvent `approve`.
  - Mai sửa caption bản đã duyệt → 200, item về `pending_review`, sinh event `reopen`, `content_hash` đổi; Tuấn duyệt lại → 200.
  - Tuấn duyệt với hash cũ → 409 "Bài đã thay đổi"; Tuấn gọi PATCH sửa → 403.
  - Giao diện: Tuấn thấy nút "Duyệt bài này" khi có bản chờ duyệt và mất nút sau khi duyệt; Mai thấy form sửa và không thấy nút duyệt; Vy thấy thông báo không có quyền. Ảnh trong bài render qua signed URL.
- Sửa 4 lỗi khi chạy local (không do C13 gây ra):
  - Hydration mismatch: Grammarly chèn `data-gr-ext-installed`, `data-new-gr-c-s-check-loaded` vào `<body>`; thêm `suppressHydrationWarning` cho `<html>` và `<body>`.
  - Next 16 `cacheComponents` chặn `Date.now()` khi prerender vì Supabase Auth gọi hàm này lúc tải phiên; thêm `await connection()` ở `WorkspaceShell`, `WorkspaceRedirect` và `ApprovalBody`.
- `npm run check`: typecheck và lint sạch; 27 file / 348 test qua. Dev server chạy lại không còn lỗi trong log.
- Lưu ý còn lại: ảnh seed trong DB đang ở đường dẫn cũ `{workspace_id}/c13/{sha256}.jpg` (seed chạy trước khi đổi quy ước C04). Chạy lại seed sẽ tải thêm object theo đường dẫn mới nhưng không cập nhật dòng `assets` cũ; không ảnh hưởng hiển thị, chỉ dư 1 object trong Storage.

## N4 + C15 — công cụ đăng bài Meta (script token, cổng đăng, connector) — 01/12/2026 09:10 (giờ VN) (N4)

- Người giao: Ngân · Nhánh: `feat/c15-publish` · PR: chưa mở
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 1.7
- Trạng thái: Đang test đăng thật (DB đã cập nhật tới `0006_publish_claim.sql`, đang xử lý lỗi HTTP 403 khi đăng Facebook)
- File đã thêm/sửa/xóa (theo `git status` thực tế):
  - Thêm `supabase/migrations/0006_publish_claim.sql`
  - Thêm `lib/publish/publish.ts` (cổng đăng: kiểm duyệt + hash + claim rồi mới gọi Meta)
  - Thêm `lib/publish/facebook.ts` (POST `/{page_id}/photos`, lớp lỗi dùng chung), `lib/publish/instagram.ts` (`/{ig_id}/media` → `/{ig_id}/media_publish`)
  - Thêm `lib/publish/image.ts` (kiểm bytes ảnh IG bằng sharp, tạo URL ký mới hạn 2 giờ và kiểm HEAD 200)
  - Thêm `lib/publish/publish.test.ts`, `connectors.test.ts`, `image.test.ts` (mock HTTP, không gọi Meta)
  - Thêm `app/(app)/[workspace]/duyet/[itemId]/publish/route.ts` + `route.test.ts` (POST đăng, chỉ reviewer/admin)
  - Thêm `scripts/import-page-token.mjs` + `scripts/import-page-token.test.ts` (nhập Page token vào `channel_connections`, mã hóa trước khi lưu)
  - Sửa `lib/types/db.ts` (`PublishRecordStatus` thêm `publishing`, comment schema 0001–0006)
  - Sửa `lib/approval/read.ts` (đọc `publish_records` trả `publishResults` cho màn Duyệt)
  - Sửa `app/(app)/[workspace]/duyet/_components/ApprovalView.tsx` (nút "Đăng ngay" chỉ khi bài đã duyệt + thẻ "Kết quả đăng bài" theo kênh, giữ kết quả sau khi tải lại)
  - Sửa `tsconfig.json` (`allowImportingTsExtensions: true`) và `lib/supabase/crypto.ts` (import `../env.ts`) để script `.mjs` dùng chung hàm mã hóa
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): có
  - Migration 0006: nới CHECK `publish_records.status` thêm `publishing`, thêm RPC `claim_publish` (SECURITY INVOKER, chỉ `service_role` được EXECUTE) và trigger `block_edit_during_publish` (chặn sửa body/asset_ids/hashtags khi đang đăng hoặc còn `unknown`). Không tắt RLS, không thêm policy, không đổi bảng/cột.
  - `lib/types/db.ts`: thêm trạng thái `publishing` cho `PublishRecordStatus` — file dùng chung, cần Long/Thùy rà.
  - Route mới `POST /[workspace]/duyet/[itemId]/publish`.
  - Không thêm biến môi trường vào `.env.example`: script nhập token dùng `META_PAGE_TOKEN`, `PUBLISH_WORKSPACE_SLUG`, `META_PAGE_ID`, `META_IG_ID` do người chạy cấp trong môi trường của tiến trình (không ghi file, không đặt trên dòng lệnh); `META_GRAPH_VERSION` đã có từ trước.
- Kết quả `npm run check` và `npm run build`:
  - `npm run check`: xanh (typecheck ✓, lint ✓, vitest **32 file / 426 test** qua).
  - `npm run build`: xanh, 12/12 trang; route `ƒ /[workspace]/duyet/[itemId]/publish` có trong bảng route.
- Cách tự kiểm theo cột "Xong khi":
  - Cổng chặn ở server: 403 trước khi đọc DB khi người gọi không phải reviewer/admin; chặn khi bài/variant chưa duyệt; chặn khi `content_hash` khác bản đã duyệt hoặc khác `content_hash_snapshot` của lần duyệt cuối; claim bị từ chối (40001/22023) thì trả 409 `overridable=false` và không gọi Meta; sai origin/thiếu JSON/id sai → 400.
  - Đăng và chống trùng: đăng thành công cả Facebook và Instagram, lưu `platform_post_id`; bấm lại cùng `idempotency_key` trả kết quả cũ, không gọi Meta lần hai; đang có lượt đăng khác thì báo bận; một kênh lỗi kênh kia vẫn đăng (Đăng một phần).
  - Lỗi Meta: 400/401/403/429/5xx là từ chối đã biết (câu lỗi không lộ token/phản hồi thô); lỗi mạng, quá hạn 30 giây, 2xx không có `id` là "chưa rõ" → ghi `failed` + `error='unknown'`, lần sau không đăng lại.
  - Ảnh IG: kiểm bytes thật (không tin MIME/tên file): JPEG, ≤ 8 MB, rộng 320–1440 px, tỷ lệ 4:5–1.91:1; URL ký mới hạn 2 giờ phải mở được HTTP 200 trước khi gửi Meta.
  - Script token: đọc đủ biến và cắt khoảng trắng; thiếu biến chỉ báo **tên** biến; ghi 2 dòng facebook/instagram riêng, chạy lại không tạo dòng trùng; token mã hóa trước khi lưu; lỗi DB chỉ in bước làm + mã lỗi, không in payload.
  - **Chưa kiểm:** chưa gọi Meta thật, chưa chạy SQL 0006 trên Supabase SQL Editor, chưa chạy script token thật (không có token của đội). Đây là các bước người kiểm làm ở mục dưới.
- Mốc N4: **script sẵn sàng** (01/12/2026 09:10 giờ VN) — Long có thể chuẩn bị Page token để chạy; token do Long tự cấp cho môi trường phiên chạy, không gửi qua chat hay file.
- Việc người kiểm cần làm (chưa làm được từ agent):
  1. **Long:** dán `supabase/migrations/0006_publish_claim.sql` vào SQL Editor, chạy **2 lần**, cả hai phải Success, áp **sau** 0005.
  2. **Long:** cấp `META_PAGE_TOKEN`, `PUBLISH_WORKSPACE_SLUG`, `META_PAGE_ID`, `META_IG_ID` cho môi trường của tiến trình rồi chạy `node --conditions=react-server --env-file=.env.local scripts/import-page-token.mjs`. Không dán token vào lệnh, chat, báo cáo; `.env.local` chỉ giữ cấu hình Supabase + khóa mã hóa.
  3. **Tuấn** đăng nhập, bấm Duyệt; **sau đó Long** bấm "Đăng ngay". Kiểm: app hiện ID bài từng kênh; bấm lại không sinh bài trùng; tắt 1 kênh thì kênh kia vẫn đăng.
  4. **Long/Thùy** rà phần dùng chung: `lib/types/db.ts` (`PublishRecordStatus` thêm `publishing`), `tsconfig.json` và import `.ts` trong `lib/supabase/crypto.ts`, cùng CHECK `publish_records.status` ở 0006.
- Cảnh báo:
  - **ID bài trên giao diện:** N4 mục 7 yêu cầu "hiện ID bài từng kênh", nhưng rules (mục Giao diện) cấm hiện mã kỹ thuật/ID bài. Code đang hiện "ID bài viết: …" theo N4 — xin xác nhận đây là ngoại lệ (xem Q-AG-4).
  - **Trạng thái `unknown`:** bài ở trạng thái này bị khóa, không có nút thử lại; người dùng phải **đối soát thủ công** trên nền tảng rồi mới xử lý. Script/route không tự mở khóa.
  - Ảnh IG phải đúng JPEG và tỷ lệ theo quy cách; ảnh WebP/PNG từ kho sẽ bị chặn trước khi gọi IG cho tới khi C09 xuất JPEG.
- Lệch so với `GIAO_VIEC_NGAN.md`:
  - Thêm trạng thái `publishing` cho `publish_records` + RPC `claim_publish` + trigger khóa sửa để giữ lượt đăng nguyên tử và chống sửa nội dung giữa lúc đăng; giấy giao việc chỉ nói "mỗi lần đăng một PublishRecord với idempotency_key".
  - Thêm `allowImportingTsExtensions` và đổi import trong `lib/supabase/crypto.ts` sang `../env.ts` để script chạy bằng Node đọc chung được hàm mã hóa (không nhân bản code crypto).
  - `readReview` đọc thêm `publish_records` để màn Duyệt giữ kết quả đăng sau khi tải lại trang.
  - Không thêm biến môi trường vào `.env.example` cho 4 biến riêng của script; chúng chỉ sống trong phiên chạy của người nhập token.
- Câu hỏi cho luồng Lập trình:
  - Q-AG-4: N4 mục 7 yêu cầu hiện ID bài từng kênh trên màn Duyệt, trái rules cấm hiện ID bài. Chọn (a) cho phép ngoại lệ này, hay (b) chỉ hiện "Đã đăng" kèm liên kết mở bài, không hiện ID?
  - Q-AG-5: Việc thêm `publishing` vào `publish_records.status` và `PublishRecordStatus` (file dùng chung) chưa có trong giấy giao việc. Xác nhận giữ, hay cần cách khóa khác không đổi schema chung?
- Cập nhật test thực tế (01/12/2026):
  - DB đã chạy xong tới migration `0006_publish_claim.sql`.
  - **Lỗi đăng bài Facebook (Task N4 - C15):** Luồng gọi Graph API (`POST /{page_id}/photos` trong `lib/publish/facebook.ts`) đã tới server Meta nhưng nhận HTTP 403: `(#200) The permission(s) publish_actions are not available. It has been deprecated.`
  - **Đã xác minh:** Page Access Token kiểm tra trên Meta Access Token Debugger hợp lệ, loại `PAGE`, không hết hạn, có đủ quyền `pages_manage_posts`, `pages_read_engagement`.
  - **Hướng xử lý tiếp theo:**
    1. Kiểm tra dữ liệu bảng `channel_connections` (Supabase): đối chiếu `page_id` / `external_id` có đang lưu đúng ID của Page (`843275...`) hay nhầm sang User ID (`228490...`), và bản ghi đang chọn có phải bản ghi vừa nạp token mới nhất không.
    2. Kiểm tra khâu đọc & giải mã (`lib/publish/publish.ts`): đảm bảo lấy đúng `pageId` của Page và giải mã đúng token từ DB (trùng `ENCRYPTION_KEY` giữa local và DB).
    3. Dọn dẹp trước khi merge: sau khi test đăng thành công, xóa log debug tạm thời trong `lib/publish/facebook.ts` để không in phản hồi thô ra server log.
- Giờ push cuối cùng lên GitHub: (chưa push, người làm điền khi đẩy)

## C15 — Dọn cổng G0.5 trước PR — 02/12/2026 19:03 (giờ VN)
- Người giao: Long · Nhánh: `feat/c15-g05-hide-post-id` (tách từ `origin/feat/c15-publish`) · PR: chưa mở
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 1.7
- Trạng thái: Xong phần code, chờ người kiểm và gộp PR C13 rồi C15
- File đã thêm/sửa/xóa: sửa `app/(app)/[workspace]/duyet/_components/ApprovalView.tsx` để kết quả theo kênh chỉ hiện "Đã đăng", không hiện ID bài; sửa `lib/publish/facebook.ts` để không ghi phản hồi lỗi thô của Meta vào server log. ID vẫn lưu ở `publish_records.platform_post_id`; không sửa logic duyệt, Membership, chống trùng hay đăng.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): không.
- Kết quả `npm run check` và `npm run build`: xanh; typecheck và lint đạt, 32 file / 426 test qua; Turbopack build thành công, 12/12 trang.
- Cách tự kiểm theo cột "Xong khi": C05 đã gộp `main`; báo cáo E2E trước đó ghi Tuấn duyệt 200, Mai bị từ chối 403, sửa caption về Chờ duyệt; người giao xác nhận `0005_approval_core.sql` và `0006_publish_claim.sql` đã chạy trên Supabase, đồng thời xác nhận Facebook và Instagram đã đăng thật thành công. Lượt sửa này kiểm bằng test mock và build, không gọi Meta thật hoặc tự đăng lại. Cần kiểm lại trên bản đã gộp và triển khai: giao diện không hiện ID bài, vẫn hiện kết quả từng kênh; lần đăng lại không tạo bài trùng.
- Lệch so với giấy 1.7: giấy yêu cầu hiện ID bài, nhưng rules D21 cấm hiện mã kỹ thuật. Người giao xác nhận phương án Q-AG-4: ẩn ID trên giao diện, giữ trong DB. Không sửa giấy giao việc.
- Câu hỏi cho luồng Lập trình: Q-AG-5 vẫn cần Long/Thùy rà và ghi nhận thay đổi hợp đồng `publish_records.status` có `publishing` (đã nằm trong nhánh C15 trước lượt sửa này). Chưa xác minh `.env.local` trên máy dùng nhập token đã xóa giá trị token.
- Giờ push cuối cùng lên GitHub: chưa push; người giao yêu cầu cung cấp lệnh để tự push sau khi hoàn tất.

## MT-P3 phần 1 — Upload ảnh vào kho riêng — 03/12/2026 01:12 (giờ VN)
- Người giao: Ngân · Nhánh: `feat/mt-p3-signed-upload` từ `origin/main` `6ea3e30` · PR: chưa mở.
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 1.9 (bản đính kèm).
- Trạng thái: Xong phần code upload; chờ Long kiểm thực tế trên Vercel bằng ảnh đã soát D04.
- File đã thêm/sửa/xóa: thêm `lib/media/upload.ts`, `lib/media/upload.test.ts`, `app/(app)/[workspace]/kho-media/page.tsx`, `_components/ImageUpload.tsx`, `upload/route.ts`, `complete/route.ts`, báo cáo này.
- Thay đổi hợp đồng: có — thêm POST `/{workspace}/kho-media/upload` (cấp URL ký, fileName/mime/size/quyền ảnh) và POST `/{workspace}/kho-media/complete` (xác nhận assetId/mime/người trong ảnh/quyền ảnh). Không thay schema DB, `lib/types`, env, RLS hay thêm thư viện.
- `npm run check`: xanh (typecheck, lint, 37 file/499 test); `npm run build`: xanh (13/13 trang).
- Cách tự kiểm "Xong khi": đăng nhập thành viên thương hiệu → vào Kho ảnh → chọn JPEG/PNG/WebP ≤ 20 MB, xác nhận quyền → browser PUT bytes thẳng lên URL ký bucket riêng tư → server download, kiểm MIME thật, giải mã bằng sharp, lưu asset `kind=original` với width/height/size/rights/people; ảnh xuất hiện trong lưới bằng URL xem ký tạm. Không nhận video, chặn upload khi không thuộc workspace, xác nhận lại không tạo trùng. Test mock bao gồm trường hợp PNG đội lốt JPEG, không Membership, size sai, ảnh hợp lệ. **Chưa thử Vercel/Supabase Storage thật**; không đưa ảnh thật hay ảnh học sinh vào repo.
- Lệch so với giấy: giới hạn ảnh gốc 20 MB để giảm rủi ro tải xuống/xử lý server; không gửi bytes qua Server Action. Chưa làm bước AI, giảm dung lượng, cắt ảnh hoặc ba thanh tiến độ (các phần sau của MT-P3).
- Câu hỏi cho luồng Lập trình: Long kiểm upload thật trên Vercel; Thùy/Long rà hợp đồng route khi gắn ảnh vào Tạo nội dung. Nếu bucket Storage có giới hạn thấp hơn 20 MB, áp dụng mức thấp hơn và báo lại.
- Giờ push cuối cùng lên GitHub: chưa push.

## MT-P3 phần 1 — Đối chiếu và đẩy upload trên main mới — 03/12/2026 15:44 (giờ VN)
- Người giao: Long · Nhánh: `feat/mt-p3-upload-main` từ `origin/main` `f53c168` · PR: chưa mở (máy không có GitHub CLI).
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 2.1 (bản Long gửi ngoài repo).
- Trạng thái: Xong phần code upload và kiểm tra local; chưa nghiệm thu upload thật trên Vercel/Storage.
- File đã thêm/sửa/xóa: mang phần upload đã làm ở `feat/mt-p3-signed-upload` lên `main` mới: `lib/media/upload.ts`, `upload.test.ts`, `app/(app)/[workspace]/kho-media/page.tsx`, `_components/ImageUpload.tsx`, `upload/route.ts`, `complete/route.ts`; thêm mục báo cáo này. Không chạm worktree upload cũ đang có báo cáo chưa commit của người khác.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): có 2 route POST upload/complete cho kho ảnh theo mục báo cáo MT-P3 phần 1 ở trên; không đổi schema/env/kiểu chung.
- Kết quả `npm run check` và `npm run build`: xanh trên `origin/main` `f53c168`; typecheck/lint đạt, 53 file / 645 test qua, Turbopack build 13/13 trang.
- Cách tự kiểm theo cột "Xong khi": kiểm mock quyền thành viên, giới hạn ảnh, bytes/MIME thật, ảnh gốc không bị ghi đè. Chưa chạy ảnh thật trên Vercel hoặc DB; Long cần thử JPEG/PNG/WebP đã soát khi PR được gộp. Chưa làm AI, nén, crop 4:5 hoặc tiến độ 3 bước.
- Lệch so với giấy 2.1: nhánh upload cũ chưa đẩy và xuất phát từ main cũ; tách nhánh mới từ main đã gộp C13 gửi duyệt thật, giữ nguyên các thay đổi khác. Chưa mở được PR tự động vì thiếu `gh`.
- Câu hỏi cho luồng Lập trình: Q-AG-25: rules còn yêu cầu nút cao ≥52px, giấy 2.1 đổi quy ước khoảng 37px; lượt upload giữ mức tối thiểu 52px theo rules, chờ Long đồng bộ quy tắc trước khi đổi token giao diện.
- Giờ push cuối cùng lên GitHub: 03/12/2026 15:44 (giờ VN), nhánh `feat/mt-p3-upload-main`; không push `main`.

## MT-P3 phần 2 — Cắt ảnh 4:5 theo vùng cần giữ — 03/12/2026 16:32 (giờ VN)
- Người giao: Long · Nhánh: `feat/mt-p3-crop-4x5` từ `origin/main` `35e576c` · PR: chưa mở.
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 2.1 (bản Long gửi ngoài repo).
- Trạng thái: Xong hàm crop và test JSON/vùng giả; chưa nối vào màn upload, AI hay DB, chưa thử Vercel.
- File đã thêm/sửa/xóa: `lib/image/crop4x5.ts`, `lib/image/crop4x5.test.ts`, thêm mục báo cáo này. Không sửa `lib/types/image.ts` của Thùy/Ngân.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): không; hàm mới `cropImage4x5(image, regions)` nhận `ImageRegion[]` đã chốt D51, trả JPEG 1080×1350 và cờ `padded`.
- Kết quả `npm run check` và `npm run build`: xanh; typecheck/lint đạt, 54 file / 650 test qua, Turbopack build 13/13 trang. Lượt test đầu có 1 assertion màu sai ở ảnh mẫu, đã sửa và chạy lại toàn bộ xanh.
- Cách tự kiểm theo cột "Xong khi": test ảnh JPEG/PNG giả không người: rỗng thì cắt giữa; vùng `must_keep` sát mép được giữ; nhiều vùng cách xa không vừa thì `contain` thêm viền trắng, không cắt vùng; vùng đúng biên được giữ; vùng sai bị chặn. Đọc ảnh xoay theo EXIF trước khi quy đổi tọa độ chuẩn hóa. Đầu ra JPEG sRGB đúng 4:5, rộng 1080 px (trong 320–1440), ≤8 MB; nếu không thể nén đạt thì báo lỗi thay vì trả ảnh sai. Ảnh gốc không bị thay đổi. Chưa kiểm Gemini thật hoặc ảnh trên Vercel.
- Lệch so với giấy 2.1: giữ bước xử lý thuần, không tự nối vào pipeline của Thùy hoặc màn tạo bài của Long; chưa làm tiến độ 3 bước.
- Câu hỏi cho luồng Lập trình: không; cần Long kiểm nối xử lý ảnh và Vercel ở lượt tiếp theo.
- Giờ push cuối cùng lên GitHub: 03/12/2026 16:32 (giờ VN), nhánh `feat/mt-p3-crop-4x5`; không push `main`.

## MT-P3 phần 3 — Nối kiểm ảnh và lưu bản 4:5 — 03/12/2026 16:51 (giờ VN)
- Người giao: Long · Nhánh: `feat/mt-p3-process-image` từ `feat/mt-p3-crop-4x5` · PR: chưa mở; nhánh crop phải gộp trước hoặc chọn làm base.
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 2.1 (bản Long gửi ngoài repo).
- Trạng thái: Làm một phần — code/test local đạt; chưa thử Vercel/ảnh thật, chưa nối cờ ảnh vào bước kiểm của bài viết.
- File đã thêm/sửa/xóa: `lib/image/process.ts`, `process.test.ts`, route `app/(app)/[workspace]/kho-media/process/route.ts`, cập nhật `kho-media/page.tsx`, `_components/ImageUpload.tsx`, thêm báo cáo.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): có POST `/{workspace}/kho-media/process` nhận `assetId`, trả tiến độ NDJSON rồi kết quả (cờ, cảnh báo, model, số lượt gọi). Không đổi schema, env, types chung, pipeline Thùy hoặc màn tạo bài Long.
- Kết quả `npm run check` và `npm run build`: xanh; typecheck/lint đạt, 55 file / 654 test qua, Turbopack build 13/13 trang.
- Cách tự kiểm theo cột "Xong khi": upload bản gốc như cũ → server kiểm membership và đọc bytes trong bucket riêng → ảnh không có người được xoay/giảm trước khi gọi `analyzeImage`, dùng regions crop 4:5; ảnh có người bỏ qua Gemini khi chưa xác nhận key trả phí; lỗi AI vẫn crop giữa nhưng hiển thị “chưa kiểm được nội dung ảnh”, không tự coi đạt. Bản JPEG 1080×1350 ≤8 MB được lưu `kind=edited`, `original_asset_id` trỏ ảnh gốc; giao diện liệt kê cả hai và nhận ba mốc tiến độ kiểm/giảm/crop. Test mock không gọi Gemini thật; số lượt Gemini thực tế **0**, chi phí thực tế **0** trong lượt test; một ảnh thật có thể gọi 1–2 lượt tùy fallback, chi phí cần đối chiếu bảng giá/model và log khi nghiệm thu. Chưa kiểm trên Vercel bằng ảnh đã soát.
- Lệch so với giấy 2.1: chưa truyền cờ ảnh sang `imageFlags` ở bước kiểm bài vì thuộc pipeline Thùy; hiện chỉ hiển thị ở Kho ảnh. Không gửi ảnh có người lên Gemini cho đến khi Long xác nhận key trả phí Vercel; bản crop lúc chưa kiểm **không được tự dùng để đăng**.
- Câu hỏi cho luồng Lập trình: Q-AG-27: Long/Thùy chốt điểm nối cờ ảnh vào bước kiểm của bài và xác nhận key trả phí trên Vercel trước khi dùng ảnh học sinh; Long kiểm Vercel bằng ảnh không người đã soát. Không tự sửa thư mục Thùy.
- Giờ push cuối cùng lên GitHub: 03/12/2026 16:51 (giờ VN), nhánh `feat/mt-p3-process-image`; không push `main`.

## MT-P3 — Đối chiếu ảnh thử local trong DB — 03/12/2026 17:14 (giờ VN)
- Người giao: Long · Nhánh: `feat/mt-p3-process-image` · PR: chưa mở.
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 2.1 (bản Long gửi ngoài repo).
- Trạng thái: Làm một phần — local đã lưu ảnh gốc và ảnh 4:5; Vercel và Gemini chưa xác minh.
- File đã thêm/sửa/xóa: chỉ thêm mục vào `docs/lap-trinh/BAO_CAO_NGAN.md`.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): không.
- Kết quả `npm run check` và `npm run build`: không chạy lại (chỉ xem ảnh và SELECT); code trước đó đạt 654/654 test, build 13/13 trang.
- Cách tự kiểm theo cột "Xong khi": ảnh chụp Long gửi cho thấy Kho ảnh có JPEG “Ảnh gốc” và “Bản 4:5”. SELECT read-only trên DB chính thức `kyjiehjmhreykfkgdein` cho thấy ảnh gốc mới 736×414, 18.977 bytes, tạo 17:13:10 VN; ảnh đã xử lý `kind=edited`, JPEG 1080×1350, 70.850 bytes (<8 MB), tạo 17:13:25 VN, `original_asset_id` trỏ đúng ảnh gốc còn tồn tại. Không upload lại và không gọi Gemini trong lượt đối chiếu. Chưa có ảnh ba mốc tiến độ/cờ cảnh báo, log số lần gọi Gemini, hoặc test trên Vercel.
- Lệch so với giấy 2.1: chưa đủ “Xong khi” Vercel và chi phí AI; ảnh test local chưa chứng minh Gemini có chạy/đã trả cờ.
- Câu hỏi cho luồng Lập trình: Q-AG-28: Long cung cấp ảnh chụp ba trạng thái tiến độ và cảnh báo sau xử lý (nếu có), xác nhận ảnh thử không có người và key Gemini phù hợp; sau đó kiểm Vercel bằng ảnh đã soát.
- Giờ push cuối cùng lên GitHub: 03/12/2026 17:14 (giờ VN), nhánh `feat/mt-p3-process-image`; không push `main`.

## MT-P3 — Xác minh ba bước và cờ ảnh local — 03/12/2026 17:18 (giờ VN)
- Người giao: Long · Nhánh: `feat/mt-p3-process-image` · PR: chưa mở.
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 2.1 (bản Long gửi ngoài repo).
- Trạng thái: Xong kiểm giao diện local cho ảnh thử; chưa thử Vercel/chốt chi phí Gemini.
- File đã thêm/sửa/xóa: chỉ thêm mục vào `docs/lap-trinh/BAO_CAO_NGAN.md`.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): không.
- Kết quả `npm run check` và `npm run build`: không chạy lại; code trước đó đạt 654/654 test, build 13/13 trang.
- Cách tự kiểm theo cột "Xong khi": ảnh chụp người giao gửi hiển thị thông báo thành công; ba ô “Kiểm nội dung”, “Giảm dung lượng”, “Cắt tỷ lệ 4:5” đều ✓; cờ “Ảnh có logo hoặc hình mờ của thương hiệu khác.” được hiển thị. Kết quả này cùng DB 2 ảnh xác nhận luồng local chạy hết ba bước và có đầu ra kiểm ảnh, không phải chỉ thông báo thành công giả. Cờ loại `review` cần người xem quyền sử dụng trước khi dùng ảnh cho bài; ảnh thử chưa được nối vào bài. Không tự suy ra model, số lượt gọi hay chi phí từ ảnh chụp; chưa thử Vercel.
- Lệch so với giấy 2.1: cờ ảnh hiện tại ở Kho ảnh, chưa đi vào `imageFlags` của bài do Thùy giữ.
- Câu hỏi cho luồng Lập trình: Q-AG-28 vẫn cần xác nhận key trả phí Vercel và số lượt gọi/chi phí bằng log an toàn, rồi thử trên Vercel với ảnh đã soát.
- Giờ push cuối cùng lên GitHub: 03/12/2026 17:18 (giờ VN), nhánh `feat/mt-p3-process-image`; không push `main`.

## Q-AG-31 — Migration `assets.image_flags` (phần được mở) — 04/12/2026 (giờ VN)
- Người giao: Long (D58 mục 4, giấy 2.9) · Nhánh: `feat/q-ag-31-assets-image-flags` từ `origin/main` `d027645` · PR: chưa mở/push.
- Trạng thái: Làm một phần — migration đã thêm; chưa chạy DB, chưa đổi type, chờ chốt JSON shape.
- File đã thêm/sửa/xóa: thêm `supabase/migrations/0008_assets_image_flags.sql` (số 0007 đang thuộc nhánh C06 nên tránh trùng); thêm mục báo cáo này. Không sửa `lib/types/db.ts`, `lib/image/process.ts`, `lib/env.ts`, `lib/checks/`, `lib/pipeline/`, `tao-noi-dung/`.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): có — cột `public.assets.image_flags jsonb`, nullable, không DEFAULT, idempotent. Chưa đặt NOT NULL/DEFAULT/JSON shape vì mục "Nối `imageFlags`" trong `BAO_CAO_THUY.md` chỉ ghi "ví dụ cột `image_flags jsonb`" và còn "Cần Ngân và Long xác nhận (1) cột lưu"; D58/giấy 2.9 chỉ chốt tên cột + kiểu.
- Kết quả `npm run check` và `npm run build`: `npm run check` xanh (67 file / 809 test); `npm run build` xanh (13/13 trang). Không gọi Gemini, không deploy Vercel, không chạy SQL trên Supabase.
- Cách tự kiểm theo cột "Xong khi": file SQL chạy lại được (`IF NOT EXISTS`), có transaction; chưa có Postgres local để chạy thử, cần Long chạy `0008` sau `0006` (và sau `0007` nếu nhánh C06 đã gộp) trên SQL Editor.
- Câu hỏi cho luồng Lập trình: Q-AG-31 (chặn phần type/nối): chốt JSON shape của `assets.image_flags` (ví dụ `CheckFlag[]`?) và ý nghĩa NULL; nếu chốt `CheckFlag[]`, Ngân thêm `image_flags: CheckFlag[] | null` vào `lib/types/db.ts` + test. Thùy cần biết để `reviewDraftsAction` đọc theo `workspace_id`.
- Git: worktree `PostPilot-qag31`; chưa commit/push/PR. Worktree chính `PostPilot` đang bẩn (3 file workflow bị xóa, `GIAO_VIEC_NGAN.md` sửa, `.agent/skills/` untracked) nên không checkout/merge `main` tại chỗ; đã tạo worktree mới từ `origin/main` để không đè thay đổi.

## Q-AG-31 — Ghi cờ ảnh, không báo "xong" khi lưu cờ lỗi — 05/12/2026 16:14 (giờ VN)
- Người giao: Long (D58 mục 4, tiếp nối giấy 2.9) · Nhánh: `feat/ngan-212-image-flags` (worktree `PostPilot-ngan212`) từ `origin/main` `ff72ce4` · PR: chưa mở.
- Theo giấy giao việc: mục Q-AG-31 (cột `assets.image_flags`) + yêu cầu bổ sung của Long 05/12 về trạng thái route khi lưu cờ lỗi.
- Trạng thái: **Làm một phần** — code + test local đạt; phiên này không chạy migration và **chưa xác minh** trạng thái 0008 trên DB thật; chưa thử DB/Vercel thật, chưa nối bước Duyệt.
- File đã thêm/sửa/xóa: thêm `lib/image/imageFlags.ts` (chuẩn hóa cờ + ghi cột), `lib/image/imageFlags.test.ts` (6 test), `app/(app)/[workspace]/kho-media/process/route.test.ts` (4 test); sửa `app/(app)/[workspace]/kho-media/process/route.ts` (+16/−2), `app/(app)/[workspace]/kho-media/_components/ImageUpload.tsx` (+10/−1); thêm mục báo cáo này. Không sửa `lib/image/process.ts`, `lib/env.ts`, `lib/types/`, `lib/checks/`, `lib/pipeline/`, `tao-noi-dung/`, `supabase/migrations/`.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): có — route `POST /{workspace}/kho-media/process` phát thêm dòng NDJSON `{status:"warning", reason:"ai_unchecked"|"db_save_failed", result, message}`; `success` chỉ phát khi AI đã kiểm xong (`model` khác null) **và** ghi được `image_flags`. Ảnh crop/gốc không bị xóa ở mọi nhánh. Không đổi schema DB, env, `lib/types`.
- Định dạng cột đang dùng: mảng `CheckFlag` đúng như `analyzeImage` trả (`rule_id` `IMG-*`, `category:"image"`), tối đa 20 cờ; `[]` = đã kiểm, không có vấn đề; NULL = chưa kiểm. Khớp bộ đọc `parseStoredImageFlags` ở nhánh `feat/doc-image-flags-server` (PR #60) của Thùy.
- Kết quả `npm run check` và `npm run build`: `npm run check` xanh (72 file / 858 test); `npm run build` xanh (biên dịch thành công). Không gọi Gemini, không chạy SQL trên Supabase, không deploy Vercel.
- Cách tự kiểm theo cột "Xong khi": (1) AI kiểm xong + ghi cờ được → dòng cuối `success`, ảnh 4:5 hiện trong Kho ảnh; (2) ghi cờ lỗi (cột chưa có/DB lỗi) → **không** có `success`, dòng cuối `warning` `db_save_failed`, lời nhắn "Ảnh đã cắt và lưu, nhưng chưa kiểm được nội dung ảnh…", ảnh vẫn còn; (3) AI bỏ qua/lỗi (`model = null`) → `warning` `ai_unchecked`, không ghi `[]`, không gọi lưu cờ. Test route phủ cả 3 nhánh + nhánh lỗi xử lý ảnh; test hàm phủ cắt 20 cờ, lọc `workspace_id`/`id`/`kind=edited`, mảng rỗng, cột chưa migrate, lỗi kết nối.
- Lệch so với giấy: mục "Nối `imageFlags`" ghi Ngân ghi cột **trong** `processOriginalImage` (`lib/image/process.ts`); lần này ghi ở route ngay sau khi lưu crop (2 bước, không atomic) vì yêu cầu không sửa `process.ts`. Nếu chuyển vào `process.ts` thì thêm `image_flags: analysis ? toStoredImageFlags(analysis.flags) : null` vào object `insert` (dòng 74–80) và bỏ lời gọi ở route.
- Phần còn chặn (chưa xong): Q-AG-31 chưa được chốt chính thức trong `GIC_01` (mới là đề xuất của Thùy + code PR #60); `lib/types/db.ts` chưa thêm `image_flags`; trạng thái migration 0008 trên DB thật **chưa xác minh** (phiên này không chạy SQL, không truy vấn DB) — nếu DB chưa có cột thì nhánh (2) `db_save_failed` là trạng thái thực tế cho tới khi cột được thêm; Thùy cần gộp phần đọc cờ và sửa `reviewDraftsAction`; Vercel chưa kiểm bằng ảnh thật; C20 (ghép nối, chạy demo A1–A3) chưa đạt.
- Câu hỏi cho luồng Lập trình: Q-AG-31 (còn mở): chốt JSON shape + ý nghĩa NULL trong `GIC_01`, và chốt ghi cờ trong `processOriginalImage` (atomic) hay ở route như hiện tại.
- Giờ push cuối cùng lên GitHub: chưa push (theo yêu cầu không commit/push); worktree `PostPilot-ngan212`, nhánh `feat/ngan-212-image-flags`.
