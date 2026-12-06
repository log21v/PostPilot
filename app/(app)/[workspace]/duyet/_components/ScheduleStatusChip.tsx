import type { DraftScheduleStatus } from "@/lib/approval/draftsListLogic";

const TONE_CLASSES: Record<DraftScheduleStatus["tone"], string> = {
  waiting: "border-state-waiting-border bg-state-waiting-bg text-state-waiting",
  draft: "border-border bg-state-draft-bg text-state-draft",
  action: "border-state-action-border bg-state-action-bg text-state-action",
};

export function ScheduleClockIcon({ className = "h-3.5 w-3.5 shrink-0" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.75V8l2.25 1.5" />
    </svg>
  );
}

export function ScheduleStatusChip({ status }: { status: DraftScheduleStatus }) {
  return (
    <span
      title={status.label}
      className={[
        "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-caption font-medium leading-snug",
        TONE_CLASSES[status.tone],
      ].join(" ")}
    >
      {(status.kind === "scheduled" || status.kind === "due") && <ScheduleClockIcon />}
      {status.kind === "failed" && (
        <span aria-hidden="true" className="shrink-0 font-bold leading-none">
          !
        </span>
      )}
      <span className="truncate">{status.label}</span>
    </span>
  );
}
