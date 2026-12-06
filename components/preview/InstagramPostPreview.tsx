"use client";

import { useState } from "react";
import { getAvatarInitial, hasLink, parseCaptionSegments } from "./captionLogic";

export interface InstagramPostPreviewProps {
  username: string;
  caption: string;
  imageUrl?: string | null;
  imageAlt?: string;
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

export function InstagramPostPreview({
  username,
  caption,
  imageUrl,
  imageAlt,
}: InstagramPostPreviewProps) {
  const [expanded, setExpanded] = useState(false);
  const displayUsername = username.trim() || "tai_khoan_cua_ban";
  const initial = getAvatarInitial(displayUsername);
  const segments = parseCaptionSegments(caption);
  const captionHasLink = hasLink(caption);
  const canCollapse = isLongInstagramCaption(caption);

  return (
    <div
      aria-label={`Xem trước bài Instagram của ${displayUsername}`}
      className="mx-auto w-full max-w-[500px] overflow-hidden rounded-card border border-border bg-surface text-foreground shadow-xs"
    >
      {/* Header giống Instagram */}
      <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            aria-hidden="true"
            className="pp-brand-instagram-dot flex h-9 w-9 shrink-0 items-center justify-center rounded-full p-[2px] select-none"
          >
            <div className="flex h-full w-full items-center justify-center rounded-full bg-surface text-caption font-bold text-foreground">
              {initial}
            </div>
          </div>
          <p className="truncate text-body font-semibold text-foreground">{displayUsername}</p>
        </div>
        <span
          aria-hidden="true"
          className="shrink-0 px-1 text-section leading-none tracking-widest text-muted-foreground select-none"
        >
          ···
        </span>
      </div>

      {/* Ảnh full chiều rộng, giữ tỷ lệ ảnh đã cắt sẵn cho IG */}
      {imageUrl ? (
        <div className="w-full border-y border-border/60 bg-background">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={imageAlt || `Ảnh bài viết Instagram của ${displayUsername}`}
            className="block h-auto w-full"
          />
        </div>
      ) : (
        <div className="flex aspect-[4/5] w-full items-center justify-center border-y border-border/60 bg-state-draft-bg text-caption text-muted-foreground">
          Chưa có ảnh
        </div>
      )}

      {/* Hàng icon SVG trang trí */}
      <div className="px-3.5 pt-2.5 pb-3.5">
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

        <p aria-hidden="true" className="mt-2 text-caption font-semibold text-foreground select-none">
          Lượt thích
        </p>

        {/* Caption: username đậm + caption, cắt 2 dòng có "xem thêm" */}
        {caption.trim().length > 0 && (
          <div className="mt-1.5">
            <div
              className={[
                "whitespace-pre-wrap break-words text-body leading-relaxed text-foreground",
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
                className="mt-0.5 cursor-pointer text-caption font-medium text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {expanded ? "thu gọn" : "xem thêm"}
              </button>
            )}
          </div>
        )}

        {captionHasLink && (
          <p className="mt-2 text-caption text-muted-foreground">
            Instagram không cho bấm link trong chú thích.
          </p>
        )}

        <p className="mt-2 text-caption text-muted-foreground">Vừa xong</p>
      </div>
    </div>
  );
}
