-- Khi người duyệt bấm Duyệt bài, tự động xác nhận các cờ mức `review` bỏ qua được
-- (`severity = 'review' AND overridable = true AND overridden_at IS NULL`) của các variant
-- thuộc content_item đó và ghi lịch sử `approval_events` action = 'override_check'.
-- KHÔNG đụng cờ `severity = 'block'` hoặc `overridable = false` (ví dụ quy cách cứng IMG/IG).
-- Áp dụng SAU migration 0005 (và 0006) trong Supabase SQL Editor.
--
-- Cách kiểm tay trong Supabase SQL Editor (bọc trong BEGIN ... ROLLBACK nếu chỉ thử):
-- 1. Chuẩn bị 1 content_item ở trạng thái `pending_review` có variant kèm:
--    - 1 check severity='review', overridable=true, overridden_at IS NULL
--    - 1 check severity='review', overridable=false, overridden_at IS NULL (hoặc severity='block')
-- 2. Gọi:
--    SELECT public.approve_content_item('<workspace_id>', '<item_id>', '<reviewer_user_id>',
--      (SELECT jsonb_object_agg(id::text, content_hash) FROM public.variants
--        WHERE workspace_id = '<workspace_id>' AND content_item_id = '<item_id>'));
-- 3. Kiểm tra bảng `checks`:
--    - Cờ review + overridable=true đã có overridden_by = '<reviewer_user_id>',
--      overridden_at IS NOT NULL, override_reason = 'Người duyệt đã xem khi duyệt'.
--    - Cờ block hoặc overridable=false vẫn giữ overridden_at IS NULL.
-- 4. Kiểm tra bảng `approval_events`:
--    - Có dòng action='approve' cho variant và dòng action='override_check'
--      với comment='Người duyệt đã xem khi duyệt', content_hash_snapshot IS NULL.
-- 5. Nếu không còn cờ block/non-overridable, gọi `public.claim_publish(...)` phải không còn lỗi
--    40001 'unresolved checks'.

BEGIN;

CREATE OR REPLACE FUNCTION public.approve_content_item(
  p_workspace_id uuid, p_item_id uuid, p_actor_id uuid, p_expected_hashes jsonb
) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  actual jsonb;
BEGIN
  PERFORM 1 FROM memberships WHERE workspace_id = p_workspace_id
    AND user_id = p_actor_id AND role IN ('reviewer', 'admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;

  PERFORM 1 FROM content_items WHERE workspace_id = p_workspace_id AND id = p_item_id
    AND status IN ('pending_review', 'approved') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bài không còn chờ duyệt' USING ERRCODE = '40001'; END IF;
  PERFORM 1 FROM variants WHERE workspace_id = p_workspace_id AND content_item_id = p_item_id
    ORDER BY id FOR UPDATE;
  SELECT jsonb_object_agg(id::text, content_hash) INTO actual FROM variants
    WHERE workspace_id = p_workspace_id AND content_item_id = p_item_id;
  IF actual IS NULL OR actual IS DISTINCT FROM p_expected_hashes OR EXISTS (
    SELECT 1 FROM variants WHERE workspace_id = p_workspace_id AND content_item_id = p_item_id
      AND (status NOT IN ('approved', 'pending_review') OR
        content_hash <> approval_hash(body, asset_ids, hashtags))
  ) THEN RAISE EXCEPTION 'Nội dung đã thay đổi' USING ERRCODE = '40001'; END IF;

  INSERT INTO approval_events(workspace_id, content_item_id, variant_id, actor_id, action, content_hash_snapshot)
    SELECT workspace_id, content_item_id, id, p_actor_id, 'approve', content_hash FROM variants
      WHERE workspace_id = p_workspace_id AND content_item_id = p_item_id AND status = 'pending_review';
  UPDATE variants SET status = 'approved', updated_at = now()
    WHERE workspace_id = p_workspace_id AND content_item_id = p_item_id AND status = 'pending_review';
  UPDATE content_items SET status = 'approved', updated_at = now()
    WHERE workspace_id = p_workspace_id AND id = p_item_id AND status <> 'approved';

  WITH acked AS (
    UPDATE checks c
      SET overridden_by = p_actor_id,
          overridden_at = now(),
          override_reason = 'Người duyệt đã xem khi duyệt'
      FROM variants v
      WHERE c.variant_id = v.id
        AND c.workspace_id = p_workspace_id
        AND v.workspace_id = p_workspace_id
        AND v.content_item_id = p_item_id
        AND c.severity = 'review'
        AND c.overridable = true
        AND c.overridden_at IS NULL
      RETURNING c.variant_id
  )
  INSERT INTO approval_events(workspace_id, content_item_id, variant_id, actor_id, action, comment, content_hash_snapshot)
    SELECT p_workspace_id, p_item_id, variant_id, p_actor_id, 'override_check',
           'Người duyệt đã xem khi duyệt', NULL
      FROM acked;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_content_item(uuid,uuid,uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_content_item(uuid,uuid,uuid,jsonb) TO service_role;

COMMIT;
