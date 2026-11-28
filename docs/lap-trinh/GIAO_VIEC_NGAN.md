# Giấy giao việc — Ngân

**Phiên bản:** 1.3 — 28/11/2026 · **Người soạn:** luồng Lập trình (Claude) · **Người giao:** Long · **Trạng thái:** Quản lý duyệt 28/11
**Bạn giữ thư mục:** `supabase/migrations/`, `lib/supabase/`, `lib/auth/`, `lib/media/`, `lib/image/`, `lib/approval/`, `lib/publish/`, `lib/scheduler/`, `app/api/cron/`, màn `duyet/`, `lich/`, `kho-media/`, `cai-dat/`
**Không được đụng:** `lib/pipeline/`, `lib/knowledge/`, `lib/checks/`, `lib/sources/`, `lib/metrics/`, `lib/export/`, màn `tao-noi-dung/`, `so-lieu/` (của Thùy). Dùng chung `lib/types/`, `components/ui/`, `lib/env.ts`: sửa phải báo Thùy trước.
Luật gốc: `.agent/rules/postpilot.md` · Bảng việc: `docs/GIC_04_TIEN_DO.md` · Test: `docs/qa-qc/GIC_07_TEST_CASES.md` (bộ G0.5 ở dòng 14)

**Đổi gì (1.2 → 1.3):** Long dựng trước khung repo và giao diện khung (`GIAO_VIEC_LONG.md`: lần đẩy 1 sáng 29/11, lần đẩy 2 hết ngày 29/11, PR G3 gộp trước sáng 30/11). **Không tạo `page.tsx` trong các thư mục màn hình cho tới khi Long báo "đã đẩy lần 2"**; sau đó nối dữ liệu vào chính file của Long. Component dùng chung tạm do Long tự viết; không ai thêm thư viện component (Q-08 shadcn/ui còn mở).

## Cách làm việc (đọc một lần)

1. Làm trên máy của bạn, trong bản clone repo PostPilot trên GitHub (Long mời bạn vào repo riêng tư). Mỗi việc một nhánh `feat/[id]-[ten-ngan]`, mở Pull Request, không đẩy thẳng `main`.
2. Antigravity tự đọc luật ở `.agent/rules/postpilot.md`. Khi giao việc, dùng `/giao-viec`, dán nguyên mục việc trong file này, ghi "theo GIAO_VIEC_NGAN.md phiên bản 1.3".
3. Duyệt Implementation Plan của agent trước khi cho code. Code xong: `npm run check` và `npm run build` phải xanh, tự kiểm dòng "Xong khi".
4. Cuối mỗi việc (xong, kẹt hay làm một phần): agent thêm một mục vào cuối **`docs/lap-trinh/BAO_CAO_NGAN.md`** theo mẫu ở `docs/lap-trinh/GIAO_THUC.md` mục 3 (gọi `/bao-cao`). Chỉ ghi vào file của mình để không đụng file của người khác khi gộp.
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
| N1 | C04 | 29/11 | Thùy đẩy C03 lên GitHub (có `lib/supabase/server.ts`). Phần migration (bước 1–6) làm được ngay từ khung repo, không cần chờ |
| N2 | C05 | 29/11 | N1 |
| N3 | C13 lõi | 30/11 | N2 |
| N4 | C15 lõi | 30/11 | N3; Long đã nhập token Meta |

**Lưu ý thư mục:** `lib/supabase/server.ts`, `lib/supabase/auth.ts` và test route cron do Thùy tạo ở C03; từ C04 bạn giữ.

### Việc N1 — C04 Schema DB + kho ảnh (hạn 29/11)

**Đọc trước:** `docs/GIC_01` §8 "Mô hình dữ liệu tối thiểu" và "Trạng thái"; `docs/kien-truc/K1` §3; D17, D24 trong GIC_01 §3.

