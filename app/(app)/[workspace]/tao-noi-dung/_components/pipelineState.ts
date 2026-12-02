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

/** Hai điểm dừng chủ động trong luồng: sau bước 2 (chọn chủ đề + ý chính) và sau bước 4 (xem nhóm khách). */
export type PipelinePausePoint = "none" | "topic_facts" | "segments";

export interface PipelineStage {
  id: PipelineStageId;
  order: number;
  label: string;
  /** Câu giải thích ngắn bằng chữ thường ngày cho tooltip icon "i". */
  description: string;
  status: PipelineStageStatus;
  /** 1 dòng kết quả thật sau khi xong (hoặc lý do dừng/lỗi). Không tạo dòng giả. */
  summary: string;
}

export const PIPELINE_STAGE_DEFS: readonly {
  id: PipelineStageId;
  order: number;
  label: string;
  description: string;
}[] = [
  {
    id: "read_source",
    order: 1,
    label: "Đang đọc bài viết hoặc mô tả của bạn",
    description: "PostPilot đang xem nội dung bạn đưa ra để nắm được mong muốn của bạn.",
  },
  {
    id: "extract_facts",
    order: 2,
    label: "Tóm tắt ý chính",
    description: "PostPilot rút ra các thông tin quan trọng nhất từ bài gốc để giữ đúng sự thật.",
  },
  {
    id: "retrieve_rag",
    order: 3,
    label: "Kiểm tra kho dữ liệu",
    description: "PostPilot tra lại tài liệu và bài mẫu của thương hiệu để viết đúng thông tin và giọng văn.",
  },
  {
    id: "assess_segments",
    order: 4,
    label: "Xác định tệp khách hàng",
    description: "PostPilot xem tin này ảnh hưởng tới nhóm khách nào để viết cho phù hợp.",
  },
  {
    id: "write_captions",
    order: 5,
    label: "Đang viết nội dung",
    description: "PostPilot soạn bài nháp riêng cho từng kênh bạn đã chọn.",
  },
  {
    id: "optimize_brand",
    order: 6,
    label: "Tối ưu hóa nội dung theo thương hiệu",
    description: "PostPilot rà lại cách xưng hô và giọng văn cho đúng phong cách thương hiệu của bạn.",
  },
  {
    id: "check_platform",
    order: 7,
    label: "Kiểm tra chính sách nền tảng",
    description: "PostPilot kiểm tra độ dài bài viết, thẻ từ khóa và quy định của từng mạng xã hội.",
  },
  {
    id: "check_sensitive",
    order: 8,
    label: "Kiểm tra từ ngữ và chủ đề nhạy cảm",
    description: "PostPilot rà soát từ ngữ chưa phù hợp hoặc thông tin thiếu căn cứ từ bài gốc.",
  },
  {
    id: "deliver_drafts",
    order: 9,
    label: "Đang hoàn thiện bản nháp",
    description: "PostPilot hoàn tất và lưu các bản nháp để bạn đọc lại trước khi gửi duyệt.",
  },
];

export interface ActivePipelineProgress {
  title: string;
  stepNumber: number;
  total: number;
  stageLabel: string;
  stageDescription: string;
  status: "running" | "done" | "paused" | "error";
}

/**
 * Tính trạng thái hiện tại cho thẻ tiến độ gọn dạng vòng tròn (N/9) từ dữ liệu thật của các bước.
 */
export function getActivePipelineProgress(
  stages: readonly PipelineStage[],
  quickCheckState: "idle" | "paused" | "passed",
  draftReviewState: "idle" | "ready",
  pausePoint: PipelinePausePoint = "none",
): ActivePipelineProgress {
  const total = stages.length;
  const fallbackStage = stages[0] ?? {
    id: "read_source" as PipelineStageId,
    order: 1,
    label: PIPELINE_STAGE_DEFS[0].label,
    description: PIPELINE_STAGE_DEFS[0].description,
    status: "pending" as PipelineStageStatus,
    summary: "",
  };

  const errored = stages.find((s) => s.status === "error");
  if (errored) {
    return {
      title: "PostPilot gặp trục trặc",
      stepNumber: errored.order,
      total,
      stageLabel: errored.label,
      stageDescription: errored.summary || errored.description,
      status: "error",
    };
  }

  const running = stages.find((s) => s.status === "running");
  if (running) {
    return {
      title: "PostPilot đang xử lý",
      stepNumber: running.order,
      total,
      stageLabel: running.label,
      stageDescription: running.description,
      status: "running",
    };
  }

  const doneCount = stages.filter((s) => s.status === "done").length;
  if (quickCheckState === "paused") {
    const explicitPaused = stages.find((s) => s.status === "paused");
    const targetStage =
      explicitPaused ??
      (pausePoint === "topic_facts"
        ? stages.find((s) => s.id === "extract_facts")
        : stages.find((s) => s.id === "assess_segments")) ??
      fallbackStage;
    const stepNumber =
      pausePoint === "segments"
        ? Math.max(doneCount, targetStage.order)
        : Math.max(1, doneCount);
    return {
      title: "PostPilot tạm dừng để bạn kiểm tra",
      stepNumber,
      total,
      stageLabel: targetStage.label,
      stageDescription: targetStage.description,
      status: "paused",
    };
  }

  if (draftReviewState === "ready" || (total > 0 && doneCount === total)) {
    const lastStage = stages[stages.length - 1] ?? fallbackStage;
    return {
      title: "PostPilot đã xử lý xong",
      stepNumber: total,
      total,
      stageLabel: lastStage.label,
      stageDescription: lastStage.description,
      status: "done",
    };
  }

  return {
    title: "PostPilot đang xử lý",
    stepNumber: 1,
    total,
    stageLabel: fallbackStage.label,
    stageDescription: fallbackStage.description,
    status: "running",
  };
}

const VISIBLE_STAGE_RANK: Record<Exclude<PipelineStageStatus, "pending">, number> = {
  done: 0,
  paused: 1,
  error: 2,
  running: 3,
};

/**
 * Danh sách các bước hiện dần trong thẻ tiến độ:
 * - Giữ các bước đã xong nối tiếp nhau theo thứ tự.
 * - Bước tạm dừng / lỗi / đang chạy nằm ở cuối danh sách.
 * - Không hiện các bước chưa tới (pending) để tránh danh sách dài giả.
 */
export function getVisiblePipelineStages(stages: readonly PipelineStage[]): PipelineStage[] {
  const active = stages.filter((s) => s.status !== "pending");
  if (active.length === 0) return stages.length > 0 ? [stages[0]] : [];
  return [...active].sort((a, b) => {
    const rankA = VISIBLE_STAGE_RANK[a.status as Exclude<PipelineStageStatus, "pending">];
    const rankB = VISIBLE_STAGE_RANK[b.status as Exclude<PipelineStageStatus, "pending">];
    if (rankA !== rankB) return rankA - rankB;
    return a.order - b.order;
  });
}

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

export type QuickCheckPauseReason = "no_facts" | "unclear_segments" | "confirm_segments" | null;

export interface QuickCheckDecision {
  pause: boolean;
  reason: QuickCheckPauseReason;
  unclearSegmentIds: string[];
}

/**
 * D46 — Điểm dừng 2 (Xác định tệp khách hàng, sau bước 4):
 * Luôn dừng để người dùng xem lại/chỉnh trạng thái nhóm khách trước khi viết bài
 * (kể cả khi không có nhóm "unclear"). Vẫn phân biệt lý do để hiện lời nhắc phù hợp.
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
  return { pause: true, reason: "confirm_segments", unclearSegmentIds: [] };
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
