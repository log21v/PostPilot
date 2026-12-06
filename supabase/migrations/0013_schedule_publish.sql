-- C14: Lịch đăng bài tự động (schedule_jobs + RPC hẹn/hủy/đổi giờ + claim_due_schedule_jobs
-- + cập nhật claim_publish và invalidate_variant_approval).
-- Idempotent: an toàn khi chạy lại nhiều lần trong Supabase SQL Editor.
-- Không tắt RLS, không thêm policy cho trình duyệt; mọi RPC chỉ cấp cho service_role.

BEGIN;

-- 1. Bổ sung cột cho schedule_jobs và mở rộng trạng thái 'needs_review'
ALTER TABLE public.schedule_jobs
  ADD COLUMN IF NOT EXISTS tiktok_privacy_level text;

ALTER TABLE public.schedule_jobs
  ADD COLUMN IF NOT EXISTS locked_at timestamptz;

ALTER TABLE public.schedule_jobs
  ADD COLUMN IF NOT EXISTS next_retry_at timestamptz;

ALTER TABLE public.schedule_jobs
  ADD COLUMN IF NOT EXISTS scheduled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

UPDATE public.schedule_jobs
SET scheduled_by = created_by
WHERE scheduled_by IS NULL AND created_by IS NOT NULL;

ALTER TABLE public.schedule_jobs
  DROP CONSTRAINT IF EXISTS schedule_jobs_status_check;

ALTER TABLE public.schedule_jobs
  ADD CONSTRAINT schedule_jobs_status_check
  CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled', 'needs_review'));

-- Chống tạo trùng 2 job pending/running cho cùng một variant
CREATE UNIQUE INDEX IF NOT EXISTS idx_schedule_jobs_active_variant
  ON public.schedule_jobs (variant_id)
  WHERE status IN ('pending', 'running');

-- Index tối ưu quét job đến hạn (tính cả next_retry_at)
CREATE INDEX IF NOT EXISTS idx_schedule_jobs_due_retry
  ON public.schedule_jobs (COALESCE(next_retry_at, scheduled_at))
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_schedule_jobs_workspace_scheduled_at
  ON public.schedule_jobs (workspace_id, scheduled_at);

-- 2. RPC hẹn giờ đăng cho bài đã duyệt
CREATE OR REPLACE FUNCTION public.schedule_content_item(
  p_workspace_id uuid,
  p_item_id uuid,
  p_actor_id uuid,
  p_scheduled_at timestamptz,
  p_tiktok_privacy_level text DEFAULT NULL
) RETURNS SETOF public.schedule_jobs
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_rec public.variants%ROWTYPE;
  v_approved_hash text;
  v_count integer := 0;
