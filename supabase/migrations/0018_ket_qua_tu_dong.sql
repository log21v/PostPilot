-- Kết quả trực quan & Tự động cập nhật số liệu mỗi 10 phút.
-- Chạy SAU 0017. Idempotent (an toàn khi chạy lại nhiều lần). KHÔNG dùng ALTER TYPE ADD VALUE.
-- RLS bật trên mọi bảng mới, KHÔNG tạo policy (truy cập qua service_role ở server).

BEGIN;

-- 1. Bảng số liệu cấp tài khoản / Page theo ngày (để vẽ đồ thị xu hướng & tính % thay đổi)
CREATE TABLE IF NOT EXISTS public.account_metric_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('facebook', 'instagram', 'tiktok')),
  metric text NOT NULL,
  day date NOT NULL,
  value numeric NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_account_metric_daily UNIQUE (workspace_id, platform, metric, day)
);

CREATE INDEX IF NOT EXISTS idx_account_metric_daily_ws_platform_day
  ON public.account_metric_daily (workspace_id, platform, day DESC);

ALTER TABLE public.account_metric_daily ENABLE ROW LEVEL SECURITY;

-- 2. Bảng theo dõi đồng bộ số liệu định kỳ theo thương hiệu (mỗi 10 phút)
CREATE TABLE IF NOT EXISTS public.workspace_metrics_sync (
  workspace_id uuid PRIMARY KEY REFERENCES public.workspaces(id) ON DELETE CASCADE,
  last_synced_at timestamptz NULL,
  last_error text NULL,
  locked_until timestamptz NULL,
  permission_denied_channels text[] NOT NULL DEFAULT '{}'
);

ALTER TABLE public.workspace_metrics_sync
  ADD COLUMN IF NOT EXISTS permission_denied_channels text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.workspace_metrics_sync ENABLE ROW LEVEL SECURITY;

-- 3. RPC nhận tối đa p_limit workspace đủ hạn đồng bộ (dùng FOR UPDATE SKIP LOCKED, chỉ service_role)
CREATE OR REPLACE FUNCTION public.claim_workspaces_for_metrics_sync(
  p_interval_minutes integer DEFAULT 10,
  p_limit integer DEFAULT 2
) RETURNS TABLE (workspace_id uuid)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  v_interval integer := GREATEST(COALESCE(p_interval_minutes, 10), 1);
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 2), 1), 20);
  v_ws_id uuid;
BEGIN
  -- Đảm bảo mọi workspace đang có kênh hoạt động đều có hàng theo dõi
  INSERT INTO public.workspace_metrics_sync (workspace_id)
  SELECT DISTINCT cc.workspace_id
  FROM public.channel_connections cc
  WHERE cc.status = 'active'
    AND cc.channel IN ('facebook', 'instagram', 'tiktok')
  ON CONFLICT (workspace_id) DO NOTHING;

  FOR v_ws_id IN
    SELECT wms.workspace_id
    FROM public.workspace_metrics_sync wms
    WHERE (wms.last_synced_at IS NULL OR wms.last_synced_at <= now() - make_interval(mins => v_interval))
      AND (wms.locked_until IS NULL OR wms.locked_until <= now())
      AND EXISTS (
        SELECT 1
        FROM public.channel_connections cc
        WHERE cc.workspace_id = wms.workspace_id
          AND cc.status = 'active'
          AND cc.channel IN ('facebook', 'instagram', 'tiktok')
      )
    ORDER BY wms.last_synced_at ASC NULLS FIRST
    LIMIT v_limit
    FOR UPDATE OF wms SKIP LOCKED
  LOOP
    UPDATE public.workspace_metrics_sync
    SET locked_until = now() + interval '5 minutes'
    WHERE public.workspace_metrics_sync.workspace_id = v_ws_id;

    workspace_id := v_ws_id;
    RETURN NEXT;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION
  public.claim_workspaces_for_metrics_sync(integer, integer)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.claim_workspaces_for_metrics_sync(integer, integer)
TO service_role;

COMMIT;
