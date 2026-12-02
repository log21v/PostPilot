"use client";
// MT-P1: List box thả xuống chọn nhiều kênh đăng (Facebook, Instagram, Email).
import { useEffect, useId, useRef, useState } from "react";
import {
  CHANNEL_OPTIONS,
  formatSelectedChannelsSummary,
  type ChannelKey,
  type ChannelSelection,
} from "./channelListBoxLogic";

export interface ChannelListBoxProps {
  selection: ChannelSelection;
  onToggle: (key: ChannelKey) => void;
  disabled?: boolean;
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
        "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
        open ? "rotate-180" : "",
      ].join(" ")}
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

export function ChannelListBox({
  selection,
  onToggle,
  disabled = false,
}: ChannelListBoxProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelId = useId();
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const summary = formatSelectedChannelsSummary(selection);
  const noneSelected = summary === "Chưa chọn kênh";

  return (
    <div ref={containerRef} className="relative">
      <label id={labelId} className="block text-caption font-semibold text-foreground">
        Đăng lên
      </label>

      <button
        type="button"
        aria-labelledby={labelId}
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={[
          "mt-1.5 flex min-h-[3rem] w-full cursor-pointer items-center justify-between gap-2 rounded-control border bg-surface px-3.5 py-2 text-left text-body transition-colors",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          open ? "border-primary" : "border-input hover:border-primary",
          noneSelected ? "text-muted-foreground" : "font-medium text-foreground",
          disabled ? "cursor-not-allowed opacity-60" : "",
        ].join(" ")}
      >
        <span className="truncate">{summary}</span>
        <ChevronIcon open={open} />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          aria-labelledby={labelId}
          className="absolute left-0 right-0 top-full z-20 mt-1.5 rounded-control border border-border bg-surface p-1.5 shadow-md"
        >
          {CHANNEL_OPTIONS.map((option) => {
            const checked = selection[option.key];
            const checkboxId = `channel-${option.key}`;
            return (
              <label
                key={option.key}
                htmlFor={checkboxId}
                role="option"
                aria-selected={checked}
                className={[
                  "flex min-h-[2.75rem] cursor-pointer items-center gap-3 rounded-control px-3 py-1.5 text-body transition-colors",
                  checked
                    ? "bg-primary-soft font-semibold text-brand-dark"
                    : "text-foreground hover:bg-background",
                ].join(" ")}
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onToggle(option.key)}
                  className="h-4.5 w-4.5 accent-primary"
                />
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
