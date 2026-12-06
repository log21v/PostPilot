-- ============================================================================
-- HƯỚNG DẪN CẤU HÌNH SUPABASE CRON (pg_cron + pg_net + Vault) — CHỈ CHẠY TAY
-- ============================================================================
-- Kiến trúc D17: Vercel Hobby cron chỉ chạy 1 lần/ngày nên dùng Supabase pg_cron
-- gọi POST https://post-pilot-azure-ten.vercel.app/api/cron/publish mỗi 1 phút.
--
-- CẢNH BÁO BẢO MẬT:
-- - KHÔNG bao giờ commit giá trị CRON_SECRET thật vào git.
-- - Thay YOUR_CRON_SECRET_HERE bằng đúng giá trị CRON_SECRET đã đặt trên Vercel.
-- ============================================================================

-- Bước 1: Bật tiện ích pg_cron và pg_net (có thể bật trong Dashboard -> Database -> Extensions)
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Bước 2: Lưu CRON_SECRET vào Supabase Vault (chỉ chạy 1 lần; nếu đã có hãy dùng vault.update_secret)
-- Thay YOUR_CRON_SECRET_HERE bằng chuỗi bí mật ngẫu nhiên (>= 32 ký tự) giống hệt biến CRON_SECRET trên Vercel.
SELECT vault.create_secret(
  'YOUR_CRON_SECRET_HERE',
  'postpilot_cron_secret',
  'Bearer secret cho endpoint /api/cron/publish của PostPilot'
);

-- Bước 3: Xóa lịch cũ cùng tên nếu đã tồn tại (an toàn khi chạy lại)
DO $$
DECLARE
  v_jobid bigint;
BEGIN
  SELECT jobid INTO v_jobid
  FROM cron.job
  WHERE jobname = 'postpilot-publish-due'
  LIMIT 1;

  IF v_jobid IS NOT NULL THEN
    PERFORM cron.unschedule(v_jobid);
  END IF;
END;
$$;

-- Bước 4: Tạo lịch chạy mỗi phút gọi endpoint /api/cron/publish
SELECT cron.schedule(
  'postpilot-publish-due',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://post-pilot-azure-ten.vercel.app/api/cron/publish',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret
        FROM vault.decrypted_secrets
        WHERE name = 'postpilot_cron_secret'
        LIMIT 1
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);

-- ============================================================================
-- KIỂM TRA SAU KHI CHẠY (bỏ dấu -- từng dòng để chạy kiểm tra):
-- ============================================================================
-- 1. Xem job đã được đăng ký chưa:
-- SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'postpilot-publish-due';
--
-- 2. Xem lịch sử chạy gần nhất của pg_cron:
-- SELECT runid, status, return_message, start_time, end_time
-- FROM cron.job_run_details
-- ORDER BY start_time DESC
-- LIMIT 10;
--
-- 3. Xem phản hồi HTTP từ Vercel (pg_net):
-- SELECT id, status_code, content, created
-- FROM net._http_response
-- ORDER BY created DESC
-- LIMIT 10;