**Làm:**
1. Migration trong `supabase/migrations/` tạo các bảng GIC_01 §8 + `KnowledgeDocument`, `KnowledgeChunk` (K1 §3). Tên bảng/cột dạng `snake_case`. Thời gian `timestamptz` (UTC).
2. Enum trạng thái đúng 8 trạng thái GIC_01 §8 (không thêm "Đang kiểm"); enum riêng cho bản nháp email/tin nhắn. `check.severity` = `block|review|info`, có `rule_id`, `overridable`.
3. `variant.content_hash`; `publish_record.idempotency_key` UNIQUE; `asset` có `rights_status`, `has_identifiable_people`, `mime_type` chỉ nhận ảnh (CHECK `image/jpeg|image/png|image/webp`).
4. `channel_connection.token` lưu đã mã hóa (AES-256-GCM, khóa `TOKEN_ENCRYPTION_KEY`), hàm mã hóa/giải mã ở `lib/supabase/crypto.ts` + unit test.
5. **DB khóa mặc định (D17):** `ENABLE ROW LEVEL SECURITY` trên MỌI bảng, KHÔNG viết policy nào.
6. Storage: 1 bucket riêng tư `media`, đường dẫn `{workspace_id}/{asset_id}.{ext}`. Không policy công khai.
7. `lib/media/signed.ts`: `getSignedMediaUrl(assetId, ttlSeconds)` (kiểm Membership trước) và `createSignedUpload(workspaceId, fileName, mime)` (từ chối mime không phải ảnh).
8. Kiểu dữ liệu cho mọi bảng ở `lib/types/db.ts` (đây là "hợp đồng" với Thùy; ghi rõ trong báo cáo).
9. `lib/auth/membership.ts`: `requireMembership(userId, workspaceId, role?)` ném lỗi 403 nếu không phải thành viên/không đủ vai trò. Mọi hàm server đọc/ghi dữ liệu workspace phải gọi hàm này.

**Không làm:** seed nhân vật (C05), UI.
**Xong khi:** cột "Xong khi" C04 trong GIC_04; thêm: dùng khóa anon gọi thẳng REST của Supabase vào 1 bảng bất kỳ → không trả dữ liệu.
**Test QA phải qua:** TC-MED-01, TC-AUTH-01 (phần DB), TC-SEC-01, TC-SEC-02.

### Việc N2 — C05 Đăng nhập + workspace + vai trò (hạn 29/11)

**Làm:**
1. **Nối** Supabase Auth vào trang `app/dang-nhap/page.tsx` Long đã dựng tĩnh (email + mật khẩu), không dựng lại giao diện.
2. Sau đăng nhập: thay danh sách thương hiệu mẫu ở `app/(app)/[workspace]/layout.tsx` (Long dựng, 2 thương hiệu cố định) bằng danh sách "Thương hiệu" (= workspace) người dùng là thành viên → vào `/(app)/[workspace]/...`. Truy cập workspace không phải của mình → trang báo không có quyền (kiểm ở server bằng `requireMembership`).
3. 2 vai trò: Biên tập viên ("Người viết"), Người duyệt. Hạnh thêm quyền quản trị workspace.
4. Seed (`supabase/seed.sql` hoặc script): 2 workspace "Ecomdy (demo)" và "Nắng Sân Trường Studio"; 5 tài khoản hư cấu Mai, Tuấn, Huy (Ecomdy), Vy, Hạnh (studio) theo `docs/GIC_02` §3. Mật khẩu seed đọc từ biến môi trường `SEED_PASSWORD` (thêm vào `.env.example`), không ghi trong file.
5. Không có tên/logo thật của studio ở bất kỳ đâu (D18).

**Xong khi:** cột "Xong khi" C05 trong GIC_04.
**Test QA phải qua:** TC-AUTH-02, TC-ANON-01, TC-ANON-07.

### Việc N3 — C13 lõi: màn Duyệt cho 1 bài (hạn 30/11)

**Làm:**
0. Màn `duyet/page.tsx` đã có bản tĩnh của Long (W3): bạn nối dữ liệu và hành động vào chính file đó, không dựng lại giao diện. Ước tính tiết kiệm ~2–3 giờ dựng giao diện (luồng Lập trình ước, chưa kiểm chứng).
1. Seed 1 `ContentItem` hard-code trong workspace Ecomdy (demo): 1 Variant Facebook + 1 Variant Instagram, caption tiếng Việt ngắn, 1 ảnh JPEG 1080×1350 trong kho riêng; trạng thái "Chờ duyệt". Nội dung hư cấu, **không** viết như thể Ecomdy chính thức phát ngôn. Caption kết thúc bằng dòng chân đúng nguyên văn (R-7, GIC_07): "Bài demo của đội Busi Buggers – GIC 2026, không phải kênh chính thức của Ecomdy."
2. Hàm thuần `lib/approval/status.ts` (thư mục mới của Ngân; `lib/types/` chỉ giữ kiểu): chuyển trạng thái theo GIC_01 §8, có test cho mọi chuyển hợp lệ/không hợp lệ. Sửa nội dung bản "Đã duyệt" → về "Chờ duyệt" và đổi `content_hash`.
3. Màn `app/(app)/[workspace]/duyet/`: xem bài (xem trước FB, IG), 1 nút chính "Duyệt bài này". Nút chỉ hiện với Người duyệt; **server action/API duyệt kiểm vai trò ở server**, Biên tập viên gọi thẳng → 403.
4. Ghi `ApprovalEvent` (ai, khi nào, hành động).

