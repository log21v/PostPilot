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

## G0.5 — Đối chiếu cổng duyệt và đăng bài trên mã mới nhất — 02/12/2026 23:42 (giờ VN)
- Người giao: Ngân · Nhánh kiểm: `origin/main` tại `6ea3e30` (worktree tạm, detached); nhánh chứa báo cáo: `feat/c04-schema-db-media` · PR: không mở (chỉ xác minh).
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 1.9 (bản Ngân gửi kèm ngày 02/12; bản trong repo hiện vẫn là 1.7).
- Trạng thái: Làm một phần — xác minh mã nguồn, test và build; chờ người kiểm xác nhận G0.5 trên Vercel.
- File đã thêm/sửa/xóa: chỉ thêm mục này vào `docs/lap-trinh/BAO_CAO_NGAN.md`; không sửa mã sản phẩm. Bản làm việc hiện có thay đổi chưa commit của người khác, không ghi đè hoặc pull vào nhánh C04.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): không.
- Kết quả `npm run check` và `npm run build` trên `origin/main` (`6ea3e30`): xanh; typecheck/lint đạt, 36 file / 495 test qua; Next 16.4.6 build thành công, 12/12 trang.
- Cách tự kiểm theo cột "Xong khi": PR C13/C15 đã nằm trên `origin/main`; mã C15 có kiểm Membership vai trò reviewer/admin, trạng thái duyệt và hash trước khi gọi Meta; RPC claim và kết quả theo từng kênh chống gửi lại; mã kiểm ảnh IG từ bytes và tạo signed URL mới 2 giờ. Bản sửa C15 `04c83b0` đã bỏ log phản hồi Meta thô và ẩn ID bài trên giao diện (ID vẫn lưu DB). Báo cáo Ngân trên `origin/main` ghi Long xác nhận từng đăng thật thành công FB + IG; lượt kiểm này chỉ xác minh test mock, **không gọi Meta thật**.
- Chưa xác minh trực tiếp: bản Vercel hiện dùng commit nào; chuỗi đăng nhập → duyệt → đăng trên deployment hiện hành; bấm đăng lại không tạo bài trùng; tắt một kênh thì kênh kia vẫn đăng; log server không lộ phản hồi thô. Đề nghị Long/người có quyền kiểm và xác nhận trước khi đánh dấu G0.5 đạt.
- Lệch so với giấy 1.9: không làm lại PR C13/C15 vì đã gộp vào `origin/main`; ID bài không hiện trên màn hình theo quy tắc D21 và xác nhận Q-AG-4, vẫn lưu trong DB. Không đăng nhập Facebook/Instagram hay gọi Meta thật bằng agent.
- Câu hỏi cho luồng Lập trình: không; cần Long xác nhận kết quả kiểm deployment G0.5 và quyết định nếu cần sửa phát sinh.
- Giờ push cuối cùng lên GitHub: chưa push (chỉ có báo cáo cục bộ; chờ người giao xác nhận).

