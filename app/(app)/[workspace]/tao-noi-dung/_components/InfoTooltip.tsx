"use client";
// Tooltip icon "i" dùng chung (giữ cùng hành vi hover/focus/pin + Escape như FactInfoTooltip ở FactsReview).
import { useId, useState, type ReactNode } from "react";

function InfoCircleIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v5" />
      <circle cx="10" cy="6.2" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export interface InfoTooltipProps {
  label: string;
  children: ReactNode;
}

export function InfoTooltip({ label, children }: InfoTooltipProps) {
  const tooltipId = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || focused || pinned;

  return (
    <span
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setPinned(false);
        }}
        onClick={(event) => {
          event.stopPropagation();
          setPinned((prev) => !prev);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setPinned(false);
            setHovered(false);
            setFocused(false);
          }
        }}
        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <InfoCircleIcon />
      </button>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute right-0 top-full z-40 mt-1.5 w-72 max-w-[calc(100vw-3rem)] rounded-control border border-border bg-surface p-2.5 text-left text-caption font-normal text-foreground shadow-lg"
        >
          {children}
        </span>
      )}
    </span>
  );
}
