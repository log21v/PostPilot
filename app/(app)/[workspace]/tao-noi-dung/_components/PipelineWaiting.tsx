"use client";
// Khối chờ nhẹ có animation SVG inline (cây bút viết + chấm nhún nhảy), đổi câu vui theo bước đang chạy.
// Tôn trọng prefers-reduced-motion qua CSS trong app/globals.css.
import type { PipelineStage, PipelineStageId } from "./pipelineState";
import { WritingPenAnimation } from "./WritingPenAnimation";

const WAITING_MESSAGES: Record<PipelineStageId, string> = {
  read_source: "Đang đọc bài gốc…",
  extract_facts: "Đang tóm tắt ý chính…",
  retrieve_rag: "Đang tra lại giọng văn thương hiệu…",
  assess_segments: "Đang xem bài này hợp với nhóm khách nào…",
  write_captions: "Đang nắn nót từng câu chữ…",
  optimize_brand: "Đang căn chỉnh giọng văn cho thật tự nhiên…",
  check_platform: "Đang soát lỗi chính tả và chính sách…",
  check_sensitive: "Đang soát lỗi chính tả và chính sách…",
  deliver_drafts: "Đang hoàn thiện bản nháp cho bạn…",
};

export function getWaitingMessage(stages: readonly PipelineStage[]): string {
  const running = stages.find((s) => s.status === "running");
  if (running) return WAITING_MESSAGES[running.id];
  return "Đang chuẩn bị nội dung cho bạn…";
}

export interface PipelineWaitingProps {
  stages: readonly PipelineStage[];
  hint?: string;
}

export function PipelineWaiting({ stages, hint }: PipelineWaitingProps) {
  const message = getWaitingMessage(stages);

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 flex-col items-center justify-center rounded-card border border-dashed border-input bg-surface px-4 py-8 text-center"
    >
      <WritingPenAnimation size="md" className="mb-3" />

      <p className="text-section font-semibold text-foreground">{message}</p>

      <div className="mt-2.5 flex items-center gap-1.5" aria-hidden="true">
        <span className="pp-animate-dot h-2 w-2 rounded-full bg-primary" />
        <span className="pp-animate-dot pp-animate-dot-2 h-2 w-2 rounded-full bg-primary" />
        <span className="pp-animate-dot pp-animate-dot-3 h-2 w-2 rounded-full bg-primary" />
      </div>

      {hint && <p className="mt-2.5 max-w-md text-caption text-muted-foreground">{hint}</p>}
    </div>
  );
}
