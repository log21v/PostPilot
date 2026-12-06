"use client";
// MT-P3 + gop-buoc-anh: Khối chọn & đính ảnh gọn.
// Chọn tệp -> tải lên & xử lý ngay (bỏ nút "Tải lên và xử lý ảnh"), giữ nút "Hủy",
// 2 ô đồng ý mặc định đã tick nằm ngay dưới ô chọn tệp, icon khung ảnh có núi & mặt trời,
// bấm ảnh nhỏ mở lớp phủ xem ảnh lớn (ImageLightbox).
import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { ImageLightbox } from "@/components/preview/ImageLightbox";
import {
  formatProcessPaddedNotice,
  formatProcessWarningNotice,
} from "./attachImageLogic";
import { ImageProcessingIcon } from "./ImageProcessingIcon";
import type { AttachedImageController } from "./useAttachedImageUpload";

export interface AttachImagePanelProps {
  controller: AttachedImageController;
  disabled?: boolean;
  /** Thông báo nhắc thêm ảnh khi người dùng đang có bài FB/IG nhưng chưa đính kèm ảnh. */
  missingHint?: string | null;
  /** Chế độ nhúng gọn trong khung bài (ẩn tiêu đề "Ảnh bài đăng", mở sẵn form khi đổi/thêm ảnh). */
  embedded?: boolean;
  /** Mở sẵn khu chọn tệp (ví dụ khi người dùng bấm "Đổi ảnh" từ thẻ bài). */
  initialExpanded?: boolean;
  /** Callback khi người dùng bấm Hủy ở chế độ đổi ảnh nhúng. */
  onCancelEmbedded?: () => void;
  /** Tăng số này để mở khung chọn/đổi ảnh từ bên ngoài (ví dụ nút "Đổi ảnh" trên cảnh báo T3). */
  openPickerSignal?: number;
}

