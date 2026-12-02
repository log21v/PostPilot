import {
  statusView,
  type StatusContext,
  type StatusTone,
  type SystemStatus,
} from "./status";

const TONE_CLASSES: Record<StatusTone, string> = {
  draft: "bg-state-draft-bg text-state-draft",
  waiting: "border border-state-waiting-border bg-state-waiting-bg text-state-waiting",
  ok: "bg-state-ok-bg text-state-ok",
  action: "border border-state-action-border bg-state-action-bg text-state-action",
};

export interface StatusBadgeProps {
  status: SystemStatus;
  context?: StatusContext;
  className?: string;
}

export interface CustomBadgeProps {
  tone: StatusTone;
  icon: string;
  label: string;
  className?: string;
}

export type BadgeProps = StatusBadgeProps | CustomBadgeProps;

export function Badge(props: BadgeProps) {
  const view =
    "status" in props
      ? statusView(props.status, props.context)
      : { tone: props.tone, icon: props.icon, label: props.label };

  const classes = [
    "inline-flex items-center gap-1 rounded-control px-2 py-0.5 text-caption font-semibold",
    TONE_CLASSES[view.tone],
    props.className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes}>
      <span aria-hidden="true">{view.icon}</span>
      <span>{view.label}</span>
    </span>
  );
}
