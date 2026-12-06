"use client";

import { PlatformIcon } from "@/components/ui";
import { sanitizePlatformPermalink } from "@/lib/platform-feed/permalink";
import type { PlanItem, PlanItemStatus, PlatformFeedKind } from "@/lib/platform-feed/types";
import { formatPlanCardHeadline, getPlanSourceShortLabel } from "./planLayoutLogic";

export const PLATFORM_LABELS: Record<PlanItem["platform"], string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

export const KIND_LABELS: Record<PlatformFeedKind, string> = {
  image: "Ảnh",
  carousel: "Nhiều ảnh",
  video: "Video / Reels",
};

/** Màu thẻ: Đã đăng = xanh lá nhạt viền xanh, Đã lên lịch = vàng nhạt viền vàng, Lỗi = đỏ nhạt. */
export function getPlanStatusCardClasses(status: PlanItemStatus): string {
  switch (status) {
    case "published":
      return "border-state-ok/40 bg-state-ok-bg/70 text-foreground hover:border-state-ok";
    case "failed":
      return "border-state-action-border bg-state-action-bg/80 text-foreground hover:border-state-action";
    case "running":
    case "scheduled":
    default:
      return "border-state-waiting-border bg-state-waiting-bg/80 text-foreground hover:border-state-waiting";
  }
}

export function getPlanStatusDotClasses(status: PlanItemStatus): string {
  switch (status) {
    case "published":
      return "bg-state-ok";
    case "failed":
      return "bg-state-action";
    case "running":
    case "scheduled":
    default:
      return "bg-state-waiting";
  }
}

export function ContentKindIcon({
  kind,
  className = "h-3.5 w-3.5",
}: {
  kind: PlatformFeedKind;
  className?: string;
}) {
  if (kind === "video") {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect x="2.5" y="4" width="15" height="12" rx="2.5" />
        <path d="M8.5 7.5 13 10l-4.5 2.5v-5Z" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (kind === "carousel") {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect x="2.5" y="5" width="11.5" height="11.5" rx="2" />
        <path d="M6.5 3.5h9a2 2 0 0 1 2 2v9" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
      <circle cx="7" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
      <path d="m4.5 14 3.5-3.5 2.5 2.5 2.5-2.5 2.5 3.5" />
    </svg>
  );
}

export function ExternalLinkIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d="M11 4h5v5" />
      <path d="M16 4 9.5 10.5" />
      <path d="M14.5 11.5v3a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 14.5V7a1.5 1.5 0 0 1 1.5-1.5h3" />
    </svg>
  );
}

interface PlanCardProps {
  item: PlanItem;
  selected: boolean;
  variant: "week" | "month";
  onSelect: (item: PlanItem, trigger?: HTMLElement | null) => void;
}

