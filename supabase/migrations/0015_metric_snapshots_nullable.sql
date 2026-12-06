-- Người viết: Thùy (C16, tab Kết quả, 06/12/2026). Chạy SAU 0014. Chạy lại nhiều lần không lỗi.
-- Lý do: Graph API không phải lúc nào cũng trả đủ số (vd token thiếu quyền read_insights → không có lượt xem;
-- Instagram chưa có quyền insights → không có lượt lưu, chia sẻ). "Chưa đọc được" phải khác "bằng 0",
-- nên các cột số cho phép NULL. Thêm lượt xem (views) và link bài gốc (permalink) lấy cùng lúc.

ALTER TABLE public.metric_snapshots ALTER COLUMN reach DROP NOT NULL;
ALTER TABLE public.metric_snapshots ALTER COLUMN likes DROP NOT NULL;
ALTER TABLE public.metric_snapshots ALTER COLUMN comments DROP NOT NULL;
ALTER TABLE public.metric_snapshots ALTER COLUMN saves DROP NOT NULL;
ALTER TABLE public.metric_snapshots ALTER COLUMN shares DROP NOT NULL;

ALTER TABLE public.metric_snapshots ALTER COLUMN reach DROP DEFAULT;
ALTER TABLE public.metric_snapshots ALTER COLUMN likes DROP DEFAULT;
ALTER TABLE public.metric_snapshots ALTER COLUMN comments DROP DEFAULT;
ALTER TABLE public.metric_snapshots ALTER COLUMN saves DROP DEFAULT;
ALTER TABLE public.metric_snapshots ALTER COLUMN shares DROP DEFAULT;

ALTER TABLE public.metric_snapshots ADD COLUMN IF NOT EXISTS views integer;
ALTER TABLE public.metric_snapshots ADD COLUMN IF NOT EXISTS permalink text;

-- Trang Kết quả đọc bản mới nhất của từng bài theo workspace.
CREATE INDEX IF NOT EXISTS idx_metric_snapshots_workspace_record_time
  ON public.metric_snapshots (workspace_id, publish_record_id, captured_at DESC);
