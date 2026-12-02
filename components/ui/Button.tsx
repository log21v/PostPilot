import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "min-h-[2.75rem] bg-primary text-primary-foreground hover:bg-primary-hover",
  secondary:
    "min-h-[2.625rem] border border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
};

export function Button({
  variant = "secondary",
  fullWidth = false,
  type = "button",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const classes = [
    "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-control px-3.5 py-1.5 text-body font-semibold transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "disabled:cursor-not-allowed disabled:opacity-50",
    VARIANT_CLASSES[variant],
    fullWidth ? "w-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
