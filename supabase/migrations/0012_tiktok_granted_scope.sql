-- Store granted OAuth scopes returned by TikTok token endpoint on channel_connections.
-- Idempotent: safe to run multiple times in Supabase SQL Editor.

BEGIN;

ALTER TABLE public.channel_connections
  ADD COLUMN IF NOT EXISTS granted_scope text;

COMMIT;
