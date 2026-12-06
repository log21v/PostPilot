"use client";

import { useState } from "react";
import { getAvatarInitial, parseCaptionSegments } from "./captionLogic";
import type { PreviewDevice } from "./PreviewViewportFrame";

export interface TikTokPostPreviewProps {
  accountName: string;
  caption: string;
  videoUrl?: string | null;
  videoPosterUrl?: string | null;
  /** Hiển thị nhãn "Riêng tư" khi đăng ở chế độ SELF_ONLY (app chưa duyệt công khai). */
  privacyLevel?: string | null;
  device?: PreviewDevice;
}

export function TikTokPostPreview({
  accountName,
  caption,
  videoUrl = null,
  videoPosterUrl = null,
  privacyLevel = "SELF_ONLY",
  device = "mobile",
}: TikTokPostPreviewProps) {
  const [expanded, setExpanded] = useState(false);
  const displayAccount = accountName.trim() || "tai_khoan_tiktok";
  const handle = displayAccount.startsWith("@")
    ? displayAccount
    : `@${displayAccount.toLowerCase().replace(/\s+/g, "_")}`;
  const initial = getAvatarInitial(displayAccount);
  const segments = parseCaptionSegments(caption);
  const isLongCaption = caption.split("\n").length > 2 || caption.length > 100;
  const isPrivate = !privacyLevel || privacyLevel === "SELF_ONLY";
  const isMobile = device === "mobile";

  return (
    <div
      aria-label={`Xem trước video TikTok của ${displayAccount}`}
      className={[
        "mx-auto w-full overflow-hidden bg-black text-white shadow-sm",
        isMobile
          ? "max-w-[300px] rounded-[24px] border-2 border-input"
          : "max-w-[320px] rounded-card border border-border",
      ].join(" ")}
    >
      <div className="relative aspect-[9/16] w-full overflow-hidden bg-black">
        {videoUrl ? (
          <video
            src={videoUrl}
            poster={videoPosterUrl ?? undefined}
            controls
            playsInline
            preload="metadata"
            aria-label={`Video TikTok của ${displayAccount}`}
            className="block h-full w-full bg-black object-contain"
          />
        ) : videoPosterUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={videoPosterUrl}
            alt={`Ảnh bìa video TikTok của ${displayAccount}`}
            className="block h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center text-caption text-white/75">
            <span>Chưa có video đính kèm</span>
            <span className="text-[12px] text-white/60">TikTok chỉ đăng video dọc 9:16</span>
          </div>
        )}

        {/* Nhãn chế độ hiển thị góc trên trái */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5">
          <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-[12px] font-semibold text-white">
            TikTok
          </span>
          {isPrivate && (
            <span className="rounded-full bg-state-waiting-bg/95 px-2.5 py-0.5 text-[12px] font-semibold text-state-waiting">
              Riêng tư
            </span>
          )}
        </div>

        {/* Lớp phủ tên tài khoản + chú thích ở đáy khung 9:16 */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pb-12 pt-10">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/40 bg-white/15 text-[12px] font-bold text-white"
            >
              {initial}
            </span>
            <p className="truncate text-caption font-semibold text-white">{handle}</p>
          </div>

          {caption.trim().length > 0 && (
            <div className="pointer-events-auto mt-1.5">
              <p
                className={[
                  "whitespace-pre-wrap break-words text-[13px] leading-snug text-white/95",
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
                  className="mt-0.5 cursor-pointer text-[12px] font-semibold text-white/80 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {expanded ? "thu gọn" : "xem thêm"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
