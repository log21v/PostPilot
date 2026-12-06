"use client";
// Icon xử lý ảnh (khung ảnh có ngọn núi và mặt trời, SVG tự vẽ nét mảnh, cùng tông màu primary).
// Khi đang chạy dùng Tailwind animate-pulse (tôn trọng prefers-reduced-motion qua motion-reduce:animate-none).

export type ImageProcessingIconSize = "xs" | "sm" | "md";

const SIZE_CLASSES: Record<ImageProcessingIconSize, string> = {
  xs: "h-4 w-4",
  sm: "h-7 w-7",
  md: "h-12 w-12",
};

export interface ImageProcessingIconProps {
  size?: ImageProcessingIconSize;
  animate?: boolean;
  className?: string;
  label?: string;
}

export function ImageProcessingIcon({
  size = "sm",
  animate = false,
  className,
  label,
}: ImageProcessingIconProps) {
  const classes = [
    "shrink-0 text-primary",
    SIZE_CLASSES[size],
    animate ? "animate-pulse motion-reduce:animate-none" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      viewBox="0 0 28 24"
      fill="none"
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
      className={classes}
    >
      {/* Khung ảnh bo góc mềm */}
      <rect
        x="2"
        y="3"
        width="24"
        height="18"
        rx="3.5"
        className="fill-primary-soft/80"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      {/* Mặt trời */}
      <circle
        cx="9"
        cy="9"
        r="2.1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {/* Dãy núi */}
      <path
        d="M3.5 18.5 10 12.2a1.2 1.2 0 0 1 1.7 0l3.2 3.1 2.7-2.6a1.2 1.2 0 0 1 1.7 0l5.2 5.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
