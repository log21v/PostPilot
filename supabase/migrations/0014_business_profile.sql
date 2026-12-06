-- Hồ sơ doanh nghiệp (Long đồng ý 06/12/2026; Thùy làm cả migration theo phân công mới).
-- Doanh nghiệp nhập thông tin 1 lần (business_input), Hydrogen suy ra hồ sơ (ai_profile),
-- người dùng xem/sửa rồi xác nhận. Pipeline viết bài chỉ đọc hồ sơ đã xác nhận.
-- Idempotent: chạy lại nhiều lần được trên SQL Editor. Chạy SAU 0013 (0011–0013 là của kênh TikTok và hẹn giờ đăng). Không xóa cột hay dữ liệu cũ.
BEGIN;

ALTER TABLE public.brand_profiles ADD COLUMN IF NOT EXISTS business_input jsonb;
ALTER TABLE public.brand_profiles ADD COLUMN IF NOT EXISTS ai_profile jsonb;
ALTER TABLE public.brand_profiles ADD COLUMN IF NOT EXISTS profile_status text NOT NULL DEFAULT 'none';
ALTER TABLE public.brand_profiles ADD COLUMN IF NOT EXISTS profile_model text;
ALTER TABLE public.brand_profiles ADD COLUMN IF NOT EXISTS generated_at timestamptz;
ALTER TABLE public.brand_profiles ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;
ALTER TABLE public.brand_profiles ADD COLUMN IF NOT EXISTS confirmed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.brand_profiles DROP CONSTRAINT IF EXISTS brand_profiles_profile_status_check;
ALTER TABLE public.brand_profiles
  ADD CONSTRAINT brand_profiles_profile_status_check
  CHECK (profile_status IN ('none', 'draft', 'confirmed'));

COMMENT ON COLUMN public.brand_profiles.business_input IS
  'Thông tin doanh nghiệp tự nhập (tên, logo, ngành, sản phẩm, khu vực, mục tiêu, giọng văn, bài mẫu, ảnh tham chiếu).';
COMMENT ON COLUMN public.brand_profiles.ai_profile IS
  'Hồ sơ do AI suy ra rồi người dùng sửa (khách hàng mục tiêu, nhóm khách, giọng văn, từ không dùng, lời kêu gọi).';
COMMENT ON COLUMN public.brand_profiles.profile_status IS
  'none = chưa có; draft = AI đã tạo, chờ xác nhận; confirmed = dùng cho viết bài.';

COMMIT;
