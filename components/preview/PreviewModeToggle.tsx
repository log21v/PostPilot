"use client";

export type PostViewMode = "text" | "preview";

export interface PreviewModeToggleProps {
  value: PostViewMode;
  onChange: (mode: PostViewMode) => void;
  disabled?: boolean;
}

export function PreviewModeToggle({
  value,
  onChange,
  disabled = false,
}: PreviewModeToggleProps) {
  return (
    <div
      role="group"
      aria-label="Chế độ xem bài viết"
      className="inline-flex items-center rounded-control border border-input bg-background p-0.5"
    >
      <button
        type="button"
        disabled={disabled}
        aria-pressed={value === "text"}
        onClick={() => onChange("text")}
        className={[
          "inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-[calc(var(--radius-control)-2px)] px-2.5 py-0.5 text-caption font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          value === "text"
            ? "bg-surface text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        ].join(" ")}
      >
        Chữ
      </button>
      <button
        type="button"
        disabled={disabled}
        aria-pressed={value === "preview"}
        onClick={() => onChange("preview")}
        className={[
          "inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-[calc(var(--radius-control)-2px)] px-2.5 py-0.5 text-caption font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          value === "preview"
            ? "bg-surface text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        ].join(" ")}
      >
        Hiển thị trên nền tảng
      </button>
    </div>
  );
}
