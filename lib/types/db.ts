// Người giữ: Ngân (C04), dùng chung với Thùy (hợp đồng schema DB — sửa phải báo nhau).
// Schema DB: migrations 0001–0006.

/** Trạng thái nội dung (8 trạng thái gốc GIC_01 §8 + 'cancelled' cho mục Bản nháp > Đã hủy). */
export type ContentStatus =
  | "draft"
  | "pending_review"
  | "changes_requested"
  | "approved"
  | "scheduled"
  | "publishing"
  | "published"
  | "error"
  | "cancelled";

/** Trạng thái riêng cho bản nháp email/tin nhắn theo GIC_01 §8. */
export type DraftMessageStatus = "draft" | "pending_review" | "approved" | "exported";

export type MembershipRole = "editor" | "reviewer" | "specialist" | "admin";

/** Mức cờ kiểm tra theo D24: block chặn gửi duyệt, review chặn đăng, info không chặn. */
export type CheckSeverity = "block" | "review" | "info";

export type CheckCategory = "platform_spec" | "content" | "grounding" | "structure" | "voice" | "image";

export type ChannelType = "facebook" | "instagram" | "tiktok";

export type VariantChannel = ChannelType | "email" | "message";

export type SourceType = "url" | "text" | "idea";

export type SegmentAssessmentStatus =
  | "applies"
  | "not_applicable"
  | "conditional"
  | "other_product"
  | "unclear";

export type AllowedImageMimeType = "image/jpeg" | "image/png" | "image/webp";

export type AllowedVideoMimeType = "video/mp4" | "video/quicktime";

export type AllowedMediaMimeType = AllowedImageMimeType | AllowedVideoMimeType;

export type AssetKind = "original" | "edited" | "video";

export type ApprovalAction =
  | "submit"
  | "approve"
  | "request_changes"
  | "reject"
  | "override_check"
  | "reopen"
  | "edited"
  | "cancel"
  | "restore"
  | "deleted_remote";

export type ScheduleJobStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled"
  | "needs_review";

export type PublishRecordStatus = "publishing" | "success" | "failed";

export type PublishDeleteStatus = "pending" | "deleted" | "manual_required" | "failed";

export type KnowledgeDocType = "brand_guide" | "brief" | "sample_post" | "faq";

export type KnowledgeDocStatus = "draft" | "approved" | "expired" | "revoked";

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  created_at: string;
  updated_at: string;
}

export interface Membership {
  id: string;
  user_id: string;
  workspace_id: string;
  role: MembershipRole;
  created_at: string;
}

export interface BrandProfile {
  id: string;
  workspace_id: string;
  tone_of_voice: string;
  personality: string;
  do_words: string[];
  dont_words: string[];
  footer_text: string;
  updated_at: string;
  /** Migration 0014: hồ sơ doanh nghiệp (thông tin nhập, hồ sơ AI suy ra, trạng thái xác nhận). */
  business_input?: unknown | null;
  ai_profile?: unknown | null;
  profile_status?: "none" | "draft" | "confirmed";
  profile_model?: string | null;
  generated_at?: string | null;
  confirmed_at?: string | null;
  confirmed_by?: string | null;
}

