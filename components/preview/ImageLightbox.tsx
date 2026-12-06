"use client";
import { useEffect, useRef, type RefObject } from "react";
import {
  shouldCloseLightboxOnBackdropClick,
  shouldCloseLightboxOnKey,
} from "./imageLightboxLogic";

export interface ImageLightboxProps {
  open: boolean;
  src: string | null;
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

export function ImageLightbox({
  open,
  src,
  alt,
  caption = null,
  onClose,
  returnFocusTo,
}: ImageLightboxProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  const isVisible = open && Boolean(src);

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
      if (shouldCloseLightboxOnKey(event.key)) {
        event.preventDefault();
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isVisible, onClose, returnFocusTo]);

  if (!isVisible || !src) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh lớn"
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
        className="fixed right-4 top-4 z-10 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <CloseIcon />
      </button>

      <figure
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] max-w-[92vw] flex-col items-center gap-2"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="max-h-[85vh] max-w-[90vw] rounded-card object-contain shadow-2xl"
        />
        {caption && (
          <figcaption className="max-w-[85vw] truncate rounded-full bg-black/60 px-3 py-1 text-caption text-white">
            {caption}
          </figcaption>
        )}
      </figure>
    </div>
  );
}
