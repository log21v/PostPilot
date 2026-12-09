"use client";
// MT-P1 (D45, D46, D48): Khối tiến độ gọn dính đáy khung trái (mobile dính đáy màn hình).
// Khi đang chạy mặc định mở danh sách các bước kèm icon "i" chú giải; khi xong thu gọn thành 1 dòng.
// Dòng thời gian gọi Gemini (T20) đặt gọn trong phần mở rộng.
import { useId, useState } from "react";
import type { ImagePipelineStage } from "./attachImageLogic";
import { ImageProcessingIcon } from "./ImageProcessingIcon";
import {
  getActivePipelineProgress,
  getVisiblePipelineStages,
  type PipelinePausePoint,
  type PipelineStage,
} from "./pipelineState";

export interface PipelineProgressProps {
  stages: readonly PipelineStage[];
  /** Trạng thái điểm dừng: paused = đang dừng chờ người xem, passed = đã xác nhận qua điểm dừng. */
  quickCheckState: "idle" | "paused" | "passed";
  /** Đang tạm dừng ở điểm dừng nào: sau bước 2 (chọn chủ đề + ý chính) hay sau bước 4 (xem nhóm khách). */
  pausePoint?: PipelinePausePoint;
  quickCheckNote?: string;
  /** Trạng thái xem lại bản nháp (bước 9). */
  draftReviewState: "idle" | "ready";
  /** T20: Chuỗi thời gian gọi Gemini đã định dạng, hiển thị nhỏ trong phần mở rộng. */
  timingsText?: string;
  /** Các bước xử lý ảnh chạy song song/độc lập với bước viết bài. */
  imageStages?: readonly ImagePipelineStage[];
  /** Đã bắt đầu luồng viết bài chưa (cho phép hiện thanh tiến độ kể cả khi mới xử lý ảnh). */
  hasPostStarted?: boolean;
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
      className={className ?? "h-3.5 w-3.5 shrink-0"}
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
      className={className ?? "h-3.5 w-3.5 shrink-0"}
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
      className={className ?? "h-3.5 w-3.5 shrink-0"}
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
      className={className ?? "h-3.5 w-3.5 shrink-0"}
    >
      <path d="M7.5 6v8" />
      <path d="M12.5 6v8" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={[
        "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
        open ? "rotate-180" : "",
      ].join(" ")}
    >
      <path d="m5 12.5 5-5 5 5" />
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
        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <InfoCircleIcon />
      </button>
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute bottom-full left-0 z-30 mb-1.5 w-64 max-w-[calc(100vw-3rem)] rounded-control border border-border bg-surface p-2 text-caption font-normal text-foreground shadow-md"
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
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-state-ok-bg text-state-ok"
      >
        <CheckIcon className="h-3 w-3" />
      </span>
    );
  }
  if (status === "error") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-state-action-bg text-state-action"
      >
        <AlertIcon className="h-3 w-3" />
      </span>
    );
  }
  if (status === "paused") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-state-waiting-bg text-state-waiting"
      >
        <PauseIcon className="h-3 w-3" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-primary-soft border-t-primary"
    />
  );
}

function ImageStageStatusGlyph({ status }: { status: ImagePipelineStage["status"] }) {
  if (status === "done") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-state-ok-bg text-state-ok"
      >
        <CheckIcon className="h-3 w-3" />
      </span>
    );
  }
  if (status === "error") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-state-action-bg text-state-action"
      >
        <AlertIcon className="h-3 w-3" />
      </span>
    );
  }
  if (status === "running") {
    return <ImageProcessingIcon size="xs" animate />;
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-muted-foreground"
    >
      <ImageProcessingIcon size="xs" className="opacity-45" />
    </span>
  );
}

