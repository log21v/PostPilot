"use client";
// Thẻ cảnh báo dùng chung cho danh sách cảnh báo dưới bài (A3) và phần Xem chi tiết (A4).
// Đợt B2: nút ✓ (Đồng ý, nhờ AI sửa) và ✕ (Không đồng ý).
// Đợt B3: ẩn mã kỹ thuật (rule_id) khỏi dòng chữ hiển thị, chỉ đặt trong tooltip icon i.
import type { CheckFlag, CheckSeverity } from "@/lib/checks/types";
import type { FlagQueueStatus } from "./aiFixQueue";
import { canDismissFlag } from "./flagActionsLogic";
import { SEVERITY_LABELS, flagTitle, ruleTitle } from "./flagHighlightLogic";
import { InfoTooltip } from "./InfoTooltip";
import { WritingPenAnimation } from "./WritingPenAnimation";

export { SEVERITY_LABELS, flagTitle };

export interface FlagCardProps {
  flag: CheckFlag;
  number: number;
  /** undefined: không hiển thị dòng trạng thái định vị (dùng ở DraftReport); false: báo không tìm thấy vị trí trong bài. */
  located?: boolean;
  highlighted?: boolean;
  onSelect?: () => void;
  /** Đợt B2: bấm ✓ để nhờ AI sửa theo cảnh báo này. */
  onAcceptFix?: () => void;
  /** Đợt B2 + D53: bấm ✕ để bỏ qua cảnh báo (ẩn với lỗi quy cách API nền tảng bắt buộc phải sửa). */
  onDismiss?: () => void;
  /** Khóa nút thao tác khi AI đang sửa bài (không khóa khi đang dùng hàng đợi nền). */
  actionBusy?: boolean;
  /** Trạng thái trong hàng đợi AI sửa bài (chờ/đang sửa/đã sửa/lỗi). */
  queueStatus?: FlagQueueStatus | null;
}

function getCardClasses(severity: CheckSeverity): string {
  if (severity === "block") return "border-state-action-border bg-state-action-bg";
  if (severity === "review") return "border-state-waiting-border bg-state-waiting-bg";
  return "border-state-draft/40 bg-state-draft-bg";
}

function getTitleColor(severity: CheckSeverity): string {
  if (severity === "block") return "text-state-action";
  if (severity === "review") return "text-state-waiting";
  return "text-state-draft";
}

function getEvidenceMarkClass(severity: CheckSeverity): string {
  if (severity === "block") {
    return "rounded-sm bg-state-action-bg px-0.5 text-foreground ring-1 ring-state-action-border";
  }
  if (severity === "review") {
    return "rounded-sm bg-highlight/70 px-0.5 text-foreground";
  }
  return "bg-transparent text-foreground underline decoration-primary/50 decoration-2 underline-offset-2";
}

function sourceLabelOf(detectedBy?: CheckFlag["detected_by"]): string {
  if (detectedBy === "gemini") return "AI kiểm";
  if (detectedBy === "image") return "Kiểm ảnh";
  return "Máy kiểm";
}

function policySourcesOf(flag: CheckFlag): string[] {
  const sources: string[] = [];
  if (flag.policy_source) sources.push(flag.policy_source);
  if (flag.merged_sources) {
    for (const s of flag.merged_sources) {
      if (s.policy_source) sources.push(s.policy_source);
    }
  }
  return [...new Set(sources)];
}

function getQueueStatusBadgeClass(kind: FlagQueueStatus["kind"]): string {
  if (kind === "running") return "bg-primary-soft text-primary";
  if (kind === "pending") return "bg-state-waiting-bg text-state-waiting border border-state-waiting-border";
  if (kind === "done") return "bg-state-ok-bg text-state-ok";
  return "bg-state-action-bg text-state-action border border-state-action-border";
}