export interface AudienceSegment {
  code: string;
  id: string;
  workspace_id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface ChannelConnection {
  id: string;
  workspace_id: string;
  channel: ChannelType;
  page_id: string | null;
  ig_id: string | null;
  open_id?: string | null;
  account_name: string;
  token_encrypted: string;
  token_expires_at: string | null;
  refresh_token_encrypted?: string | null;
  refresh_token_expires_at?: string | null;
  granted_scope?: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Source {
  id: string;
  workspace_id: string;
  type: SourceType;
  title: string;
  publisher: string;
  published_date: string | null;
  url: string | null;
  raw_text: string;
  cleaned_text: string;
  created_by: string | null;
  created_at: string;
}

export interface Fact {
  id: string;
  workspace_id: string;
  source_id: string;
  fact_code: string;
  type: "product" | "metric" | "condition" | "date" | "availability" | "other";
  qualifiers: string;
  claim: string;
  quote: string;
  confidence: string;
  created_at: string;
}

export interface SegmentAssessment {
  id: string;
  workspace_id: string;
  source_id: string;
  segment_id: string;
  status: SegmentAssessmentStatus;
  conditions: string[];
  open_questions: string[];
  updated_by: string | null;
  specialist_note_by: string | null;
  specialist_note_at: string | null;
  reason: string;
  evidence_fact_ids: string[];
  specialist_note: string | null;
  updated_at: string;
}

export interface ContentItem {
  id: string;
  workspace_id: string;
  source_id: string | null;
  mode: string;
  campaign: string | null;
  title: string;
  status: ContentStatus;
  created_by: string | null;
  canceled_at?: string | null;
  canceled_by?: string | null;
  cancel_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Asset {
  id: string;
  workspace_id: string;
  storage_path: string;
  original_asset_id: string | null;
  kind: AssetKind;
  mime_type: AllowedMediaMimeType;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  duration_seconds?: number | null;
  thumbnail_asset_id?: string | null;
  rights_status: string;
  has_identifiable_people: boolean;
  created_by: string | null;
  created_at: string;
}

export interface VariantEvidence {
  claim: string;
  source_id?: string;
  fact_id?: string;
  chunk_id?: string;
}

export interface Variant {
  id: string;
  workspace_id: string;
  content_item_id: string;
  channel: VariantChannel;
  segment_id: string | null;
  version: number;
  body: string;
  subject: string;
  cta: string;
  fact_ids_used: string[];
  hashtags: string[];
  asset_ids: string[];
  evidence: VariantEvidence[];
  content_hash: string;
  status: ContentStatus;
  draft_message_status: DraftMessageStatus | null;
  created_at: string;
  updated_at: string;
}

export interface Check {
  id: string;
  workspace_id: string;
  variant_id: string;
  rule_id: string;
  category: CheckCategory;
  detected_by: "code" | "gemini" | "image" | null;
  severity: CheckSeverity;
  evidence: string;
  explanation: string;
  suggestion: string;
  overridable: boolean;
  overridden_by: string | null;
  overridden_at: string | null;
  override_reason: string | null;
  created_at: string;
}

export interface ApprovalEvent {
  id: string;
  workspace_id: string;
  content_item_id: string;
  variant_id: string | null;
  actor_id: string;
  action: ApprovalAction;
  comment: string | null;
  content_hash_snapshot: string | null;
  created_at: string;
}

export interface ScheduleJob {
  id: string;
  workspace_id: string;
  content_item_id: string;
  variant_id: string;
  scheduled_at: string;
  status: ScheduleJobStatus;
  attempts: number;
  last_error: string | null;
  created_by: string | null;
  scheduled_by?: string | null;
  tiktok_privacy_level?: string | null;
  locked_at?: string | null;
  next_retry_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublishRecord {
  id: string;
  workspace_id: string;
  variant_id: string;
  schedule_job_id: string | null;
  channel: ChannelType;
  platform_post_id: string | null;
  publish_id?: string | null;
  privacy_level?: string | null;
  status: PublishRecordStatus;
  error: string | null;
  idempotency_key: string;
  published_at: string | null;
  delete_status?: PublishDeleteStatus | null;
  deleted_at?: string | null;
  delete_error?: string | null;
  deleted_by?: string | null;
  created_at: string;
}

export interface MetricSnapshot {
  id: string;
  workspace_id: string;
  publish_record_id: string;
  variant_id: string;
  views?: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
  permalink?: string | null;
  captured_at: string;
}

export interface AccountMetricDaily {
  id: string;
  workspace_id: string;
  platform: ChannelType;
  metric: string;
  day: string;
  value: number | null;
  fetched_at: string;
}

export interface WorkspaceMetricsSync {
  workspace_id: string;
  last_synced_at: string | null;
  last_error: string | null;
  locked_until: string | null;
  permission_denied_channels: ChannelType[];
}

export interface KnowledgeDocument {
  id: string;
  workspace_id: string;
  type: KnowledgeDocType;
  title: string;
  status: KnowledgeDocStatus;
  version: number;
  effective_from: string | null;
  effective_until: string | null;
  rights_status: string;
  approved_by: string | null;
  approved_at: string | null;
  source_url_or_path: string | null;
  content_hash: string;
  engagement_score: number | null;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeChunk {
  id: string;
  document_id: string;
  workspace_id: string;
  section: string;
  text: string;
  created_at: string;
}
