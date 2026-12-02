"use client";
// MT-P1 (D45, D46, D48): Thẻ tiến độ hiện dần từng bước (xong nối tiếp, đang chạy ở cuối), mỗi dòng có icon "i" chú giải;
// khi xong cả 9 bước mặc định thu gọn thành 1 dòng "Xong 9 bước" + nút "Xem các bước".
import { useId, useState } from "react";
import {
  getActivePipelineProgress,
  getVisiblePipelineStages,
  type PipelineStage,
} from "./pipelineState";

export interface PipelineProgressProps {
  stages: readonly PipelineStage[];
  /** Trạng thái điểm dừng 1 (Kiểm tra nhanh): paused = đang dừng chờ người xem, passed = đã tự động qua hoặc đã xác nhận. */
  quickCheckState: "idle" | "paused" | "passed";
  quickCheckNote?: string;
  /** Trạng thái điểm dừng 2 (Xem lại bản nháp). */
  draftReviewState: "idle" | "ready";
}

function InfoCircleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className ?? "h-4 w-4 shrink-0"}
    >
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v5" />
      <circle cx="10" cy="6.2" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className ?? "h-4 w-4 shrink-0"}
    >
      <path d="M4.5 10.5 8.5 14.5 15.5 6.5" />
    </svg>
  );
}

function AlertIcon({ className }: { className?: string }) {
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
      <path d="M10 5.5v5.5" />
      <circle cx="10" cy="14.2" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

function PauseIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      aria-hidden="true"
      className={className ?? "h-4 w-4 shrink-0"}
    >
      <path d="M7.5 6v8" />
      <path d="M12.5 6v8" />
    </svg>
  );
}

function StageInfoButton({ label, description }: { label: string; description: string }) {
  const tooltipId = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || focused || pinned;

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        aria-label={`Giải thích bước: ${label}`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setPinned(false);
        }}
        onClick={() => setPinned((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setPinned(false);
            setHovered(false);
            setFocused(false);
          }
        }}
        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <InfoCircleIcon />
      </button>
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute left-0 top-full z-20 mt-1.5 w-72 max-w-[calc(100vw-3rem)] rounded-control border border-border bg-surface p-2.5 text-caption font-normal text-foreground shadow-md"
        >
          {description}
        </span>
      )}
    </span>
  );
}

function StageStatusGlyph({ status }: { status: PipelineStage["status"] }) {
  if (status === "done") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-state-ok-bg text-state-ok"
      >
        <CheckIcon className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (status === "error") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-state-action-bg text-state-action"
      >
        <AlertIcon className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (status === "paused") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-state-waiting-bg text-state-waiting"
      >
        <PauseIcon className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-primary-soft border-t-primary"
    />
  );
}

export function PipelineProgress({
  stages,
  quickCheckState,
  quickCheckNote,
  draftReviewState,
}: PipelineProgressProps) {
  const [showCompletedList, setShowCompletedList] = useState(false);

  const progress = getActivePipelineProgress(stages, quickCheckState, draftReviewState);
  const visibleStages = getVisiblePipelineStages(stages);
  const isDone = progress.status === "done";
  const showList = !isDone || showCompletedList;
  const hasExplicitPausedStage = visibleStages.some((s) => s.status === "paused");

  return (
    <section
      aria-label="Tiến độ viết bài"
      className="rounded-card border border-border bg-surface px-4 py-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p role="status" className="text-section font-semibold text-foreground">
            {progress.title}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span className="text-body font-semibold tabular-nums text-foreground">
            {progress.stepNumber}/{progress.total}
          </span>

          {progress.status === "running" && (
            <span
              aria-hidden="true"
              className="h-8 w-8 animate-spin rounded-full border-4 border-primary-soft border-t-primary"
            />
          )}
          {progress.status === "done" && (
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-state-ok-bg text-state-ok"
            >
              <CheckIcon className="h-4.5 w-4.5" />
            </span>
          )}
          {progress.status === "error" && (
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-state-action-bg text-state-action"
            >
              <AlertIcon className="h-4.5 w-4.5" />
            </span>
          )}
          {progress.status === "paused" && (
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-state-waiting-bg text-state-waiting"
            >
              <PauseIcon className="h-4.5 w-4.5" />
            </span>
          )}
        </div>
      </div>

      {isDone && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
          <span className="inline-flex items-center gap-2 text-caption font-semibold text-state-ok">
            <CheckIcon className="h-4 w-4" />
            <span>Xong {progress.total} bước</span>
          </span>
          <button
            type="button"
            aria-expanded={showCompletedList}
            onClick={() => setShowCompletedList((prev) => !prev)}
            className="inline-flex min-h-[2.25rem] cursor-pointer items-center justify-center rounded-control border border-input bg-surface px-3 py-1 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {showCompletedList ? "Thu gọn" : "Xem các bước"}
          </button>
        </div>
      )}

      {showList && (
        <ol className="mt-2 flex flex-col gap-1 border-t border-border pt-2">
          {visibleStages.map((stage) => {
            const textClass =
              stage.status === "error"
                ? "font-semibold text-state-action"
                : stage.status === "paused"
                  ? "font-semibold text-state-waiting"
                  : stage.status === "running"
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground";
            return (
              <li key={stage.id} className="flex items-center gap-2 py-0.5 text-caption">
                <StageStatusGlyph status={stage.status} />
                <span className={textClass}>{stage.label}</span>
                <StageInfoButton
                  label={stage.label}
                  description={stage.status === "error" && stage.summary ? stage.summary : stage.description}
                />
              </li>
            );
          })}

          {quickCheckState === "paused" && !hasExplicitPausedStage && (
            <li className="flex items-center gap-2 py-0.5 text-caption">
              <StageStatusGlyph status="paused" />
              <span className="font-semibold text-state-waiting">Tạm dừng: kiểm tra nhanh</span>
              <StageInfoButton
                label="Tạm dừng: kiểm tra nhanh"
                description={
                  quickCheckNote ||
                  "PostPilot tạm dừng để bạn xem lại ý chính và nhóm khách trước khi viết tiếp."
                }
              />
            </li>
          )}
        </ol>
      )}
    </section>
  );
}