export function PipelineProgress({
  stages,
  quickCheckState,
  pausePoint = "none",
  quickCheckNote,
  draftReviewState,
  imageStages,
  hasPostStarted = true,
}: PipelineProgressProps) {
  const [toggleOverride, setToggleOverride] = useState<{ forDone: boolean; open: boolean } | null>(
    null,
  );

  const visibleImageStages = (imageStages ?? []).filter((s) => s.status !== "pending");
  const hasImageProgress = visibleImageStages.length > 0;
  const runningImageStage = visibleImageStages.find((s) => s.status === "running") ?? null;
  const errorImageStage = visibleImageStages.find((s) => s.status === "error") ?? null;
  const imageDoneCount = (imageStages ?? []).filter((s) => s.status === "done").length;
  const imageTotalCount = imageStages?.length ?? 0;
  const isImageAllDone = hasImageProgress && imageTotalCount > 0 && imageDoneCount === imageTotalCount;

  const progress = getActivePipelineProgress(stages, quickCheckState, draftReviewState, pausePoint);
  const visibleStages = hasPostStarted ? getVisiblePipelineStages(stages) : [];

  const combinedStatus: "running" | "done" | "paused" | "error" = !hasPostStarted
    ? errorImageStage
      ? "error"
      : runningImageStage
        ? "running"
        : isImageAllDone
          ? "done"
          : "running"
    : progress.status === "error" || (progress.status === "done" && Boolean(errorImageStage))
      ? "error"
      : progress.status === "running" || Boolean(runningImageStage)
        ? "running"
        : progress.status;

  const isDone =
    combinedStatus === "done" && (!hasImageProgress || isImageAllDone);
  const isExpanded =
    toggleOverride && toggleOverride.forDone === isDone ? toggleOverride.open : !isDone;
  const hasExplicitPausedStage = visibleStages.some((s) => s.status === "paused");
  const pausedStepLabel =
    pausePoint === "segments" ? "Tạm dừng: xem nhóm khách" : "Tạm dừng: chọn chủ đề";
  const pausedStepFallbackNote =
    pausePoint === "segments"
      ? "PostPilot tạm dừng để bạn kiểm tra nhóm khách áp dụng ở khung bên phải trước khi viết bài."
      : "PostPilot tạm dừng để bạn chọn chủ đề và ý chính ở khung bên phải trước khi viết tiếp.";

  const totalSteps = (hasPostStarted ? progress.total : 0) + (hasImageProgress ? imageTotalCount : 0);
  const currentStepNumber =
    (hasPostStarted ? progress.stepNumber : 0) + (hasImageProgress ? imageDoneCount : 0);

  const headline = !hasPostStarted
    ? errorImageStage
      ? `Lỗi ảnh: ${errorImageStage.label}`
      : runningImageStage
        ? `${runningImageStage.label}…`
        : isImageAllDone
          ? "Đã xử lý ảnh xong"
          : "Đang xử lý ảnh…"
    : combinedStatus === "running"
      ? progress.status === "running"
        ? progress.stageLabel
        : runningImageStage
          ? `${runningImageStage.label}…`
          : progress.stageLabel
      : combinedStatus === "done"
        ? `Xong ${totalSteps} bước`
        : combinedStatus === "paused"
          ? "Chờ bạn quyết định"
          : progress.status === "error"
            ? progress.title
            : `Lỗi ảnh: ${errorImageStage?.label ?? "Chưa xử lý được ảnh"}`;

  const showImageIconInHeader =
    combinedStatus === "running" && (!hasPostStarted || (progress.status !== "running" && Boolean(runningImageStage)));

  return (
    <section
      aria-label="Tiến độ viết bài và xử lý ảnh"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface px-3 py-2 shadow-[0_-2px_8px_rgba(15,23,42,0.08)] sm:px-4 lg:sticky lg:inset-x-auto lg:z-20 lg:shadow-none"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {combinedStatus === "running" &&
            (showImageIconInHeader ? (
              <ImageProcessingIcon size="xs" animate className="h-5 w-5" />
            ) : (
              <span
                aria-hidden="true"
                className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-primary-soft border-t-primary"
              />
            ))}
          {combinedStatus === "done" && (
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-state-ok-bg text-state-ok"
            >
              <CheckIcon className="h-3.5 w-3.5" />
            </span>
          )}
          {combinedStatus === "error" && (
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-state-action-bg text-state-action"
            >
              <AlertIcon className="h-3.5 w-3.5" />
            </span>
          )}
          {combinedStatus === "paused" && (
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-state-waiting-bg text-state-waiting"
            >
              <PauseIcon className="h-3.5 w-3.5" />
            </span>
          )}

          <p
            role="status"
            className={[
              "truncate text-caption font-semibold",
              combinedStatus === "done"
                ? "text-state-ok"
                : combinedStatus === "error"
                  ? "text-state-action"
                  : combinedStatus === "paused"
                    ? "text-state-waiting"
                    : "text-foreground",
            ].join(" ")}
          >
            {headline}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="text-caption font-semibold tabular-nums text-muted-foreground">
            {Math.min(currentStepNumber, totalSteps)}/{totalSteps}
          </span>

          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => setToggleOverride({ forDone: isDone, open: !isExpanded })}
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-control border border-input bg-surface px-2 text-caption font-medium text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span>{isExpanded ? "Thu gọn" : "Các bước"}</span>
            <ChevronIcon open={isExpanded} />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-2 max-h-[40vh] overflow-y-auto border-t border-border pt-1.5 lg:max-h-none lg:overflow-visible">
          {hasPostStarted && (
            <ol className="flex flex-col gap-0.5">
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
                  <li key={stage.id} className="flex items-center gap-1.5 py-0.5 text-caption">
                    <StageStatusGlyph status={stage.status} />
                    <span className={["min-w-0 truncate", textClass].join(" ")}>{stage.label}</span>
                    <StageInfoButton
                      label={stage.label}
                      description={
                        stage.status === "error" && stage.summary ? stage.summary : stage.description
                      }
                    />
                  </li>
                );
              })}

              {quickCheckState === "paused" && !hasExplicitPausedStage && (
                <li className="flex items-center gap-1.5 py-0.5 text-caption">
                  <StageStatusGlyph status="paused" />
                  <span className="min-w-0 truncate font-semibold text-state-waiting">
                    {pausedStepLabel}
                  </span>
                  <StageInfoButton
                    label={pausedStepLabel}
                    description={quickCheckNote || pausedStepFallbackNote}
                  />
                </li>
              )}
            </ol>
          )}

          {hasImageProgress && (
            <div className={hasPostStarted ? "mt-1.5 border-t border-border/70 pt-1.5" : undefined}>
              {hasPostStarted && (
                <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Xử lý ảnh
                </p>
              )}
              <ol className="flex flex-col gap-0.5" aria-label="Tiến độ các bước ảnh">
                {visibleImageStages.map((stage) => {
                  const textClass =
                    stage.status === "error"
                      ? "font-semibold text-state-action"
                      : stage.status === "running"
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground";
                  return (
                    <li key={stage.id} className="flex items-center gap-1.5 py-0.5 text-caption">
                      <ImageStageStatusGlyph status={stage.status} />
                      <span className={["min-w-0 truncate", textClass].join(" ")}>
                        {stage.label}
                      </span>
                      <StageInfoButton
                        label={stage.label}
                        description={
                          stage.status === "error" && stage.summary
                            ? stage.summary
                            : stage.description
                        }
                      />
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
