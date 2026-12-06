"use client";
// MT-P3 + nhieu-anh (C1): Khối chọn & đính nhiều ảnh gọn.
// Chọn nhiều tệp một lần hoặc thêm nhiều lần -> tự tải lên & xử lý song song tối đa 3 ảnh,
// hiển thị lưới ảnh nhỏ vuông 68px có số thứ tự 1, 2, 3..., nút "×" gỡ/hủy từng ảnh,
// nút "Đổi" thay ảnh tại chỗ (giữ thứ tự), bấm ảnh mở ImageLightbox trượt qua lại.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ImageLightbox } from "@/components/preview/ImageLightbox";
import {
  MAX_INSTAGRAM_IMAGES,
  MAX_SOCIAL_IMAGES_HARD,
  instagramAllowedForImageCount,
} from "@/lib/publish/limits";
import {
  countActiveAttachedImages,
  formatProcessPaddedNotice,
  formatProcessWarningNotice,
  hasAttachedVideo,
  instagramRatioMismatch,
  isAttachedImageReady,
  isAttachedVideo,
  previewUrlForChannel,
  type AttachedImageState,
} from "./attachImageLogic";
import { ImageProcessingIcon } from "./ImageProcessingIcon";
import type { AttachedImageController } from "./useAttachedImageUpload";
import { formatVideoDuration } from "./videoClient";

export interface AttachImagePanelProps {
  controller: AttachedImageController;
  disabled?: boolean;
  /** Thông báo nhắc thêm ảnh khi người dùng đang có bài FB/IG nhưng chưa đính kèm ảnh. */
  missingHint?: string | null;
  /** Chế độ nhúng gọn trong khung bài (ẩn tiêu đề "Ảnh bài đăng", ẩn 2 ô đồng ý nếu đã xác nhận). */
  embedded?: boolean;
  /** Kênh đang xem để chọn đúng URL xem trước (Facebook giữ tỷ lệ gốc, Instagram bản đã xử lý). */
  previewChannel?: "facebook" | "instagram";
  /** Đang chọn kênh Instagram -> hiện thêm bộ đếm "N/20 cho Instagram". */
  instagramSelected?: boolean;
  /** Tăng số này để cuộn tới và mở hộp chọn tệp từ bên ngoài (ví dụ nút "Đổi ảnh" trên cảnh báo T3). */
  openPickerSignal?: number;
}

function getTilePreviewUrl(
  img: AttachedImageState,
  previewChannel: "facebook" | "instagram",
): string | null {
  if (isAttachedVideo(img)) {
    return img.thumbnailUrl ?? img.localPreviewUrl ?? null;
  }
  if (isAttachedImageReady(img)) {
    return previewUrlForChannel(previewChannel, img) ?? img.previewUrl ?? img.localPreviewUrl ?? null;
  }
  return img.localPreviewUrl ?? img.previewUrl ?? null;
}

