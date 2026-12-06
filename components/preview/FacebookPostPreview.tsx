"use client";

import { useMemo, useRef, useState } from "react";
import { getAvatarInitial, parseCaptionSegments } from "./captionLogic";
import { resolvePreviewImageUrls } from "./carouselLogic";
import {
  facebookGridLayout,
  orientationOfRatio,
  type ImageOrientation,
} from "./facebookGridLayout";
import { ImageLightbox } from "./ImageLightbox";
import type { PreviewDevice } from "./PreviewViewportFrame";

export interface FacebookPostPreviewProps {
  pageName: string;
  avatarText?: string;
  caption: string;
  /** Đường dẫn 1 ảnh (tương thích ngược). Nếu truyền `imageUrls`, ưu tiên `imageUrls`. */
  imageUrl?: string | null;
  /** Danh sách nhiều ảnh theo đúng thứ tự đăng bài. */
  imageUrls?: readonly string[];
  /** Đường dẫn video (khi bài đính kèm 1 video thay cho ảnh). */
  videoUrl?: string | null;
  /** Ảnh bìa (poster) của video. */
  videoPosterUrl?: string | null;
  imageAlt?: string;
  device?: PreviewDevice;
  /** Giới hạn chiều cao ảnh trong khung xem trước để thấy đầu bài, ảnh và hàng nút trong một lần nhìn. */
  imageMaxHeightClass?: string;
  /** Tùy chọn xử lý bấm ảnh từ ngoài; mặc định tự mở ImageLightbox. */
  onImageClick?: (index: number) => void;
}

function isLongFacebookCaption(caption: string): boolean {
  if (!caption) return false;
  return caption.split("\n").length > 5 || caption.length > 260;
}

function GlobeIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.3}
      aria-hidden="true"
      className="inline-block h-3.5 w-3.5 shrink-0"
    >
      <circle cx="8" cy="8" r="6.25" />
      <path d="M1.75 8h12.5" />
      <path d="M8 1.75c1.7 1.7 2.5 3.85 2.5 6.25S9.7 12.55 8 14.25C6.3 12.55 5.5 10.4 5.5 8S6.3 3.45 8 1.75Z" />
    </svg>
  );
}

function ThumbUpIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M6.5 9.2V16.5H3.8a1 1 0 0 1-1-1v-5.3a1 1 0 0 1 1-1h2.7Z" />
      <path d="M6.5 9.2 9.4 3.8a1.4 1.4 0 0 1 2.6.7v3.2h3.5a1.5 1.5 0 0 1 1.46 1.84l-1.1 5.2A1.8 1.8 0 0 1 14.1 16.5H6.5" />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path d="M3.5 9.5c0-3.2 2.9-5.8 6.5-5.8s6.5 2.6 6.5 5.8-2.9 5.8-6.5 5.8c-.9 0-1.8-.17-2.6-.47L3.8 16l.85-2.85A5.5 5.5 0 0 1 3.5 9.5Z" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path d="M11.5 4.5 16.5 9.5l-5 5v-3c-4.2 0-6.7 1.3-8 4 .7-4.3 3.2-7.5 8-8v-3Z" />
    </svg>
  );
}

