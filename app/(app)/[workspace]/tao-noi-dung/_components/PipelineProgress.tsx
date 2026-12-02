"use client";
// MT-P1 (D45, D46, D48): Thẻ tiến độ gọn dạng vòng tròn N/9 có icon "i" giải thích bước hiện tại, bỏ danh sách 9 dòng dài.
import { useId, useState } from "react";
import { getActivePipelineProgress, type PipelineStage } from "./pipelineState";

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
      className={className ?? "h-5 w-5 shrink-0"}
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
      className={className ?? "h-5 w-5 shrink-0"}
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
      className={className ?? "h-5 w-5 shrink-0"}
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
      className={className ?? "h-5 w-5 shrink-0"}
    >
      <path d="M7.5 6v8" />
      <path d="M12.5 6v8" />
    </svg>
  );
}

export function PipelineProgress({
  stages,
  quickCheckState,
  quickCheckNote,
  draftReviewState,
}: PipelineProgressProps) {
  const tooltipId = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);

  const progress = getActivePipelineProgress(stages, quickCheckState, draftReviewState);
  const showTooltip = hovered || focused || pinned;

  return (
    <section
      aria-label="Tiến độ viết bài"
      className="rounded-card border border-border bg-surface px-5 py-4"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-section font-semibold text-foreground">{progress.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-body text-muted-foreground">
            <span role="status">{progress.stageLabel}</span>
            <span
              className="relative inline-flex items-center"
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
            >
              <button
                type="button"
                aria-label={`Giải thích bước: ${progress.stageLabel}`}
                aria-expanded={showTooltip}
                aria-describedby={showTooltip ? tooltipId : undefined}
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
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <InfoCircleIcon />
              </button>
              {showTooltip && (
                <span
                  id={tooltipId}
                  role="tooltip"
                  className="absolute left-0 top-full z-20 mt-2 w-72 max-w-[calc(100vw-3rem)] rounded-control border border-border bg-surface p-3 text-caption font-normal text-foreground shadow-md"
                >
                  {progress.stageDescription}
                </span>
              )}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="text-body font-semibold tabular-nums text-foreground">
            {progress.stepNumber}/{progress.total}
          </span>

          {progress.status === "running" && (
            <span
              aria-hidden="true"
              className="h-9 w-9 animate-spin rounded-full border-4 border-primary-soft border-t-primary"
            />
          )}
          {progress.status === "done" && (
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-state-ok-bg text-state-ok"
            >
              <CheckIcon />
            </span>
          )}
          {progress.status === "error" && (
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-state-action-bg text-state-action"
            >
              <AlertIcon />
            </span>
          )}
          {progress.status === "paused" && (
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-state-waiting-bg text-state-waiting"
            >
              <PauseIcon />
            </span>
          )}
        </div>
      </div>

      {quickCheckState === "paused" && quickCheckNote && (
        <p className="mt-3 text-caption text-state-waiting">{quickCheckNote}</p>
      )}
    </section>
  );
}
