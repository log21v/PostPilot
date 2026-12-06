import type { HTMLAttributes } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  description?: string;
  /** Cho phép ghi đè padding mặc định (p-3.5) mà không xung đột class. */
  padding?: "default" | "compact" | "none";
}

const PADDING_CLASSES: Record<NonNullable<CardProps["padding"]>, string> = {
  default: "p-3.5",
  compact: "p-2.5",
  none: "",
};

const HAS_EXPLICIT_PADDING = /(?:^|\s)(?:[a-z0-9-]+:)?p(?:[xytrbl])?-(?:\d|\[)/;

export function Card({
  title,
  description,
  padding,
  className = "",
  children,
  ...props
}: CardProps) {
  const resolvedPadding =
    padding !== undefined
      ? PADDING_CLASSES[padding]
      : HAS_EXPLICIT_PADDING.test(className)
        ? ""
        : PADDING_CLASSES.default;

  const classes = [
    "rounded-card border border-border bg-surface",
    resolvedPadding,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} {...props}>
      {(title || description) && (
        <div className="mb-2">
          {title && (
            <h2 className="text-section font-semibold text-foreground">
              {title}
            </h2>
          )}
          {description && (
            <p className="mt-0.5 text-caption text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
