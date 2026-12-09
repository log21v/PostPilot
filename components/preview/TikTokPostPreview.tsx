"use client";

import { useCallback, useMemo, useState } from "react";
import { getAvatarInitial, parseCaptionSegments } from "./captionLogic";
import {
  buildPreviewMediaItems,
  resolveTikTokLayout,
  TIKTOK_MAX_PHOTO_ITEMS,
  type ImageDimensions,
} from "./layoutEngine";
import type { PreviewDevice } from "./PreviewViewportFrame";

export interface TikTokPostPreviewProps {
  accountName: string;
  caption: string;
  /** Danh sách URL ảnh cho bài ảnh TikTok (dạng carousel ảnh dọc, tối đa 35 ảnh, dùng khi không có videoUrl). */
  imageUrls?: readonly string[];
  /** Kích thước gốc của từng ảnh (nếu đã biết từ dữ liệu bài). */
  imageDimensions?: readonly (ImageDimensions | null | undefined)[];
  videoUrl?: string | null;
  videoPosterUrl?: string | null;
  /** Kích thước gốc của video/ảnh bìa (nếu đã biết) để dựng đúng khung ngang 16:9 hoặc dọc 9:16 ngay từ đầu. */
  videoWidth?: number | null;
  videoHeight?: number | null;
  /** Hiển thị nhãn "Riêng tư" ở góc ngoài khung video khi đăng ở chế độ SELF_ONLY. */
  privacyLevel?: string | null;
  /** Bật sẵn lớp phủ vùng an toàn giao diện TikTok (mặc định tắt). */
  defaultShowSafeZone?: boolean;
  device?: PreviewDevice;
}

export type TikTokVideoOrientation = "landscape" | "portrait";

/** Xác định hướng video theo tỉ lệ thật (videoWidth/videoHeight hoặc kích thước ảnh bìa). Mặc định dọc 9:16 nếu chưa rõ. */
export function resolveTikTokVideoOrientation(
  width?: number | null,
  height?: number | null,
): TikTokVideoOrientation {
  if (
    typeof width === "number" &&
    typeof height === "number" &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0
  ) {
    return width > height ? "landscape" : "portrait";
  }
  return "portrait";
}

export function isLongTikTokCaption(caption: string): boolean {
  if (!caption) return false;
  return caption.split("\n").length > 2 || caption.length > 100;
}

export function formatTikTokAccountLabel(accountName: string): {
  displayName: string;
  handle: string;
} {
  const cleaned = accountName.trim() || "tai_khoan_tiktok";
  const displayName = cleaned.startsWith("@") ? cleaned.slice(1) || "tai_khoan_tiktok" : cleaned;
  const handle = cleaned.startsWith("@")
    ? cleaned
    : `@${cleaned.toLowerCase().replace(/\s+/g, "_")}`;
  return { displayName, handle };
}

function TikTokLogoMark() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4 shrink-0">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.59 2.59 0 0 1-2.59-2.59 2.59 2.59 0 0 1 2.59-2.59c.27 0 .52.04.76.12V9.66a5.68 5.68 0 0 0-.76-.05A5.68 5.68 0 0 0 4.18 15.3 5.68 5.68 0 0 0 9.86 21a5.68 5.68 0 0 0 5.68-5.68V9.01a7.35 7.35 0 0 0 4.28 1.37V7.3a4.28 4.28 0 0 1-3.22-1.48Z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
    >
      <circle cx="9" cy="9" r="5.5" />
      <path d="m13.5 13.5 3 3" />
    </svg>
  );
}

function ChevronVerticalIcon({ direction }: { direction: "up" | "down" }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      {direction === "up" ? <path d="m5.5 12.5 4.5-4.5 4.5 4.5" /> : <path d="m5.5 7.5 4.5 4.5 4.5-4.5" />}
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
      <path d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z" />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
      <path d="M20 3H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3v3l4.2-3H20a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Z" />
    </svg>
  );
}

function BookmarkIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path d="M14 5l7 7-7 7v-4.5C8.5 14.5 5 16.5 3 20c1-6 4.5-10 11-10.5V5Z" />
    </svg>
  );
}

function ChevronHorizontalIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5"
    >
      {direction === "left" ? <path d="m12.5 5-5 5 5 5" /> : <path d="m7.5 5 5 5-5 5" />}
    </svg>
  );
}

const DESKTOP_NAV_ITEMS = ["Đề xuất", "Khám phá", "Đã follow", "Bạn bè", "Tải lên", "Hồ sơ"] as const;

export function TikTokPostPreview({
  accountName,
  caption,
  imageUrls = [],
  imageDimensions,
  videoUrl = null,
  videoPosterUrl = null,
  videoWidth = null,
  videoHeight = null,
  privacyLevel = "SELF_ONLY",
  defaultShowSafeZone = false,
  device = "mobile",
}: TikTokPostPreviewProps) {
  const [expanded, setExpanded] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(defaultShowSafeZone);
  const [measuredDims, setMeasuredDims] = useState<Record<string, ImageDimensions>>({});
  const cleanImageUrls = useMemo(
    () =>
      imageUrls.filter(
        (url): url is string => typeof url === "string" && url.trim().length > 0,
      ),
    [imageUrls],
  );
  const handlePhotoLoad = useCallback((url: string, width: number, height: number) => {
    if (width <= 0 || height <= 0) return;
    setMeasuredDims((prev) => {
      const existing = prev[url];
      if (existing && existing.width === width && existing.height === height) return prev;
      return { ...prev, [url]: { width, height } };
    });
  }, []);

  const photoMediaItems = useMemo(
    () => buildPreviewMediaItems(cleanImageUrls, imageDimensions, measuredDims),
    [cleanImageUrls, imageDimensions, measuredDims],
  );
  const photoLayout = useMemo(
    () => resolveTikTokLayout(photoMediaItems),
    [photoMediaItems],
  );
  const visiblePhotoUrls = useMemo(
    () =>
      photoLayout.slots
        .map((slot) => cleanImageUrls[slot.slotIndex] ?? "")
        .filter(Boolean),
    [photoLayout.slots, cleanImageUrls],
  );

  const isPhotoMode = !videoUrl && visiblePhotoUrls.length > 0;
  const photoKey = visiblePhotoUrls.join("|");
  const [slideState, setSlideState] = useState<{ key: string; index: number }>({
    key: photoKey,
    index: 0,
  });
  const activeSlideIndex =
    slideState.key === photoKey
      ? Math.min(Math.max(0, slideState.index), Math.max(0, visiblePhotoUrls.length - 1))
      : 0;
  const goToSlide = (nextIdx: number) => {
    const clamped = Math.min(Math.max(0, nextIdx), Math.max(0, visiblePhotoUrls.length - 1));
    setSlideState({ key: photoKey, index: clamped });
  };

  const mediaKey = videoUrl ?? videoPosterUrl ?? "";
  const [measured, setMeasured] = useState<{
    key: string;
    width: number;
    height: number;
  } | null>(null);

  const effectiveWidth =
    measured && measured.key === mediaKey ? measured.width : videoWidth;
  const effectiveHeight =
    measured && measured.key === mediaKey ? measured.height : videoHeight;
  const orientation: TikTokVideoOrientation = isPhotoMode
    ? "portrait"
    : resolveTikTokVideoOrientation(effectiveWidth, effectiveHeight);
  const isLandscape = orientation === "landscape";

  const { displayName, handle } = formatTikTokAccountLabel(accountName);
  const initial = getAvatarInitial(displayName);
  const segments = parseCaptionSegments(caption);
  const isLongCaption = isLongTikTokCaption(caption);
  const isPrivate = !privacyLevel || privacyLevel === "SELF_ONLY";
  const isMobile = device === "mobile";

  const handleVideoMetadata = (width: number, height: number) => {
    if (width > 0 && height > 0) {
      setMeasured({ key: mediaKey, width, height });
    }
  };

  const renderSafeZoneOverlay = () => {
    if (!showSafeZone) return null;
    return (
      <div
        data-tiktok-safe-zone-overlay="true"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20"
      >
        {/* Vùng thanh trên (~8% chiều cao) */}
        <div className="absolute inset-x-0 top-0 h-[8%] border-b border-dashed border-white/60 bg-state-action/25" />
        {/* Vùng cột nút tương tác bên phải (~15% chiều rộng, nửa dưới) */}
        <div className="absolute top-[42%] right-0 bottom-[20%] w-[15%] border-l border-t border-dashed border-white/60 bg-state-action/25" />
        {/* Vùng caption + thanh điều hướng dưới (~20% chiều cao) */}
        <div className="absolute inset-x-0 bottom-0 h-[20%] border-t border-dashed border-white/60 bg-state-action/25" />
        {/* Nhãn vùng an toàn ở giữa */}
        <span className="absolute top-[10%] left-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white/90">
          Vùng an toàn chữ/chủ thể
        </span>
      </div>
    );
  };

  const safeZoneToggleButton = (
    <button
      type="button"
      data-tiktok-safe-zone-toggle="true"
      aria-pressed={showSafeZone}
      onClick={() => setShowSafeZone((prev) => !prev)}
      className={[
        "cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        showSafeZone
          ? "border-white/70 bg-white/20 text-white"
          : "border-white/20 bg-white/5 text-white/75 hover:bg-white/15 hover:text-white",
      ].join(" ")}
    >
      Vùng an toàn
    </button>
  );

  const renderPhotoCarousel = () => {
    const total = visiblePhotoUrls.length;
    const currentUrl = visiblePhotoUrls[activeSlideIndex];
    const maxDots = Math.min(total, 10);
    return (
      <div
        data-tiktok-photo-carousel="true"
        className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black"
      >
        {/* Nền tối mờ từ chính ảnh đang xem (đúng hành vi TikTok Photo Mode contain) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentUrl}
          alt=""
          aria-hidden="true"
          data-tiktok-blurred-backdrop="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-xl"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/45" />

        {/* Ảnh chính hiển thị trọn vẹn (contain), không cắt */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentUrl}
          alt={`Ảnh ${activeSlideIndex + 1}/${total} bài TikTok của ${displayName}`}
          onLoad={(event) => {
            handlePhotoLoad(
              currentUrl,
              event.currentTarget.naturalWidth,
              event.currentTarget.naturalHeight,
            );
          }}
          className="relative z-10 block h-full w-full object-contain"
        />

        {total > 1 && (
          <>
            <span className="absolute top-2.5 right-2.5 z-10 rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-semibold text-white">
              {activeSlideIndex + 1}/{total}
            </span>

            {activeSlideIndex > 0 && (
              <button
                type="button"
                aria-label="Ảnh trước"
                onClick={() => goToSlide(activeSlideIndex - 1)}
                className="absolute top-1/2 left-2 z-10 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronHorizontalIcon direction="left" />
              </button>
            )}

            {activeSlideIndex < total - 1 && (
              <button
                type="button"
                aria-label="Ảnh tiếp theo"
                onClick={() => goToSlide(activeSlideIndex + 1)}
                className="absolute top-1/2 right-2 z-10 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronHorizontalIcon direction="right" />
              </button>
            )}

            <div
              data-tiktok-photo-dots="true"
              className={[
                "absolute inset-x-0 z-10 flex items-center justify-center gap-1.5 px-3",
                isMobile ? "bottom-2.5" : "bottom-2",
              ].join(" ")}
            >
              {Array.from({ length: maxDots }, (_, dotIdx) => {
                const isActiveDot =
                  total <= 10
                    ? dotIdx === activeSlideIndex
                    : dotIdx === Math.round((activeSlideIndex / (total - 1)) * (maxDots - 1));
                return (
                  <button
                    key={dotIdx}
                    type="button"
                    aria-label={`Xem ảnh ${dotIdx + 1}`}
                    onClick={() => {
                      if (total <= 10) goToSlide(dotIdx);
                    }}
                    className={[
                      "h-1.5 rounded-full transition-all",
                      isActiveDot ? "w-3 bg-white" : "w-1.5 bg-white/45",
                    ].join(" ")}
                  />
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderMediaElement = () =>
    videoUrl ? (
      <video
        src={videoUrl}
        poster={videoPosterUrl ?? undefined}
        controls
        playsInline
        preload="metadata"
        onLoadedMetadata={(event) => {
          handleVideoMetadata(event.currentTarget.videoWidth, event.currentTarget.videoHeight);
        }}
        aria-label={`Video TikTok của ${displayName}`}
        className="block h-full w-full bg-black object-contain"
      />
    ) : isPhotoMode ? (
      renderPhotoCarousel()
    ) : videoPosterUrl ? (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={videoPosterUrl}
        alt={`Ảnh bìa bài TikTok của ${displayName}`}
        onLoad={(event) => {
          handleVideoMetadata(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
        }}
        className="block h-full w-full object-contain"
      />
    ) : (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-4 text-center text-caption text-white/75">
        <span>Chưa có ảnh hoặc video đính kèm</span>
        <span className="text-[12px] text-white/55">Thêm ảnh hoặc video để xem trước</span>
      </div>
    );

  const accountAndCaptionContent = (
    <>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/15 text-[11px] font-bold text-white"
        >
          {initial}
        </span>
        <p className="min-w-0 truncate text-[13px] font-bold text-white drop-shadow-xs" title={handle}>
          {displayName}
        </p>
        <span
          aria-hidden="true"
          className="shrink-0 rounded-full bg-[#fe2c55] px-2.5 py-0.5 text-[11px] font-semibold text-white"
        >
          Follow
        </span>
      </div>

      {caption.trim().length > 0 && (
        <div className="mt-1">
          <p
            className={[
              "whitespace-pre-wrap break-words text-[13px] leading-snug text-white/95 drop-shadow-xs",
              isLongCaption && !expanded ? "line-clamp-2" : "",
            ].join(" ")}
          >
            {segments.map((segment, idx) =>
              segment.type === "hashtag" || segment.type === "mention" ? (
                <span key={idx} className="font-semibold text-white">
                  {segment.text}
                </span>
              ) : (
                <span key={idx}>{segment.text}</span>
              ),
            )}
          </p>
          {isLongCaption && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="pointer-events-auto mt-0.5 cursor-pointer text-[12px] font-semibold text-white/80 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {expanded ? "thu gọn" : "thêm"}
            </button>
          )}
        </div>
      )}
    </>
  );

  if (isMobile) {
    return (
      <div
        data-tiktok-preview="mobile"
        data-video-orientation={orientation}
        aria-label={`Xem trước video TikTok của ${displayName}`}
        className="mx-auto w-full max-w-[300px] overflow-hidden rounded-[24px] border-2 border-input bg-black text-white shadow-sm"
      >
        {/* Thanh trạng thái nhỏ ngoài khung video — không đè lên video */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#121212] px-3 py-1.5">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white/90">
            <TikTokLogoMark />
            <span>TikTok</span>
          </span>
          <div className="flex items-center gap-1.5">
            {safeZoneToggleButton}
            {isPrivate && (
              <span className="rounded-full bg-state-waiting-bg px-2 py-0.5 text-[11px] font-semibold text-state-waiting">
                Riêng tư
              </span>
            )}
          </div>
        </div>

        <div className="relative flex aspect-[9/16] max-h-[420px] w-full items-center justify-center overflow-hidden bg-black">
          {renderMediaElement()}
          {renderSafeZoneOverlay()}
        </div>

        {isPhotoMode && photoLayout.overflowCount > 0 && (
          <p className="border-t border-white/10 bg-state-waiting-bg/90 px-3 py-1 text-[11px] font-medium text-state-waiting">
            TikTok chỉ hiển thị tối đa {TIKTOK_MAX_PHOTO_ITEMS} ảnh (ẩn +{photoLayout.overflowCount} ảnh).
          </p>
        )}

        <div className="border-t border-white/10 bg-[#121212] px-3 py-2.5 text-left">
          {accountAndCaptionContent}
        </div>

        {/* Thanh biểu tượng tương tác rút gọn — không bịa số liệu */}
        <div
          aria-hidden="true"
          className="flex items-center justify-around border-t border-white/10 bg-[#121212] px-3 py-2 text-white/80"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
            <HeartIcon />
          </span>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
            <CommentIcon />
          </span>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
            <BookmarkIcon />
          </span>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
            <ShareIcon />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      data-tiktok-preview="desktop"
      data-video-orientation={orientation}
      aria-label={`Xem trước video TikTok của ${displayName}`}
      className="mx-auto w-full max-w-[840px] max-h-[560px] overflow-hidden rounded-card border border-white/15 bg-[#121212] text-white shadow-sm"
    >
      <div className="flex max-h-[558px] items-stretch">
        {/* Thanh bên trái thu hẹp tối giản của TikTok web */}
        <aside
          aria-hidden="true"
          className="hidden w-[116px] shrink-0 flex-col gap-2 border-r border-white/10 bg-[#121212] px-2 py-2.5 sm:flex"
        >
          <div className="flex items-center gap-1.5 px-1 text-[13px] font-bold tracking-tight text-white">
            <TikTokLogoMark />
            <span>TikTok</span>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[11px] text-white/50">
            <SearchIcon />
            <span className="truncate">Tìm kiếm</span>
          </div>
          <ul className="mt-0.5 flex flex-col gap-0.5 text-[11px]">
            {DESKTOP_NAV_ITEMS.map((item, index) => (
              <li
                key={item}
                className={[
                  "truncate rounded-control px-2 py-1.5",
                  index === 0 ? "bg-white/10 font-semibold text-[#fe2c55]" : "text-white/70",
                ].join(" ")}
              >
                {item}
              </li>
            ))}
          </ul>
        </aside>

        {/* Vùng giữa: nhãn Riêng tư ngoài video + khung video theo tỉ lệ thật + cột nút phải */}
        <div className="relative flex min-w-0 flex-1 flex-col items-center justify-center bg-[#0b0b0b] px-3 py-2.5 sm:px-4">
          <div className="mb-1.5 flex w-full items-center justify-end gap-1.5">
            {isPhotoMode && photoLayout.overflowCount > 0 && (
              <span className="mr-auto rounded-full bg-state-waiting-bg px-2.5 py-0.5 text-[11px] font-semibold text-state-waiting">
                Tối đa {TIKTOK_MAX_PHOTO_ITEMS} ảnh (ẩn +{photoLayout.overflowCount})
              </span>
            )}
            {safeZoneToggleButton}
            {isPrivate && (
              <span className="rounded-full bg-state-waiting-bg px-2.5 py-0.5 text-[11px] font-semibold text-state-waiting">
                Riêng tư
              </span>
            )}
          </div>

          <div className="flex w-full min-w-0 items-center justify-center gap-3">
            {/* Khung video lớn nền đen bo góc: ngang 16:9 lấp đầy chiều rộng, dọc 9:16 nằm giữa */}
            <div
              data-tiktok-video-frame={orientation}
              className={[
                "relative overflow-hidden rounded-2xl border border-white/10 bg-black shadow-md",
                isLandscape
                  ? "aspect-video w-full max-h-[470px] flex-1"
                  : "mx-auto aspect-[9/16] h-[460px] max-h-[460px] w-auto max-w-full",
              ].join(" ")}
            >
              {renderMediaElement()}
              {renderSafeZoneOverlay()}

              {/* Tên tài khoản + Follow + caption dưới-trái TRONG khung media */}
              <div
                className={[
                  "pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pt-10 text-left",
                  videoUrl ? "pb-12" : isPhotoMode && visiblePhotoUrls.length > 1 ? "pb-7" : "pb-3",
                ].join(" ")}
              >
                <div className={isLandscape ? "max-w-[78%]" : "max-w-full"}>
                  {accountAndCaptionContent}
                </div>
              </div>
            </div>

            {/* Cột nút dọc bên phải khung video — chỉ biểu tượng, không bịa số liệu */}
            <div
              aria-hidden="true"
              className="flex shrink-0 flex-col items-center gap-2 text-white"
            >
              <div className="mb-1.5 flex flex-col gap-1.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80">
                  <ChevronVerticalIcon direction="up" />
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80">
                  <ChevronVerticalIcon direction="down" />
                </span>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
                <HeartIcon />
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
                <CommentIcon />
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
                <BookmarkIcon />
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
                <ShareIcon />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
