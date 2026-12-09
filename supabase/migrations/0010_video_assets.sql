-- Video assets support: mp4/mov (<= 45 MB), kind='video', duration_seconds, thumbnail_asset_id.
-- Idempotent: safe to run multiple times in Supabase SQL Editor.

BEGIN;

ALTER TABLE assets DROP CONSTRAINT IF EXISTS assets_mime_type_check;
ALTER TABLE assets
  ADD CONSTRAINT assets_mime_type_check
  CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'));

ALTER TABLE assets DROP CONSTRAINT IF EXISTS assets_kind_check;
ALTER TABLE assets
  ADD CONSTRAINT assets_kind_check
  CHECK (kind IN ('original', 'edited', 'video'));

ALTER TABLE assets
  ADD COLUMN IF NOT EXISTS duration_seconds real;

ALTER TABLE assets DROP CONSTRAINT IF EXISTS assets_duration_seconds_check;
ALTER TABLE assets
  ADD CONSTRAINT assets_duration_seconds_check
  CHECK (duration_seconds IS NULL OR duration_seconds > 0);

ALTER TABLE assets
  ADD COLUMN IF NOT EXISTS thumbnail_asset_id uuid REFERENCES assets(id) ON DELETE SET NULL;

UPDATE storage.buckets
SET
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/quicktime'
  ],
  file_size_limit = 47185920
WHERE id = 'media';

COMMIT;
