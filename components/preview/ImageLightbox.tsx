"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  clampLightboxIndex,
  getLightboxKeyAction,
  nextLightboxIndex,
  prevLightboxIndex,
  resolveLightboxUrls,
  shouldCloseLightboxOnBackdropClick,
} from "./imageLightboxLogic";

export interface ImageLightboxProps {
  open: boolean;
  /** Đường dẫn 1 ảnh (tương thích ngược). Nếu có `urls`, ưu tiên `urls`. */
  src?: string | null;
  /** Danh sách nhiều ảnh để trượt qua lại trong hộp xem ảnh lớn. */
  urls?: readonly string[];
  /** Đường dẫn video nếu đang mở xem video thay cho ảnh. */
  videoUrl?: string | null;
  /** Ảnh bìa (poster) hiển thị trước khi phát video. */
  videoPoster?: string | null;
  /** Chỉ số ảnh mở đầu tiên trong `urls` (0-based, mặc định 0). */
  initialIndex?: number;
  alt: string;
  caption?: string | null;
  onClose: () => void;
  /** Nút đã bấm để mở ảnh; khi đóng sẽ trả con trỏ bàn phím về nút này. */
  returnFocusTo?: RefObject<HTMLElement | null>;
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M5 5l10 10" />
      <path d="M15 5 5 15" />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M12.5 4.5 7 10l5.5 5.5" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M7.5 4.5 13 10l-5.5 5.5" />
    </svg>
  );
}

export function ImageLightbox({
  open,
  src = null,
  urls,
  videoUrl = null,
  videoPoster = null,
  initialIndex = 0,
  alt,
  caption = null,
  onClose,
  returnFocusTo,
}: ImageLightboxProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  const cleanVideoUrl = videoUrl?.trim() || null;
  const resolvedUrls = useMemo(() => resolveLightboxUrls(urls, src), [urls, src]);
  const total = cleanVideoUrl ? 1 : resolvedUrls.length;
  const isVisible = open && total > 0;
  const clampedInitial = clampLightboxIndex(initialIndex, total);
  const sessionKey = isVisible
    ? cleanVideoUrl
      ? `video:${cleanVideoUrl}`
      : `${clampedInitial}:${resolvedUrls.join("\0")}`
    : "";

  const [navState, setNavState] = useState<{ sessionKey: string; index: number }>({
    sessionKey: "",
    index: 0,
  });

  const activeIndex =
    navState.sessionKey === sessionKey
      ? clampLightboxIndex(navState.index, total)
      : clampedInitial;

  const currentSrc = cleanVideoUrl ?? resolvedUrls[activeIndex] ?? null;
  const isVideo = Boolean(cleanVideoUrl);
  const isMulti = !isVideo && total > 1;
  const hasPrev = isMulti && activeIndex > 0;
  const hasNext = isMulti && activeIndex < total - 1;

  useEffect(() => {
    if (!isVisible) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        const target = returnFocusTo?.current ?? previousFocusRef.current;
        if (target && typeof target.focus === "function") {
          target.focus();
        }
        previousFocusRef.current = null;
      }
      return;
    }

    wasOpenRef.current = true;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      const action = getLightboxKeyAction(event.key);
      if (action === "close") {
        event.preventDefault();
        onClose();
        return;
      }
      if (action === "prev" && total > 1) {
        event.preventDefault();
        setNavState((prev) => {
          const base = prev.sessionKey === sessionKey ? prev.index : clampedInitial;
          return { sessionKey, index: prevLightboxIndex(base, total, false) };
        });
        return;
      }
      if (action === "next" && total > 1) {
        event.preventDefault();
        setNavState((prev) => {
          const base = prev.sessionKey === sessionKey ? prev.index : clampedInitial;
          return { sessionKey, index: nextLightboxIndex(base, total, false) };
        });
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isVisible, onClose, returnFocusTo, total, sessionKey, clampedInitial]);

  if (!isVisible || !currentSrc) return null;

  const resolvedAlt = isMulti ? `${alt} (${activeIndex + 1}/${total})` : alt;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isVideo
          ? "Xem video lớn"
          : isMulti
            ? `Xem ảnh ${activeIndex + 1} trên ${total}`
            : "Xem ảnh lớn"
      }
      onClick={(event) => {
        if (shouldCloseLightboxOnBackdropClick(event.target === event.currentTarget)) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
    >
      <button
        ref={closeButtonRef}
        type="button"
        aria-label="Đóng"
        onClick={onClose}
        className="fixed right-4 top-4 z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <CloseIcon />
      </button>

      {hasPrev && (
        <button
          type="button"
          aria-label="Ảnh trước"
          onClick={(event) => {
            event.stopPropagation();
            setNavState({ sessionKey, index: prevLightboxIndex(activeIndex, total, false) });
          }}
          className="fixed left-3 top-1/2 z-20 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:left-5"
        >
          <ChevronLeftIcon />
        </button>
      )}

      {hasNext && (
        <button
          type="button"
          aria-label="Ảnh tiếp theo"
          onClick={(event) => {
            event.stopPropagation();
            setNavState({ sessionKey, index: nextLightboxIndex(activeIndex, total, false) });
          }}
          className="fixed right-3 top-1/2 z-20 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:right-5"
        >
          <ChevronRightIcon />
        </button>
      )}

      <figure
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[92vh] max-w-[92vw] flex-col items-center gap-2"
      >
        {isVideo ? (
          <video
            src={currentSrc}
            poster={videoPoster ?? undefined}
            controls
            autoPlay
            playsInline
            className="max-h-[85vh] max-w-[90vw] rounded-card bg-black shadow-2xl"
          />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={currentSrc}
            alt={resolvedAlt}
            className={[
              "max-h-[85vh] rounded-card object-contain shadow-2xl",
              isMulti ? "max-w-[calc(100vw-6.5rem)] sm:max-w-[82vw]" : "max-w-[90vw]",
            ].join(" ")}
          />
        )}
        {(isMulti || caption) && (
          <figcaption className="flex max-w-[85vw] flex-wrap items-center justify-center gap-2">
            {isMulti && (
              <span
                aria-live="polite"
                className="rounded-full bg-black/65 px-3 py-1 text-caption font-semibold tabular-nums text-white"
              >
                {activeIndex + 1} / {total}
              </span>
            )}
            {caption && (
              <span className="truncate rounded-full bg-black/60 px-3 py-1 text-caption text-white">
                {caption}
              </span>
            )}
          </figcaption>
        )}
      </figure>
    </div>
  );
}
