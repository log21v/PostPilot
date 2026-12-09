"use client";
// Panel trượt từ cạnh phải phủ lên khung phải (desktop) và toàn màn hình trên mobile (< lg).
// Đóng bằng nút X, phím Esc, hoặc bấm vùng nền mờ.
import { useEffect, type ReactNode } from "react";

export interface SummaryDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  notice?: string;
  children: ReactNode;
}

export function SummaryDrawer({
  open,
  onClose,
  title = "Tóm tắt bài gốc",
  notice,
  children,
}: SummaryDrawerProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex justify-end lg:absolute lg:z-30"
    >
      {/* Nền mờ: bấm vào để đóng */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-foreground/30 backdrop-blur-[1px] lg:absolute"
      />

      {/* Khung trượt từ cạnh phải */}
      <div className="relative z-10 flex h-full w-full flex-col bg-surface shadow-xl lg:max-w-[30rem] lg:border-l lg:border-border">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-section font-semibold text-foreground">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Đóng ${title}`}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border border-border bg-surface text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              aria-hidden="true"
              className="h-4 w-4"
            >
              <path d="M5 5l10 10M15 5 5 15" />
            </svg>
          </button>
        </header>

        {notice && (
          <div
            role="status"
            className="shrink-0 border-b border-state-waiting-border bg-state-waiting-bg px-4 py-2 text-caption font-semibold text-state-waiting"
          >
            {notice}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}
