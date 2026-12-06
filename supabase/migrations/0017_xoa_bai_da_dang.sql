-- Quản lý nội dung > Xóa bài đã đăng:
-- 1) Thêm các cột theo dõi xóa trên nền tảng vào bảng publish_records:
--    delete_status ('pending' | 'deleted' | 'manual_required' | 'failed'), deleted_at, delete_error, deleted_by.
--    (Dùng text + CHECK, không thêm enum mới nên an toàn chạy trong 1 giao dịch.)
-- 2) Mở rộng approval_events.action với 'deleted_remote'.
-- 3) Cập nhật _delete_content_item_cascade_internal để xóa cả metric_snapshots và publish_records
--    khi bài đã xóa xong trên mọi kênh.
-- 4) Cập nhật permanently_delete_content_item để cho phép xóa hẳn bài đã đăng
--    CHỈ KHI mọi bản ghi publish_records thành công đã có delete_status = 'deleted'
--    và không có kênh nào đang ở trạng thái 'publishing'.
-- Idempotent: an toàn khi chạy lại nhiều lần trong Supabase SQL Editor.

BEGIN;

-- 1. Cột theo dõi xóa trên nền tảng của publish_records
ALTER TABLE public.publish_records
  ADD COLUMN IF NOT EXISTS delete_status text;

ALTER TABLE public.publish_records
  DROP CONSTRAINT IF EXISTS publish_records_delete_status_check;

ALTER TABLE public.publish_records
  ADD CONSTRAINT publish_records_delete_status_check
  CHECK (delete_status IS NULL OR delete_status IN ('pending', 'deleted', 'manual_required', 'failed'));

ALTER TABLE public.publish_records
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.publish_records
  ADD COLUMN IF NOT EXISTS delete_error text;

ALTER TABLE public.publish_records
  ADD COLUMN IF NOT EXISTS deleted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_publish_records_delete_status
  ON public.publish_records (workspace_id, delete_status)
  WHERE delete_status IS NOT NULL;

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
    'restore',
    'deleted_remote'
  ));

-- 3. Cập nhật hàm nội bộ xóa 1 content_item + bảng con (gồm metric_snapshots, publish_records) + asset mồ côi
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

  -- Xóa theo thứ tự khóa ngoại an toàn
  DELETE FROM public.metric_snapshots ms
  USING public.variants v
  WHERE ms.variant_id = v.id
    AND ms.workspace_id = p_workspace_id
    AND v.content_item_id = p_item_id;

  DELETE FROM public.publish_records pr
  USING public.variants v
  WHERE pr.variant_id = v.id
    AND pr.workspace_id = p_workspace_id
    AND v.content_item_id = p_item_id;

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

-- 4. Cập nhật RPC xóa vĩnh viễn bài (chỉ reviewer/admin):
--    - Chặn bài đang đăng (status = 'publishing' hoặc có publish_records.status = 'publishing' hoặc schedule_jobs.status = 'running').
--    - Với bài đã đăng (có publish_records.status = 'success'): CHỈ cho xóa khi TẤT CẢ các kênh thành công đều có delete_status = 'deleted'.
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

  IF v_item.status = 'publishing' THEN
    RAISE EXCEPTION 'Bài đang trong quá trình đăng, không thể xóa lúc này.' USING ERRCODE = '40001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.publish_records pr
    JOIN public.variants v ON v.id = pr.variant_id
    WHERE v.content_item_id = p_item_id
      AND v.workspace_id = p_workspace_id
      AND pr.status = 'publishing'
  ) THEN
    RAISE EXCEPTION 'Bài đang trong quá trình đăng, không thể xóa lúc này.' USING ERRCODE = '40001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.publish_records pr
    JOIN public.variants v ON v.id = pr.variant_id
    WHERE v.content_item_id = p_item_id
      AND v.workspace_id = p_workspace_id
      AND pr.status = 'success'
      AND COALESCE(pr.delete_status, '') <> 'deleted'
  ) THEN
    RAISE EXCEPTION 'Còn kênh chưa xóa xong trên nền tảng nên chưa thể xóa hẳn bài.' USING ERRCODE = '40001';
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

-- 5. Phân quyền RPC: chỉ cho service_role
REVOKE ALL ON FUNCTION
  public._delete_content_item_cascade_internal(uuid, uuid),
  public.permanently_delete_content_item(uuid, uuid, uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.permanently_delete_content_item(uuid, uuid, uuid)
TO service_role;

COMMIT;