BEGIN
  PERFORM 1 FROM public.memberships
  WHERE workspace_id = p_workspace_id
    AND user_id = p_actor_id
    AND role IN ('reviewer', 'admin')
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_scheduled_at IS NULL OR p_scheduled_at <= now() + interval '2 minutes' THEN
    RAISE EXCEPTION 'Thời gian hẹn đăng phải sau hiện tại ít nhất 2 phút.' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM public.content_items
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id
    AND status = 'approved'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bài chưa được duyệt hoặc đã đổi trạng thái.' USING ERRCODE = '40001';
  END IF;

  -- Khóa toàn bộ phiên bản có thể đăng của bài
  FOR v_rec IN
    SELECT * FROM public.variants
    WHERE workspace_id = p_workspace_id
      AND content_item_id = p_item_id
      AND channel IN ('facebook', 'instagram', 'tiktok')
    ORDER BY id
    FOR UPDATE
  LOOP
    v_count := v_count + 1;

    IF v_rec.status <> 'approved' OR
       v_rec.content_hash IS DISTINCT FROM public.approval_hash(v_rec.body, v_rec.asset_ids, v_rec.hashtags) THEN
      RAISE EXCEPTION 'Nội dung bài đã thay đổi sau khi duyệt.' USING ERRCODE = '40001';
    END IF;

    SELECT content_hash_snapshot INTO v_approved_hash
    FROM public.approval_events
    WHERE workspace_id = p_workspace_id
      AND variant_id = v_rec.id
      AND action = 'approve'
    ORDER BY created_at DESC, id DESC
    LIMIT 1;

    IF v_approved_hash IS DISTINCT FROM v_rec.content_hash THEN
      RAISE EXCEPTION 'Nội dung bài không khớp bản đã duyệt.' USING ERRCODE = '40001';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.checks
      WHERE workspace_id = p_workspace_id
        AND variant_id = v_rec.id
        AND severity IN ('block', 'review')
        AND overridden_at IS NULL
    ) THEN
      RAISE EXCEPTION 'unresolved checks' USING ERRCODE = '40001';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.schedule_jobs
      WHERE variant_id = v_rec.id
        AND status IN ('pending', 'running')
    ) THEN
      RAISE EXCEPTION 'Bài đã có lịch đăng đang chờ xử lý.' USING ERRCODE = '40001';
    END IF;
  END LOOP;

  IF v_count = 0 THEN
    RAISE EXCEPTION 'Bài không có kênh nào hỗ trợ đăng tự động.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.variants
  SET status = 'scheduled', updated_at = now()
  WHERE workspace_id = p_workspace_id
    AND content_item_id = p_item_id
    AND channel IN ('facebook', 'instagram', 'tiktok')
    AND status = 'approved';

  UPDATE public.content_items
  SET status = 'scheduled', updated_at = now()
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id;

  RETURN QUERY
  INSERT INTO public.schedule_jobs (
    workspace_id,
    content_item_id,
    variant_id,
    scheduled_at,
    status,
    attempts,
    last_error,
    created_by,
    scheduled_by,
    tiktok_privacy_level
  )
  SELECT
    v.workspace_id,
    v.content_item_id,
    v.id,
    p_scheduled_at,
    'pending',
    0,
    NULL,
    p_actor_id,
    p_actor_id,
    CASE WHEN v.channel = 'tiktok' THEN NULLIF(btrim(COALESCE(p_tiktok_privacy_level, '')), '') ELSE NULL END
  FROM public.variants v
  WHERE v.workspace_id = p_workspace_id
    AND v.content_item_id = p_item_id
    AND v.channel IN ('facebook', 'instagram', 'tiktok')
    AND v.status = 'scheduled'
  ORDER BY v.id
  RETURNING *;
END;
$$;

-- 3. RPC hủy lịch đăng (trả bài về trạng thái 'approved')
CREATE OR REPLACE FUNCTION public.cancel_schedule_item(
  p_workspace_id uuid,
  p_item_id uuid,
  p_actor_id uuid
) RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_cancelled integer := 0;
BEGIN
  PERFORM 1 FROM public.memberships
  WHERE workspace_id = p_workspace_id
    AND user_id = p_actor_id
    AND role IN ('reviewer', 'admin')
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM public.content_items
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy bài viết.' USING ERRCODE = '40001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.schedule_jobs
    WHERE workspace_id = p_workspace_id
      AND content_item_id = p_item_id
      AND status = 'running'
  ) THEN
    RAISE EXCEPTION 'Bài đang trong quá trình đăng, không thể hủy lịch lúc này.' USING ERRCODE = '40001';
  END IF;

  UPDATE public.schedule_jobs
  SET status = 'cancelled',
      locked_at = NULL,
      next_retry_at = NULL,
      updated_at = now()
  WHERE workspace_id = p_workspace_id
    AND content_item_id = p_item_id
    AND status = 'pending';
  GET DIAGNOSTICS v_cancelled = ROW_COUNT;

  UPDATE public.variants
  SET status = 'approved', updated_at = now()
  WHERE workspace_id = p_workspace_id
    AND content_item_id = p_item_id
    AND status = 'scheduled';

  UPDATE public.content_items
  SET status = 'approved', updated_at = now()
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id
    AND status = 'scheduled';

  RETURN v_cancelled;
END;
$$;

-- 4. RPC đổi giờ đăng cho bài đang ở trạng thái 'scheduled'
CREATE OR REPLACE FUNCTION public.reschedule_content_item(
  p_workspace_id uuid,
  p_item_id uuid,
  p_actor_id uuid,
  p_scheduled_at timestamptz,
  p_tiktok_privacy_level text DEFAULT NULL
) RETURNS SETOF public.schedule_jobs
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_rec public.variants%ROWTYPE;
  v_approved_hash text;
