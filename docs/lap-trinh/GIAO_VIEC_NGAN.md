# Giấy giao việc: Ngân (30/11 tối và 01/12)

> **Lần đầu: làm theo `01_Giao_viec/HUONG_DAN_CAI_MAY` (trong repo: `docs/lap-trinh/HUONG_DAN_CAI_MAY.md`) trước khi làm việc nào ở dưới.**

**Phiên bản:** 1.7 · 30/11/2026 13:20 (giờ VN) · **Áp dụng:** tối 30/11 và 01/12 · **Người giao:** Long
Người soạn: luồng Giao việc (Claude) · Quản lý rà: chờ
**Căn cứ:** giấy 1.6 (29/11); đối chiếu C04 của bạn ngày 30/11 13:30 (nhánh `feat/c04-schema-db-media`, commit `1ffd034`); báo cáo Thùy 30/11 (T7); `main` mới nhất `10074fa` (đã gộp PR #11 đến #14 của Thùy); `GIC_01` bản Drive (D28, D35, D36).
**Bạn giữ thư mục:** `supabase/migrations/`, `lib/supabase/`, `lib/auth/`, `lib/media/`, `lib/image/`, `lib/approval/`, `lib/publish/`, `lib/scheduler/`, `app/api/cron/`, màn `duyet/`, `lich/`, `kho-media/`, `cai-dat/`
**Không được đụng:** `lib/pipeline/`, `lib/knowledge/`, `lib/checks/`, `lib/sources/`, `lib/metrics/`, `lib/export/`, màn `tao-noi-dung/`, `so-lieu/` (của Thùy). Dùng chung `lib/types/`, `components/ui/`, `lib/env.ts`: sửa phải báo Thùy và Long trước.
Luật gốc: `.agent/rules/postpilot.md` · Bảng việc: `docs/GIC_04_TIEN_DO.md` · Test: `docs/qa-qc/GIC_07_TEST_CASES.md` (bộ G0.5 ở dòng 14)

**Việc số 1 của cả đội tối nay là cổng G0.5 (30/11):** đăng nhập → 1 workspace → 1 bài hard-code → màn Duyệt → bấm Duyệt → đăng thật lên FB gic2026 và IG @busibuggers → app hiện ID bài. Mọi việc này nằm ở phần của bạn. Làm đúng thứ tự (a) đến (e) ở dưới. Thấy không kịp thì báo Long ngay, không chờ 21:00.

## Đổi gì (1.6 → 1.7)

- **Thứ tự mới cho tối 30/11 (Quản lý đã xếp):** (a) migration 0004 + sửa `lib/types/db.ts`; (b) mở PR `feat/c04-schema-db-media`, nhắn Long gộp ngay; (c) chạy 0002 rồi 0004 trên Supabase SQL Editor; (d) C05, đẩy ngay; (e) N4: script nhập Page token trước, nhắn Long "script sẵn sàng", rồi cùng Long đăng thật. C13 lõi (N3) vẫn cần cho G0.5, làm ngay sau (d).
- **Lý do có 0004:** đối chiếu ngày 30/11 thấy 7 chỗ schema lệch với `GIC_01` §8 và code pipeline Thùy đã gộp. Sửa file 0001 rồi chạy lại không đổi được bảng đã có (`CREATE TABLE IF NOT EXISTS` bỏ qua bảng cũ), nên thêm file 0004 dạng `ALTER TABLE`. Bản nháp SQL chép nguyên ở việc (a).
- **Thùy đã thêm vào kiểu cờ `CheckFlag`** (`lib/checks/types.ts` trên `main`): trường tùy chọn `detected_by` và 4 giá trị `category` mới. Bảng `checks` phải khớp (xem việc (a)).
- **Thêm việc từ 01/12:** C06 seed dùng `docs/noi-dung/B05_BO_SUNG_GIONG_VAN_VA_BAI_MAU.md`; D04 soát ảnh (thư mục tạm `_CHO_SOAT`); C09b theo D35, D36 (sau G0.5, ứng viên cắt đầu tiên).
- **Mục "Báo cáo" mới:** xong việc nào thì báo Long ngay, không chờ cuối ngày.
- Bỏ bảng bàn giao đợt 1 đã cũ (khung repo, lần đẩy 2, C03 đều đã xong).

**Đã có (không làm lại):** nhánh `feat/c04-schema-db-media` (commit `1ffd034`) có migration 0001 đến 0003 và `lib/types/db.ts`. Database chung đã có 16 bảng của 0001, đều 0 dòng, RLS bật. Gộp thử nhánh của bạn vào `main` mới nhất: không xung đột, `npm run check` 224 test qua (cộng 2 lỗi đã biết của Thùy, ghi là `it.fails`), `npm run build` qua. Lỗi Turbopack ghi trong báo cáo của bạn chỉ xảy ra trên máy bạn; nếu còn gặp, ghi thông báo lỗi vào báo cáo và nhắn Long.

## Tài liệu ở đâu

Bạn chỉ có repo GitHub, Google Sheet và thư mục Drive "PostPilot" (https://drive.google.com/drive/folders/1Rc3rON5ttqtRFCVZg0IuAFnhidmYD_L7). Mọi tài liệu giấy này nhắc đều nằm ở một trong hai nơi này:

| Tài liệu | Trong repo | Thư mục Drive |
|---|---|---|
| GIC_01 hướng dự án: quyết định D…, §8 "Mô hình dữ liệu tối thiểu", "Trạng thái", "Ràng buộc Meta" | `docs/GIC_01_PROJECT_DIRECTION.md` (bản repo mới tới D29) | `02_Dinh_huong` (có D35, D36, D37). Thiếu D trong bản repo thì đọc bản Drive |
| GIC_02 kịch bản A/B, nhân vật | `docs/GIC_02_SCENARIO.md` | `02_Dinh_huong` |
| GIC_04 bảng việc và cổng G0…G6 (C06, C06a, C09b, D04) | `docs/GIC_04_TIEN_DO.md` | `02_Dinh_huong`. Lệch với Google Sheet thì GIC_04 đúng, hỏi Long |
| K1 RAG và schema `KnowledgeDocument`, `KnowledgeChunk` | `docs/kien-truc/K1_RAG_VA_LUAT_NOI_DUNG.md` | `03_Ky_thuat` |
| Luật nội dung Meta, quy cách ảnh IG (FIX) | `docs/FIX_RULE_META_CONTENT.md` | `03_Ky_thuat` |
| Kiểu cờ của Thùy (`CheckFlag`) | `lib/checks/types.ts` | không có |
| B05 giọng văn và 4 bài mẫu Nắng Sân Trường Studio (cho C06) | `docs/noi-dung/B05_BO_SUNG_GIONG_VAN_VA_BAI_MAU.md` | `05_Noi_dung` |
| GIC_10 giọng văn, brief kịch bản B (cho C06) | không có trong repo | `05_Noi_dung` |
| GIC_07 test case | `docs/qa-qc/GIC_07_TEST_CASES.md` | `06_Kiem_thu` |
| Giấy giao việc, giao thức báo cáo (`GIAO_THUC.md` mục 3), hướng dẫn cài máy | `docs/lap-trinh/` | `01_Giao_viec` |

## Cách làm việc (đọc một lần)

1. Làm trong bản clone repo PostPilot. Mỗi việc một nhánh `feat/[id]-[ten-ngan]`, mở Pull Request, không đẩy thẳng `main`. Trước mỗi nhánh mới: `git checkout main`, `git pull`.
2. Giao Antigravity bằng `/giao-viec`, dán nguyên mục việc trong file này, ghi "theo GIAO_VIEC_NGAN.md phiên bản 1.7".
3. Duyệt Implementation Plan của agent trước khi cho code. Code xong: `npm run check` và `npm run build` phải xanh, tự kiểm dòng "Xong khi".
4. Cuối mỗi việc (xong, kẹt hay làm một phần): agent thêm một mục vào cuối `docs/lap-trinh/BAO_CAO_NGAN.md` theo mẫu `docs/lap-trinh/GIAO_THUC.md` mục 3 (gọi `/bao-cao`). Chỉ ghi vào file của mình.
5. Tối 30/11, mọi việc (a) đến (e) đều **đẩy ngay** khi xanh, không chờ cuối ngày. Mở PR xong nhắn Long số PR.
6. Gặp chỗ không chắc (đổi `lib/types/` ngoài phần ghi ở đây, biến môi trường, đụng thư mục của Thùy, tài liệu mâu thuẫn, cần thư viện mới): dừng, ghi câu hỏi Q-AG vào báo cáo, nhắn Long. Không đoán.
7. Không dán khóa, token, mật khẩu vào file, chat với agent, báo cáo hay tin nhắn nhóm.
8. Không tên, không logo thật của studio kịch bản B ở bất kỳ đâu (D18); chỉ dùng "Nắng Sân Trường Studio".

## Bàn giao (tối 30/11 và 01/12)

| Bàn giao | Từ → đến | Lúc nào | Người nhận làm gì trong lúc chờ |
|---|---|---|---|
| PR `feat/c04-schema-db-media` (0001 đến 0004, `lib/types/db.ts`, `lib/auth/membership.ts`) | Ngân → Long gộp → Thùy dùng | Ngay sau (a), tối 30/11 | Thùy làm phần không cần DB |
| PR C05 (đăng nhập, workspace, vai trò) | Ngân → Long gộp → Thùy | Ngay sau (d) | Thùy đang chờ `requireMembership` để khóa 3 Server Function gọi Gemini trên Vercel (D33) |
| Tin "script sẵn sàng" (N4) | Ngân → Long | Ngay khi script xong, không chờ cả N4 | Long chuẩn bị lấy Page token |
| Kiểu cờ `CheckFlag` và hàm kiểm (C12) | Thùy → Ngân | Đã trên `main` | Ngân dùng ở Bảng duyệt (C13 đủ, 02/12) |
| Hàm kiểm ảnh theo quy cách IG (C09/C15) | Ngân → Thùy | 02/12 | Thùy nhận cờ ảnh qua `imageFlags` |

## Việc theo thứ tự

| Thứ tự | Việc | Hạn | Cần xong trước |
|---|---|---|---|
| (a) | Migration 0004 + sửa `lib/types/db.ts` | Tối 30/11, đầu tiên | không |
| (b) | Mở PR `feat/c04-schema-db-media`, nhắn Long gộp ngay | Ngay sau (a) | (a) |
| (c) | Chạy 0002 rồi 0004 trên Supabase SQL Editor (D28) | Ngay sau (b) | (a) |
| (d) | C05 đăng nhập + workspace + vai trò (N2), đẩy ngay | Tối 30/11 | (b) gộp |
| (d2) | C13 lõi: màn Duyệt cho 1 bài (N3) | Tối 30/11 | (d) |
| (e) | N4: script nhập Page token trước, nhắn Long; rồi C15 lõi và đăng thật cùng Long | Tối 30/11 (cổng G0.5) | (c); đăng thật cần (d2) |
| 01/12 | D04 soát ảnh; C06a, C06 seed; C09b (sau G0.5) | 01/12 | G0.5 |

---

### Việc (a): migration 0004 + sửa `lib/types/db.ts` (tối 30/11, đầu tiên)

**Bối cảnh:** đối chiếu ngày 30/11 thấy 7 chỗ bảng của 0001 lệch với `GIC_01` §8 và code pipeline của Thùy (đã gộp PR #7 đến #14). Nếu không sửa, Thùy lưu xuống DB sẽ mất dữ liệu, ví dụ mất điều kiện đi kèm của ROAS 52% và GMV 30% (TC-FACT-02). 7 chỗ:
1. `segment_assessments.status` dùng `applicable`, thiếu `not_applicable`. `GIC_01` §8 dùng `applies / conditional / not_applicable / other_product / unclear`; D25 cần `not_applicable`.
2. `facts` thiếu `type`, `qualifiers`.
3. `sources` thiếu `title`, `publisher`, `published_date`.
4. `segment_assessments` thiếu `conditions`, `open_questions`, người sửa, người góp ý chuyên môn (cần cho TC-SEG-04, TC-SEG-05).
5. `variants` thiếu `subject`, `cta`, `fact_ids_used` (`GIC_01` §8 bước 3).
6. `checks.category` chỉ cho 2 loại. C12 của Thùy dùng thêm `grounding`, `structure`, `voice`, `image`.
7. `audience_segments` không có mã ngắn S1…S5.

**Thùy đã đổi kiểu cờ (bạn cần khớp ở bảng `checks`):** trong `lib/checks/types.ts` trên `main`:
- `CheckCategory` = `"platform_spec" | "content" | "grounding" | "structure" | "voice" | "image"` (4 giá trị mới: `grounding`, `structure`, `voice`, `image`).
- `CheckFlag` thêm trường tùy chọn `detected_by?: "code" | "gemini" | "image"`; không có thì hiểu là `code`.
- Các trường cũ giữ nguyên: `rule_id`, `category`, `severity` (`block|review|info`), `evidence`, `explanation`, `suggestion`, `overridable`. Thùy hỏi ở Q-AG-3: bảng `checks` có đủ cột `evidence`, `explanation`, `suggestion` chưa. Bạn kiểm trong 0001; thiếu thì thêm vào 0004.

**Làm:**
1. Trên nhánh `feat/c04-schema-db-media`, kéo `main` mới nhất vào nhánh (`git merge origin/main`, đã thử: không xung đột).
2. Giữ nguyên 0001 làm bản mô tả. Thêm `supabase/migrations/0004_align_pipeline.sql` từ bản nháp dưới đây. Bản nháp do luồng Cập nhật thông tin đội soạn, đã chạy thử 2 lần liên tiếp trên Postgres 16 sau 0001 đến 0003 của bạn: không lỗi, lưu được `not_applicable`. Bạn quyết giữ, sửa hay bỏ từng dòng. Cột `facts.confidence` (có trong 0001, không có trong `GIC_01`) giữ hay bỏ đều được.
3. Đổi giá trị cũ: nếu code hay seed của bạn còn dùng `applicable` thì đổi thành `applies`.
4. Sửa `lib/types/db.ts` cho khớp: các cột mới, enum `status` mới, `category` 6 giá trị, `detected_by`. `lib/types/` là thư mục dùng chung: ghi rõ trong mô tả PR và nhắn Thùy những gì đổi.
5. Chạy `npm run check`, `npm run build`.

```sql
-- C04 bổ sung: khớp schema với GIC_01 §8 và pipeline của Thùy (PR #7 đến #14).
-- Chạy lại nhiều lần được (idempotent). Không xóa bảng, không xóa dữ liệu.
-- Chạy SAU 0001 đến 0003, trên SQL Editor.

-- 1. Trạng thái nhóm khách theo GIC_01 §8 (applies, thêm not_applicable)
ALTER TABLE segment_assessments DROP CONSTRAINT IF EXISTS segment_assessments_status_check;
ALTER TABLE segment_assessments ADD CONSTRAINT segment_assessments_status_check
  CHECK (status IN ('applies', 'conditional', 'not_applicable', 'other_product', 'unclear'));

-- 2. Dữ kiện: loại + điều kiện đi kèm (TC-FACT-02)
ALTER TABLE facts ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'other';
ALTER TABLE facts DROP CONSTRAINT IF EXISTS facts_type_check;
ALTER TABLE facts ADD CONSTRAINT facts_type_check
  CHECK (type IN ('product', 'metric', 'condition', 'date', 'availability', 'other'));
ALTER TABLE facts ADD COLUMN IF NOT EXISTS qualifiers text NOT NULL DEFAULT '';

-- 3. Nguồn: tiêu đề, nơi đăng, ngày công bố (A1)
ALTER TABLE sources ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT '';
ALTER TABLE sources ADD COLUMN IF NOT EXISTS publisher text NOT NULL DEFAULT '';
ALTER TABLE sources ADD COLUMN IF NOT EXISTS published_date date;

-- 4. Đánh giá nhóm khách: điều kiện, câu hỏi mở, ai sửa / ai góp ý chuyên môn (TC-SEG-04, 05)
ALTER TABLE segment_assessments ADD COLUMN IF NOT EXISTS conditions text[] NOT NULL DEFAULT '{}';
ALTER TABLE segment_assessments ADD COLUMN IF NOT EXISTS open_questions text[] NOT NULL DEFAULT '{}';
ALTER TABLE segment_assessments ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE segment_assessments ADD COLUMN IF NOT EXISTS specialist_note_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE segment_assessments ADD COLUMN IF NOT EXISTS specialist_note_at timestamptz;

-- 5. Bản nháp: tiêu đề email, lời kêu gọi, dữ kiện đã dùng (TC-GEN-02)
ALTER TABLE variants ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT '';
ALTER TABLE variants ADD COLUMN IF NOT EXISTS cta text NOT NULL DEFAULT '';
ALTER TABLE variants ADD COLUMN IF NOT EXISTS fact_ids_used text[] NOT NULL DEFAULT '{}';

-- 6. Cờ kiểm: thêm 4 loại của C12 và nguồn phát hiện
ALTER TABLE checks DROP CONSTRAINT IF EXISTS checks_category_check;
ALTER TABLE checks ADD CONSTRAINT checks_category_check
  CHECK (category IN ('platform_spec', 'content', 'grounding', 'structure', 'voice', 'image'));
ALTER TABLE checks ADD COLUMN IF NOT EXISTS detected_by text;
ALTER TABLE checks DROP CONSTRAINT IF EXISTS checks_detected_by_check;
ALTER TABLE checks ADD CONSTRAINT checks_detected_by_check
  CHECK (detected_by IS NULL OR detected_by IN ('code', 'gemini', 'image'));

-- 7. Nhóm khách: mã ngắn S1…S5, duy nhất trong workspace
ALTER TABLE audience_segments ADD COLUMN IF NOT EXISTS code text;
UPDATE audience_segments SET code = 'S' || substr(id::text, 1, 8) WHERE code IS NULL;  -- chỉ phòng khi đã có dòng cũ
ALTER TABLE audience_segments ALTER COLUMN code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_audience_segments_workspace_code ON audience_segments (workspace_id, code);
```

**Không làm:** sửa 0001 để thay 0004; xóa bảng hay dữ liệu; đổi `lib/checks/types.ts` (của Thùy); thêm Supabase CLI hay thư viện.
**Xong khi:** có file 0004 trong nhánh; `lib/types/db.ts` khớp 7 điểm trên và kiểu `CheckFlag` của Thùy; `npm run check` và `npm run build` xanh; báo cáo ghi rõ "thay đổi hợp đồng: có" và liệt kê cột mới.
**Test QA phải qua:** TC-AUTH-01 (phần DB), TC-SEC-01, TC-SEC-02 (giữ như N1 của giấy 1.6); TC-SEG-04 phần DB sẽ do Thùy kiểm khi lưu.

### Việc (b): mở PR `feat/c04-schema-db-media` (ngay sau (a))

**Bối cảnh:** Thùy cần `lib/types/db.ts` và `lib/auth/membership.ts` trên `main` để nối DB. Long là người gộp.

**Làm:**
1. Đẩy nhánh, mở PR vào `main`. Mô tả PR: danh sách migration (0001 đến 0004), các cột mới của 0004, thay đổi trong `lib/types/db.ts`, giờ push.
2. Nhắn Long số PR, ghi "gộp ngay, C04 có 0004". Nhắn Thùy những gì đổi trong `lib/types/db.ts`.
3. Thêm mục C04 vào `docs/lap-trinh/BAO_CAO_NGAN.md` trong cùng PR.

**Không làm:** chờ cuối ngày mới đẩy; gộp PR thay Long.
**Xong khi:** PR đã mở, Long và Thùy đã nhận tin.
**Test QA phải qua:** không có mã riêng; PR phải có `npm run check`, `npm run build` xanh.

### Việc (c): chạy 0002 rồi 0004 trên Supabase SQL Editor (D28)

**Bối cảnh:** D28: migration chạy bằng SQL Editor theo thứ tự tên file, mỗi file chạy lại được, không dùng CLI. Database chung hiện có 16 bảng của 0001; 2 bảng kho tri thức của 0002 **chưa có**. Thùy cần 2 bảng này cho truy xuất (C11).

**Làm:**
1. Mở project Supabase "PostPilot" → SQL Editor. Dán nguyên file `0002_…` rồi chạy.
2. 0004 đã được thử sau 0001 đến 0003. Trước khi chạy 0004, kiểm trong Table Editor xem 0003 đã chạy chưa. Chưa thì chạy 0003 trước. Ghi vào báo cáo.
3. Dán `0004_align_pipeline.sql`, chạy. Chạy lại lần 2: phải không lỗi.
4. Kiểm nhanh: 2 bảng kho tri thức đã có, RLS bật; `segment_assessments` nhận `not_applicable`; bảng `checks` nhận `category = 'grounding'`.
5. Ghi vào báo cáo: file nào đã chạy, lúc mấy giờ, lần 2 có lỗi không. Lỗi thì dán thông báo lỗi (không dán khóa).

**Không làm:** chạy trên project khác; xóa bảng để chạy lại từ đầu; dùng Supabase CLI.
**Xong khi:** 0002 và 0004 đã chạy trên database chung, mỗi file chạy 2 lần không lỗi; mọi bảng vẫn bật RLS, không có policy (D17).
**Test QA phải qua:** TC-SEC-01, TC-SEC-02 (khóa anon gọi REST vào bảng mới không trả dữ liệu).

### Việc (d): C05 đăng nhập + workspace + vai trò (N2, đẩy ngay)

**Bối cảnh:** phục vụ G0.5 (tối 30/11) và G1. Demo cần ít nhất 2 tài khoản: Biên tập viên (người viết) và Người duyệt. **Thùy đang chờ `requireMembership`** để khóa 3 Server Function gọi Gemini đang mở trên Vercel (D33). Nhân vật [Hư cấu demo] (`docs/GIC_02_SCENARIO.md` §3):

| Tên | Vai trò | Thương hiệu | Quyền |
|---|---|---|---|
| Mai | Marketing Executive | Ecomdy (demo) | Biên tập viên |
| Tuấn | Marketing Lead | Ecomdy (demo) | Người duyệt |
| Huy | Trưởng nhóm Support tệp Game/App | Ecomdy (demo) | Người góp ý chuyên môn |
| Vy | Nhân viên content | Nắng Sân Trường Studio | Biên tập viên |
| Hạnh | Quản lý thương hiệu | Nắng Sân Trường Studio | Người duyệt, quản trị thương hiệu |

**Làm:**
1. **Nối** Supabase Auth vào `app/dang-nhap/page.tsx` (Long đã dựng tĩnh, email + mật khẩu), không dựng lại giao diện.
2. Sau đăng nhập: thay danh sách thương hiệu mẫu ở `app/(app)/[workspace]/layout.tsx` bằng danh sách workspace người dùng là thành viên. Vào workspace không phải của mình → trang báo không có quyền (kiểm ở server bằng `requireMembership`).
3. 2 vai trò: Biên tập viên ("Người viết"), Người duyệt. Hạnh thêm quyền quản trị workspace.
4. Seed (`supabase/seed.sql` hoặc script): 2 workspace "Ecomdy (demo)" và "Nắng Sân Trường Studio"; 5 tài khoản hư cấu ở bảng trên. Mật khẩu seed đọc từ biến môi trường `SEED_PASSWORD` (thêm vào `.env.example`), không ghi trong file.
5. Không có tên/logo thật của studio ở bất kỳ đâu (D18).
6. Mở PR **ngay khi xanh**, nhắn Long gộp, nhắn Thùy "C05 đã gộp, dùng được `requireMembership`".

**Không làm:** seed hồ sơ thương hiệu và bài mẫu (C06, 01/12); dựng lại giao diện.
**Xong khi:** Mai chỉ thấy Ecomdy (demo); Vy chỉ thấy Nắng Sân Trường Studio; tìm trong seed và giao diện không thấy tên studio thật; tài khoản Biên tập viên **không có nút Duyệt**.
**Test QA phải qua:** TC-AUTH-02, TC-ANON-01, TC-ANON-07.

### Việc (d2): C13 lõi, màn Duyệt cho 1 bài (N3, giữ từ 1.6)

**Bối cảnh:** G0.5 cần bước "màn Duyệt → bấm Duyệt". Nguyên tắc: **không bao giờ đăng khi chưa có người duyệt duyệt**, kiểm ở server chứ không chỉ ẩn nút. Tuấn (Người duyệt) duyệt bài do Mai viết.

**Làm:**
1. Màn `duyet/page.tsx` đã có bản tĩnh của Long (W3): nối dữ liệu và hành động vào chính file đó.
2. Seed 1 `ContentItem` hard-code trong workspace Ecomdy (demo): 1 Variant Facebook + 1 Variant Instagram, caption tiếng Việt ngắn, 1 ảnh JPEG 1080×1350 trong kho riêng; trạng thái "Chờ duyệt". Nội dung hư cấu, không viết như thể Ecomdy chính thức phát ngôn. Caption kết thúc bằng dòng chân đúng nguyên văn (R-7, GIC_07): "Bài demo của đội Busi Buggers – GIC 2026, không phải kênh chính thức của Ecomdy."
3. Hàm thuần `lib/approval/status.ts`: chuyển trạng thái theo `GIC_01` §8 "Trạng thái", có test mọi chuyển hợp lệ/không hợp lệ. Sửa nội dung bản "Đã duyệt" → về "Chờ duyệt" và đổi `content_hash`.
4. Nút "Duyệt bài này" chỉ hiện với Người duyệt; server action duyệt kiểm vai trò ở server, Biên tập viên gọi thẳng → 403.
5. Ghi `ApprovalEvent` (ai, khi nào, hành động).

**Không làm:** bảng duyệt đủ 3 cột, cờ kiểm tra, yêu cầu sửa/từ chối (C13 đủ, 02/12).
**Xong khi:** đăng nhập Mai không thấy nút Duyệt, gọi thẳng API duyệt bị từ chối; Tuấn duyệt được, trạng thái đổi, có lịch sử.
**Test QA phải qua:** TC-APR-01, TC-APR-02 (phần về Chờ duyệt), TC-AUTH-02.

### Việc (e): N4, C15 lõi, đăng thật FB + IG (tối 30/11, cổng G0.5)

**Bối cảnh:** đăng **thật** 1 bài lên Page Facebook gic2026 (facebook.com/gic2026) và Instagram @busibuggers, trang test của đội. Bạn viết code và test với giả lập HTTP; **người** (Long) chạy đăng thật, agent không đăng nhập Facebook/Instagram. Thùy hỗ trợ khi bạn nhờ (rà PR, viết test mock HTTP).

**Đọc trước:** `GIC_01` §8 "Ràng buộc Meta"; GIC_04 nhật ký 28/11 (gửi `message` qua body, không đặt trên URL).

**Thứ tự đã chốt (giữ từ 29/11):**
1. **Viết script nhập Page token trước tiên** vào `ChannelConnection` (token đọc từ biến môi trường lúc chạy, không ghi file; lưu đã mã hóa bằng hàm ở `lib/supabase/crypto.ts`). Nhắn Long **"script sẵn sàng"** ngay khi xong, không chờ cả N4.
2. Long chạy script với token của đội.
3. Bạn cùng Long đăng thật lần đầu: Tuấn bấm Duyệt, rồi mới bấm "Đăng ngay".

**Làm (code):**
1. `lib/publish/facebook.ts`: đăng ảnh + caption lên Page (`/{page_id}/photos`). `lib/publish/instagram.ts`: tạo container `/{ig_id}/media` → `/{ig_id}/media_publish`. Phiên bản từ `META_GRAPH_VERSION`. Token lấy từ `ChannelConnection`, giải mã ở server.
2. `lib/publish/publish.ts` (cổng đăng): trước khi đăng kiểm lại ở server: Variant "Đã duyệt" **và** `content_hash` khớp bản đã duyệt; không đạt → từ chối, không gọi Meta.
3. Trước khi tạo container IG, kiểm ảnh bằng code: JPEG, ≤ 8 MB, tỷ lệ 4:5 đến 1.91:1, rộng 320 đến 1440 px (`GIC_01` §8, `FIX_RULE_META_CONTENT.md`). Không đạt → báo lỗi bằng lời thường, không gọi IG (cờ `overridable=false`).
4. URL ảnh cho IG: tạo URL ký mới ngay lúc đăng, hạn ≥ 1 giờ, kiểm URL trả 200 trước khi gửi.
5. Mỗi lần đăng một `PublishRecord` với `idempotency_key` = hash(variant_id + content_hash + channel). Đã có bản ghi thành công cùng khóa → trả kết quả cũ, không đăng lại.
6. Hai kênh đăng độc lập: một kênh lỗi kênh kia vẫn đăng; trạng thái "Đăng một phần" hiện "! Chưa đăng được, bấm để xem cách sửa" cho kênh lỗi.
7. Nút "Đăng ngay" trên màn Duyệt (chỉ khi đã duyệt). Sau khi đăng hiện ID bài từng kênh.
8. Unit test với mock HTTP (không gọi Meta thật): đăng thành công, thử lại không trùng, 1 kênh lỗi, token hỏng → "Lỗi – cần xử lý", chưa duyệt → bị chặn, hash khác → bị chặn, ảnh sai quy cách → bị chặn trước khi gọi IG.

**Không làm:** scheduler (C14), số liệu (C16); đăng bài chưa duyệt; dán token vào file, chat, báo cáo.
**Xong khi (cổng G0.5):** chạy được cả chuỗi trên app: đăng nhập → 1 workspace → 1 ContentItem hard-code (caption + 1 ảnh trong kho riêng) → màn Duyệt → bấm Duyệt → **đăng thật** lên FB gic2026 và IG @busibuggers → app hiện ID bài. Bấm đăng lại không ra bài trùng; tắt 1 kênh thì kênh kia vẫn đăng.
**Test QA phải qua:** TC-PUB-01 đến TC-PUB-05, TC-SCH-04 (phần khóa), TC-SEC-03, TC-ANON-08.

---

## Việc từ 01/12 (sau G0.5)

### D04 phần ảnh: người thứ hai soát ảnh (~20 phút, ước)

**Bối cảnh:** ảnh đầu vào kịch bản B phải qua người thứ hai soát theo D04 và D18 trước khi tải vào kho. Long chép ảnh vào thư mục tạm.

**Làm:**
1. Mở `05_Noi_dung/_CHO_SOAT` trên Drive (Long chép 7 ảnh Nắng Sân Trường Studio và poster vào đây).
2. Xem từng ảnh ở cỡ 100%: khuôn mặt học sinh, bảng tên, tên trường, logo, watermark, chữ trên áo/phông nền, chữ ký góc ảnh. Đọc EXIF (Artist, Copyright, XMP, tên phần mềm, GPS).
3. Ghi kết quả từng ảnh vào `BAO_CAO_NGAN.md` (đạt / cần che / bỏ). Không ghi tên thật của studio vào báo cáo.
4. Soát xong: ảnh đạt chuyển vào `05_Noi_dung/an-danh/`; xóa `_CHO_SOAT`. Thư mục `an-danh/` ghi rõ "không đăng công khai, không chép ra ngoài nhóm".

**Không làm:** đưa ảnh vào repo; chép ra ngoài nhóm; nhận thư mục gốc có tên thật của studio.
**Xong khi:** mọi ảnh trong `_CHO_SOAT` có kết quả trong báo cáo; ảnh đạt nằm ở `an-danh/`; `_CHO_SOAT` đã xóa. Tải vào kho media khi C06a xong.
**Test QA phải qua:** TC-ANON-02, TC-ANON-03.

### C06a, C06: kho media và cài đặt workspace (01/12)

**Bối cảnh:** C06a kho media (tải ảnh, xem lưới, chọn ảnh khi tạo nội dung). C06 cài đặt workspace và seed theo `GIC_02` mục 4.

**Làm (C06 seed workspace "Nắng Sân Trường Studio"):** dùng `docs/noi-dung/B05_BO_SUNG_GIONG_VAN_VA_BAI_MAU.md` (bản 0.2, Drive `05_Noi_dung`) cùng `GIC_10`: tính cách thương hiệu, 3 người đọc, 4 bài mẫu (2 bài Nắng Sân Trường Studio đã ẩn danh, 2 bài Ecomdy) kèm số tương tác (D23). Bài mẫu lưu là `KnowledgeDocument` loại `sample_post`.
**Không làm:** dán tên, logo, số điện thoại, email, tên trường thật của studio (D18).
**Xong khi:** theo cột "Xong khi" của C06a, C06 trong `docs/GIC_04_TIEN_DO.md`.
**Test QA phải qua:** TC-ANON-01 (seed không có từ khóa nhận diện); phần còn lại theo GIC_04.

### C09b: đổi tỷ lệ ảnh có AI (D35, D36), làm SAU G0.5

**Ứng viên cắt đầu tiên nếu thiếu giờ.** Chỉ làm sau khi A6 bản thường (cắt giữa / thêm viền, C09) chạy được.

**Bối cảnh:** D35: Gemini đọc ảnh, trả vùng chữ/chủ thể cần giữ; sharp cắt 4:5 bao trọn vùng đó, không vừa thì thêm viền; người dùng xem trước và chọn; xuất JPEG. Bạn làm phần cắt theo vùng (`lib/image`); Thùy làm lời gọi Gemini trả vùng (`lib/pipeline`). Schema JSON vùng ảnh chưa chốt: thống nhất với Thùy trước khi code. Ước ~0,5 ngày cho cả hai (chưa kiểm chứng).

**Làm:**
1. Hàm cắt theo vùng bằng sharp: nhận ảnh + vùng (JSON), ra JPEG 4:5 giữ trọn vùng; không vừa thì thêm viền.
2. Test bằng JSON vùng giả lập, không gọi Gemini.
3. **D36:** ảnh Nắng Sân Trường Studio, kể cả ảnh có học sinh, chỉ được gửi Gemini **bằng key trả phí trên Vercel**. Không dùng key Free cho ảnh có người. Ẩn danh D18 vẫn áp dụng cho mọi bài đăng.

**Không làm:** OCR kiểm chữ (D26 vẫn giữ phần này); tạo ảnh từ chữ (lộ trình).
**Xong khi:** đổi tỷ lệ giữ được chữ và chủ thể trên 3 ảnh mẫu; ảnh gốc còn trong kho (GIC_04, C09b).
**Test QA phải qua:** TC-IMG-01 (không mất chữ), TC-IMG-04 (ảnh gốc còn trong kho).

### Việc đợt sau (01 đến 03/12)

C09 (chỉnh ảnh, phải xuất JPEG cho IG vì C15 chặn ảnh không phải JPEG) · C13 đủ (dùng `CheckFlag` của Thùy, chặn gửi duyệt khi còn cờ Chặn) · C14 lịch + scheduler. Sẽ có giấy giao việc bản mới.

---

## Báo cáo

1. **Xong việc nào thì báo Long ngay**, không chờ cuối ngày (bạn không vào được các luồng Claude). Long chuyển sang luồng **Quản lý tiến độ công việc**: mã việc, kết quả, file, điều đã duyệt. Tối 30/11 báo ngay sau mỗi việc (a) đến (e).
2. Mỗi việc (xong, kẹt hay làm một phần) có một mục ở cuối `docs/lap-trinh/BAO_CAO_NGAN.md` theo `docs/lap-trinh/GIAO_THUC.md` mục 3: nhánh, PR, trạng thái, file đã sửa, thay đổi hợp đồng, `npm run check`/`build`, cách tự kiểm "Xong khi", câu hỏi Q-AG, giờ push cuối.
3. Push nhánh lên GitHub **trước 21:00** (việc ghi "đẩy ngay" thì đẩy ngay khi xanh).
4. Gửi Long file MD báo cáo (`BAO_CAO_NGAN.md`) qua tin nhắn. Long chỉ biết tiến độ của bạn qua file này, nên ghi đủ, kể cả việc kẹt.
5. Không dán khóa, token vào báo cáo hay tin nhắn.