export function AttachImagePanel({
  controller,
  disabled = false,
  missingHint = null,
  embedded = false,
  previewChannel = "instagram",
  instagramSelected = false,
  openPickerSignal = 0,
}: AttachImagePanelProps) {
  const addInputId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const addFileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);
  const replacingIdRef = useRef<string | null>(null);
  const lastThumbRef = useRef<HTMLButtonElement | null>(null);

  const [lightboxState, setLightboxState] = useState<{ open: boolean; index: number }>({
    open: false,
    index: 0,
  });
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const dragIndexRef = useRef<number | null>(null);

  useEffect(() => {
    if (openPickerSignal <= 0) return;
    containerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (addFileInputRef.current && !disabled) {
      addFileInputRef.current.value = "";
      addFileInputRef.current.click();
    }
  }, [openPickerSignal, disabled]);

  const {
    images,
    busy,
    statusText,
    errorText,
    rightsWarning,
    rightsConfirmed,
    hasIdentifiablePeople,
    addFiles,
    replaceFile,
    retryImage,
    removeImage,
    reorderImages,
    setRightsConfirmed,
    setHasIdentifiablePeople,
  } = controller;

  const readyEntries = useMemo(() => {
    const out: { id: string; url: string; fileName: string }[] = [];
    for (const img of images) {
      if (!isAttachedImageReady(img)) continue;
      const url = getTilePreviewUrl(img, previewChannel);
      if (url) out.push({ id: img.id, url, fileName: img.fileName });
    }
    return out;
  }, [images, previewChannel]);

  const lightboxUrls = useMemo(() => readyEntries.map((e) => e.url), [readyEntries]);

  const totalCount = images.length;
  const isVideoMode = useMemo(() => hasAttachedVideo(images), [images]);
  const videoItem = useMemo(
    () => (isVideoMode ? (images.find((img) => isAttachedVideo(img)) ?? null) : null),
    [images, isVideoMode],
  );
  const activeCount = useMemo(() => countActiveAttachedImages(images), [images]);
  const igAllowed = isVideoMode ? true : instagramAllowedForImageCount(activeCount);
  const canReorder = !disabled && !isVideoMode && totalCount >= 2;
  const atLimit = isVideoMode || totalCount >= MAX_SOCIAL_IMAGES_HARD;
  const readyImages = useMemo(() => images.filter((img) => isAttachedImageReady(img)), [images]);
  const errorImages = useMemo(() => images.filter((img) => img.status === "error"), [images]);
  const hasIgRatioMismatch = useMemo(
    () => !isVideoMode && instagramSelected && igAllowed && instagramRatioMismatch(images),
    [images, instagramSelected, igAllowed, isVideoMode],
  );

  const paddedCount = readyImages.filter((img) => img.padded).length;
  const paddedNotice =
    readyImages.length === 1
      ? formatProcessPaddedNotice(readyImages[0].padded, readyImages[0].igAction)
      : paddedCount > 0
        ? `${paddedCount} ảnh gốc không vừa khung Instagram nên hệ thống đã thêm viền trắng để giữ trọn phần quan trọng.`
        : null;

  const warningImages = readyImages.filter((img) => Boolean(formatProcessWarningNotice(img.warning)));
  const warningNotice =
    warningImages.length === 1
      ? formatProcessWarningNotice(warningImages[0].warning)
      : warningImages.length > 1
        ? `${warningImages.length} ảnh có lưu ý khi kiểm tra — người duyệt cần tự xem kỹ trước khi đăng.`
        : null;

  const totalImageFlags = readyImages.reduce((sum, img) => sum + img.flags.length, 0);
  const hasBlockingImageFlag = readyImages.some((img) =>
    img.flags.some((f) => f.severity === "block"),
  );

  function triggerAddPicker() {
    if (disabled || atLimit) return;
    if (addFileInputRef.current) {
      addFileInputRef.current.value = "";
      addFileInputRef.current.click();
    }
  }

  function triggerReplacePicker(id: string) {
    if (disabled) return;
    replacingIdRef.current = id;
    if (replaceFileInputRef.current) {
      replaceFileInputRef.current.value = "";
      replaceFileInputRef.current.click();
    }
  }

  function openLightboxForImage(id: string, btn: HTMLButtonElement | null) {
    const idx = readyEntries.findIndex((e) => e.id === id);
    if (idx < 0) return;
    lastThumbRef.current = btn;
    setLightboxState({ open: true, index: idx });
  }

  const counterText =
    totalCount > 0
      ? isVideoMode
        ? "1 video · Facebook & Instagram Reels"
        : instagramSelected && igAllowed
          ? `${totalCount} ảnh · ${totalCount}/${MAX_INSTAGRAM_IMAGES} cho Instagram`
          : `${totalCount} ảnh`
      : null;

  const addAccept =
    totalCount === 0
      ? "image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
      : "image/jpeg,image/png,image/webp";
  const replaceAccept =
    isVideoMode || totalCount <= 1
      ? "image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
      : "image/jpeg,image/png,image/webp";

  function clearDragState() {
    dragIndexRef.current = null;
    setDragIndex(null);
    setDragOverIndex(null);
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-1.5">
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-caption font-semibold text-foreground">Ảnh / video bài đăng</span>
          <span className="text-[12px] text-muted-foreground">
            {counterText ?? "Dùng cho Facebook & Instagram"}
          </span>
        </div>
      )}

      {/* Input chọn nhiều tệp ẩn dùng chung cho nút "Thêm ảnh/video" */}
      <input
        ref={addFileInputRef}
        id={addInputId}
        type="file"
        multiple
        accept={addAccept}
        disabled={disabled || atLimit}
        onChange={(event) => {
          if (event.target.files && event.target.files.length > 0) {
            addFiles(event.target.files);
          }
          event.target.value = "";
        }}
        className="sr-only"
      />

      {/* Input chọn 1 tệp ẩn dùng cho nút "Đổi" từng ảnh/video tại chỗ */}
      <input
        ref={replaceFileInputRef}
        type="file"
        accept={replaceAccept}
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          const targetId = replacingIdRef.current;
          replacingIdRef.current = null;
          if (file && targetId) {
            replaceFile(targetId, file);
          }
          event.target.value = "";
        }}
        className="sr-only"
      />

      {/* Khi chưa có ảnh hoặc video nào */}
      {totalCount === 0 ? (
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            disabled={disabled}
            onClick={triggerAddPicker}
            className="flex min-h-[2.25rem] w-full cursor-pointer items-center justify-between gap-2 rounded-control border border-dashed border-input bg-background px-2.5 py-1.5 text-caption font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft/50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="inline-flex items-center gap-1.5">
              <ImageProcessingIcon size="xs" />
              <span>Thêm ảnh hoặc video</span>
            </span>
            <span className="text-[12px] text-muted-foreground">
              Ảnh ≤ 20 MB · Video MP4/MOV 3–90s (≤ 45 MB)
            </span>
          </button>

          {missingHint && (
            <p role="status" className="text-[12px] text-state-waiting">
              {missingHint}
            </p>
          )}
        </div>
      ) : isVideoMode && videoItem ? (
        <div className="flex flex-col gap-2 rounded-control border border-border bg-background p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-muted-foreground tabular-nums">
              {counterText}
              {busy && statusText ? ` · ${statusText}` : ""}
            </span>
            <span className="text-[12px] text-muted-foreground">
              Đã khóa thêm ảnh (mỗi bài chỉ 1 video)
            </span>
          </div>

          {(() => {
            const isReady = isAttachedImageReady(videoItem);
            const isLoading =
              videoItem.status === "uploading" ||
              videoItem.status === "processing" ||
              Boolean(videoItem.reanalyzing);
            const isError = videoItem.status === "error";
            const coverUrl = getTilePreviewUrl(videoItem, previewChannel);
            const progressPct = Math.max(0, Math.min(100, videoItem.progress ?? 0));
            const durationText = formatVideoDuration(videoItem.durationSeconds);

            return (
              <div className="flex items-center gap-3 rounded-control border border-border bg-surface p-2">
                <div className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-control border border-border bg-black">
                  {isReady && videoItem.previewUrl ? (
                    <button
                      type="button"
                      aria-label={`Xem video lớn: ${videoItem.fileName}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        openLightboxForImage(videoItem.id, event.currentTarget);
                      }}
                      className="group relative block h-full w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                    >
                      {coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={coverUrl}
                          alt={`Ảnh bìa video: ${videoItem.fileName}`}
                          className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-black text-white text-caption">
                          Video
                        </div>
                      )}
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 flex items-center justify-center bg-black/30"
                      >
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-[12px] text-white">
                          ▶
                        </span>
                      </span>
                    </button>
                  ) : coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={coverUrl}
                      alt={`Ảnh bìa video: ${videoItem.fileName}`}
                      className={[
                        "h-full w-full object-cover",
                        isLoading ? "opacity-55" : isError ? "opacity-35" : "",
                      ].join(" ")}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-black/80 text-[11px] font-semibold text-white">
                      MP4
                    </div>
                  )}

                  {durationText && (
                    <span className="pointer-events-none absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                      {durationText}
                    </span>
                  )}

                  {isLoading && (
                    <div
                      role="status"
                      aria-label={videoItem.statusText || "Đang xử lý video"}
                      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/35"
                    >
                      <span
                        aria-hidden="true"
                        className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                      />
                    </div>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate text-caption font-semibold text-foreground">
                    {videoItem.fileName}
                  </p>
                  <p className="text-[12px] text-muted-foreground">
                    {isLoading
                      ? videoItem.statusText || "Đang tải và xử lý video…"
                      : isError
                        ? videoItem.errorText || "Không tải được video."
                        : `Video sẵn sàng${durationText ? ` · ${durationText}` : ""}`}
                  </p>
                  {isLoading && !videoItem.reanalyzing && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full bg-primary transition-all duration-200"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    {!disabled && isReady && !videoItem.reanalyzing && (
                      <button
                        type="button"
                        onClick={() => triggerReplacePicker(videoItem.id)}
                        className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-input bg-background px-2 text-[12px] font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
                      >
                        Đổi video
                      </button>
                    )}
                    {!disabled && isError && (
                      <button
                        type="button"
                        onClick={() => retryImage(videoItem.id)}
                        className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-state-action-border bg-state-action-bg px-2 text-[12px] font-medium text-state-action"
                      >
                        Thử lại
                      </button>
                    )}
                    {!disabled && (
                      <button
                        type="button"
                        aria-label="Gỡ video"
                        onClick={() => removeImage(videoItem.id)}
                        className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-input bg-background px-2 text-[12px] font-medium text-muted-foreground transition-colors hover:border-state-action hover:text-state-action"
                      >
                        Gỡ video
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          <p className="text-[12px] leading-snug text-muted-foreground">
            Không trộn ảnh và video trong cùng một bài. Gỡ video nếu muốn chuyển sang đăng ảnh.
          </p>

          {(!embedded || !rightsConfirmed) && (
            <div className="flex flex-col gap-1 border-t border-border pt-2">
              <label className="flex cursor-pointer items-start gap-2 text-caption text-foreground">
                <input
                  type="checkbox"
                  checked={rightsConfirmed}
                  disabled={disabled}
                  onChange={(event) => setRightsConfirmed(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                />
                <span>Tôi có quyền sử dụng video này cho thương hiệu.</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-caption text-foreground">
                <input
                  type="checkbox"
                  checked={hasIdentifiablePeople}
                  disabled={disabled}
                  onChange={(event) => setHasIdentifiablePeople(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                />
                <span>Video có người nhận diện được (mặc định: có).</span>
              </label>
            </div>
          )}

          {warningNotice && (
            <p
              role="status"
              className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1.5 text-[12px] leading-snug text-state-waiting"
            >
              {warningNotice}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-control border border-border bg-background p-2.5">
          {/* Hàng đầu: bộ đếm + nút Thêm ảnh */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-muted-foreground tabular-nums">
              {counterText}
              {busy && statusText ? ` · ${statusText}` : ""}
            </span>

            <button
              type="button"
              disabled={disabled || atLimit}
              onClick={triggerAddPicker}
              className="inline-flex min-h-[2rem] cursor-pointer items-center gap-1 rounded-control border border-input bg-surface px-2.5 py-1 text-[12px] font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span>+ Thêm ảnh</span>
            </button>
          </div>

          {/* Gợi ý kéo thả khi có từ 2 ảnh trở lên */}
          {totalCount >= 2 && (
            <p className="text-[12px] leading-snug text-muted-foreground">
              Kéo ảnh để đổi thứ tự. Ảnh đầu tiên là ảnh bìa.
            </p>
          )}

          {/* Lưới ảnh nhỏ vuông 68px có số thứ tự, kéo thả, nút ◀/▶, nút gỡ ×, nút Đổi, trạng thái tải/lỗi */}
          <div
            role="list"
            aria-label="Danh sách ảnh đính kèm"
            className="flex flex-wrap items-start gap-2"
          >
            {images.map((img, idx) => {
              const order = idx + 1;
              const isReady = isAttachedImageReady(img);
              const isLoading =
                img.status === "uploading" || img.status === "processing" || Boolean(img.reanalyzing);
              const isError = img.status === "error";
              const thumbUrl = getTilePreviewUrl(img, previewChannel);
              const progressPct = Math.max(0, Math.min(100, img.progress ?? 0));
              const isDragging = dragIndex === idx;
              const isDragTarget = dragOverIndex === idx && dragIndex !== null && dragIndex !== idx;
              const isCover = totalCount >= 2 && idx === 0;

              return (
                <div
                  key={img.id}
                  role="listitem"
                  draggable={canReorder}
                  onDragStart={(event) => {
                    if (!canReorder) return;
                    dragIndexRef.current = idx;
                    setDragIndex(idx);
                    event.dataTransfer.effectAllowed = "move";
                    try {
                      event.dataTransfer.setData("text/plain", String(idx));
                    } catch {
                      // Một số trình duyệt không cho setData trong ngữ cảnh hạn chế
                    }
                  }}
                  onDragOver={(event) => {
                    if (!canReorder) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    if (dragOverIndex !== idx) setDragOverIndex(idx);
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      setDragOverIndex((prev) => (prev === idx ? null : prev));
                    }
                  }}
                  onDrop={(event) => {
                    if (!canReorder) return;
                    event.preventDefault();
                    const rawFrom = event.dataTransfer.getData("text/plain");
                    const parsedFrom = rawFrom !== "" ? Number.parseInt(rawFrom, 10) : Number.NaN;
                    const from =
                      dragIndexRef.current !== null
                        ? dragIndexRef.current
                        : Number.isInteger(parsedFrom)
                          ? parsedFrom
                          : null;
                    clearDragState();
                    if (from !== null && from !== idx) {
                      reorderImages(from, idx);
                    }
                  }}
                  onDragEnd={clearDragState}
                  className={[
                    "group/tile flex w-[68px] flex-col items-center gap-1 rounded-control transition-opacity",
                    canReorder ? "cursor-grab active:cursor-grabbing" : "",
                    isDragging ? "opacity-45" : "",
                    isDragTarget ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "",
                  ].join(" ")}
                >
                  <div
                    className={[
                      "relative h-[68px] w-[68px] overflow-hidden rounded-control border bg-surface",
                      isDragTarget
                        ? "border-primary"
                        : isError
                          ? "border-state-action-border"
                          : "border-border",
                    ].join(" ")}
                  >
                    {/* Ảnh nền / nút mở ảnh lớn */}
                    {isReady && thumbUrl ? (
                      <button
                        type="button"
                        aria-label={`Xem ảnh ${order} lớn: ${img.fileName}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          openLightboxForImage(img.id, event.currentTarget);
                        }}
                        className="group block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                      >
                        <Image
                          src={thumbUrl}
                          alt={`Ảnh ${order}: ${img.fileName}`}
                          width={68}
                          height={68}
                          unoptimized
                          draggable={false}
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                      </button>
                    ) : thumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbUrl}
                        alt={`Ảnh ${order}: ${img.fileName}`}
                        draggable={false}
                        className={[
                          "h-full w-full object-cover",
                          isLoading ? "opacity-55" : isError ? "opacity-35" : "",
                        ].join(" ")}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <ImageProcessingIcon size="xs" />
                      </div>
                    )}

                    {/* Số thứ tự góc trên trái */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded bg-black/65 px-1 text-[10px] font-semibold leading-none tabular-nums text-white"
                    >
                      {order}
                    </span>

                    {/* Nhãn nhỏ "Ảnh bìa" ở ô đầu tiên khi có >= 2 ảnh */}
                    {isCover && !isLoading && !isError && (
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/65 py-0.5 text-center text-[10px] font-medium leading-none text-white">
                        Ảnh bìa
                      </span>
                    )}

                    {/* Nút nhỏ × gỡ / hủy ảnh góc trên phải */}
                    {!disabled && (
                      <button
                        type="button"
                        aria-label={`Gỡ ảnh ${order}`}
                        title={isLoading ? `Hủy ảnh ${order}` : `Gỡ ảnh ${order}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          removeImage(img.id);
                        }}
                        className="absolute right-1 top-1 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/65 text-[12px] font-semibold leading-none text-white transition-colors hover:bg-state-action focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
                      >
                        ×
                      </button>
                    )}

                    {/* Nút mũi tên ◀ / ▶ cho bàn phím và cảm ứng (hiện khi rê chuột, focus hoặc màn cảm ứng) */}
                    {canReorder && (
                      <>
                        {idx > 0 && (
                          <button
                            type="button"
                            aria-label={`Chuyển ảnh ${order} lên trước`}
                            title={`Chuyển ảnh ${order} lên trước`}
                            onClick={(event) => {
                              event.stopPropagation();
                              reorderImages(idx, idx - 1);
                            }}
                            className="absolute left-0.5 top-1/2 z-10 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded bg-black/70 text-[10px] leading-none text-white opacity-0 transition-opacity hover:bg-primary focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white group-hover/tile:opacity-100 group-focus-within/tile:opacity-100 [@media(hover:none)]:opacity-100"
                          >
                            ◀
                          </button>
                        )}
                        {idx < totalCount - 1 && (
                          <button
                            type="button"
                            aria-label={`Chuyển ảnh ${order} xuống sau`}
                            title={`Chuyển ảnh ${order} xuống sau`}
                            onClick={(event) => {
                              event.stopPropagation();
                              reorderImages(idx, idx + 1);
                            }}
                            className="absolute right-0.5 top-1/2 z-10 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded bg-black/70 text-[10px] leading-none text-white opacity-0 transition-opacity hover:bg-primary focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white group-hover/tile:opacity-100 group-focus-within/tile:opacity-100 [@media(hover:none)]:opacity-100"
                          >
                            ▶
                          </button>
                        )}
                      </>
                    )}

                    {/* Lớp phủ tiến độ khi đang tải/xử lý hoặc đang AI đọc lại */}
                    {isLoading && (
                      <div
                        role="status"
                        aria-label={img.statusText || "Đang xử lý ảnh"}
                        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/25"
                      >
                        <span
                          aria-hidden="true"
                          className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                        />
                        {!img.reanalyzing && (
                          <div className="absolute inset-x-1 bottom-1 h-1 overflow-hidden rounded-full bg-black/45">
                            <div
                              className="h-full bg-white transition-all duration-200"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Biểu tượng cảnh báo khi ảnh lỗi */}
                    {isError && (
                      <div
                        title={img.errorText ?? "Không tải được ảnh"}
                        className="pointer-events-none absolute inset-0 flex items-center justify-center bg-state-action-bg/70"
                      >
                        <span
                          aria-label="Ảnh lỗi"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-state-action text-[12px] font-bold text-white"
                        >
                          !
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Hành động nhỏ dưới ô ảnh: Đổi ảnh (khi sẵn sàng) hoặc Thử lại (khi lỗi) */}
                  {!disabled && isReady && !img.reanalyzing && (
                    <button
                      type="button"
                      aria-label={`Đổi ảnh ${order}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        triggerReplacePicker(img.id);
                      }}
                      className="inline-flex min-h-[1.5rem] w-full cursor-pointer items-center justify-center rounded-control border border-input bg-surface px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                    >
                      Đổi ảnh
                    </button>
                  )}

                  {!disabled && isError && (
                    <button
                      type="button"
                      aria-label={`Thử lại ảnh ${order}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        retryImage(img.id);
                      }}
                      className="inline-flex min-h-[1.5rem] w-full cursor-pointer items-center justify-center rounded-control border border-state-action-border bg-state-action-bg px-1.5 text-[11px] font-medium text-state-action transition-colors hover:border-state-action focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                    >
                      Thử lại
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Chi tiết lỗi của từng ảnh lỗi (nếu có) */}
          {errorImages.length > 0 && (
            <p role="alert" className="text-[12px] leading-snug text-state-action">
              {errorImages.length === 1
                ? `${errorImages[0].fileName}: ${errorImages[0].errorText ?? "Không tải được ảnh."}`
                : `${errorImages.length} ảnh tải lỗi — bấm "Thử lại" hoặc "×" trên từng ảnh.`}
            </p>
          )}

          {/* 2 ô đồng ý mức cả lô */}
          {(!embedded || !rightsConfirmed) && (
            <div className="flex flex-col gap-1 border-t border-border pt-2">
              <label className="flex cursor-pointer items-start gap-2 text-caption text-foreground">
                <input
                  type="checkbox"
                  checked={rightsConfirmed}
                  disabled={disabled}
                  onChange={(event) => setRightsConfirmed(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                />
                <span>Tôi có quyền sử dụng ảnh này cho thương hiệu.</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-caption text-foreground">
                <input
                  type="checkbox"
                  checked={hasIdentifiablePeople}
                  disabled={disabled}
                  onChange={(event) => setHasIdentifiablePeople(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                />
                <span>Ảnh có người nhận diện được (mặc định: có).</span>
              </label>
            </div>
          )}

          {/* Cảnh báo vàng khi số ảnh vượt quá 20 (tạm ẩn Instagram) */}
          {!igAllowed && (
            <p
              role="status"
              className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1.5 text-[12px] leading-snug text-state-waiting"
            >
              Bài có {activeCount} ảnh, Instagram chỉ nhận tối đa {MAX_INSTAGRAM_IMAGES} ảnh.
              Instagram đã được tạm ẩn. Bớt xuống {MAX_INSTAGRAM_IMAGES} ảnh để đăng cả hai kênh.
            </p>
          )}

          {/* Thông tin nhẹ khi Instagram đang chọn và có ảnh khác tỷ lệ với ảnh đầu tiên */}
          {hasIgRatioMismatch && (
            <p
              role="status"
              className="rounded-control border border-border bg-surface px-2.5 py-1.5 text-[12px] leading-snug text-muted-foreground"
            >
              Instagram cắt tất cả ảnh theo tỷ lệ của ảnh đầu tiên, ảnh khác tỷ lệ có thể bị cắt mép.
            </p>
          )}

          {paddedNotice && (
            <p className="text-[12px] leading-snug text-muted-foreground">{paddedNotice}</p>
          )}

          {warningNotice && (
            <p
              role="status"
              className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1.5 text-[12px] leading-snug text-state-waiting"
            >
              {warningNotice}
            </p>
          )}

          {totalImageFlags > 0 && (
            <p
              role="status"
              className={`rounded-control border px-2.5 py-1.5 text-[12px] leading-snug ${
                hasBlockingImageFlag
                  ? "border-state-action-border bg-state-action-bg font-medium text-state-action"
                  : "border-state-waiting-border bg-state-waiting-bg text-state-waiting"
              }`}
            >
              {hasBlockingImageFlag
                ? "Có ảnh chứa nội dung nhạy cảm — xem cảnh báo ở bài Facebook/Instagram để đổi ảnh hoặc xác nhận bỏ qua."
                : `Kiểm ảnh phát hiện ${totalImageFlags} lưu ý — sẽ hiện cùng cảnh báo của bài Facebook/Instagram.`}
            </p>
          )}
        </div>
      )}

      {/* 2 ô đồng ý vẫn hiện khi chưa có ảnh nhưng đã bỏ tick quyền sử dụng để người dùng tích lại */}
      {totalCount === 0 && !rightsConfirmed && (
        <div className="flex flex-col gap-1 rounded-control border border-border bg-background p-2.5">
          <label className="flex cursor-pointer items-start gap-2 text-caption text-foreground">
            <input
              type="checkbox"
              checked={rightsConfirmed}
              disabled={disabled}
              onChange={(event) => setRightsConfirmed(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span>Tôi có quyền sử dụng ảnh này cho thương hiệu.</span>
          </label>
          <label className="flex cursor-pointer items-start gap-2 text-caption text-foreground">
            <input
              type="checkbox"
              checked={hasIdentifiablePeople}
              disabled={disabled}
              onChange={(event) => setHasIdentifiablePeople(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span>Ảnh có người nhận diện được (mặc định: có).</span>
          </label>
        </div>
      )}

      {rightsWarning && (
        <p
          role="alert"
          className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1.5 text-caption text-state-waiting"
        >
          {rightsWarning}
        </p>
      )}

      {errorText && (
        <p role="alert" className="text-caption text-state-action">
          {errorText}
        </p>
      )}

      <ImageLightbox
        open={lightboxState.open}
        urls={isVideoMode ? undefined : lightboxUrls}
        videoUrl={isVideoMode && videoItem ? videoItem.previewUrl : null}
        videoPoster={isVideoMode && videoItem ? (videoItem.thumbnailUrl ?? videoItem.localPreviewUrl ?? null) : null}
        initialIndex={lightboxState.index}
        alt={isVideoMode ? "Video bài đăng" : "Ảnh bài đăng"}
        caption={isVideoMode && videoItem ? videoItem.fileName : (readyEntries[lightboxState.index]?.fileName ?? null)}
        onClose={() => setLightboxState((prev) => ({ ...prev, open: false }))}
        returnFocusTo={lastThumbRef}
      />
    </div>
  );
}
