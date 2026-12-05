-- Q-AG-31 (D58 mục 4): lưu cờ kiểm ảnh theo asset đã cắt.
-- Chạy lại nhiều lần được (idempotent). Không xóa bảng, không xóa dữ liệu.
-- Chạy SAU 0006 trên SQL Editor. Số 0007 đang thuộc nhánh C06
-- (`0007_c06_workspace_settings.sql`), nên dùng 0008 để tránh trùng tên.
-- Hợp đồng hiện chỉ chốt tên cột + kiểu jsonb; không tự đặt NOT NULL/DEFAULT hay JSON shape.
BEGIN;

ALTER TABLE public.assets ADD COLUMN IF NOT EXISTS image_flags jsonb;

COMMENT ON COLUMN public.assets.image_flags IS
  'Cờ kiểm nội dung ảnh theo asset (Q-AG-31, D58 mục 4).';

COMMIT;