export function AttachImagePanel({
  controller,
  disabled = false,
  missingHint = null,
  embedded = false,
  initialExpanded = false,
  onCancelEmbedded,
  openPickerSignal = 0,
}: AttachImagePanelProps) {
  const inputId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const thumbButtonRef = useRef<HTMLButtonElement | null>(null);
  const [expanded, setExpanded] = useState(initialExpanded);
  const [dismissedPickerSignal, setDismissedPickerSignal] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (openPickerSignal <= 0) return;
    if (fileInputRef.current) fileInputRef.current.value = "";
    containerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [openPickerSignal]);

  const {
    attached,
    busy,
    statusText,
    errorText,
    rightsWarning,
    rightsConfirmed,
    hasIdentifiablePeople,
    imageStages,
    selectFile,
    setRightsConfirmed,
    setHasIdentifiablePeople,
    cancelSelection,
    removeImage,
  } = controller;

  const paddedNotice = attached ? formatProcessPaddedNotice(attached.padded, attached.igAction) : null;
  const warningNotice = attached ? formatProcessWarningNotice(attached.warning) : null;
  const hasBlockingImageFlag = Boolean(
    attached?.flags.some((f) => f.severity === "block"),
  );

  function handleOpenReplace() {
    if (fileInputRef.current) fileInputRef.current.value = "";
    setExpanded(true);
  }

  function handleCancel() {
    cancelSelection();
    if (fileInputRef.current) fileInputRef.current.value = "";
    setExpanded(false);
    setDismissedPickerSignal(openPickerSignal);
    onCancelEmbedded?.();
  }

  const showPicker =
    expanded ||
    openPickerSignal > dismissedPickerSignal ||
    busy ||
    Boolean(errorText) ||
    Boolean(rightsWarning);

  return (
    <div ref={containerRef} className="flex flex-col gap-1.5">
      {!embedded && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-caption font-semibold text-foreground">Ảnh bài đăng</span>
          <span className="text-[12px] text-muted-foreground">Dùng cho Facebook &amp; Instagram (1 ảnh)</span>
        </div>
      )}

      {/* Trạng thái đã đính kèm ảnh (và không đang mở form đổi ảnh / không đang bận) */}
      {attached && !showPicker && (
        <div className="flex flex-col gap-2 rounded-control border border-border bg-background p-2.5">
          <div className="flex items-start gap-2.5">
            {attached.previewUrl ? (
              <button
                ref={thumbButtonRef}
                type="button"
                aria-label="Xem ảnh lớn"
                onClick={() => setLightboxOpen(true)}
                className="group relative h-20 w-16 shrink-0 cursor-zoom-in overflow-hidden rounded-control border border-border bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Image
                  src={attached.previewUrl}
                  alt={`Ảnh xem trước ${attached.fileName}`}
                  width={64}
                  height={80}
                  unoptimized
                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                />
              </button>
            ) : (
              <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-muted-foreground">
                <ImageProcessingIcon size="xs" />
              </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="truncate text-caption font-semibold text-foreground" title={attached.fileName}>
                {attached.fileName}
              </p>
              <p className="text-[12px] font-medium text-state-ok">
                {attached.igAction === "crop_4x5"
                  ? "Đã sẵn sàng đăng (Instagram: đã cắt 4:5)"
                  : attached.igAction === "crop_191"
                    ? "Đã sẵn sàng đăng (Instagram: đã cắt 1.91:1)"
                    : "Đã sẵn sàng đăng cho Facebook & Instagram"}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={handleOpenReplace}
                  className="inline-flex min-h-[2.3125rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1 text-caption font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Đổi ảnh
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={removeImage}
                  className="inline-flex min-h-[2.3125rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1 text-caption font-medium text-muted-foreground transition-colors hover:border-state-action hover:text-state-action disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Gỡ ảnh
                </button>
              </div>
            </div>
          </div>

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

          {paddedNotice && (
            <p className="text-[12px] leading-snug text-muted-foreground">{paddedNotice}</p>
          )}

          {warningNotice && (
            <p role="status" className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1.5 text-[12px] leading-snug text-state-waiting">
              {warningNotice}
            </p>
          )}

          {attached.flags.length > 0 && (
            <p
              role="status"
              className={`rounded-control border px-2.5 py-1.5 text-[12px] leading-snug ${
                hasBlockingImageFlag
                  ? "border-state-action-border bg-state-action-bg font-medium text-state-action"
                  : "border-state-waiting-border bg-state-waiting-bg text-state-waiting"
              }`}
            >
              {hasBlockingImageFlag
                ? "Ảnh có nội dung nhạy cảm — xem cảnh báo ở bài Facebook/Instagram để đổi ảnh hoặc xác nhận bỏ qua."
                : `Kiểm ảnh phát hiện ${attached.flags.length} lưu ý — sẽ hiện cùng cảnh báo của bài Facebook/Instagram.`}
            </p>
          )}
        </div>
      )}

      {/* Nút mở khối chọn ảnh khi chưa có ảnh và chưa mở */}
      {!attached && !showPicker && (
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setExpanded(true)}
            className="flex min-h-[2.3125rem] w-full cursor-pointer items-center justify-between gap-2 rounded-control border border-dashed border-input bg-background px-2.5 py-1.5 text-caption font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft/50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="inline-flex items-center gap-1.5">
              <ImageProcessingIcon size="xs" />
              <span>Thêm ảnh</span>
            </span>
            <span className="text-[12px] text-muted-foreground">JPEG, PNG, WebP · ≤ 20 MB</span>
          </button>

          {missingHint && (
            <p role="status" className="text-[12px] text-state-waiting">
              {missingHint}
            </p>
          )}
        </div>
      )}

      {/* Khối chọn tệp (tự tải lên & xử lý ngay khi chọn) + 2 ô đồng ý ngay bên dưới + nút Hủy */}
      {showPicker && (
        <div className="flex flex-col gap-2.5 rounded-control border border-border bg-background p-2.5">
          <div className="flex flex-col gap-1">
            <label htmlFor={inputId} className="text-caption font-medium text-foreground">
              Chọn 1 ảnh từ máy (tự tải lên và xử lý ngay)
            </label>
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy || disabled}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                if (file) {
                  setExpanded(false);
                  setDismissedPickerSignal(openPickerSignal);
                  onCancelEmbedded?.();
                  selectFile(file);
                  event.target.value = "";
                }
              }}
              className="block w-full text-caption text-foreground file:mr-2.5 file:min-h-[2.3125rem] file:cursor-pointer file:rounded-control file:border file:border-input file:bg-surface file:px-2.5 file:py-1 file:text-caption file:font-medium file:text-foreground hover:file:border-primary disabled:opacity-50"
            />
            <p className="text-[12px] text-muted-foreground">
              Chỉ nhận ảnh JPEG, PNG hoặc WebP tối đa 20 MB (không nhận video).
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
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

          {rightsWarning && (
            <p
              role="alert"
              className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1.5 text-caption text-state-waiting"
            >
              {rightsWarning}
            </p>
          )}

          {busy && (
            <div
              role="status"
              aria-label="Đang xử lý ảnh"
              className="flex flex-col gap-2 rounded-control border border-primary/30 bg-primary-soft/60 p-2.5"
            >
              <div className="flex items-center gap-2 text-caption font-semibold text-primary">
                <ImageProcessingIcon size="sm" animate />
                <span>{statusText || "Đang xử lý ảnh…"}</span>
              </div>
              <ol className="flex flex-wrap gap-1.5 text-[12px]" aria-label="Tiến độ xử lý ảnh">
                {imageStages.map((stage) => (
                  <li
                    key={stage.id}
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                      stage.status === "done"
                        ? "border-state-ok/40 bg-state-ok-bg font-medium text-state-ok"
                        : stage.status === "running"
                          ? "border-primary/40 bg-surface font-medium text-primary"
                          : stage.status === "error"
                            ? "border-state-action-border bg-state-action-bg font-medium text-state-action"
                            : "border-border bg-surface text-muted-foreground"
                    }`}
                  >
                    <span>
                      {stage.status === "done"
                        ? "✓"
                        : stage.status === "error"
                          ? "!"
                          : stage.status === "running"
                            ? "…"
                            : "○"}
                    </span>
                    <span>{stage.label}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {errorText && (
            <p role="alert" className="text-caption text-state-action">
              {errorText}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex min-h-[2.3125rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1.5 text-caption font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      <ImageLightbox
        open={lightboxOpen}
        src={attached?.previewUrl ?? null}
        alt={attached ? `Ảnh bài đăng: ${attached.fileName}` : "Ảnh bài đăng"}
        caption={attached?.fileName ?? null}
        onClose={() => setLightboxOpen(false)}
        returnFocusTo={thumbButtonRef}
      />
    </div>
  );
}
