"use client";
// MT-P1 (D45, D46, D48): Khi chạy chỉ hiện 1 dòng tiến độ gọn; thanh 9 giai đoạn chi tiết ẩn sau nút "Xem chi tiết".
import { useState } from "react";
import { formatPipelineStatusLine } from "./draftSummary";
import type { PipelineStage, PipelineStageStatus } from "./pipelineState";

export interface PipelineProgressProps {
  stages: readonly PipelineStage[];
  /** Trạng thái điểm dừng 1 (Kiểm tra nhanh): paused = đang dừng chờ người xem, passed = đã tự động qua hoặc đã xác nhận. */
  quickCheckState: "idle" | "paused" | "passed";
  quickCheckNote?: string;
  /** Trạng thái điểm dừng 2 (Xem lại bản nháp). */
  draftReviewState: "idle" | "ready";
}

function HandStopIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className ?? "h-5 w-5 shrink-0"}
    >
      <path d="M18 11V6a2 2 0 0 0-4 0v4" />
      <path d="M14 10V4a2 2 0 0 0-4 0v6" />
      <path d="M10 10.5V5a2 2 0 0 0-4 0v9" />
      <path d="M6 14v-1a2 2 0 0 0-4 0v2a8 8 0 0 0 8 8h2a8 8 0 0 0 8-8v-4a2 2 0 0 0-4 0" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className ?? "h-4 w-4 shrink-0"}
    >
      <path d="M4.5 10.5 8.5 14.5 15.5 6.5" />
    </svg>
  );
}

const STATUS_STYLE: Record<PipelineStageStatus, { badge: string; label: string }> = {
  pending: {
    badge: "bg-state-draft-bg text-state-draft",
    label: "Chờ lượt",
  },
  running: {
    badge: "bg-primary-soft text-brand-dark",
    label: "Đang chạy",
  },
  done: {
    badge: "bg-state-ok-bg text-state-ok",
    label: "Xong",
  },
  paused: {
    badge: "bg-state-waiting-bg text-state-waiting",
    label: "Tạm dừng",
  },
  error: {
    badge: "bg-state-action-bg text-state-action",
    label: "Cần xử lý",
  },
};

function StageRow({ stage }: { stage: PipelineStage }) {
  const style = STATUS_STYLE[stage.status];
  return (
    <li className="border-b border-border py-2.5 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-caption font-semibold ${style.badge}`}
          >
            {stage.status === "done" ? <CheckIcon /> : stage.order}
          </span>
          <span className="text-body font-semibold text-foreground">{stage.label}</span>
        </div>
        <span className={`inline-flex items-center rounded-full px-3 py-0.5 text-caption font-semibold ${style.badge}`}>
          {style.label}
        </span>
      </div>
      {stage.summary && (
        <p className="mt-1 pl-10 text-caption text-muted-foreground">{stage.summary}</p>
      )}
    </li>
  );
}

function StopMarker({
  title,
  description,
  tone,
}: {
  title: string;
  description: string;
  tone: "idle" | "waiting" | "ok";
}) {
  const toneClass =
    tone === "waiting"
      ? "bg-state-waiting-bg text-state-waiting"
      : tone === "ok"
        ? "bg-state-ok-bg text-state-ok"
        : "bg-state-draft-bg text-state-draft";

  return (
    <li className={`flex items-start gap-3 rounded-control px-3 py-2.5 ${toneClass}`}>
      <HandStopIcon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0">
        <p className="text-body font-semibold">{title}</p>
        <p className="text-caption">{description}</p>
      </div>
    </li>
  );
}

export function PipelineProgress({
  stages,
  quickCheckState,
  quickCheckNote,
  draftReviewState,
}: PipelineProgressProps) {
  const [expanded, setExpanded] = useState(false);
  const statusLine = formatPipelineStatusLine(stages, quickCheckState, draftReviewState);
  const firstHalf = stages.slice(0, 4);
  const secondHalf = stages.slice(4);

  return (
    <section
      aria-label="Tiến độ viết bài"
      className="rounded-card border border-border bg-surface px-5 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-body font-semibold text-foreground">
          {statusLine}
        </p>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex min-h-[52px] cursor-pointer items-center justify-center rounded-control border border-input bg-surface px-4 py-2 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {expanded ? "Thu gọn" : "Xem chi tiết"}
        </button>
      </div>

      {expanded && (
        <ol className="mt-3 flex flex-col gap-1 border-t border-border pt-3">
          {firstHalf.map((stage) => (
            <StageRow key={stage.id} stage={stage} />
          ))}

          <StopMarker
            title="Điểm dừng 1: Kiểm tra nhanh"
            description={
              quickCheckState === "paused"
                ? quickCheckNote || "Hệ thống tạm dừng để bạn xem lại ý chính và nhóm khách trước khi viết."
                : quickCheckState === "passed"
                  ? "Đã đủ thông tin, hệ thống tự động đi tiếp sang bước viết bài."
                  : "Chỉ dừng khi thiếu ý chính hoặc có nhóm khách Chưa rõ."
            }
            tone={quickCheckState === "paused" ? "waiting" : quickCheckState === "passed" ? "ok" : "idle"}
          />

          {secondHalf.map((stage) => (
            <StageRow key={stage.id} stage={stage} />
          ))}

          <StopMarker
            title="Điểm dừng 2: Xem lại bản nháp"
            description={
              draftReviewState === "ready"
                ? "Bản nháp đã sẵn sàng để bạn đọc lại và gửi duyệt."
                : "Dừng ở đây để bạn đọc, chỉnh sửa và quyết định gửi duyệt."
            }
            tone={draftReviewState === "ready" ? "ok" : "idle"}
          />
        </ol>
      )}
    </section>
  );
}
