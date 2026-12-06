-- TikTok channel support: open channel CHECK constraints, add TikTok OAuth & publish columns,
-- and allow 'tiktok' in claim_publish RPC.
-- Idempotent: safe to run multiple times in Supabase SQL Editor.

BEGIN;

-- 1. Open channel CHECK constraints to include 'tiktok'
ALTER TABLE public.channel_connections DROP CONSTRAINT IF EXISTS channel_connections_channel_check;
ALTER TABLE public.channel_connections
  ADD CONSTRAINT channel_connections_channel_check
  CHECK (channel IN ('facebook', 'instagram', 'tiktok'));

ALTER TABLE public.variants DROP CONSTRAINT IF EXISTS variants_channel_check;
ALTER TABLE public.variants
  ADD CONSTRAINT variants_channel_check
  CHECK (channel IN ('facebook', 'instagram', 'tiktok', 'email', 'message'));

ALTER TABLE public.publish_records DROP CONSTRAINT IF EXISTS publish_records_channel_check;
ALTER TABLE public.publish_records
  ADD CONSTRAINT publish_records_channel_check
  CHECK (channel IN ('facebook', 'instagram', 'tiktok'));

-- 2. Add TikTok OAuth columns on channel_connections
ALTER TABLE public.channel_connections
  ADD COLUMN IF NOT EXISTS open_id text;

ALTER TABLE public.channel_connections
  ADD COLUMN IF NOT EXISTS refresh_token_encrypted text;

ALTER TABLE public.channel_connections
  ADD COLUMN IF NOT EXISTS refresh_token_expires_at timestamptz;

-- 3. Add TikTok publish tracking columns on publish_records
ALTER TABLE public.publish_records
  ADD COLUMN IF NOT EXISTS publish_id text;

ALTER TABLE public.publish_records
  ADD COLUMN IF NOT EXISTS privacy_level text;

-- 4. Update claim_publish RPC to allow 'tiktok' alongside 'facebook' and 'instagram'
CREATE OR REPLACE FUNCTION public.claim_publish(
  p_workspace_id uuid, p_variant_id uuid, p_actor_id uuid, p_key text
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
    AND status = 'approved' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not approved' USING ERRCODE = '40001'; END IF;
  SELECT * INTO v FROM public.variants WHERE id = p_variant_id AND workspace_id = p_workspace_id
    FOR UPDATE;
  IF NOT FOUND OR v.status <> 'approved' OR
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

  INSERT INTO public.publish_records(workspace_id,variant_id,channel,idempotency_key,status)
    VALUES (p_workspace_id,p_variant_id,v.channel,p_key,'publishing')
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
    UPDATE public.publish_records SET status = 'publishing', error = NULL
      WHERE id = r.id;
    RETURN QUERY SELECT 'claimed'::text, r.id, NULL::text;
  ELSE
    RETURN QUERY SELECT 'busy'::text, r.id, NULL::text;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_publish(uuid,uuid,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_publish(uuid,uuid,uuid,text) TO service_role;

COMMIT;