BEGIN
  PERFORM 1 FROM public.memberships
  WHERE workspace_id = p_workspace_id
    AND user_id = p_actor_id
    AND role IN ('reviewer', 'admin')
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_scheduled_at IS NULL OR p_scheduled_at <= now() + interval '2 minutes' THEN
    RAISE EXCEPTION 'Thời gian hẹn đăng phải sau hiện tại ít nhất 2 phút.' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM public.content_items
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id
    AND status = 'scheduled'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bài hiện không ở trạng thái đã hẹn giờ.' USING ERRCODE = '40001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.schedule_jobs
    WHERE workspace_id = p_workspace_id
      AND content_item_id = p_item_id
      AND status = 'running'
  ) THEN
    RAISE EXCEPTION 'Bài đang trong quá trình đăng, không thể đổi giờ lúc này.' USING ERRCODE = '40001';
  END IF;

  FOR v_rec IN
    SELECT * FROM public.variants
    WHERE workspace_id = p_workspace_id
      AND content_item_id = p_item_id
      AND channel IN ('facebook', 'instagram', 'tiktok')
      AND status = 'scheduled'
    ORDER BY id
    FOR UPDATE
  LOOP
    IF v_rec.content_hash IS DISTINCT FROM public.approval_hash(v_rec.body, v_rec.asset_ids, v_rec.hashtags) THEN
      RAISE EXCEPTION 'Nội dung bài đã thay đổi sau khi duyệt.' USING ERRCODE = '40001';
    END IF;

    SELECT content_hash_snapshot INTO v_approved_hash
    FROM public.approval_events
    WHERE workspace_id = p_workspace_id
      AND variant_id = v_rec.id
      AND action = 'approve'
    ORDER BY created_at DESC, id DESC
    LIMIT 1;

    IF v_approved_hash IS DISTINCT FROM v_rec.content_hash THEN
      RAISE EXCEPTION 'Nội dung bài không khớp bản đã duyệt.' USING ERRCODE = '40001';
    END IF;
  END LOOP;

  RETURN QUERY
  UPDATE public.schedule_jobs j
  SET scheduled_at = p_scheduled_at,
      next_retry_at = NULL,
      last_error = NULL,
      scheduled_by = p_actor_id,
      tiktok_privacy_level = CASE
        WHEN v.channel = 'tiktok' AND NULLIF(btrim(COALESCE(p_tiktok_privacy_level, '')), '') IS NOT NULL
          THEN btrim(p_tiktok_privacy_level)
        ELSE j.tiktok_privacy_level
      END,
      updated_at = now()
  FROM public.variants v
  WHERE j.variant_id = v.id
    AND j.workspace_id = p_workspace_id
    AND j.content_item_id = p_item_id
    AND j.status = 'pending'
  RETURNING j.*;
END;
$$;

