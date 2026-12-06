"use client";
// MT-P1: List box thả xuống chọn nhiều kênh đăng (Facebook, Instagram, Email).
import { useEffect, useId, useRef, useState } from "react";
import { PlatformIcon } from "@/components/ui";
import {
  CHANNEL_OPTIONS,
  formatSelectedChannelsSummary,
  getChannelOptionStates,
  type ChannelKey,
  type ChannelSelection,
} from "./channelListBoxLogic";

export interface ChannelListBoxProps {
  selection: ChannelSelection;
  onToggle: (key: ChannelKey) => void;
  disabled?: boolean;
  /** Số ảnh đã thêm (sẵn sàng hoặc đang xử lý) — > 20 ảnh sẽ làm xám & gắn nhãn "tạm ẩn" cho Instagram. */
  imageCount?: number;
  /** true khi bài đang đính kèm video — TikTok chỉ hiện khi có video. */
  hasVideo?: boolean;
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
  imageCount = 0,
  hasVideo = false,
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

  const optionStates = getChannelOptionStates(imageCount, hasVideo);
  const effectiveSelection: ChannelSelection = hasVideo ? selection : { ...selection, tiktok: false };
  const summary = formatSelectedChannelsSummary(effectiveSelection);
  const selectedOptions = CHANNEL_OPTIONS.filter(
    (opt) => (opt.key !== "tiktok" || hasVideo) && effectiveSelection[opt.key],
  );
  const noneSelected = selectedOptions.length === 0;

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
          "mt-1 flex min-h-[2.625rem] w-full cursor-pointer items-center justify-between gap-2 rounded-control border bg-surface px-2.5 py-1.5 text-left text-body transition-colors",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          open ? "border-primary" : "border-input hover:border-primary",
          noneSelected ? "text-muted-foreground" : "font-medium text-foreground",
          disabled ? "cursor-not-allowed opacity-60" : "",
        ].join(" ")}
      >
        {noneSelected ? (
          <span className="truncate">{summary}</span>
        ) : (
          <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
            {selectedOptions.map((option) => (
              <span key={option.key} className="inline-flex items-center gap-1 whitespace-nowrap">
                <PlatformIcon platform={option.key} size={15} />
                <span>{option.label}</span>
              </span>
            ))}
          </span>
        )}
        <ChevronIcon open={open} />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          aria-labelledby={labelId}
          className="absolute left-0 right-0 top-full z-20 mt-1 rounded-control border border-border bg-surface p-1 shadow-md"
        >
          {optionStates.map((option) => {
            const isOptionDisabled = disabled || option.disabled;
            const checked = !option.disabled && selection[option.key];
            const checkboxId = `channel-${option.key}`;
            return (
              <label
                key={option.key}
                htmlFor={checkboxId}
                role="option"
                aria-selected={checked}
                aria-disabled={isOptionDisabled || undefined}
                className={[
                  "flex min-h-[2.25rem] items-center gap-2 rounded-control px-2.5 py-1 text-body transition-colors",
                  isOptionDisabled
                    ? "cursor-not-allowed text-muted-foreground opacity-65"
                    : checked
                      ? "cursor-pointer bg-primary-soft font-semibold text-brand-dark"
                      : "cursor-pointer text-foreground hover:bg-background",
                ].join(" ")}
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  disabled={isOptionDisabled}
                  onChange={() => {
                    if (!isOptionDisabled) onToggle(option.key);
                  }}
                  className="h-4 w-4 accent-primary disabled:cursor-not-allowed"
                />
                <PlatformIcon platform={option.key} size={16} />
                <span>{option.label}</span>
                {option.hiddenLabel && (
                  <span className="ml-auto rounded-full bg-state-waiting-bg px-1.5 py-0.5 text-[11px] font-medium text-state-waiting">
                    {option.hiddenLabel}
                  </span>
                )}
              </label>
            );
          })}
          {!hasVideo && (
            <p className="mt-1 border-t border-border px-2.5 py-1.5 text-[12px] text-muted-foreground">
              TikTok chỉ đăng video — hãy đính kèm video để bật kênh TikTok.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