export function FlagCard({
  flag,
  number,
  located,
  highlighted = false,
  onSelect,
  onAcceptFix,
  onDismiss,
  actionBusy = false,
  queueStatus = null,
}: FlagCardProps) {
  const title = `${SEVERITY_LABELS[flag.severity]}: ${flagTitle(flag)}`;
  const interactive = typeof onSelect === "function";
  const dismissible = canDismissFlag(flag);
  const policySources = policySourcesOf(flag);
  const acceptDisabled =
    actionBusy ||
    queueStatus?.kind === "pending" ||
    queueStatus?.kind === "running" ||
    queueStatus?.kind === "done";

  const baseClass = [
    "rounded-control border-l-4 p-2.5 text-caption transition-shadow",
    getCardClasses(flag.severity),
    highlighted ? "ring-2 ring-primary" : "",
    interactive
      ? "cursor-pointer hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <div className="flex flex-col gap-1">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-1.5">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full border border-border bg-surface px-1 text-[11px] font-semibold leading-none text-foreground"
          >
            {number}
          </span>
          <p className={`font-semibold leading-snug ${getTitleColor(flag.severity)}`}>{title}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onAcceptFix && (
            <button
              type="button"
              disabled={acceptDisabled}
              aria-label={queueStatus?.kind === "error" ? "Thử AI sửa lại" : "Đồng ý, nhờ AI sửa"}
              title={queueStatus?.kind === "error" ? "Thử AI sửa lại" : "Đồng ý, nhờ AI sửa"}
              onClick={(event) => {
                event.stopPropagation();
                onAcceptFix();
              }}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-caption font-semibold text-state-ok transition-colors hover:border-state-ok hover:bg-state-ok-bg disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              ✓
            </button>
          )}
          {onDismiss && dismissible && (
            <button
              type="button"
              disabled={actionBusy}
              aria-label="Không đồng ý"
              title="Không đồng ý"
              onClick={(event) => {
                event.stopPropagation();
                onDismiss();
              }}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-caption font-semibold text-muted-foreground transition-colors hover:border-state-action hover:bg-state-action-bg hover:text-state-action disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              ✕
            </button>
          )}
          <InfoTooltip label="Thông tin chi tiết cảnh báo">
            <span className="block text-caption text-foreground">
              <span className="font-semibold">Nguồn kiểm: </span>
              {sourceLabelOf(flag.detected_by)}
            </span>
            <span className="mt-1 block text-caption text-muted-foreground">
              <span className="font-semibold text-foreground">Mã kiểm tra: </span>
              {flag.merged_sources && flag.merged_sources.length > 1
                ? [...new Set(flag.merged_sources.map((s) => s.rule_id))].join(", ")
                : flag.rule_id}
            </span>
            {policySources.length > 0 && (
              <span className="mt-1 block text-caption text-muted-foreground">
                <span className="font-semibold text-foreground">Tài liệu chính sách: </span>
                {policySources.join(" · ")}
              </span>
            )}
          </InfoTooltip>
        </div>
      </div>

      {flag.merged_sources && flag.merged_sources.length > 1 ? (
        <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground leading-snug">
          {flag.merged_sources.map((src, i) => (
            <li key={`${src.rule_id}-${i}`}>
              <span className="font-medium text-foreground">{ruleTitle(src.rule_id, src.explanation)}: </span>
              <span>{src.explanation}</span>
            </li>
          ))}
        </ul>
      ) : (
        flag.explanation && (
          <p className="text-muted-foreground leading-snug">{flag.explanation}</p>
        )
      )}

      {flag.evidence && (
        <div className="mt-0.5 border-l-2 border-border pl-2 italic text-foreground">
          <span className="not-italic text-muted-foreground">Đoạn: </span>
          <mark className={getEvidenceMarkClass(flag.severity)}>{flag.evidence}</mark>
        </div>
      )}

      {flag.suggestion && (
        <p className="font-medium text-foreground leading-snug">
          <span>Gợi ý: </span>
          {flag.suggestion}
        </p>
      )}

      {located === false && (
        <p className="text-[11px] italic text-muted-foreground">
          Không xác định được vị trí trong bài
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-1.5">
          <span>{sourceLabelOf(flag.detected_by)}</span>
          {queueStatus && (
            <span
              role="status"
              aria-label={queueStatus.kind === "running" ? "AI đang sửa bài" : undefined}
              title={queueStatus.kind === "error" ? queueStatus.error : undefined}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none ${getQueueStatusBadgeClass(queueStatus.kind)}`}
            >
              {queueStatus.kind === "running" && <WritingPenAnimation size="xs" />}
              <span>{queueStatus.label}</span>
            </span>
          )}
        </div>
        {!dismissible && (
          <span className="font-semibold text-state-action">
            {flag.rule_id === "IMG-SENSITIVE" ? "Cần đổi ảnh mới gửi được" : "Cần sửa mới gửi được"}
          </span>
        )}
      </div>
    </div>
  );

  if (interactive) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect();
          }
        }}
        className={baseClass}
      >
        {content}
      </div>
    );
  }

  return <div className={baseClass}>{content}</div>;
}