## C06 — Rà hợp đồng dữ liệu trước khi seed và nối Cài đặt — 02/12/2026 23:47 (giờ VN)
- Người giao: Ngân · Nhánh chuẩn bị: `feat/c06-settings-seed` (từ `origin/main` tại `6ea3e30`, worktree riêng) · PR: chưa mở.
- Theo `GIAO_VIEC_NGAN.md` phiên bản: 1.9 (bản Ngân gửi kèm; bản trong repo vẫn 1.7).
- Trạng thái: Kẹt trước khi code — cần người giao chốt hợp đồng dữ liệu và nguồn brief.
- File đã thêm/sửa/xóa: chỉ thêm mục báo cáo này; chưa sửa code, DB hoặc seed.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): chưa có; C06 đầy đủ có thể cần đổi schema.
- Kết quả `npm run check` và `npm run build`: chưa chạy lại riêng cho C06 vì chưa có thay đổi; trên `origin/main` ở mục G0.5 trước đó đều xanh (495 test, 12/12 trang).
- Cách tự kiểm theo cột "Xong khi": đối chiếu `GIC_04` C06, `GIC_01` D23, `GIC_02` §4, B05 v0.2 và migrations. `knowledge_documents` chỉ có `engagement_score`, chưa có cột lưu riêng reach/like/bình luận/lưu/chia sẻ theo D23; `GIC_10` chứa brief/bài mẫu tham chiếu trong B05 không có trong repo. UI `cai-dat/` hiện là bản mẫu chưa lưu DB. Chưa thể khẳng định tiêu chí C06 đạt.
- Lệch so với giấy 1.9: chưa bắt đầu seed/UI vì giao thức §5 yêu cầu dừng khi cần đổi schema ngoài giao việc hoặc thiếu căn cứ dữ liệu.
- Câu hỏi cho luồng Lập trình: Q-AG-18: C06 có cần migration lưu riêng 5 chỉ số tương tác theo D23 (và cập nhật `lib/types/db.ts` sau khi báo Long/Thùy), hay tạm chỉ lưu `engagement_score` tổng trong schema hiện tại? Q-AG-19: xin bản `GIC_10` đã ẩn danh/brief được duyệt để seed, hoặc xác nhận chỉ dùng dữ liệu đã có trong `GIC_02` và B05, không tự bịa phần thiếu. Q-AG-20: khung giờ đăng của C06 chưa có cột trong `workspaces`/`brand_profiles`; cần chốt có migration lưu giờ hay giới hạn C06 đợt này ở seed nhóm khách và kho tri thức?
- Giờ push cuối cùng lên GitHub: chưa push.

## C06 — Cập nhật sau khi người giao giải quyết Q-AG-18–20 — 03/12/2026 00:30 (giờ VN)
- Người giao: Ngân · Nhánh triển khai riêng: `feat/c06-settings-seed` (worktree `C:\Users\ASUS\AppData\Local\Temp\opencode\postpilot-g05-verify`, nền `origin/main` `6ea3e30`) · PR: chưa mở.
- Theo giấy giao việc phiên bản: 1.9 (file đính kèm).
- Trạng thái: Làm một phần — code C06 và kiểm tự động xong, chờ SQL/seed/E2E trên DB chung.
- File đã thêm/sửa/xóa: chi tiết ở mục C06 cuối `BAO_CAO_NGAN.md` trong nhánh triển khai; trên nhánh C04 hiện tại chỉ thêm mục báo cáo này, không pull đè thay đổi có sẵn.
- Thay đổi hợp đồng: có — migration 0007 thêm 5 chỉ số tương tác, sentiment và giờ đăng, cập nhật `lib/types/db.ts`; người giao xác nhận Long duyệt và Thùy được báo.
- `npm run check` xanh (501 test); `npm run build` xanh (12/12 trang), chạy trên nhánh triển khai.
- Cách tự kiểm "Xong khi": cần Long chạy migration 0007 và seed C06 trên Supabase chung rồi kiểm màn Cài đặt trên Vercel; chưa có xác nhận thực tế. Màn Tạo nội dung vẫn đọc `DEMO_KNOWLEDGE` hard-code, cần Long/Thùy nối DB; agent không sửa thư mục của người khác.
- Lệch so với giấy: bổ sung sentiment theo xác nhận mới, chưa đánh dấu đạt C06 trên triển khai.
- Câu hỏi cho luồng Lập trình: ai chạy SQL/seed và xác nhận phần tích hợp màn Tạo nội dung?
- Giờ push cuối cùng lên GitHub: chưa push.

