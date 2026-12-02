-- C06: giữ chỉ số gốc của bài mẫu và giờ đăng theo giờ Việt Nam.
-- Chạy sau 0006 bằng SQL Editor. Không tạo policy; bảng cũ vẫn bật RLS.
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS reach bigint;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS likes bigint;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS comments bigint;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS shares bigint;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS saves bigint;
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS sentiment text;
ALTER TABLE knowledge_documents DROP CONSTRAINT IF EXISTS knowledge_documents_engagement_counts_check;
ALTER TABLE knowledge_documents ADD CONSTRAINT knowledge_documents_engagement_counts_check
  CHECK (reach >= 0 AND likes >= 0 AND comments >= 0 AND shares >= 0 AND saves >= 0);

ALTER TABLE brand_profiles ADD COLUMN IF NOT EXISTS preferred_publish_times text[] NOT NULL DEFAULT '{}';