export function PlanCard({ item, selected, variant, onSelect }: PlanCardProps) {
  const statusClasses = getPlanStatusCardClasses(item.status);
  const selectedClasses = selected ? "ring-2 ring-ring ring-offset-1" : "";
  const safePermalink = sanitizePlatformPermalink(item.permalink);
  const platformLabel = PLATFORM_LABELS[item.platform];
  const headline = formatPlanCardHeadline(item);
  const sourceLabel = getPlanSourceShortLabel(item.source);

  if (variant === "month") {
    return (
      <div
        className={[
          "flex w-full min-w-0 items-center gap-0.5 rounded-control border transition-colors",
          statusClasses,
          selectedClasses,
        ].join(" ")}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSelect(item, event.currentTarget);
          }}
          aria-pressed={selected}
          title={`${item.timeLabel} · ${platformLabel} · ${headline}`}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-control px-1.5 py-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${getPlanStatusDotClasses(item.status)}`}
          />
          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-foreground">
            {item.timeLabel}
          </span>
          <PlatformIcon platform={item.platform} tone="brand" size={13} />
          <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-foreground">
            {headline}
          </span>
        </button>
        {safePermalink && (
          <a
            href={safePermalink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => event.stopPropagation()}
            aria-label={`Mở trên ${platformLabel}`}
            title={`Mở trên ${platformLabel}`}
            className="mr-0.5 inline-flex shrink-0 items-center justify-center rounded p-0.5 text-muted-foreground transition-colors hover:bg-primary-soft hover:text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          >
            <ExternalLinkIcon className="h-3 w-3" />
          </a>
        )}
      </div>
    );
  }

  return (
    <div
      className={[
        "relative flex w-full min-w-0 flex-col rounded-control border transition-colors",
        statusClasses,
        selectedClasses,
      ].join(" ")}
    >
      <button
        type="button"
        onClick={(event) => onSelect(item, event.currentTarget)}
        aria-pressed={selected}
        className="flex w-full min-w-0 cursor-pointer flex-col gap-1.5 rounded-control p-2 text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
      >
        {/* Hàng 1: giờ (HH:mm) + biểu tượng nền tảng + loại nội dung (+ chừa chỗ icon mở bài bên phải) */}
        <div
          className={[
            "flex min-w-0 items-center justify-between gap-1",
            safePermalink ? "pr-6" : "",
          ].join(" ")}
        >
          <span className="inline-flex shrink-0 items-center gap-1 text-caption font-semibold tabular-nums text-foreground">
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${getPlanStatusDotClasses(item.status)}`}
            />
            {item.timeLabel}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-muted-foreground">
            <span title={platformLabel}>
              <PlatformIcon platform={item.platform} tone="brand" size={15} />
            </span>
            <span title={KIND_LABELS[item.kind]}>
              <ContentKindIcon kind={item.kind} className="h-3.5 w-3.5" />
            </span>
          </span>
        </div>

        {/* Hàng 2: ảnh / khung hình bìa nhỏ giữ nguyên tỷ lệ, cao tối đa 72px, bo góc */}
        {item.thumbnailUrl ? (
          <div className="relative flex max-h-[72px] w-full items-center justify-center overflow-hidden rounded border border-border/60 bg-surface/85">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.thumbnailUrl}
              alt={item.title}
              loading="lazy"
              className="max-h-[72px] w-auto max-w-full rounded object-contain"
            />
            {item.kind === "video" && (
              <span className="absolute bottom-1 right-1 rounded bg-foreground/75 px-1.5 py-0.5 text-[11px] font-medium leading-none text-surface">
                Video
              </span>
            )}
          </div>
        ) : (
          <div className="flex h-11 items-center justify-center gap-1.5 rounded border border-dashed border-border bg-surface/75 px-2 text-[11px] text-muted-foreground">
            <ContentKindIcon kind={item.kind} className="h-3.5 w-3.5" />
            <span className="truncate">{KIND_LABELS[item.kind]}</span>
          </div>
        )}

        {/* Hàng 3: tiêu đề / caption tối đa 2 dòng */}
        <p className="line-clamp-2 break-words text-caption font-medium leading-snug text-foreground">
          {headline}
        </p>

        {/* Hàng 4: chip nguồn ngắn gọn, không xuống dòng */}
        <div className="flex items-center">
          <span className="inline-flex max-w-full items-center whitespace-nowrap rounded-full border border-border/70 bg-surface/85 px-2 py-0.5 text-[11px] font-medium leading-tight text-muted-foreground">
            {sourceLabel}
          </span>
        </div>
      </button>

      {/* Biểu tượng mở bài tách riêng khỏi nút thẻ (stopPropagation), nằm trên hàng 1 góc phải */}
      {safePermalink && (
        <a
          href={safePermalink}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
          aria-label={`Mở trên ${platformLabel}`}
          title={`Mở trên ${platformLabel}`}
          className="absolute right-1.5 top-1.5 inline-flex items-center justify-center rounded p-1 text-muted-foreground transition-colors hover:bg-primary-soft hover:text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
        >
          <ExternalLinkIcon className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  );
}
