"use client";

import type { ReactNode } from "react";

export type PreviewDevice = "desktop" | "mobile";

export interface PreviewDeviceToggleProps {
  value: PreviewDevice;
  onChange: (device: PreviewDevice) => void;
}

function DesktopIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
    >
      <rect x="2.5" y="3.5" width="15" height="10.5" rx="1.5" />
      <path d="M7 16.5h6" />
      <path d="M10 14v2.5" />
    </svg>
  );
}

function MobileIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
    >
      <rect x="5.5" y="2.5" width="9" height="15" rx="2" />
      <path d="M9 14.75h2" />
    </svg>
  );
}

export function PreviewDeviceToggle({ value, onChange }: PreviewDeviceToggleProps) {
  return (
    <div
      role="group"
      aria-label="Chọn thiết bị xem trước"
      className="inline-flex items-center rounded-control border border-input bg-background p-0.5"
    >
      <button
        type="button"
        aria-pressed={value === "desktop"}
        onClick={() => onChange("desktop")}
        className={[
          "inline-flex min-h-[1.75rem] cursor-pointer items-center gap-1 rounded-[calc(var(--radius-control)-2px)] px-2 py-0.5 text-caption font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          value === "desktop"
            ? "bg-surface text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        ].join(" ")}
      >
        <DesktopIcon />
        <span>Máy tính</span>
      </button>
      <button
        type="button"
        aria-pressed={value === "mobile"}
        onClick={() => onChange("mobile")}
        className={[
          "inline-flex min-h-[1.75rem] cursor-pointer items-center gap-1 rounded-[calc(var(--radius-control)-2px)] px-2 py-0.5 text-caption font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          value === "mobile"
            ? "bg-surface text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        ].join(" ")}
      >
        <MobileIcon />
        <span>Điện thoại</span>
      </button>
    </div>
  );
}

export interface PreviewViewportFrameProps {
  device: PreviewDevice;
  onDeviceChange: (device: PreviewDevice) => void;
  title?: string;
  /** Giới hạn chiều cao vùng cuộn bên trong để trang ngoài không dài ra. */
  scrollMaxHeightClass?: string;
  children: ReactNode;
}

export function PreviewViewportFrame({
  device,
  onDeviceChange,
  title = "Hiển thị trên nền tảng",
  scrollMaxHeightClass = "max-h-[calc(100vh-240px)]",
  children,
}: PreviewViewportFrameProps) {
  return (
    <div className="flex flex-col overflow-hidden rounded-card border border-border bg-state-draft-bg/75">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2">
        <span className="text-caption font-semibold text-foreground">{title}</span>
        <PreviewDeviceToggle value={device} onChange={onDeviceChange} />
      </div>
      <div className={`overflow-y-auto p-3 sm:p-4 ${scrollMaxHeightClass}`}>
        <div className="mx-auto w-full">{children}</div>
      </div>
    </div>
  );
}
