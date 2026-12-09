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
  /** Phần phụ bên phải thanh tiêu đề (trạng thái, nút chỉnh sửa...) đặt cạnh công tắc thiết bị. */
  headerActions?: ReactNode;
  /** Giới hạn chiều cao vùng cuộn bên trong khi không dùng flex fillHeight. */
  scrollMaxHeightClass?: string;
  /** Dùng chiều cao còn lại của khung cha (flex-1 min-h-0) và chỉ cuộn bên trong khung xem trước. */
  fillHeight?: boolean;
  children: ReactNode;
}

export function PreviewViewportFrame({
  device,
  onDeviceChange,
  title = "Hiển thị trên nền tảng",
  headerActions,
  scrollMaxHeightClass = "max-h-[calc(100vh-240px)]",
  fillHeight = false,
  children,
}: PreviewViewportFrameProps) {
  return (
    <div
      className={[
        "flex flex-col overflow-hidden rounded-card border border-border bg-state-draft-bg/75",
        fillHeight ? "min-h-0 flex-1" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3 py-1.5">
        <span className="text-caption font-semibold text-foreground">{title}</span>
        <div className="flex flex-wrap items-center gap-2">
          {headerActions}
          <PreviewDeviceToggle value={device} onChange={onDeviceChange} />
        </div>
      </div>
      <div
        className={[
          "overflow-y-auto p-3",
          fillHeight ? "min-h-0 flex-1" : `sm:p-4 ${scrollMaxHeightClass}`,
        ].join(" ")}
      >
        <div className="mx-auto w-full">{children}</div>
      </div>
    </div>
  );
}
