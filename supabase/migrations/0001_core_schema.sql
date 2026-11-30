-- C04 (N1): Core schema — enums and 16 core tables
-- Idempotent: safe to run multiple times in Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE content_status AS ENUM (
    'draft',
    'pending_review',
    'changes_requested',
    'approved',
    'scheduled',
    'publishing',
    'published',
    'error'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE draft_message_status AS ENUM (
    'draft',
    'pending_review',
    'approved',
    'exported'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE membership_role AS ENUM (
    'editor',
    'reviewer',
    'specialist',
    'admin'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE check_severity AS ENUM (
    'block',
    'review',
    'info'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Workspaces & Memberships
CREATE TABLE IF NOT EXISTS workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  role membership_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, workspace_id)
);

CREATE TABLE IF NOT EXISTS brand_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES workspaces(id) ON DELETE CASCADE,
  tone_of_voice text NOT NULL DEFAULT '',
  personality text NOT NULL DEFAULT '',
  do_words text[] NOT NULL DEFAULT '{}',
  dont_words text[] NOT NULL DEFAULT '{}',
  footer_text text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audience_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS channel_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('facebook', 'instagram')),
  page_id text,
  ig_id text,
  account_name text NOT NULL DEFAULT '',
  token_encrypted text NOT NULL,
  token_expires_at timestamptz,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Sources, Facts & Segment Assessments
CREATE TABLE IF NOT EXISTS sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('url', 'text', 'idea')),
  url text,
  raw_text text NOT NULL,
  cleaned_text text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  fact_code text NOT NULL CHECK (fact_code ~ '^F[0-9]+$'),
  claim text NOT NULL,
  quote text NOT NULL,
  confidence text NOT NULL DEFAULT 'high',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id, fact_code)
);

CREATE TABLE IF NOT EXISTS segment_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  segment_id uuid NOT NULL REFERENCES audience_segments(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('applicable', 'conditional', 'other_product', 'unclear')),
  reason text NOT NULL DEFAULT '',
  evidence_fact_ids uuid[] NOT NULL DEFAULT '{}',
  specialist_note text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id, segment_id)
);

-- 4. Content Items, Assets, Variants & Checks
CREATE TABLE IF NOT EXISTS content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  source_id uuid REFERENCES sources(id) ON DELETE SET NULL,
  mode text NOT NULL DEFAULT 'update',
  campaign text,
  title text NOT NULL DEFAULT '',
  status content_status NOT NULL DEFAULT 'draft',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  original_asset_id uuid REFERENCES assets(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'original' CHECK (kind IN ('original', 'edited')),
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  width integer,
  height integer,
  size_bytes integer,
  rights_status text NOT NULL DEFAULT 'owned',
  has_identifiable_people boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  content_item_id uuid NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('facebook', 'instagram', 'email', 'message')),
  segment_id uuid REFERENCES audience_segments(id) ON DELETE SET NULL,
  version integer NOT NULL DEFAULT 1,
  body text NOT NULL DEFAULT '',
  hashtags text[] NOT NULL DEFAULT '{}',
  asset_ids uuid[] NOT NULL DEFAULT '{}',
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  content_hash text NOT NULL,
  status content_status NOT NULL DEFAULT 'draft',
  draft_message_status draft_message_status,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  rule_id text NOT NULL,
  category text NOT NULL CHECK (category IN ('platform_spec', 'content')),
  severity check_severity NOT NULL,
  evidence text NOT NULL DEFAULT '',
  explanation text NOT NULL DEFAULT '',
  suggestion text NOT NULL DEFAULT '',
  overridable boolean NOT NULL DEFAULT false,
  overridden_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  overridden_at timestamptz,
  override_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Approval, Scheduling, Publishing & Metrics
CREATE TABLE IF NOT EXISTS approval_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  content_item_id uuid NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES variants(id) ON DELETE SET NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('submit', 'approve', 'request_changes', 'reject', 'override_check', 'reopen')),
  comment text,
  content_hash_snapshot text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS schedule_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  content_item_id uuid NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS publish_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  schedule_job_id uuid REFERENCES schedule_jobs(id) ON DELETE SET NULL,
  channel text NOT NULL CHECK (channel IN ('facebook', 'instagram')),
  platform_post_id text,
  status text NOT NULL CHECK (status IN ('success', 'failed')),
  error text,
  idempotency_key text NOT NULL UNIQUE,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS metric_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  publish_record_id uuid NOT NULL REFERENCES publish_records(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  reach integer NOT NULL DEFAULT 0,
  likes integer NOT NULL DEFAULT 0,
  comments integer NOT NULL DEFAULT 0,
  saves integer NOT NULL DEFAULT 0,
  shares integer NOT NULL DEFAULT 0,
  captured_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Indexes
CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON memberships (user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_workspace_id ON memberships (workspace_id);
CREATE INDEX IF NOT EXISTS idx_channel_connections_workspace ON channel_connections (workspace_id);
CREATE INDEX IF NOT EXISTS idx_sources_workspace ON sources (workspace_id);
CREATE INDEX IF NOT EXISTS idx_facts_source ON facts (source_id);
CREATE INDEX IF NOT EXISTS idx_content_items_workspace_status ON content_items (workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_assets_workspace ON assets (workspace_id);
CREATE INDEX IF NOT EXISTS idx_variants_content_item ON variants (content_item_id);
CREATE INDEX IF NOT EXISTS idx_checks_variant ON checks (variant_id);
CREATE INDEX IF NOT EXISTS idx_approval_events_content_item ON approval_events (content_item_id);
CREATE INDEX IF NOT EXISTS idx_schedule_jobs_due ON schedule_jobs (status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_publish_records_variant ON publish_records (variant_id);
CREATE INDEX IF NOT EXISTS idx_metric_snapshots_variant ON metric_snapshots (variant_id);
