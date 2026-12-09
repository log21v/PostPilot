"use client";
// Hoạt ảnh SVG inline tái sử dụng (tờ giấy + nét mực chạy + cây bút viết).
// Tôn trọng prefers-reduced-motion qua CSS (.pp-animate-pen, .pp-animate-ink) trong app/globals.css:
// khi giảm chuyển động, hoạt ảnh dừng nhưng hình tĩnh vẫn hiển thị.

export type WritingPenSize = "xs" | "sm" | "md";

const SIZE_CLASSES: Record<WritingPenSize, string> = {
  /** Rất nhỏ (~18px cao): dùng trong nhãn trạng thái trên FlagCard hoặc thông báo gọn. */
  xs: "h-[18px] w-[24px]",
  /** Nhỏ (~28px cao): dùng trong thanh trạng thái "AI đang sửa X/Y". */
  sm: "h-[28px] w-[37px]",
  /** Vừa (khớp PipelineWaiting ban đầu). */
  md: "h-16 w-20",
};

export interface WritingPenAnimationProps {
  size?: WritingPenSize;
  className?: string;
  /** Nếu truyền, SVG tự mang role="img" + aria-label; mặc định aria-hidden vì đi kèm vùng role="status" có chữ. */
  label?: string;
}

export function WritingPenAnimation({
  size = "md",
  className,
  label,
}: WritingPenAnimationProps) {
  const classes = ["shrink-0 text-primary", SIZE_CLASSES[size], className]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      viewBox="0 0 96 72"
      fill="none"
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
      className={classes}
    >
      {/* Tờ giấy nhỏ */}
      <rect
        x="16"
        y="14"
        width="52"
        height="46"
        rx="8"
        className="fill-primary-soft stroke-border"
        strokeWidth="2"
      />
      {/* Đường nét chữ đang viết */}
      <path
        d="M25 32c5-4 10 4 15 0s10 4 16 0"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="pp-animate-ink"
      />
      <line
        x1="25"
        y1="43"
        x2="48"
        y2="43"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1="25"
        y1="50"
        x2="40"
        y2="50"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Cây bút nhún nhảy */}
      <g className="pp-animate-pen">
        <path
          d="M52 34 69 17a3.2 3.2 0 0 1 4.5 4.5L56.5 38.5 50 40.5 52 34Z"
          className="fill-surface stroke-primary"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M65.5 20.5 70 25"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
