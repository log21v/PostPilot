-- C04 bổ sung: khớp schema với GIC_01 §8 và pipeline của Thùy (PR #7 đến #14).
-- Chạy lại nhiều lần được (idempotent). Không xóa bảng, không xóa dữ liệu.
-- Chạy SAU 0001 đến 0003, trên SQL Editor.

BEGIN;

-- 1. Trạng thái nhóm khách theo GIC_01 §8 (applies, thêm not_applicable)
ALTER TABLE segment_assessments DROP CONSTRAINT IF EXISTS segment_assessments_status_check;
UPDATE segment_assessments SET status = 'applies' WHERE status = 'applicable';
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
UPDATE audience_segments SET code = 'S' || id::text WHERE code IS NULL;  -- chỉ phòng khi đã có dòng cũ
ALTER TABLE audience_segments ALTER COLUMN code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_audience_segments_workspace_code ON audience_segments (workspace_id, code);

COMMIT;