## C06 — Đã chạy seed trên Supabase chung — 03/12/2026 01:01 (giờ VN)
- Người giao: Ngân · Nhánh triển khai: `feat/c06-settings-seed` · PR: chưa mở.
- Theo giấy giao việc phiên bản: 1.9 (bản đính kèm).
- Trạng thái: Xong phần migration/seed, chờ người kiểm UI Vercel và PR.
- File đã thêm/sửa/xóa: mục báo cáo này; nhánh triển khai có code tại commit `dfc254b`.
- Thay đổi hợp đồng: không thêm ngoài migration 0007 đã báo.
- `npm run check`/`npm run build`: xanh trên nhánh triển khai (501 test; 12/12 trang).
- Cách tự kiểm "Xong khi": người giao xác nhận 0007 chạy thành công; seed chạy 2 lần thành công, đọc DB thấy Ecomdy S1–S5, 3 tài liệu/3 chunk và 2 bài mẫu điểm 1/42; NST 4 tài liệu/4 chunk và 2 bài mẫu điểm 6/32; giờ đăng đúng theo GIC_02. Không xác minh UI Vercel; Tạo nội dung vẫn dùng kho mẫu hard-code của Long/Thùy.
- Lệch so với giấy: chưa đánh dấu C06 đạt đầu cuối khi chưa kiểm màn và tích hợp.
- Câu hỏi cho luồng Lập trình: Long/Thùy nhận bàn giao nối DB vào luồng Tạo nội dung và kiểm UI Vercel.
- Giờ push cuối cùng lên GitHub: chưa push.

## MT-P3 phần 1 — Upload ảnh qua link ký — 03/12/2026 01:12 (giờ VN)
- Người giao: Ngân · Nhánh triển khai: `feat/mt-p3-signed-upload` (worktree `C:\Users\ASUS\AppData\Local\Temp\opencode\postpilot-mtp3-upload`) · PR: chưa mở.
- Theo giấy giao việc phiên bản: 1.9 (bản đính kèm).
- Trạng thái: Xong code, chờ kiểm upload trên Vercel/Supabase thật.
- File đã thêm/sửa/xóa: chi tiết ở mục cuối `BAO_CAO_NGAN.md` của nhánh triển khai; nhánh C04 hiện tại chỉ thêm báo cáo, không ghi đè thay đổi chưa commit.
- Thay đổi hợp đồng: có, thêm hai route POST cấp URL ký và xác nhận lưu ảnh trong `kho-media/`; không đổi schema DB/kiểu dùng chung.
- `npm run check` xanh (499 test), `npm run build` xanh (13/13 trang) trên nhánh triển khai.
- Cách tự kiểm "Xong khi": UI chọn ảnh → signed upload trực tiếp vào Storage → server kiểm bytes thật bằng sharp và lưu asset gốc. Unit test kiểm giả MIME, quyền, giới hạn size, xác nhận lặp. Chưa thử trên Vercel, chưa làm AI/nén/cắt (mục sau).
- Lệch so với giấy: thêm giới hạn ảnh gốc 20 MB để an toàn tải xuống server.
- Câu hỏi cho luồng Lập trình: Long kiểm Storage thật bằng ảnh đã soát D04 trước khi kết luận đạt.
- Giờ push cuối cùng lên GitHub: chưa push.

## MT-P3 phần 2 — Chờ hợp đồng AI đọc ảnh — 03/12/2026 01:40 (giờ VN)
- Người giao: Ngân · Nhánh: `feat/mt-p3-signed-upload` · PR: chưa mở.
- Theo giấy giao việc phiên bản: 1.9 (bản đính kèm).
- Trạng thái: Kẹt trước khi code tích hợp AI/cắt vùng.
- File đã thêm/sửa/xóa: chỉ thêm báo cáo; không sửa mã ảnh.
- Thay đổi hợp đồng: chưa có; cần Thùy chốt schema JSON vùng cần giữ và hàm AI đọc ảnh.
- `npm run check`/`npm run build`: phần upload trước đó xanh (499 test, 13/13 trang); chưa có code mới.
- Cách tự kiểm "Xong khi": `origin/main` và nhánh MT-P2 chưa có hàm AI đọc ảnh, chưa thể trả `imageFlags` hoặc vùng để `sharp` cắt 4:5; chưa gọi Gemini.
- Lệch so với giấy: dừng theo yêu cầu thống nhất schema trước khi code; chưa tính mục 4 xong.
- Câu hỏi cho luồng Lập trình: Q-AG-21: xin Thùy/Long chốt chữ ký hàm AI đọc ảnh, schema vùng (tọa độ px hay chuẩn hóa; một/nhiều vùng), kiểu cờ ảnh và fallback model; Long xác nhận key trả phí Vercel trước khi dùng ảnh có học sinh.
- Giờ push cuối cùng lên GitHub: chưa push.

