-- Bản nháp & Hủy bài:
-- 1) Thêm trạng thái 'cancelled' vào enum content_status.
-- 2) Bổ sung cột canceled_at, canceled_by, cancel_reason trên content_items.
-- 3) Mở rộng approval_events.action với 'edited', 'cancel', 'restore'.
-- 4) Bảng system_maintenance (RLS bật, không policy) để giới hạn tần suất dọn tự động (tối đa 1 lần/giờ).
-- 5) Các RPC an toàn (chỉ cấp cho service_role):
--    - cancel_content_item
--    - restore_content_item
--    - permanently_delete_content_item (trả về storage_path cần xóa ở Supabase Storage)
--    - cleanup_expired_cancelled_items (dọn bài hủy quá 20 ngày, trả storage_path cần xóa)
--    - try_acquire_cleanup_slot (khóa tần suất tối đa 1 lần/60 phút)
-- Idempotent: an toàn khi chạy lại nhiều lần trong Supabase SQL Editor.

ALTER TYPE public.content_status ADD VALUE IF NOT EXISTS 'cancelled';

BEGIN;

-- 1. Cột hủy bài trên content_items
ALTER TABLE public.content_items
  ADD COLUMN IF NOT EXISTS canceled_at timestamptz;

ALTER TABLE public.content_items
  ADD COLUMN IF NOT EXISTS canceled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.content_items
  ADD COLUMN IF NOT EXISTS cancel_reason text;

CREATE INDEX IF NOT EXISTS idx_content_items_cancelled_cleanup
  ON public.content_items (canceled_at)
  WHERE status = 'cancelled';

-- 2. Mở rộng CHECK constraint cho approval_events.action
ALTER TABLE public.approval_events
  DROP CONSTRAINT IF EXISTS approval_events_action_check;

ALTER TABLE public.approval_events
  ADD CONSTRAINT approval_events_action_check
  CHECK (action IN (
    'submit',
    'approve',
    'request_changes',
    'reject',
    'override_check',
    'reopen',
    'edited',
    'cancel',
    'restore'
  ));

