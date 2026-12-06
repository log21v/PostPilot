import { useId } from "react";

export type PlatformKind = "facebook" | "instagram" | "tiktok" | "email" | "message";
export type PlatformIconTone = "brand" | "inverse";

export interface PlatformIconProps {
  platform: PlatformKind;
  /** "brand": dùng màu thương hiệu (tab chưa chọn, danh sách kênh); "inverse": dùng currentColor (tab đang chọn nền đặc). */
  tone?: PlatformIconTone;
  /** Kích thước pixel của biểu tượng vuông (mặc định 16). */
  size?: number;
  className?: string;
}

const FACEBOOK_F_PATH =
  "M13.4 22.2V14.3h2.6l.4-3h-3V9.4c0-.9.3-1.5 1.5-1.5h1.6V5.2c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H7.8v3h2.6v7.9h3z";

/** Trả về màu chính của biểu tượng theo nền tảng và trạng thái tab. */
export function resolvePlatformIconColor(
  platform: PlatformKind,
  tone: PlatformIconTone = "brand",
): string {
  if (tone === "inverse") return "currentColor";
  if (platform === "facebook") return "var(--color-brand-facebook, #0866FF)";
  if (platform === "instagram") return "gradient";
  if (platform === "tiktok") return "var(--color-foreground, #0F172A)";
  if (platform === "email") return "var(--color-brand-email, #0F9D8A)";
  return "var(--color-primary, #2C45BE)";
}

export function PlatformIcon({
  platform,
  tone = "brand",
  size = 16,
  className,
}: PlatformIconProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const color = resolvePlatformIconColor(platform, tone);
  const svgClass = ["shrink-0", className ?? ""].filter(Boolean).join(" ");

  if (platform === "facebook") {
    const maskId = `pp-fb-mask-${safeId}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        focusable="false"
        className={svgClass}
      >
        {tone === "inverse" ? (
          <>
            <defs>
              <mask id={maskId}>
                <rect width="24" height="24" fill="#FFFFFF" />
                <path d={FACEBOOK_F_PATH} fill="#000000" />
              </mask>
            </defs>
            <circle cx="12" cy="12" r="10.5" fill="currentColor" mask={`url(#${maskId})`} />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="10.5" fill={color} />
            <path d={FACEBOOK_F_PATH} fill="#FFFFFF" />
          </>
        )}
      </svg>
    );
  }

  if (platform === "instagram") {
    const gradientId = `pp-ig-grad-${safeId}`;
    const paint = tone === "inverse" ? "currentColor" : `url(#${gradientId})`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        focusable="false"
        className={svgClass}
      >
        {tone !== "inverse" && (
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F58529" />
              <stop offset="40%" stopColor="#DD2A7B" />
              <stop offset="72%" stopColor="#8134AF" />
              <stop offset="100%" stopColor="#515BD4" />
            </linearGradient>
          </defs>
        )}
        <rect
          x="2.5"
          y="2.5"
          width="19"
          height="19"
          rx="5.5"
          ry="5.5"
          stroke={paint}
          strokeWidth="2.1"
        />
        <circle cx="12" cy="12" r="4.3" stroke={paint} strokeWidth="2.1" />
        <circle cx="17.2" cy="6.8" r="1.25" fill={paint} />
      </svg>
    );
  }

  if (platform === "tiktok") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        focusable="false"
        className={svgClass}
      >
        <path
          d="M15.4 4.2c.6 1.7 2 2.9 3.8 3.2v2.7c-1.4-.1-2.7-.5-3.8-1.3v6.1a5.4 5.4 0 1 1-4.6-5.3v2.8a2.7 2.7 0 1 0 1.9 2.6V4.2h2.7Z"
          fill={color}
        />
      </svg>
    );
  }

  if (platform === "email") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        focusable="false"
        className={svgClass}
      >
        <rect
          x="2.5"
          y="4.5"
          width="19"
          height="15"
          rx="2.5"
          ry="2.5"
          stroke={color}
          strokeWidth="2"
        />
        <path
          d="M3.5 6.2 12 12.6l8.5-6.4"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={svgClass}
    >
      <path
        d="M4.5 5.5h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4.5 3v-3a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