## Đối chiếu dữ liệu đăng thật và seed nhóm khách (mục 1) — 03/12/2026 10:32 (giờ VN)
- Người giao: Ngân · Nhánh chứa báo cáo: `feat/c04-schema-db-media` (HEAD `1cac4b3`); đối chiếu thêm `origin/main` (`e26a07a`) · PR: không mở (chỉ xác minh).
- Theo giấy giao việc phiên bản: 1.9 (bản đính kèm).
- Trạng thái: Làm một phần — xong mục 1, chưa làm mục 2.
- File đã thêm/sửa/xóa: chỉ thêm mục này vào `docs/lap-trinh/BAO_CAO_NGAN.md`; không sửa mã, migration hay DB.
- Thay đổi "hợp đồng" (`lib/types`, schema DB, biến môi trường, route API): không.
- Dữ liệu người giao cung cấp (kết quả SQL trên Supabase chung):
  - `publish_records` GROUP BY channel, status: facebook/failed = 1, facebook/success = 1; không có dòng instagram.
  - `audience_segments` JOIN `workspaces` lọc S1–S5: workspace `ecomdy-demo` có đủ S1, S2, S3, S4, S5, mỗi mã 1 dòng.
- Đối chiếu mã (chỉ đọc):
  - Checkout này (`1cac4b3`) chỉ có `lib/publish/README.md`; `app/api/cron/publish/route.ts` là khung tạm, trả `published: 0`.
  - `origin/main` (`e26a07a`) cũng giữ cron khung tạm, nhưng có luồng đăng thật qua route thủ công `app/(app)/[workspace]/duyet/[itemId]/publish/route.ts` → `lib/publish/publish.ts` + `lib/publish/instagram.ts` (Graph API hai bước media → media_publish). Vì vậy "cron trả 0" không mâu thuẫn với việc có bản ghi đăng thật: đường đăng thật không đi qua cron.
  - Không chứng minh được bản ghi IG do commit nào tạo: checkout hiện tại thiếu mã C15; `origin/main` có mã nhưng lượt kiểm này không gọi Meta thật và không đọc được log/deployment Vercel. Giả thuyết nguồn khác (deployment/branch khác) chưa có bằng chứng.
  - `publish_records.variant_id` là FK `REFERENCES variants(id) ON DELETE CASCADE` (`supabase/migrations/0001_core_schema.sql` dòng 233). Xóa variant sẽ xóa luôn bản ghi đăng, nên 2 dòng còn lại không đại diện toàn bộ lịch sử đăng.
  - Không thấy bảng theo dõi migration của Supabase trong kết quả SQL. `origin/main` chỉ có migration `0001`–`0006` (không có `0007`); checkout này chỉ có `0001`–`0004`. Danh sách file không chứng minh migration đã chạy, nhưng S1–S5 trong DB đã được xác nhận trực tiếp.
- Kết quả `npm run check` và `npm run build`: `npm run check` xanh (typecheck, lint đạt; 19 file / 224 test qua, 2 expected fail). Không chạy `npm run build` vì chỉ sửa tài liệu.
- Cách tự kiểm theo cột "Xong khi": đã đối chiếu số liệu người giao cung cấp với mã nguồn ở hai nhánh; xác nhận S1–S5 có trong DB và đường đăng thật nằm ở route thủ công, không phải cron. Chưa xác minh deployment Vercel và chưa gọi Meta thật.
- Lệch so với giấy: không; giới hạn đúng mục 1, không sửa app/DB.
- Câu hỏi cho luồng Lập trình: Q-AG-22: deployment Vercel đang chạy commit nào, và hai bản ghi `publish_records` (FB success/failed) được tạo từ deployment đó hay từ nguồn ngoài? Q-AG-23: có cần chặn xóa variant khi đã có `publish_records`, hay chấp nhận `ON DELETE CASCADE` làm mất lịch sử đăng? (cần chốt trước khi sửa schema)
- Giờ push cuối cùng lên GitHub: 03/12/2026 10:33 (giờ VN)