-- 3. Bảng đánh dấu lần dọn nền gần nhất (service_role only, RLS bật không policy)
CREATE TABLE IF NOT EXISTS public.system_maintenance (
  job_key text PRIMARY KEY,
  last_run_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.system_maintenance ENABLE ROW LEVEL SECURITY;

-- 4. RPC hủy bài không đạt tiêu chuẩn
CREATE OR REPLACE FUNCTION public.cancel_content_item(
  p_workspace_id uuid,
  p_item_id uuid,
  p_actor_id uuid,
  p_reason text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_role public.membership_role;
  v_item public.content_items%ROWTYPE;
  v_reason text;
BEGIN
  SELECT role INTO v_role
  FROM public.memberships
  WHERE workspace_id = p_workspace_id
    AND user_id = p_actor_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_item
  FROM public.content_items
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy bài viết.' USING ERRCODE = '40001';
  END IF;

  -- Kiểm quyền: reviewer/admin hủy được bài chưa đăng; editor chỉ hủy được bài của mình khi còn chờ duyệt/nháp
  IF v_role IN ('reviewer', 'admin') THEN
    NULL;
  ELSIF v_role = 'editor'
    AND v_item.created_by = p_actor_id
    AND v_item.status IN ('draft', 'pending_review', 'changes_requested') THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  IF v_item.status IN ('published', 'publishing', 'cancelled') THEN
    RAISE EXCEPTION 'Bài ở trạng thái hiện tại không thể hủy.' USING ERRCODE = '40001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.publish_records pr
    JOIN public.variants v ON v.id = pr.variant_id
    WHERE v.content_item_id = p_item_id
      AND v.workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'Bài đã từng đăng hoặc đang xử lý đăng nên không thể hủy.' USING ERRCODE = '40001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.schedule_jobs
    WHERE workspace_id = p_workspace_id
      AND content_item_id = p_item_id
      AND status = 'running'
  ) THEN
    RAISE EXCEPTION 'Bài đang trong quá trình đăng theo lịch, không thể hủy lúc này.' USING ERRCODE = '40001';
  END IF;

  v_reason := NULLIF(btrim(COALESCE(p_reason, '')), '');

  -- Hủy mọi lịch hẹn đang chờ
  UPDATE public.schedule_jobs
  SET status = 'cancelled',
      locked_at = NULL,
      next_retry_at = NULL,
      last_error = COALESCE(v_reason, 'Bài đã bị hủy.'),
      updated_at = now()
  WHERE workspace_id = p_workspace_id
    AND content_item_id = p_item_id
    AND status = 'pending';

  UPDATE public.variants
  SET status = 'cancelled',
      updated_at = now()
  WHERE workspace_id = p_workspace_id
    AND content_item_id = p_item_id;

  UPDATE public.content_items
  SET status = 'cancelled',
      canceled_at = now(),
      canceled_by = p_actor_id,
      cancel_reason = v_reason,
      updated_at = now()
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id;

  INSERT INTO public.approval_events (
    workspace_id,
    content_item_id,
    variant_id,
    actor_id,
    action,
    comment,
    content_hash_snapshot
  ) VALUES (
    p_workspace_id,
    p_item_id,
    NULL,
    p_actor_id,
    'cancel',
    v_reason,
    NULL
  );
END;
$$;

-- 5. RPC khôi phục bài đã hủy về Chờ duyệt
CREATE OR REPLACE FUNCTION public.restore_content_item(
  p_workspace_id uuid,
  p_item_id uuid,
  p_actor_id uuid
) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_item public.content_items%ROWTYPE;
BEGIN
  PERFORM 1
  FROM public.memberships
  WHERE workspace_id = p_workspace_id
    AND user_id = p_actor_id
    AND role IN ('reviewer', 'admin')
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_item
  FROM public.content_items
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND OR v_item.status <> 'cancelled' THEN
    RAISE EXCEPTION 'Bài không còn ở mục Đã hủy.' USING ERRCODE = '40001';
  END IF;

  UPDATE public.variants
  SET status = 'pending_review',
      updated_at = now()
  WHERE workspace_id = p_workspace_id
    AND content_item_id = p_item_id;

  UPDATE public.content_items
  SET status = 'pending_review',
      canceled_at = NULL,
      canceled_by = NULL,
      cancel_reason = NULL,
      updated_at = now()
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id;

  INSERT INTO public.approval_events (
    workspace_id,
    content_item_id,
    variant_id,
    actor_id,
    action,
    comment,
    content_hash_snapshot
  ) VALUES (
    p_workspace_id,
    p_item_id,
    NULL,
    p_actor_id,
    'restore',
    'Khôi phục từ mục Đã hủy',
    NULL
  );
END;
$$;

-- 6. Hàm nội bộ xóa 1 content_item chưa từng đăng + các bảng con + asset mồ côi, trả về storage_path cần xóa
CREATE OR REPLACE FUNCTION public._delete_content_item_cascade_internal(
  p_workspace_id uuid,
  p_item_id uuid
) RETURNS TABLE (storage_path text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_candidate_assets uuid[];
  v_unreferenced_assets uuid[];
  v_deletable_assets uuid[];
BEGIN
  -- Thu thập toàn bộ asset_id gắn với các variant của bài, kèm original_asset_id và thumbnail_asset_id
  WITH variant_assets AS (
    SELECT DISTINCT unnest(v.asset_ids) AS asset_id
    FROM public.variants v
    WHERE v.workspace_id = p_workspace_id
      AND v.content_item_id = p_item_id
  ),
  related_assets AS (
    SELECT va.asset_id FROM variant_assets va
    UNION
    SELECT a.original_asset_id
    FROM public.assets a
    JOIN variant_assets va ON va.asset_id = a.id
    WHERE a.workspace_id = p_workspace_id
      AND a.original_asset_id IS NOT NULL
    UNION
    SELECT a.thumbnail_asset_id
    FROM public.assets a
    JOIN variant_assets va ON va.asset_id = a.id
    WHERE a.workspace_id = p_workspace_id
      AND a.thumbnail_asset_id IS NOT NULL
  )
  SELECT COALESCE(array_agg(DISTINCT asset_id), '{}'::uuid[])
  INTO v_candidate_assets
  FROM related_assets
  WHERE asset_id IS NOT NULL;

  -- Xóa theo thứ tự khóa ngoại an toàn (publish_records đã được kiểm tra là không tồn tại)
  DELETE FROM public.schedule_jobs
  WHERE workspace_id = p_workspace_id
    AND content_item_id = p_item_id;

  DELETE FROM public.checks c
  USING public.variants v
  WHERE c.variant_id = v.id
    AND c.workspace_id = p_workspace_id
    AND v.content_item_id = p_item_id;

  DELETE FROM public.approval_events
  WHERE workspace_id = p_workspace_id
    AND content_item_id = p_item_id;

  DELETE FROM public.variants
  WHERE workspace_id = p_workspace_id
    AND content_item_id = p_item_id;

  DELETE FROM public.content_items
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id;

  IF array_length(v_candidate_assets, 1) IS NULL THEN
    RETURN;
  END IF;

  -- Chỉ xóa asset KHÔNG còn được bất kỳ variant nào khác trong workspace tham chiếu
  SELECT COALESCE(array_agg(a.id), '{}'::uuid[])
  INTO v_unreferenced_assets
  FROM public.assets a
  WHERE a.workspace_id = p_workspace_id
    AND a.id = ANY(v_candidate_assets)
    AND NOT EXISTS (
      SELECT 1
      FROM public.variants v
      WHERE v.workspace_id = p_workspace_id
        AND a.id = ANY(v.asset_ids)
    );

  IF array_length(v_unreferenced_assets, 1) IS NULL THEN
    RETURN;
  END IF;

  -- Bảo vệ thêm: không xóa asset đang là original_asset_id hoặc thumbnail_asset_id của một asset khác còn được giữ lại
  SELECT COALESCE(array_agg(a.id), '{}'::uuid[])
  INTO v_deletable_assets
  FROM public.assets a
  WHERE a.workspace_id = p_workspace_id
    AND a.id = ANY(v_unreferenced_assets)
    AND NOT EXISTS (
      SELECT 1
      FROM public.assets other
      WHERE other.workspace_id = p_workspace_id
        AND other.id <> a.id
        AND NOT (other.id = ANY(v_unreferenced_assets))
        AND (other.original_asset_id = a.id OR other.thumbnail_asset_id = a.id)
    );

  IF array_length(v_deletable_assets, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  DELETE FROM public.assets a
  WHERE a.workspace_id = p_workspace_id
    AND a.id = ANY(v_deletable_assets)
  RETURNING a.storage_path;
END;
$$;

-- 7. RPC xóa vĩnh viễn bài (chỉ reviewer/admin, từ chối bài đã từng đăng)
CREATE OR REPLACE FUNCTION public.permanently_delete_content_item(
  p_workspace_id uuid,
  p_item_id uuid,
  p_actor_id uuid
) RETURNS TABLE (storage_path text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_item public.content_items%ROWTYPE;
BEGIN
  PERFORM 1
  FROM public.memberships
  WHERE workspace_id = p_workspace_id
    AND user_id = p_actor_id
    AND role IN ('reviewer', 'admin')
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_item
  FROM public.content_items
  WHERE id = p_item_id
    AND workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy bài viết.' USING ERRCODE = '40001';
  END IF;

  IF v_item.status IN ('published', 'publishing') THEN
    RAISE EXCEPTION 'Bài đã đăng không thể xóa vĩnh viễn.' USING ERRCODE = '40001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.publish_records pr
    JOIN public.variants v ON v.id = pr.variant_id
    WHERE v.content_item_id = p_item_id
      AND v.workspace_id = p_workspace_id
  ) THEN
    RAISE EXCEPTION 'Bài đã từng đăng không thể xóa vĩnh viễn.' USING ERRCODE = '40001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.schedule_jobs
    WHERE workspace_id = p_workspace_id
      AND content_item_id = p_item_id
      AND status = 'running'
  ) THEN
    RAISE EXCEPTION 'Bài đang trong quá trình đăng, không thể xóa lúc này.' USING ERRCODE = '40001';
  END IF;

  RETURN QUERY
  SELECT * FROM public._delete_content_item_cascade_internal(p_workspace_id, p_item_id);
END;
$$;

-- 8. RPC tự động dọn bài đã hủy quá N ngày (mặc định 20 ngày)
CREATE OR REPLACE FUNCTION public.cleanup_expired_cancelled_items(
  p_retention_days integer DEFAULT 20,
  p_limit integer DEFAULT 20
) RETURNS TABLE (deleted_item_id uuid, storage_path text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_days integer := GREATEST(COALESCE(p_retention_days, 20), 1);
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100);
  v_rec record;
  v_path text;
  v_had_path boolean;
BEGIN
  FOR v_rec IN
    SELECT ci.id, ci.workspace_id
    FROM public.content_items ci
    WHERE ci.status = 'cancelled'
      AND ci.canceled_at IS NOT NULL
      AND ci.canceled_at <= now() - make_interval(days => v_days)
      AND NOT EXISTS (
        SELECT 1
        FROM public.publish_records pr
        JOIN public.variants v ON v.id = pr.variant_id
        WHERE v.content_item_id = ci.id
          AND v.workspace_id = ci.workspace_id
      )
      AND NOT EXISTS (
        SELECT 1
        FROM public.schedule_jobs sj
        WHERE sj.content_item_id = ci.id
          AND sj.workspace_id = ci.workspace_id
          AND sj.status = 'running'
      )
    ORDER BY ci.canceled_at ASC
    LIMIT v_limit
    FOR UPDATE OF ci SKIP LOCKED
  LOOP
    v_had_path := false;
    FOR v_path IN
      SELECT d.storage_path
      FROM public._delete_content_item_cascade_internal(v_rec.workspace_id, v_rec.id) d
    LOOP
      v_had_path := true;
      deleted_item_id := v_rec.id;
      storage_path := v_path;
      RETURN NEXT;
    END LOOP;

    IF NOT v_had_path THEN
      deleted_item_id := v_rec.id;
      storage_path := NULL;
      RETURN NEXT;
    END IF;
  END LOOP;
END;
$$;

-- 9. RPC khóa tần suất dọn nền (tối đa 1 lần mỗi p_min_interval_minutes phút)
CREATE OR REPLACE FUNCTION public.try_acquire_cleanup_slot(
  p_job_key text DEFAULT 'cancelled_items_cleanup',
  p_min_interval_minutes integer DEFAULT 60
) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_interval integer := GREATEST(COALESCE(p_min_interval_minutes, 60), 1);
  v_last timestamptz;
BEGIN
  INSERT INTO public.system_maintenance (job_key, last_run_at)
  VALUES (p_job_key, now())
  ON CONFLICT (job_key) DO NOTHING;

  IF FOUND THEN
    RETURN true;
  END IF;

  SELECT last_run_at INTO v_last
  FROM public.system_maintenance
  WHERE job_key = p_job_key
  FOR UPDATE;

  IF v_last <= now() - make_interval(mins => v_interval) THEN
    UPDATE public.system_maintenance
    SET last_run_at = now()
    WHERE job_key = p_job_key;
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

-- 10. Phân quyền RPC: chỉ cho service_role
REVOKE ALL ON FUNCTION
  public.cancel_content_item(uuid, uuid, uuid, text),
  public.restore_content_item(uuid, uuid, uuid),
  public._delete_content_item_cascade_internal(uuid, uuid),
  public.permanently_delete_content_item(uuid, uuid, uuid),
  public.cleanup_expired_cancelled_items(integer, integer),
  public.try_acquire_cleanup_slot(text, integer)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.cancel_content_item(uuid, uuid, uuid, text),
  public.restore_content_item(uuid, uuid, uuid),
  public.permanently_delete_content_item(uuid, uuid, uuid),
  public.cleanup_expired_cancelled_items(integer, integer),
  public.try_acquire_cleanup_slot(text, integer)
TO service_role;

COMMIT;
