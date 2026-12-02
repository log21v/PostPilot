// MT-P1 (D45, D46): trạng thái 9 giai đoạn thật và logic 2 điểm dừng cho màn Tạo nội dung.
// Tách thành hàm thuần để unit test độc lập không cần DOM.
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { SegmentAssessment } from "@/lib/pipeline/assessSegments";
import type { Fact } from "@/lib/pipeline/extractFacts";

export type PipelineStageId =
  | "read_source"
  | "extract_facts"
  | "retrieve_rag"
  | "assess_segments"
  | "write_captions"
  | "optimize_brand"
  | "check_platform"
  | "check_sensitive"
  | "deliver_drafts";

export type PipelineStageStatus = "pending" | "running" | "done" | "paused" | "error";

export interface PipelineStage {
  id: PipelineStageId;
  order: number;
  label: string;
  status: PipelineStageStatus;
  /** 1 dòng kết quả thật sau khi xong (hoặc lý do dừng/lỗi). Không tạo dòng giả. */
  summary: string;
}

export const PIPELINE_STAGE_DEFS: readonly { id: PipelineStageId; order: number; label: string }[] = [
  { id: "read_source", order: 1, label: "Đọc bài gốc / mô tả" },
  { id: "extract_facts", order: 2, label: "Tóm tắt ý chính" },
  { id: "retrieve_rag", order: 3, label: "Tra kho tri thức (dữ liệu mẫu)" },
  { id: "assess_segments", order: 4, label: "Xác định tệp khách" },
  { id: "write_captions", order: 5, label: "Viết caption" },
  { id: "optimize_brand", order: 6, label: "Tối ưu thương hiệu" },
  { id: "check_platform", order: 7, label: "Kiểm chính sách nền tảng" },
  { id: "check_sensitive", order: 8, label: "Kiểm từ ngữ nhạy cảm" },
  { id: "deliver_drafts", order: 9, label: "Gửi bản nháp" },
];

export function createInitialStages(): PipelineStage[] {
  return PIPELINE_STAGE_DEFS.map((def) => ({
    ...def,
    status: "pending",
    summary: "",
  }));
}

export function updateStage(
  stages: readonly PipelineStage[],
  id: PipelineStageId,
  patch: Partial<Pick<PipelineStage, "status" | "summary">>,
): PipelineStage[] {
  return stages.map((stage) => (stage.id === id ? { ...stage, ...patch } : stage));
}

export type QuickCheckPauseReason = "no_facts" | "unclear_segments" | null;

export interface QuickCheckDecision {
  pause: boolean;
  reason: QuickCheckPauseReason;
  unclearSegmentIds: string[];
}

/**
 * D46 — Điểm dừng 1 (Kiểm tra nhanh):
 * Chỉ dừng khi không trích được ý nào (facts.length === 0) hoặc có ít nhất một tệp khách ở trạng thái "unclear".
 * Các trường hợp khác đi thẳng sang viết bài và kiểm tra.
 */
export function evaluateQuickCheckStop(
  facts: readonly Pick<Fact, "id">[],
  segments: readonly Pick<SegmentAssessment, "segment_id" | "status">[],
): QuickCheckDecision {
  if (facts.length === 0) {
    return { pause: true, reason: "no_facts", unclearSegmentIds: [] };
  }
  const unclearSegmentIds = segments.filter((s) => s.status === "unclear").map((s) => s.segment_id);
  if (unclearSegmentIds.length > 0) {
    return { pause: true, reason: "unclear_segments", unclearSegmentIds };
  }
  return { pause: false, reason: null, unclearSegmentIds: [] };
}

export interface ReviewStageSummaries {
  brandSummary: string;
  platformSummary: string;
  sensitiveSummary: string;
  blockingCount: number;
  reviewCount: number;
}

/**
 * Tách kết quả thật từ bước 4 (reviewDraftsAction) thành 1 dòng kết quả cho các vạch
 * Tối ưu thương hiệu, Kiểm chính sách nền tảng, và Kiểm từ ngữ nhạy cảm (không gọi thêm AI).
 */
export function summarizeReviewStages(reviews: readonly DraftReview[]): ReviewStageSummaries {
  let platformFlags = 0;
  let sensitiveFlags = 0;
  let voiceFlags = 0;
  let blockingCount = 0;
  let reviewCount = 0;

  for (const r of reviews) {
    if (r.blocking) blockingCount += 1;
    else if (r.needs_review) reviewCount += 1;
    for (const f of r.flags) {
      if (f.category === "platform_spec") platformFlags += 1;
      else if (f.category === "voice" || f.category === "structure") voiceFlags += 1;
      else sensitiveFlags += 1;
    }
  }

  const brandSummary =
    voiceFlags === 0
      ? "Đã áp giọng văn thương hiệu, không có cờ lệch giọng."
      : `Đã áp giọng văn thương hiệu, có ${voiceFlags} lưu ý về giọng văn/cấu trúc.`;
  const platformSummary =
    platformFlags === 0
      ? "Đạt quy cách độ dài, hashtag và định dạng kênh."
      : `Phát hiện ${platformFlags} cờ quy cách nền tảng cần xem lại.`;
  const sensitiveSummary =
    sensitiveFlags === 0
      ? "Không phát hiện từ ngữ nhạy cảm hoặc thông tin thiếu căn cứ."
      : `Phát hiện ${sensitiveFlags} cờ nội dung/từ ngữ cần xem lại.`;

  return { brandSummary, platformSummary, sensitiveSummary, blockingCount, reviewCount };
}
