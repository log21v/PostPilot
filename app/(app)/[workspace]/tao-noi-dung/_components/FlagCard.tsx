"use client";
// Thẻ cảnh báo dùng chung cho danh sách cảnh báo dưới bài (A3) và phần Xem chi tiết (A4).
import type { CheckFlag, CheckSeverity } from "@/lib/checks/types";
import { SEVERITY_LABELS, flagTitle } from "./flagHighlightLogic";

export { SEVERITY_LABELS, flagTitle };

export interface FlagCardProps {
  flag: CheckFlag;
  number: number;
  /** undefined: không hiển thị dòng trạng thái định vị (dùng ở DraftReport); false: báo không tìm thấy vị trí trong bài. */
  located?: boolean;
  highlighted?: boolean;
  onSelect?: () => void;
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

export function FlagCard({
  flag,
  number,
  located,
  highlighted = false,
  onSelect,
}: FlagCardProps) {
  const title = `${SEVERITY_LABELS[flag.severity]}: ${flagTitle(flag)}`;
  const interactive = typeof onSelect === "function";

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
      <div className="flex items-start gap-1.5">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full border border-border bg-surface px-1 text-[11px] font-semibold leading-none text-foreground"
        >
          {number}
        </span>
        <p className={`font-semibold leading-snug ${getTitleColor(flag.severity)}`}>{title}</p>
      </div>

      {flag.explanation && (
        <p className="text-muted-foreground leading-snug">{flag.explanation}</p>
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

      <p className="pt-0.5 text-[11px] text-muted-foreground">
        {flag.rule_id} · {sourceLabelOf(flag.detected_by)}
        {flag.severity === "block" && !flag.overridable ? " · không bỏ qua được" : ""}
      </p>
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
