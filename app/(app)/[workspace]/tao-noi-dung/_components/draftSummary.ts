// Hàm thuần tính câu tóm tắt ngắn gọn cho thanh tiến độ, trạng thái thẻ bài và Báo cáo cách làm bài.
// Không tạo số liệu giả: mọi con số đều tính từ dữ liệu thật của pipeline và bước kiểm tra.
import type { StatusTone } from "@/components/ui";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import type { PipelineStage } from "./pipelineState";

const CHANNEL_PLAIN_NAME: Record<VariantDraft["channel"], string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  email: "Email",
  message: "Tin nhắn",
};

function lowerFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * Tạo đúng 1 dòng trạng thái cho thanh tiến độ khi đang thu gọn.
 * Ví dụ: "Đang viết bài, bước 4 trên 9: xác định tệp khách".
 */
export function formatPipelineStatusLine(
  stages: readonly PipelineStage[],
  quickCheckState: "idle" | "paused" | "passed",
  draftReviewState: "idle" | "ready",
): string {
  const total = stages.length;
  const running = stages.find((s) => s.status === "running");
  if (running) {
    return `Đang viết bài, bước ${running.order} trên ${total}: ${lowerFirst(running.label)}`;
  }

  const errored = stages.find((s) => s.status === "error");
  if (errored) {
    return `Chưa xong ở bước ${errored.order} trên ${total}: ${lowerFirst(errored.label)}`;
  }

  const doneCount = stages.filter((s) => s.status === "done").length;
  if (quickCheckState === "paused") {
    return `Đang tạm dừng để bạn kiểm tra nhanh (bước ${doneCount} trên ${total})`;
  }

  if (draftReviewState === "ready" || (total > 0 && doneCount === total)) {
    return `Đã viết và kiểm tra xong (${total} trên ${total} bước)`;
  }

  return `Đang chuẩn bị viết bài (bước 1 trên ${total})`;
}

export interface DraftStatusSummary {
  /** "Đạt" hoặc "Cần xem N chỗ" (hoặc "Đang kiểm tra" khi chưa có kết quả). */
  label: string;
  tone: StatusTone;
  /** Số chỗ cần xem (cờ mức block hoặc review). */
  count: number;
  blocking: boolean;
}

/**
 * Tính đúng 1 dòng trạng thái cho mỗi thẻ bài từ kết quả kiểm tra thật:
 * "Đạt" nếu không có cờ Chặn/Cần xem, hoặc "Cần xem N chỗ" (N = số cờ block + review).
 */
export function summarizeDraftStatus(review?: DraftReview): DraftStatusSummary {
  if (!review) {
    return { label: "Đang kiểm tra", tone: "draft", count: 0, blocking: false };
  }

  const actionableCount = review.flags.filter(
    (f) => f.severity === "block" || f.severity === "review",
  ).length;

  if (actionableCount === 0) {
    return { label: "Đạt", tone: "ok", count: 0, blocking: false };
  }

  return {
    label: `Cần xem ${actionableCount} chỗ`,
    tone: review.blocking ? "action" : "waiting",
    count: actionableCount,
    blocking: review.blocking,
  };
}

export interface DraftReportSummaryInput {
  channel: VariantDraft["channel"];
  factCount: number;
  knowledgeCount: number;
  review?: DraftReview;
  reviewUsedFallback?: boolean;
  /** MT-P1: chủ đề người dùng đã chọn/nhập ở điểm dừng 1. */
  topic?: string;
}

export const REPORT_TOPIC_MAX_CHARS = 90;

/** Cắt gọn chủ đề dài khi hiện ở dòng tóm tắt báo cáo; bản đầy đủ xem trong "Xem chi tiết". */
export function truncateReportTopic(topic: string, maxChars = REPORT_TOPIC_MAX_CHARS): string {
  const clean = topic.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/**
 * Tạo các dòng báo cáo cách làm bài bằng chữ thường ngày, không chứa mã kỹ thuật (rule_id, F1, tên model).
 * Số liệu hoàn toàn lấy từ dữ liệu thật. Thêm dòng "Chủ đề: ..." khi người dùng có chọn/nhập chủ đề.
 */
export function buildDraftReportLines({
  channel,
  factCount,
  knowledgeCount,
  review,
  reviewUsedFallback = false,
  topic,
}: DraftReportSummaryInput): string[] {
  const lines: string[] = [];
  const cleanTopic = typeof topic === "string" ? truncateReportTopic(topic) : "";
  if (cleanTopic) {
    lines.push(`Chủ đề: ${cleanTopic}`);
  }

  lines.push(
    factCount > 0
      ? `Bài dựa trên ${factCount} ý trong bài gốc`
      : "Bài chưa gắn ý cụ thể từ bài gốc",
  );

  const channelName = CHANNEL_PLAIN_NAME[channel];
  if (!review) {
    lines.push("Đang chờ kết quả kiểm tra");
  } else {
    const actionable = review.flags.filter(
      (f) => f.severity === "block" || f.severity === "review",
    );
    const platformIssues = actionable.filter(
      (f) => f.category === "platform_spec" || f.category === "image",
    ).length;
    const sensitiveIssues = actionable.filter(
      (f) => f.category === "content" || f.category === "grounding",
    ).length;
    const otherIssues = actionable.filter(
      (f) => f.category === "voice" || f.category === "structure",
    ).length;

    const platformPart =
      platformIssues === 0
        ? `đúng quy định ${channelName}`
        : `cần xem ${platformIssues} chỗ quy định ${channelName}`;
    const sensitivePart =
      sensitiveIssues === 0
        ? "không có từ nhạy cảm"
        : `có ${sensitiveIssues} chỗ nội dung cần xem lại`;

    const checkPrefix = reviewUsedFallback
      ? "Đã kiểm tra (dùng bộ kiểm tra dự phòng)"
      : "Đã kiểm tra";
    lines.push(
      otherIssues > 0
        ? `${checkPrefix}: ${platformPart}, ${sensitivePart}, ${otherIssues} lưu ý giọng văn`
        : `${checkPrefix}: ${platformPart}, ${sensitivePart}`,
    );
  }

  if (knowledgeCount > 0) {
    lines.push(`Có tham khảo ${knowledgeCount} tài liệu của thương hiệu`);
  }

  return lines;
}
