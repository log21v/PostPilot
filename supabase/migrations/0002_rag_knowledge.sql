-- C04 (N1): RAG level-0 knowledge tables (K1 §3)
-- Idempotent: safe to run multiple times in Supabase SQL Editor.

DO $$ BEGIN
  CREATE TYPE knowledge_doc_type AS ENUM (
    'brand_guide',
    'brief',
    'sample_post',
    'faq'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE knowledge_doc_status AS ENUM (
    'draft',
    'approved',
    'expired',
    'revoked'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS knowledge_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  type knowledge_doc_type NOT NULL,
  title text NOT NULL,
  status knowledge_doc_status NOT NULL DEFAULT 'draft',
  version integer NOT NULL DEFAULT 1,
  effective_from timestamptz,
  effective_until timestamptz,
  rights_status text NOT NULL DEFAULT 'owned',
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  source_url_or_path text,
  content_hash text NOT NULL,
  engagement_score numeric(10, 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  section text NOT NULL DEFAULT '',
  text text NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce(section, '') || ' ' || coalesce(text, ''))
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_documents_lookup
  ON knowledge_documents (workspace_id, status, type);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_workspace
  ON knowledge_chunks (workspace_id, document_id);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_tsv
  ON knowledge_chunks USING GIN (tsv);
