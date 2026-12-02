import type { HTMLAttributes } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  description?: string;
}

export function Card({
  title,
  description,
  className = "",
  children,
  ...props
}: CardProps) {
  const classes = [
    "rounded-card border border-border bg-surface p-5",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} {...props}>
      {(title || description) && (
        <div className="mb-3">
          {title && (
            <h2 className="text-section font-semibold text-foreground">
              {title}
            </h2>
          )}
          {description && (
            <p className="mt-1 text-caption text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
