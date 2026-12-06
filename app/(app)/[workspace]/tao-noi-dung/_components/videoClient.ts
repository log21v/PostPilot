"use client";
// Trích thời lượng, kích thước và 1 khung hình bìa (JPEG) từ file video MP4/MOV trên trình duyệt.
import {
  MAX_VIDEO_DURATION_SECONDS,
  MIN_VIDEO_DURATION_SECONDS,
  validateVideoDurationSeconds,
} from "./attachImageLogic";

export interface ExtractedVideoMetadata {
  durationSeconds: number;
  width: number;
  height: number;
  thumbnailBlob: Blob | null;
  thumbnailDataUrl: string | null;
}

const METADATA_TIMEOUT_MS = 15_000;
const SEEK_TIMEOUT_MS = 5_000;
const MAX_THUMBNAIL_WIDTH = 1080;

/**
 * Đọc `video.duration`, kiểm tra giới hạn 3–90 giây và trích 1 khung hình làm ảnh bìa bằng canvas.
 * Nếu video ngoài 3–90 giây hoặc trình duyệt không đọc được metadata, ném Error tiếng Việt dễ hiểu.
 */
export async function extractVideoMetadataAndThumbnail(
  file: File,
): Promise<ExtractedVideoMetadata> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("Trình duyệt không hỗ trợ đọc thông tin video.");
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = "anonymous";

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        cleanup();
        reject(new Error("Đọc thông tin video quá lâu. Hãy kiểm tra lại tệp MP4 hoặc MOV."));
      }, METADATA_TIMEOUT_MS);

      function cleanup() {
        window.clearTimeout(timer);
        video.removeEventListener("loadedmetadata", onLoaded);
        video.removeEventListener("error", onError);
      }

      function onLoaded() {
        cleanup();
        resolve();
      }

      function onError() {
        cleanup();
        reject(new Error("Không đọc được tệp video. Hãy chọn video MP4 hoặc MOV hợp lệ."));
      }

      video.addEventListener("loadedmetadata", onLoaded, { once: true });
      video.addEventListener("error", onError, { once: true });
      video.src = objectUrl;
      video.load();
    });

    const durationSeconds = Number(video.duration);
    const durationError = validateVideoDurationSeconds(durationSeconds);
    if (durationError) {
      throw new Error(durationError);
    }

    const width = Number.isFinite(video.videoWidth) && video.videoWidth > 0 ? video.videoWidth : 0;
    const height = Number.isFinite(video.videoHeight) && video.videoHeight > 0 ? video.videoHeight : 0;

    // Seek tới ~10% đầu video (tối đa 1 giây) để tránh khung hình đen ở giây 0.
    const targetTime = Math.min(1, Math.max(0.1, durationSeconds * 0.1));
    let thumbnailBlob: Blob | null = null;
    let thumbnailDataUrl: string | null = null;

    if (width > 0 && height > 0) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          cleanup();
          resolve();
        }, SEEK_TIMEOUT_MS);

        function cleanup() {
          window.clearTimeout(timer);
          video.removeEventListener("seeked", onSeeked);
          video.removeEventListener("error", onSeekError);
        }

        function onSeeked() {
          cleanup();
          resolve();
        }

        function onSeekError() {
          cleanup();
          resolve();
        }

        video.addEventListener("seeked", onSeeked, { once: true });
        video.addEventListener("error", onSeekError, { once: true });
        try {
          video.currentTime = Math.min(targetTime, Math.max(0, durationSeconds - 0.1));
        } catch {
          cleanup();
          resolve();
        }
      });

      try {
        const scale = width > MAX_THUMBNAIL_WIDTH ? MAX_THUMBNAIL_WIDTH / width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          thumbnailDataUrl = canvas.toDataURL("image/jpeg", 0.8);
          thumbnailBlob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.82);
          });
        }
      } catch {
        thumbnailBlob = null;
        thumbnailDataUrl = null;
      }
    }

    return {
      durationSeconds: Math.round(durationSeconds * 10) / 10,
      width,
      height,
      thumbnailBlob,
      thumbnailDataUrl,
    };
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatVideoDuration(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return "";
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export { MIN_VIDEO_DURATION_SECONDS, MAX_VIDEO_DURATION_SECONDS };