**Không làm:** bảng duyệt đủ 3 cột, cờ kiểm tra, yêu cầu sửa/từ chối (C13 đủ, 02/12).
**Xong khi:** đăng nhập Mai không thấy nút Duyệt, gọi thẳng API duyệt bị từ chối; Tuấn duyệt được, trạng thái đổi, có lịch sử.
**Test QA phải qua:** TC-APR-01, TC-APR-02 (phần về Chờ duyệt), TC-AUTH-02.

### Việc N4 — C15 lõi: đăng thật FB + IG (hạn 30/11, Thùy hỗ trợ)

**Đọc trước:** `docs/GIC_01` §8 "Ràng buộc Meta"; GIC_04 nhật ký 28/11 (gửi `message` qua body, không đặt trên URL).

**Làm:**
1. `lib/publish/facebook.ts`: đăng ảnh + caption lên Page (`/{page_id}/photos`). `lib/publish/instagram.ts`: tạo container `/{ig_id}/media` → `/{ig_id}/media_publish`. Phiên bản từ `META_GRAPH_VERSION`. Token lấy từ `ChannelConnection`, giải mã ở server.
2. `lib/publish/publish.ts` (cổng đăng): trước khi đăng kiểm lại ở server: Variant "Đã duyệt" **và** `content_hash` khớp bản đã duyệt; không đạt → từ chối, không gọi Meta.
3. Trước khi tạo container IG, kiểm ảnh bằng code: JPEG, ≤ 8 MB, tỷ lệ 4:5 đến 1.91:1, rộng 320–1440 px (GIC_01 §8, FIX_RULE). Không đạt → báo lỗi rõ bằng lời thường, không gọi IG (cờ `overridable=false`).
4. URL ảnh cho IG: tạo URL ký mới ngay lúc đăng, hạn ≥ 1 giờ, kiểm URL trả 200 trước khi gửi.
5. Mỗi lần đăng một `PublishRecord` với `idempotency_key` = hash(variant_id + content_hash + channel). Đã có bản ghi thành công cùng khóa → trả kết quả cũ, không đăng lại.
6. Hai kênh đăng độc lập: một kênh lỗi kênh kia vẫn đăng; trạng thái tổng "Đăng một phần" hiển thị là "! Chưa đăng được — bấm để xem cách sửa" cho kênh lỗi.
7. Nút "Đăng ngay" trên màn Duyệt (chỉ khi đã duyệt). Sau khi đăng hiện ID bài từng kênh.
8. Unit test với mock HTTP (không gọi Meta thật): đăng thành công, thử lại không trùng, 1 kênh lỗi, token hỏng → "Lỗi – cần xử lý", chưa duyệt → bị chặn, hash khác → bị chặn, ảnh sai quy cách → bị chặn trước khi gọi IG.

**Phần người làm:** Ngân viết script nhập Page token vào `ChannelConnection` (token đọc từ env lúc chạy, không ghi file); Long chạy script với token của đội và bấm đăng thật lần đầu trên Page gic2026 và IG @busibuggers.
**Không làm:** scheduler (C14), số liệu (C16).
**Xong khi:** cổng G0.5 trong GIC_04 §1.
**Test QA phải qua:** TC-PUB-01 đến TC-PUB-05, TC-SCH-04 (phần khóa), TC-SEC-03, TC-ANON-08.

## Việc đợt sau (01–03/12, sẽ có giấy giao việc phiên bản mới)

C06a, C06, C09 (kho ảnh, cài đặt, chỉnh ảnh; C09 phải xuất JPEG cho IG vì C15 chặn ảnh không phải JPEG) · C13 đủ · C14 lịch + scheduler.