-- 5. RPC nhặt các job đến hạn (FOR UPDATE SKIP LOCKED) và thu hồi job running treo > 10 phút
CREATE OR REPLACE FUNCTION public.claim_due_schedule_jobs(
  p_limit integer DEFAULT 3
) RETURNS SETOF public.schedule_jobs
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 3), 1), 10);
BEGIN
  -- Bước 1: Xử lý job running bị treo quá 10 phút.
  -- CHỈ thu hồi về 'pending' khi chắc chắn CHƯA tạo publish_records (chưa gọi API ngoài) và còn lượt retry.
  -- Nếu đã có publish_records (không chắc nền tảng đã nhận bài chưa), đánh dấu 'needs_review', KHÔNG retry mù.
  WITH stuck AS (
    SELECT j.id,
           j.attempts,
           EXISTS (
             SELECT 1 FROM public.publish_records pr
             WHERE pr.schedule_job_id = j.id
                OR (pr.variant_id = j.variant_id
                    AND (pr.status = 'publishing' OR (pr.status = 'failed' AND pr.error = 'unknown')))
           ) AS has_external_attempt
    FROM public.schedule_jobs j
    WHERE j.status = 'running'
      AND COALESCE(j.locked_at, j.updated_at) < now() - interval '10 minutes'
    FOR UPDATE OF j SKIP LOCKED
  )
  UPDATE public.schedule_jobs j
  SET status = CASE
        WHEN s.has_external_attempt THEN 'needs_review'
        WHEN s.attempts < 3 THEN 'pending'
        ELSE 'failed'
      END,
      locked_at = NULL,
      next_retry_at = CASE
        WHEN NOT s.has_external_attempt AND s.attempts < 3 THEN now()
        ELSE NULL
      END,
      last_error = CASE
        WHEN s.has_external_attempt THEN 'Phiên đăng bị gián đoạn quá 10 phút. Hãy kiểm tra trên kênh trước khi thử lại.'
        WHEN s.attempts >= 3 THEN 'Quá thời gian xử lý nhiều lần liên tiếp.'
        ELSE j.last_error
      END,
      updated_at = now()
  FROM stuck s
  WHERE j.id = s.id;

  -- Bước 2: Nhặt các job pending đã đến giờ chạy (tính cả next_retry_at)
  RETURN QUERY
  WITH due AS (
    SELECT id
    FROM public.schedule_jobs
    WHERE status = 'pending'
      AND COALESCE(next_retry_at, scheduled_at) <= now()
    ORDER BY COALESCE(next_retry_at, scheduled_at) ASC, created_at ASC
    LIMIT v_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.schedule_jobs j
  SET status = 'running',
      locked_at = now(),
      attempts = j.attempts + 1,
      updated_at = now()
  FROM due
  WHERE j.id = due.id
  RETURNING j.*;
END;
$$;

-- 6. Cập nhật claim_publish: chấp nhận status IN ('approved', 'scheduled'), gắn schedule_job_id,
-- và hủy job pending nếu người dùng bấm 'Đăng ngay' (p_schedule_job_id IS NULL).
DROP FUNCTION IF EXISTS public.claim_publish(uuid, uuid, uuid, text);

CREATE OR REPLACE FUNCTION public.claim_publish(
  p_workspace_id uuid,
  p_variant_id uuid,
  p_actor_id uuid,
  p_key text,
  p_schedule_job_id uuid DEFAULT NULL
) RETURNS TABLE (claim text, record_id uuid, previous_post_id text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v public.variants%ROWTYPE;
  r public.publish_records%ROWTYPE;
  approved_hash text;
BEGIN
  PERFORM 1 FROM public.memberships WHERE workspace_id = p_workspace_id
    AND user_id = p_actor_id AND role IN ('reviewer', 'admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;

  PERFORM 1 FROM public.content_items WHERE workspace_id = p_workspace_id
    AND id = (SELECT content_item_id FROM public.variants
      WHERE id = p_variant_id AND workspace_id = p_workspace_id)
    AND status IN ('approved', 'scheduled') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not approved' USING ERRCODE = '40001'; END IF;

  SELECT * INTO v FROM public.variants WHERE id = p_variant_id AND workspace_id = p_workspace_id
    FOR UPDATE;
  IF NOT FOUND OR v.status NOT IN ('approved', 'scheduled') OR
    v.channel NOT IN ('facebook', 'instagram', 'tiktok') OR
    v.content_hash IS DISTINCT FROM public.approval_hash(v.body, v.asset_ids, v.hashtags) THEN
    RAISE EXCEPTION 'not approved' USING ERRCODE = '40001';
  END IF;

  SELECT content_hash_snapshot INTO approved_hash FROM public.approval_events
    WHERE workspace_id = p_workspace_id AND variant_id = p_variant_id
      AND action = 'approve' ORDER BY created_at DESC, id DESC LIMIT 1;
  IF approved_hash IS DISTINCT FROM v.content_hash THEN
    RAISE EXCEPTION 'approval mismatch' USING ERRCODE = '40001';
  END IF;

  IF p_key IS DISTINCT FROM encode(sha256(convert_to(
    v.id::text || ':' || v.content_hash || ':' || v.channel, 'UTF8')), 'hex') THEN
    RAISE EXCEPTION 'invalid key' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (SELECT 1 FROM public.checks WHERE workspace_id = p_workspace_id
      AND variant_id = p_variant_id AND severity IN ('block', 'review')
      AND overridden_at IS NULL) THEN
    RAISE EXCEPTION 'unresolved checks' USING ERRCODE = '40001';
  END IF;

  -- Nếu đăng thủ công ('Đăng ngay') cho bài đang hẹn giờ: hủy job pending tương ứng
  IF p_schedule_job_id IS NULL THEN
    UPDATE public.schedule_jobs
    SET status = 'cancelled',
        locked_at = NULL,
        next_retry_at = NULL,
        updated_at = now()
    WHERE workspace_id = p_workspace_id
      AND variant_id = p_variant_id
      AND status = 'pending';
  END IF;

  INSERT INTO public.publish_records(workspace_id, variant_id, schedule_job_id, channel, idempotency_key, status)
    VALUES (p_workspace_id, p_variant_id, p_schedule_job_id, v.channel, p_key, 'publishing')
    ON CONFLICT (idempotency_key) DO NOTHING RETURNING * INTO r;
  IF FOUND THEN
    RETURN QUERY SELECT 'claimed'::text, r.id, NULL::text;
    RETURN;
  END IF;

  SELECT * INTO r FROM public.publish_records WHERE idempotency_key = p_key FOR UPDATE;
  IF r.workspace_id <> p_workspace_id OR r.variant_id <> p_variant_id OR r.channel <> v.channel THEN
    RAISE EXCEPTION 'invalid key' USING ERRCODE = '22023';
  END IF;
  IF r.status = 'success' THEN
    RETURN QUERY SELECT 'success'::text, r.id, r.platform_post_id;
  ELSIF r.status = 'failed' AND r.error IS DISTINCT FROM 'unknown' THEN
    UPDATE public.publish_records
      SET status = 'publishing',
          error = NULL,
          schedule_job_id = COALESCE(p_schedule_job_id, schedule_job_id)
      WHERE id = r.id;
    RETURN QUERY SELECT 'claimed'::text, r.id, NULL::text;
  ELSE
    RETURN QUERY SELECT 'busy'::text, r.id, NULL::text;
  END IF;
END;
$$;

-- 7. Cập nhật invalidate_variant_approval: xử lý cả 'scheduled' và hủy job pending khi nội dung bị sửa
CREATE OR REPLACE FUNCTION public.invalidate_variant_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  NEW.content_hash := approval_hash(NEW.body, NEW.asset_ids, NEW.hashtags);
  IF OLD.status IN ('approved', 'scheduled') THEN
    NEW.status := 'pending_review';
    UPDATE public.content_items SET status = 'pending_review', updated_at = now()
      WHERE id = OLD.content_item_id AND workspace_id = OLD.workspace_id;
    UPDATE public.schedule_jobs
      SET status = 'cancelled',
          locked_at = NULL,
          next_retry_at = NULL,
          last_error = 'Nội dung bài đã thay đổi sau khi hẹn giờ.',
          updated_at = now()
      WHERE content_item_id = OLD.content_item_id
        AND workspace_id = OLD.workspace_id
        AND status = 'pending';
    UPDATE public.variants
      SET status = 'approved', updated_at = now()
      WHERE content_item_id = OLD.content_item_id
        AND workspace_id = OLD.workspace_id
        AND id <> OLD.id
        AND status = 'scheduled';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Chặn sửa nội dung trong lúc publish_records đang publishing/unknown hoặc schedule_jobs đang running
CREATE OR REPLACE FUNCTION public.block_edit_during_publish()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.publish_records WHERE variant_id = OLD.id
      AND (status = 'publishing' OR (status = 'failed' AND error = 'unknown')))
     OR EXISTS (SELECT 1 FROM public.schedule_jobs WHERE variant_id = OLD.id AND status = 'running') THEN
    RAISE EXCEPTION 'publication in progress' USING ERRCODE = '40001';
  END IF;
  RETURN NEW;
END;
$$;

-- 8. Phân quyền RPC: chỉ cho service_role
REVOKE ALL ON FUNCTION
  public.schedule_content_item(uuid, uuid, uuid, timestamptz, text),
  public.cancel_schedule_item(uuid, uuid, uuid),
  public.reschedule_content_item(uuid, uuid, uuid, timestamptz, text),
  public.claim_due_schedule_jobs(integer),
  public.claim_publish(uuid, uuid, uuid, text, uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.schedule_content_item(uuid, uuid, uuid, timestamptz, text),
  public.cancel_schedule_item(uuid, uuid, uuid),
  public.reschedule_content_item(uuid, uuid, uuid, timestamptz, text),
  public.claim_due_schedule_jobs(integer),
  public.claim_publish(uuid, uuid, uuid, text, uuid)
TO service_role;

COMMIT;
