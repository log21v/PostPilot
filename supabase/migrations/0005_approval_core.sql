BEGIN;

-- Postgres serializes each scalar and array separately so the compact JSON
-- payload is byte-for-byte identical to contentHash() in lib/approval/hash.ts.
CREATE OR REPLACE FUNCTION public.approval_hash(body text, asset_ids uuid[], hashtags text[])
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog AS $$
  SELECT encode(sha256(convert_to(
    '[' || to_json(body)::text || ',' || array_to_json(asset_ids)::text || ',' ||
    array_to_json(hashtags)::text || ']', 'UTF8')), 'hex');
$$;

-- Future media pickers may change asset_ids without going through the caption RPC.
-- Invalidate the old approval on the same write that changes publication inputs.
CREATE OR REPLACE FUNCTION public.invalidate_variant_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  NEW.content_hash := approval_hash(NEW.body, NEW.asset_ids, NEW.hashtags);
  IF OLD.status = 'approved' THEN
    NEW.status := 'pending_review';
    UPDATE content_items SET status = 'pending_review', updated_at = now()
      WHERE id = OLD.content_item_id AND workspace_id = OLD.workspace_id;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER invalidate_variant_approval_on_edit
BEFORE UPDATE OF body, asset_ids, hashtags ON public.variants
FOR EACH ROW WHEN (OLD.body IS DISTINCT FROM NEW.body OR
                   OLD.asset_ids IS DISTINCT FROM NEW.asset_ids OR
                   OLD.hashtags IS DISTINCT FROM NEW.hashtags)
EXECUTE FUNCTION public.invalidate_variant_approval();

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
END;
$$;

CREATE OR REPLACE FUNCTION public.edit_variant_caption(
  p_workspace_id uuid, p_item_id uuid, p_actor_id uuid, p_variant_id uuid, p_expected_hash text, p_body text
) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  original variants;
  new_hash text;
BEGIN
  PERFORM 1 FROM memberships WHERE workspace_id = p_workspace_id AND user_id = p_actor_id
    AND role IN ('editor','admin') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM content_items WHERE id = p_item_id AND workspace_id = p_workspace_id
    AND status IN ('approved','pending_review') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bài đã đổi trạng thái' USING ERRCODE = '40001'; END IF;
  SELECT * INTO original FROM variants WHERE id = p_variant_id AND content_item_id = p_item_id
    AND workspace_id = p_workspace_id AND status IN ('approved','pending_review') FOR UPDATE;
  IF NOT FOUND OR original.content_hash IS DISTINCT FROM p_expected_hash THEN
    RAISE EXCEPTION 'Nội dung đã thay đổi' USING ERRCODE = '40001';
  END IF;
  IF p_body IS NULL OR btrim(p_body) = '' THEN RAISE EXCEPTION 'Thiếu nội dung' USING ERRCODE = '22023'; END IF;
  IF original.body = p_body THEN RETURN; END IF;
  new_hash := approval_hash(p_body, original.asset_ids, original.hashtags);
  UPDATE variants SET body = p_body, content_hash = new_hash, status = 'pending_review',
    version = version + 1, updated_at = now() WHERE id = p_variant_id;
  UPDATE content_items SET status = 'pending_review', updated_at = now() WHERE id = p_item_id;
  IF original.status = 'approved' THEN
    INSERT INTO approval_events(workspace_id,content_item_id,variant_id,actor_id,action,content_hash_snapshot)
      VALUES (p_workspace_id,p_item_id,p_variant_id,p_actor_id,'reopen',new_hash);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_content_item(uuid,uuid,uuid,jsonb),
  public.edit_variant_caption(uuid,uuid,uuid,uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_content_item(uuid,uuid,uuid,jsonb),
  public.edit_variant_caption(uuid,uuid,uuid,uuid,text,text) TO service_role;
COMMIT;
