"use client";
// MT-P3: Khối "Thêm ảnh" gọn trong cột trái màn Tạo bài mới.
// Tái dùng các route /kho-media/upload, /complete, /process (không sửa thư mục của Ngân).
import { useRef, useState } from "react";
import Image from "next/image";
import { getAttachedImagePreviewAction } from "../actions";
import {
  formatProcessPaddedNotice,
  formatProcessWarningNotice,
  parseProcessNdjsonLine,
  validateSelectedImageFile,
  type AllowedImageMime,
  type AttachedImageState,
  type ImageProcessStep,
  type ProcessImageResult,
} from "./attachImageLogic";
import { WritingPenAnimation } from "./WritingPenAnimation";

interface AttachImagePanelProps {
  workspace: string;
  attached: AttachedImageState | null;
  onChange: (next: AttachedImageState | null) => void;
  disabled?: boolean;
  /** Thông báo nhắc thêm ảnh khi người dùng đang có bài FB/IG nhưng chưa đính kèm ảnh. */
  missingHint?: string | null;
}

function ImageIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      <rect x="3" y="4" width="14" height="12" rx="2" />
      <circle cx="7.5" cy="8.5" r="1.2" />
      <path d="m17 13-3.8-3.8a1 1 0 0 0-1.4 0L6 15" />
    </svg>
  );
}

async function postJson(url: string, payload: unknown): Promise<Record<string, string>> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok || !result || typeof result !== "object") {
    const message =
      result && typeof result === "object" && "message" in result
        ? String((result as { message: unknown }).message)
        : "Không hoàn tất được yêu cầu tải ảnh.";
    throw new Error(message);
  }
  return result as Record<string, string>;
}

const STEP_LABELS: readonly [ImageProcessStep, string][] = [
  ["check", "Kiểm ảnh"],
  ["resize", "Giảm dung lượng"],
  ["crop", "Tạo bản theo kênh"],
];

