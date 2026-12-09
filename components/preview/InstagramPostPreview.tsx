"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { getAvatarInitial, hasLink, parseCaptionSegments } from "./captionLogic";
import {
  clampCarouselIndex,
  getCarouselDotWindow,
  resolvePreviewImageUrls,
} from "./carouselLogic";
import { ImageLightbox } from "./ImageLightbox";
import {
  buildPreviewMediaItems,
  resolveInstagramLayout,
  type CropWarning,
  type ImageDimensions,
} from "./layoutEngine";
import type { PreviewDevice } from "./PreviewViewportFrame";

export interface InstagramPostPreviewProps {
  username: string;
  caption: string;
  /** Đường dẫn 1 ảnh (tương thích ngược). Nếu truyền `imageUrls`, ưu tiên `imageUrls`. */
  imageUrl?: string | null;
  /** Danh sách nhiều ảnh carousel theo đúng thứ tự đăng bài (tối đa 20). */
  imageUrls?: readonly string[];
  /** Kích thước gốc của từng ảnh (nếu đã biết từ dữ liệu bài) để khóa khung và cảnh báo cắt ngay. */
  imageDimensions?: readonly (ImageDimensions | null | undefined)[];
  /** Đường dẫn video Reels (khi bài đính kèm 1 video thay cho ảnh). */
  videoUrl?: string | null;
  /** Ảnh bìa (poster) của video Reels. */
  videoPosterUrl?: string | null;
  imageAlt?: string;
  device?: PreviewDevice;
  /** Giới hạn chiều cao ảnh trong khung xem trước để thấy đầu bài, ảnh và hàng nút trong một lần nhìn. */
  imageMaxHeightClass?: string;
  /** Tùy chọn xử lý bấm ảnh từ ngoài; mặc định tự mở ImageLightbox. */
  onImageClick?: (index: number) => void;
}

function cropBadgeToneClass(severity: CropWarning["severity"]): string {
  return severity === "high"
    ? "border-state-action-border bg-state-action-bg/95 text-state-action"
    : "border-state-waiting-border bg-state-waiting-bg/95 text-state-waiting";
}

function isLongInstagramCaption(caption: string): boolean {
  if (!caption) return false;
  return caption.split("\n").length > 2 || caption.length > 110;
}

function HeartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M12 20.5s-7.5-4.7-9.2-9.2C1.6 8.1 3.7 5 7 5c1.9 0 3.6 1 5 2.7C13.4 6 15.1 5 17 5c3.3 0 5.4 3.1 4.2 6.3-1.7 4.5-9.2 9.2-9.2 9.2Z" />
    </svg>
  );
}

function IgCommentIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M20.5 11.8c0 4.6-3.8 8.3-8.5 8.3-1.3 0-2.6-.3-3.7-.8L3.5 20.5l1.3-4.2a8 8 0 0 1-1.3-4.5c0-4.6 3.8-8.3 8.5-8.3s8.5 3.7 8.5 8.3Z" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M21 3.5 10.2 14.3" />
      <path d="M21 3.5 14.2 20.5l-4-6.2-6.7-3.6L21 3.5Z" />
    </svg>
  );
}

function BookmarkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M6 4.5h12v16l-6-4.2-6 4.2v-16Z" />
    </svg>
  );
}

function CarouselArrowIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      {direction === "left" ? (
        <path d="M12.5 4.5 7 10l5.5 5.5" />
      ) : (
        <path d="M7.5 4.5 13 10l-5.5 5.5" />
      )}
    </svg>
  );
}

