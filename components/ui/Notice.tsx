import type { ReactNode } from "react";
import type { StatusTone } from "./status";

const TONE_CLASSES: Record<StatusTone, string> = {
  draft: "border-border bg-state-draft-bg text-state-draft",
  waiting: "border-state-waiting-border bg-state-waiting-bg text-state-waiting",
  ok: "border-border bg-state-ok-bg text-state-ok",
  action: "border-state-action-border bg-state-action-bg text-state-action",
};

const DEFAULT_ICONS: Record<StatusTone, string> = {
  draft: "✎",
  waiting: "⏳",
  ok: "✓",
  action: "!",
};

export interface NoticeProps {
  tone: StatusTone;
  title: string;
  description?: string;
  icon?: string;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function Notice({
  tone,
  title,
  description,
  icon,
  action,
  children,
  className = "",
}: NoticeProps) {
  const resolvedIcon = icon ?? DEFAULT_ICONS[tone];
  const classes = [
    "rounded-card border p-3.5",
    TONE_CLASSES[tone],
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div role={tone === "action" ? "alert" : "status"} className={classes}>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2">
          <span
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-body font-bold"
          >
            {resolvedIcon}
          </span>
          <div className="min-w-0">
            <p className="text-body font-semibold">{title}</p>
            {description && <p className="mt-0.5 text-caption">{description}</p>}
            {children && <div className="mt-2 text-caption">{children}</div>}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}