export function AttachImagePanel({
  workspace,
  attached,
  onChange,
  disabled = false,
  missingHint = null,
}: AttachImagePanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [hasIdentifiablePeople, setHasIdentifiablePeople] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [doneSteps, setDoneSteps] = useState<Partial<Record<ImageProcessStep, boolean>>>({});

  const endpoint = `/${encodeURIComponent(workspace)}/kho-media`;

  async function runProcessStream(originalAssetId: string): Promise<ProcessImageResult> {
    const response = await fetch(`${endpoint}/process`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ assetId: originalAssetId }),
    });
    if (!response.ok || !response.body) {
      throw new Error("Không bắt đầu được bước kiểm và cắt ảnh.");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";
    let finalResult: ProcessImageResult | null = null;

    const handleLine = (line: string) => {
      const evt = parseProcessNdjsonLine(line);
      if (evt.kind === "step") {
        setDoneSteps((prev) => ({ ...prev, [evt.step]: true }));
        if (evt.step === "check") setStatusText("Đang tạo bản ảnh cho Facebook và Instagram…");
        if (evt.step === "resize") setStatusText("Đang lưu ảnh vào kho riêng…");
      } else if (evt.kind === "error") {
        throw new Error(evt.message);
      } else if (evt.kind === "success") {
        finalResult = evt.result;
      }
    };

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) handleLine(line);
    }
    if (pending.trim()) handleLine(pending);
    if (!finalResult) {
      throw new Error("Kết nối bị ngắt trước khi hoàn tất xử lý ảnh.");
    }
    return finalResult;
  }

  async function handleUploadAndProcess() {
    const validationError = validateSelectedImageFile(selectedFile, rightsConfirmed);
    if (validationError || !selectedFile) {
      setErrorText(validationError ?? "Hãy chọn ảnh hợp lệ.");
      return;
    }
    if (!workspace) {
      setErrorText("Không xác định được thương hiệu hiện tại.");
      return;
    }

    setBusy(true);
    setErrorText(null);
    setDoneSteps({});
    setStatusText("Đang tạo liên kết tải ảnh…");

    let originalSaved = false;
    try {
      const ticket = await postJson(`${endpoint}/upload`, {
        fileName: selectedFile.name,
        mime: selectedFile.type as AllowedImageMime,
        size: selectedFile.size,
        rightsConfirmed: true,
      });

      setStatusText("Đang tải ảnh gốc lên kho riêng…");
      const uploaded = await fetch(ticket.signedUrl, {
        method: "PUT",
        headers: {
          "content-type": selectedFile.type,
          "x-upsert": "false",
        },
        body: selectedFile,
      });
      if (!uploaded.ok) {
        throw new Error("Không tải được ảnh lên kho riêng. Vui lòng thử lại.");
      }

      setStatusText("Đang xác nhận định dạng ảnh…");
      await postJson(`${endpoint}/complete`, {
        assetId: ticket.assetId,
        mime: selectedFile.type,
        hasIdentifiablePeople,
        rightsConfirmed: true,
      });
      originalSaved = true;

      setStatusText("Đang kiểm ảnh và tạo bản cho từng kênh…");
      const processed = await runProcessStream(ticket.assetId);

      setStatusText("Đang tải ảnh xem trước…");
      const [igPreviewRes, fbPreviewRes] = await Promise.all([
        getAttachedImagePreviewAction(workspace, processed.assetId),
        processed.fbAssetId && processed.fbAssetId !== processed.assetId
          ? getAttachedImagePreviewAction(workspace, processed.fbAssetId)
          : Promise.resolve(null),
      ]);
      const previewUrl = igPreviewRes.ok ? igPreviewRes.signedUrl : null;
      const fbPreviewUrl = fbPreviewRes
        ? (fbPreviewRes.ok ? fbPreviewRes.signedUrl : null)
        : previewUrl;

      onChange({
        originalAssetId: ticket.assetId,
        editedAssetId: processed.assetId,
        fbAssetId: processed.fbAssetId ?? null,
        fileName: selectedFile.name,
        previewUrl,
        fbPreviewUrl,
        igAction: processed.igAction,
        padded: processed.padded,
        flags: processed.flags.map((f) => ({ ...f, detected_by: "image" })),
        warning: processed.warning,
        hasIdentifiablePeople,
      });

      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setExpanded(false);
      setStatusText("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Không tải được ảnh.";
      setErrorText(originalSaved ? `${msg} Ảnh gốc vẫn còn trong kho.` : msg);
      setStatusText("");
    } finally {
      setBusy(false);
    }
  }

  function handleOpenReplace() {
    setErrorText(null);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setExpanded(true);
  }

  function handleRemoveImage() {
    if (busy) return;
    setErrorText(null);
    setSelectedFile(null);
    setStatusText("");
    setDoneSteps({});
    onChange(null);
  }

  const paddedNotice = attached ? formatProcessPaddedNotice(attached.padded, attached.igAction) : null;
  const warningNotice = attached ? formatProcessWarningNotice(attached.warning) : null;
  const hasBlockingImageFlag = Boolean(
    attached?.flags.some((f) => f.severity === "block"),
  );

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-caption font-semibold text-foreground">Ảnh bài đăng</span>
        <span className="text-[12px] text-muted-foreground">Dùng cho Facebook &amp; Instagram (1 ảnh)</span>
      </div>

      {/* Trạng thái đã đính kèm ảnh (và không đang mở form đổi ảnh) */}
      {attached && !expanded && !busy && (
        <div className="flex flex-col gap-2 rounded-control border border-border bg-background p-2.5">
          <div className="flex items-start gap-2.5">
            {attached.previewUrl ? (
              <Image
                src={attached.previewUrl}
                alt="Ảnh xem trước tỷ lệ 4:5"
                width={64}
                height={80}
                unoptimized
                className="h-20 w-16 shrink-0 rounded-control border border-border object-cover"
              />
            ) : (
              <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-muted-foreground">
                <ImageIcon />
              </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="truncate text-caption font-semibold text-foreground" title={attached.fileName}>
                {attached.fileName}
              </p>
              <p className="text-[12px] text-state-ok font-medium">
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
                  onClick={handleRemoveImage}
                  className="inline-flex min-h-[2.3125rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1 text-caption font-medium text-muted-foreground transition-colors hover:border-state-action hover:text-state-action disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Gỡ ảnh
                </button>
              </div>
            </div>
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
      {!attached && !expanded && !busy && (
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setErrorText(null);
              setExpanded(true);
            }}
            className="flex min-h-[2.3125rem] w-full cursor-pointer items-center justify-between gap-2 rounded-control border border-dashed border-input bg-background px-2.5 py-1.5 text-caption font-medium text-foreground transition-colors hover:border-primary hover:bg-primary-soft/50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span className="inline-flex items-center gap-1.5">
              <ImageIcon />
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

      {/* Khối chọn file & tải lên */}
      {(expanded || busy) && (
        <div className="flex flex-col gap-2.5 rounded-control border border-border bg-background p-2.5">
          <div className="flex flex-col gap-1">
            <label htmlFor="attach-image-input" className="text-caption font-medium text-foreground">
              Chọn 1 ảnh từ máy
            </label>
            <input
              ref={fileInputRef}
              id="attach-image-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy || disabled}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setSelectedFile(file);
                setErrorText(null);
              }}
              className="block w-full text-caption text-foreground file:mr-2.5 file:min-h-[2.3125rem] file:cursor-pointer file:rounded-control file:border file:border-input file:bg-surface file:px-2.5 file:py-1 file:text-caption file:font-medium file:text-foreground hover:file:border-primary disabled:opacity-50"
            />
            <p className="text-[12px] text-muted-foreground">
              Chỉ nhận ảnh JPEG, PNG hoặc WebP tối đa 20 MB (không nhận video).
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-2 text-caption text-foreground">
            <input
              type="checkbox"
              checked={rightsConfirmed}
              disabled={busy || disabled}
              onChange={(event) => {
                setRightsConfirmed(event.target.checked);
                setErrorText(null);
              }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span>Tôi có quyền sử dụng ảnh này cho thương hiệu.</span>
          </label>

          <label className="flex cursor-pointer items-start gap-2 text-caption text-foreground">
            <input
              type="checkbox"
              checked={hasIdentifiablePeople}
              disabled={busy || disabled}
              onChange={(event) => setHasIdentifiablePeople(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span>Ảnh có người nhận diện được (mặc định: có).</span>
          </label>

          {busy && (
            <div
              role="status"
              aria-label="Đang xử lý ảnh"
              className="flex flex-col gap-2 rounded-control border border-primary/30 bg-primary-soft/60 p-2.5"
            >
              <div className="flex items-center gap-2 text-caption font-semibold text-primary">
                <WritingPenAnimation size="sm" />
                <span>{statusText || "Đang xử lý ảnh…"}</span>
              </div>
              <ol className="flex flex-wrap gap-1.5 text-[12px]" aria-label="Tiến độ xử lý ảnh">
                {STEP_LABELS.map(([step, label]) => (
                  <li
                    key={step}
                    className={`rounded-full border px-2 py-0.5 ${
                      doneSteps[step]
                        ? "border-state-ok/40 bg-state-ok-bg font-medium text-state-ok"
                        : "border-border bg-surface text-muted-foreground"
                    }`}
                  >
                    {doneSteps[step] ? "✓" : "…"} {label}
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
              disabled={busy || disabled || !selectedFile || !rightsConfirmed}
              onClick={handleUploadAndProcess}
              className="inline-flex min-h-[2.3125rem] cursor-pointer items-center rounded-control bg-primary px-3 py-1.5 text-caption font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {busy ? "Đang xử lý ảnh…" : "Tải lên và xử lý ảnh"}
            </button>
            {!busy && (
              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  setErrorText(null);
                  setSelectedFile(null);
                }}
                className="inline-flex min-h-[2.3125rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1.5 text-caption font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Hủy
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