export function InstagramPostPreview({
  username,
  caption,
  imageUrl,
  imageUrls,
  imageDimensions,
  videoUrl = null,
  videoPosterUrl = null,
  imageAlt,
  device = "desktop",
  imageMaxHeightClass = "max-h-[38vh]",
  onImageClick,
}: InstagramPostPreviewProps) {
  const [expanded, setExpanded] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [measuredDims, setMeasuredDims] = useState<Record<string, ImageDimensions>>({});
  const [slideState, setSlideState] = useState<{ key: string; index: number }>({
    key: "",
    index: 0,
  });

  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const resolvedUrls = useMemo(
    () => resolvePreviewImageUrls(imageUrls, imageUrl),
    [imageUrls, imageUrl],
  );

  const handleImageLoad = useCallback((url: string, width: number, height: number) => {
    if (width <= 0 || height <= 0) return;
    setMeasuredDims((prev) => {
      const existing = prev[url];
      if (existing && existing.width === width && existing.height === height) return prev;
      return { ...prev, [url]: { width, height } };
    });
  }, []);

  const mediaItems = useMemo(
    () => buildPreviewMediaItems(resolvedUrls, imageDimensions, measuredDims),
    [resolvedUrls, imageDimensions, measuredDims],
  );

  const layout = useMemo(() => resolveInstagramLayout(mediaItems), [mediaItems]);
  const visibleUrls = useMemo(
    () => layout.slots.map((slot) => resolvedUrls[slot.slotIndex] ?? "").filter(Boolean),
    [layout.slots, resolvedUrls],
  );

  const urlsKey = visibleUrls.join("\0");
  const total = visibleUrls.length;
  const activeIndex =
    slideState.key === urlsKey ? clampCarouselIndex(slideState.index, total) : 0;

  const carouselRatio = layout.containerAspectRatio ?? 1;
  const singleSlot = layout.slots[0] ?? null;
  const profileGridWarning =
    singleSlot?.profileGridCropWarning && singleSlot.profileGridCropWarning.severity !== "none"
      ? singleSlot.profileGridCropWarning
      : null;

  const dotWindow = useMemo(
    () => getCarouselDotWindow(total, activeIndex),
    [total, activeIndex],
  );

  const isMobile = device === "mobile";
  const displayUsername = username.trim() || "tai_khoan_cua_ban";
  const resolvedImageAlt = imageAlt || `Ảnh bài viết Instagram của ${displayUsername}`;
  const initial = getAvatarInitial(displayUsername);
  const segments = parseCaptionSegments(caption);
  const captionHasLink = hasLink(caption);
  const canCollapse = isLongInstagramCaption(caption);

  const bodyTextClass = isMobile ? "text-caption" : "text-body";
  const metaTextClass = isMobile ? "text-[0.75rem]" : "text-caption";
  const padX = isMobile ? "px-3" : "px-3.5";

  function handleOpenImage(index: number, trigger: HTMLButtonElement | null) {
    lastTriggerRef.current = trigger;
    if (onImageClick) {
      onImageClick(index);
      return;
    }
    setLightboxIndex(index);
    setLightboxOpen(true);
  }

  function goToSlide(nextIndex: number) {
    const clamped = clampCarouselIndex(nextIndex, total);
    setSlideState({ key: urlsKey, index: clamped });
    const track = trackRef.current;
    if (track && track.clientWidth > 0) {
      track.scrollTo({ left: clamped * track.clientWidth, behavior: "smooth" });
    }
  }

  function handleTrackScroll() {
    const track = trackRef.current;
    if (!track || track.clientWidth <= 0) return;
    const next = clampCarouselIndex(Math.round(track.scrollLeft / track.clientWidth), total);
    if (next !== activeIndex) {
      setSlideState({ key: urlsKey, index: next });
    }
  }

  const isCarousel = total >= 2;

  return (
    <div
      aria-label={`Xem trước bài Instagram của ${displayUsername}`}
      className={[
        "mx-auto w-full overflow-hidden bg-surface text-foreground",
        isMobile
          ? "max-w-[360px] rounded-[24px] border-2 border-input shadow-sm"
          : "max-w-[500px] rounded-card border border-border shadow-xs",
      ].join(" ")}
    >
      {/* Header giống Instagram */}
      <div className={`flex items-center justify-between gap-2.5 ${padX} py-2.5`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            aria-hidden="true"
            className={[
              "pp-brand-instagram-dot flex shrink-0 items-center justify-center rounded-full p-[2px] select-none",
              isMobile ? "h-8 w-8" : "h-9 w-9",
            ].join(" ")}
          >
            <div
              className={`flex h-full w-full items-center justify-center rounded-full bg-surface ${metaTextClass} font-bold text-foreground`}
            >
              {initial}
            </div>
          </div>
          <p className={`truncate ${bodyTextClass} font-semibold text-foreground`}>
            {displayUsername}
          </p>
        </div>
        <span
          aria-hidden="true"
          className="shrink-0 px-1 text-section leading-none tracking-widest text-muted-foreground select-none"
        >
          ···
        </span>
      </div>

      {/* Video Reels hoặc Ảnh */}
      {videoUrl ? (
        <div className="relative flex w-full items-center justify-center border-y border-border/60 bg-black">
          <video
            src={videoUrl}
            poster={videoPosterUrl ?? undefined}
            controls
            playsInline
            preload="metadata"
            aria-label={`Video Reels Instagram của ${displayUsername}`}
            className={`block ${imageMaxHeightClass} w-full bg-black object-contain`}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[12px] font-semibold text-white"
          >
            Reels
          </span>
          {!onImageClick && (
            <button
              ref={lastTriggerRef}
              type="button"
              aria-label="Mở video Reels toàn màn hình"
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
      ) : total === 0 ? (
        <div
          className={`flex aspect-[4/5] ${imageMaxHeightClass} w-full items-center justify-center border-y border-border/60 bg-state-draft-bg ${metaTextClass} text-muted-foreground`}
        >
          Chưa có ảnh
        </div>
      ) : total === 1 && singleSlot ? (
        <div
          data-ig-locked-ratio={carouselRatio.toFixed(3)}
          className={`relative flex w-full items-center justify-center overflow-hidden border-y border-border/60 bg-background ${imageMaxHeightClass}`}
          style={{ aspectRatio: String(carouselRatio) }}
        >
          <button
            ref={lastTriggerRef}
            type="button"
            aria-label="Xem ảnh lớn"
            onClick={(event) => {
              event.stopPropagation();
              handleOpenImage(0, event.currentTarget);
            }}
            className="group relative block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={visibleUrls[0]}
              alt={resolvedImageAlt}
              onLoad={(event) => {
                handleImageLoad(
                  visibleUrls[0],
                  event.currentTarget.naturalWidth,
                  event.currentTarget.naturalHeight,
                );
              }}
              className="block h-full w-full object-cover transition-opacity group-hover:opacity-95"
            />
            {singleSlot.cropWarning.severity !== "none" && (
              <span
                data-crop-warning={singleSlot.cropWarning.severity}
                title={singleSlot.cropWarning.message}
                className={[
                  "pointer-events-none absolute bottom-2 left-2 rounded-full border px-2 py-0.5 text-[11px] font-semibold shadow-xs",
                  cropBadgeToneClass(singleSlot.cropWarning.severity),
                ].join(" ")}
              >
                {singleSlot.cropWarning.message}
              </span>
            )}
          </button>
        </div>
      ) : (
        <div
          data-ig-locked-ratio={carouselRatio.toFixed(3)}
          className={`relative w-full overflow-hidden border-y border-border/60 bg-background ${imageMaxHeightClass}`}
          style={{ aspectRatio: String(carouselRatio) }}
        >
          <div
            ref={trackRef}
            role="region"
            aria-roledescription="carousel"
            aria-label={`Bộ ${total} ảnh Instagram của ${displayUsername}`}
            tabIndex={0}
            onScroll={handleTrackScroll}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") {
                event.preventDefault();
                goToSlide(activeIndex - 1);
              } else if (event.key === "ArrowRight") {
                event.preventDefault();
                goToSlide(activeIndex + 1);
              }
            }}
            className="flex h-full w-full snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring [&::-webkit-scrollbar]:hidden"
          >
            {layout.slots.map((slot) => {
              const url = visibleUrls[slot.slotIndex];
              if (!url) return null;
              return (
                <div
                  key={`${slot.slotIndex}-${url}`}
                  className="relative h-full w-full shrink-0 snap-center snap-always"
                >
                  <button
                    type="button"
                    aria-label={`Xem ảnh ${slot.slotIndex + 1} trên ${total}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleOpenImage(slot.slotIndex, event.currentTarget);
                    }}
                    className="group relative block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`${resolvedImageAlt} (${slot.slotIndex + 1}/${total})`}
                      onLoad={(event) => {
                        handleImageLoad(
                          url,
                          event.currentTarget.naturalWidth,
                          event.currentTarget.naturalHeight,
                        );
                      }}
                      className="block h-full w-full object-cover transition-opacity group-hover:opacity-95"
                    />
                    {slot.cropWarning.severity !== "none" && (
                      <span
                        data-crop-warning={slot.cropWarning.severity}
                        title={slot.cropWarning.message}
                        className={[
                          "pointer-events-none absolute bottom-2 left-2 rounded-full border px-2 py-0.5 text-[11px] font-semibold shadow-xs",
                          cropBadgeToneClass(slot.cropWarning.severity),
                        ].join(" ")}
                      >
                        {slot.cropWarning.message}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Huy hiệu đếm k/N góc trên phải */}
          <span
            aria-live="polite"
            className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-black/65 px-2 py-0.5 text-[0.75rem] font-semibold tabular-nums text-white"
          >
            {activeIndex + 1}/{total}
          </span>

          {/* Nút trái/phải tròn mờ (ẩn ở đầu/cuối) */}
          {activeIndex > 0 && (
            <button
              type="button"
              aria-label="Ảnh trước"
              onClick={(event) => {
                event.stopPropagation();
                goToSlide(activeIndex - 1);
              }}
              className="absolute top-1/2 left-2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <CarouselArrowIcon direction="left" />
            </button>
          )}
          {activeIndex < total - 1 && (
            <button
              type="button"
              aria-label="Ảnh tiếp theo"
              onClick={(event) => {
                event.stopPropagation();
                goToSlide(activeIndex + 1);
              }}
              className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <CarouselArrowIcon direction="right" />
            </button>
          )}
        </div>
      )}

      {/* Cảnh báo cắt ở lưới hồ sơ 3:4 của Instagram (ảnh bìa) */}
      {!videoUrl && profileGridWarning && (
        <div
          data-ig-profile-grid-warning={profileGridWarning.severity}
          className={[
            `${padX} border-b border-border/60 py-1.5 text-[12px] leading-snug`,
            profileGridWarning.severity === "high"
              ? "bg-state-action-bg/70 text-state-action"
              : "bg-state-waiting-bg/70 text-state-waiting",
          ].join(" ")}
        >
          {profileGridWarning.message}.
        </div>
      )}

      {/* Hàng icon SVG trang trí + chấm chỉ báo carousel */}
      <div className={`${padX} pt-2.5 pb-3.5`}>
        {isCarousel && dotWindow.indices.length > 0 && (
          <div
            aria-label="Vị trí ảnh trong bộ ảnh"
            className="mb-2 flex items-center justify-center gap-1.5"
          >
            {dotWindow.hasLeftMore && (
              <span aria-hidden="true" className="h-1 w-1 rounded-full bg-input" />
            )}
            {dotWindow.indices.map((dotIdx) => {
              const isCurrent = dotIdx === activeIndex;
              return (
                <button
                  key={dotIdx}
                  type="button"
                  aria-label={`Chuyển tới ảnh ${dotIdx + 1} trên ${total}`}
                  aria-current={isCurrent ? "true" : undefined}
                  onClick={() => goToSlide(dotIdx)}
                  className={[
                    "cursor-pointer rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    isCurrent ? "h-1.5 w-1.5 bg-primary" : "h-1.5 w-1.5 bg-input hover:bg-muted-foreground",
                  ].join(" ")}
                />
              );
            })}
            {dotWindow.hasRightMore && (
              <span aria-hidden="true" className="h-1 w-1 rounded-full bg-input" />
            )}
            {dotWindow.compact && (
              <span className="ml-1 text-[0.75rem] font-medium tabular-nums text-muted-foreground">
                {activeIndex + 1}/{total}
              </span>
            )}
          </div>
        )}

        <div
          aria-hidden="true"
          className="flex items-center justify-between text-foreground select-none"
        >
          <div className="flex items-center gap-3.5">
            <HeartIcon />
            <IgCommentIcon />
            <SendIcon />
          </div>
          <BookmarkIcon />
        </div>

        <p
          aria-hidden="true"
          className={`mt-2 ${metaTextClass} font-semibold text-foreground select-none`}
        >
          Lượt thích
        </p>

        {/* Caption: username đậm + caption, cắt 2 dòng có "xem thêm" */}
        {caption.trim().length > 0 && (
          <div className="mt-1.5">
            <div
              className={[
                `whitespace-pre-wrap break-words ${bodyTextClass} leading-relaxed text-foreground`,
                canCollapse && !expanded ? "line-clamp-2" : "",
              ].join(" ")}
            >
              <span className="mr-1.5 font-semibold text-foreground">{displayUsername}</span>
              {segments.map((segment, index) => {
                if (segment.type === "hashtag" || segment.type === "mention") {
                  return (
                    <span key={index} className="text-[#00376B]">
                      {segment.text}
                    </span>
                  );
                }
                // Link trên Instagram hiện như chữ thường, không bấm được.
                return <span key={index}>{segment.text}</span>;
              })}
            </div>
            {canCollapse && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className={`mt-0.5 cursor-pointer ${metaTextClass} font-medium text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
              >
                {expanded ? "thu gọn" : "xem thêm"}
              </button>
            )}
          </div>
        )}

        {captionHasLink && (
          <p className={`mt-2 ${metaTextClass} text-muted-foreground`}>
            Instagram không cho bấm link trong chú thích.
          </p>
        )}

        <p className={`mt-2 ${metaTextClass} text-muted-foreground`}>Vừa xong</p>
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