export function FacebookPostPreview({
  pageName,
  avatarText,
  caption,
  imageUrl,
  imageUrls,
  videoUrl = null,
  videoPosterUrl = null,
  imageAlt,
  device = "desktop",
  imageMaxHeightClass = "max-h-[38vh]",
  onImageClick,
}: FacebookPostPreviewProps) {
  const [expanded, setExpanded] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [detectedFirst, setDetectedFirst] = useState<{
    url: string;
    orientation: ImageOrientation;
  } | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const resolvedUrls = useMemo(
    () => resolvePreviewImageUrls(imageUrls, imageUrl),
    [imageUrls, imageUrl],
  );
  const firstUrl = resolvedUrls[0] ?? "";
  const firstOrientation: ImageOrientation =
    detectedFirst && detectedFirst.url === firstUrl ? detectedFirst.orientation : "square";

  const gridLayout = useMemo(
    () => facebookGridLayout(resolvedUrls.length, firstOrientation),
    [resolvedUrls.length, firstOrientation],
  );

  const isMobile = device === "mobile";
  const displayName = pageName.trim() || "Trang của bạn";
  const resolvedImageAlt = imageAlt || `Ảnh bài viết Facebook của ${displayName}`;
  const initial = getAvatarInitial(displayName, avatarText);
  const segments = parseCaptionSegments(caption);
  const canCollapse = isLongFacebookCaption(caption);

  const bodyTextClass = isMobile ? "text-caption" : "text-body";
  const metaTextClass = isMobile ? "text-[0.75rem]" : "text-caption";
  const padX = isMobile ? "px-3" : "px-4";

  function handleOpenImage(index: number, trigger: HTMLButtonElement | null) {
    lastTriggerRef.current = trigger;
    if (onImageClick) {
      onImageClick(index);
      return;
    }
    setLightboxIndex(index);
    setLightboxOpen(true);
  }

  return (
    <div
      aria-label={`Xem trước bài Facebook của ${displayName}`}
      className={[
        "mx-auto w-full overflow-hidden bg-surface text-foreground",
        isMobile
          ? "max-w-[360px] rounded-[24px] border-2 border-input shadow-sm"
          : "max-w-[500px] rounded-card border border-border shadow-xs",
      ].join(" ")}
    >
      {/* Header giống Facebook Page */}
      <div className={`flex items-center justify-between gap-2.5 ${padX} pt-3.5 pb-2.5`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            aria-hidden="true"
            className={[
              "flex shrink-0 items-center justify-center rounded-full bg-[#1877F2]/12 font-bold text-[#1877F2] select-none",
              isMobile ? "h-8 w-8 text-caption" : "h-10 w-10 text-body",
            ].join(" ")}
          >
            {initial}
          </div>
          <div className="min-w-0">
            <p className={`truncate ${bodyTextClass} font-semibold leading-tight text-foreground`}>
              {displayName}
            </p>
            <p className={`mt-0.5 flex items-center gap-1 ${metaTextClass} leading-tight text-muted-foreground`}>
              <span>Vừa xong</span>
              <span aria-hidden="true">·</span>
              <GlobeIcon />
            </p>
          </div>
        </div>
        <span
          aria-hidden="true"
          className="shrink-0 px-1 text-section leading-none tracking-widest text-muted-foreground select-none"
        >
          ···
        </span>
      </div>

      {/* Caption */}
      {caption.trim().length > 0 && (
        <div className={`${padX} pb-3`}>
          <div
            className={[
              `whitespace-pre-wrap break-words ${bodyTextClass} leading-relaxed text-foreground`,
              canCollapse && !expanded ? "line-clamp-5" : "",
            ].join(" ")}
          >
            {segments.map((segment, index) => {
              if (
                segment.type === "hashtag" ||
                segment.type === "link" ||
                segment.type === "mention"
              ) {
                return (
                  <span key={index} className="text-[#1877F2]">
                    {segment.text}
                  </span>
                );
              }
              return <span key={index}>{segment.text}</span>;
            })}
          </div>
          {canCollapse && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className={`mt-1 cursor-pointer ${metaTextClass} font-semibold text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
            >
              {expanded ? "Thu gọn" : "Xem thêm"}
            </button>
          )}
        </div>
      )}

      {/* Video hoặc Ảnh: video hiện trình phát có nút mở rộng; ảnh giữ lưới FB */}
      {videoUrl ? (
        <div className="relative flex w-full items-center justify-center border-y border-border/60 bg-black">
          <video
            src={videoUrl}
            poster={videoPosterUrl ?? undefined}
            controls
            playsInline
            preload="metadata"
            aria-label={`Video bài viết Facebook của ${displayName}`}
            className={`block ${imageMaxHeightClass} w-full bg-black object-contain`}
          />
          {!onImageClick && (
            <button
              ref={lastTriggerRef}
              type="button"
              aria-label="Mở video toàn màn hình"
              onClick={(event) => {
                event.stopPropagation();
                handleOpenImage(0, event.currentTarget);
              }}
              className="absolute right-2.5 top-2.5 inline-flex cursor-pointer items-center rounded-full bg-black/65 px-2.5 py-1 text-[12px] font-medium text-white transition-colors hover:bg-black/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Mở lớn
            </button>
          )}
        </div>
      ) : resolvedUrls.length === 0 ? (
        <div
          className={`flex aspect-[1.91/1] ${imageMaxHeightClass} w-full items-center justify-center border-y border-border/60 bg-state-draft-bg ${metaTextClass} text-muted-foreground`}
        >
          Chưa có ảnh
        </div>
      ) : resolvedUrls.length === 1 ? (
        <div className="flex w-full items-center justify-center border-y border-border/60 bg-background">
          <button
            ref={lastTriggerRef}
            type="button"
            aria-label="Xem ảnh lớn"
            onClick={(event) => {
              event.stopPropagation();
              handleOpenImage(0, event.currentTarget);
            }}
            className="group block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolvedUrls[0]}
              alt={resolvedImageAlt}
              className={`block ${imageMaxHeightClass} w-full object-contain transition-opacity group-hover:opacity-95`}
            />
          </button>
        </div>
      ) : (
        <div
          className={`grid w-full gap-[2px] overflow-hidden border-y border-border/60 bg-surface ${imageMaxHeightClass}`}
          style={{
            aspectRatio: gridLayout.aspectRatio ?? "1 / 1",
            gridTemplateColumns: gridLayout.gridTemplateColumns,
            gridTemplateRows: gridLayout.gridTemplateRows,
          }}
        >
          {gridLayout.tiles.map((tile, tileIdx) => {
            const tileUrl = resolvedUrls[tile.index];
            if (!tileUrl) return null;
            const isLastWithHidden =
              tileIdx === gridLayout.tiles.length - 1 && gridLayout.hidden > 0;
            return (
              <button
                key={`${tile.index}-${tileUrl}`}
                type="button"
                aria-label={`Xem ảnh ${tile.index + 1} trên ${resolvedUrls.length}`}
                onClick={(event) => {
                  event.stopPropagation();
                  handleOpenImage(tile.index, event.currentTarget);
                }}
                style={{
                  gridColumn: `${tile.colStart} / span ${tile.colSpan}`,
                  gridRow: `${tile.rowStart} / span ${tile.rowSpan}`,
                }}
                className="group relative min-h-0 min-w-0 cursor-zoom-in overflow-hidden bg-background focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={tileUrl}
                  alt={`${resolvedImageAlt} (${tile.index + 1}/${resolvedUrls.length})`}
                  onLoad={
                    tile.index === 0
                      ? (event) => {
                          const { naturalWidth, naturalHeight } = event.currentTarget;
                          if (naturalWidth > 0 && naturalHeight > 0) {
                            setDetectedFirst({
                              url: tileUrl,
                              orientation: orientationOfRatio(naturalWidth / naturalHeight),
                            });
                          }
                        }
                      : undefined
                  }
                  className="block h-full w-full object-cover transition-opacity group-hover:opacity-95"
                />
                {isLastWithHidden && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/55 text-page font-bold tabular-nums text-white"
                  >
                    +{gridLayout.hidden}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Thanh đếm + 3 nút trang trí */}
      <div className={`${padX} py-2`}>
        <div
          aria-hidden="true"
          className={`flex items-center gap-1.5 pb-2 ${metaTextClass} text-muted-foreground select-none`}
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1877F2] text-white">
            <ThumbUpIcon className="h-3 w-3" />
          </span>
          <span>Thích</span>
        </div>
        <div
          aria-hidden="true"
          className={`grid grid-cols-3 border-t border-border pt-1.5 ${metaTextClass} font-medium text-muted-foreground select-none`}
        >
          <div className="flex items-center justify-center gap-1.5 py-1.5">
            <ThumbUpIcon />
            <span>Thích</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 py-1.5">
            <CommentIcon />
            <span>Bình luận</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 py-1.5">
            <ShareIcon />
            <span>Chia sẻ</span>
          </div>
        </div>
      </div>
      {!onImageClick && (
        <ImageLightbox
          open={lightboxOpen}
          urls={videoUrl ? undefined : resolvedUrls}
          videoUrl={videoUrl}
          videoPoster={videoPosterUrl}
          initialIndex={lightboxIndex}
          alt={resolvedImageAlt}
          onClose={() => setLightboxOpen(false)}
          returnFocusTo={lastTriggerRef}
        />
      )}
    </div>
  );
}
