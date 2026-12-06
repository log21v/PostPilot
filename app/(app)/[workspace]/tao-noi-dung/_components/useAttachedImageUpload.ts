"use client";
// Hook dùng chung quản lý tải lên ngay khi chọn file, xử lý ảnh theo luồng NDJSON,
// chạy lại riêng bước AI đọc ảnh khi đổi tick "Ảnh có người nhận diện được",
// và cung cấp Promise đang chạy để nút "Viết bài" chạy song song với xử lý ảnh.
import { useCallback, useRef, useState } from "react";
import {
  getAttachedImagePreviewAction,
  reanalyzeAttachedImageAction,
} from "../actions";
import {
  applyProcessStepToImageStages,
  createInitialImageStages,
  failRunningImageStages,
  parseProcessNdjsonLine,
  updateImageStage,
  validateSelectedImageFile,
  type AllowedImageMime,
  type AttachedImageState,
  type ImagePipelineStage,
  type ProcessImageResult,
} from "./attachImageLogic";

async function postJson(
  url: string,
  payload: unknown,
  signal?: AbortSignal,
): Promise<Record<string, string>> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal,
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

export interface AttachedImageController {
  attached: AttachedImageState | null;
  busy: boolean;
  statusText: string;
  errorText: string | null;
  rightsWarning: string | null;
  rightsConfirmed: boolean;
  hasIdentifiablePeople: boolean;
  selectedFileName: string | null;
  imageStages: readonly ImagePipelineStage[];
  hasImageActivity: boolean;
  selectFile: (file: File | null) => void;
  setRightsConfirmed: (checked: boolean) => void;
  setHasIdentifiablePeople: (checked: boolean) => void;
  cancelSelection: () => void;
  removeImage: () => void;
  /** Trả Promise đang chạy (nếu ảnh đang tải/xử lý) để chạy song song với bước viết bài. */
  getActivePromise: () => Promise<void> | null;
}

export function useAttachedImageUpload({
  workspace,
  attached,
  onChange,
}: {
  workspace: string;
  attached: AttachedImageState | null;
  onChange: (next: AttachedImageState | null) => void;
}): AttachedImageController {
  const [rightsConfirmed, setRightsConfirmedState] = useState(true);
  const [hasIdentifiablePeople, setHasIdentifiablePeopleState] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [rightsWarning, setRightsWarning] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [imageStages, setImageStages] = useState<ImagePipelineStage[]>(createInitialImageStages);

  const attachedRef = useRef<AttachedImageState | null>(attached);
  attachedRef.current = attached;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const rightsConfirmedRef = useRef(rightsConfirmed);
  rightsConfirmedRef.current = rightsConfirmed;
  const hasPeopleRef = useRef(hasIdentifiablePeople);
  hasPeopleRef.current = hasIdentifiablePeople;

  const pendingFileRef = useRef<File | null>(null);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const activePromiseRef = useRef<Promise<void> | null>(null);

  const abortActiveRun = useCallback(() => {
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    activePromiseRef.current = null;
  }, []);

  const runReanalyzeOnly = useCallback(
    async (target: AttachedImageState, nextHasPeople: boolean, existingRunId?: number) => {
      if (!workspace) return;
      const runId = existingRunId ?? ++runIdRef.current;
      setBusy(true);
      setErrorText(null);
      setStatusText("AI đang đọc lại ảnh…");
      setImageStages((prev) => {
        const base = prev.some((s) => s.status !== "pending")
          ? prev
          : createInitialImageStages().map((s) => ({ ...s, status: "done" as const }));
        return updateImageStage(base, "img_ai", {
          status: "running",
          summary: "AI đang đọc lại ảnh theo thiết lập mới…",
        });
      });

      const task = (async () => {
        try {
          const res = await reanalyzeAttachedImageAction({
            workspace,
            originalAssetId: target.originalAssetId,
            hasIdentifiablePeople: nextHasPeople,
          });
          if (runId !== runIdRef.current) return;
          if (!res.ok) {
            setErrorText(res.error);
            setImageStages((prev) =>
              updateImageStage(prev, "img_ai", { status: "error", summary: res.error }),
            );
            return;
          }
          const updated: AttachedImageState = {
            ...target,
            flags: res.flags.map((f) => ({ ...f, detected_by: "image" })),
            description: res.description ?? null,
            warning: res.warning,
            hasIdentifiablePeople: nextHasPeople,
          };
          onChangeRef.current(updated);
          setImageStages((prev) =>
            updateImageStage(prev, "img_ai", { status: "done", summary: "" }),
          );
        } catch (err) {
          if (runId !== runIdRef.current) return;
          const msg = err instanceof Error ? err.message : "Chưa đọc lại được ảnh.";
          setErrorText(msg);
          setImageStages((prev) =>
            updateImageStage(prev, "img_ai", { status: "error", summary: msg }),
          );
        } finally {
          if (runId === runIdRef.current) {
            setBusy(false);
            setStatusText("");
            activePromiseRef.current = null;
          }
        }
      })();

      activePromiseRef.current = task;
      await task;
    },
    [workspace],
  );

  const startUploadAndProcess = useCallback(
    (file: File) => {
      const validationError = validateSelectedImageFile(file, true);
      if (validationError) {
        setErrorText(validationError);
        setSelectedFileName(null);
        pendingFileRef.current = null;
        return;
      }
      if (!workspace) {
        setErrorText("Không xác định được thương hiệu hiện tại.");
        return;
      }
      if (!rightsConfirmedRef.current) {
        pendingFileRef.current = file;
        setSelectedFileName(file.name);
        setRightsWarning(
          "Bạn đã bỏ xác nhận quyền sử dụng ảnh. Hãy tích lại ô xác nhận để đính ảnh vào bài.",
        );
        setErrorText(null);
        onChangeRef.current(null);
        return;
      }

      abortActiveRun();
      const runId = runIdRef.current;
      const controller = new AbortController();
      abortRef.current = controller;
      pendingFileRef.current = file;
      const peopleAtStart = hasPeopleRef.current;
      const endpoint = `/${encodeURIComponent(workspace)}/kho-media`;

      setBusy(true);
      setErrorText(null);
      setRightsWarning(null);
      setSelectedFileName(file.name);
      setStatusText("Đang lưu ảnh vào kho riêng…");
      setImageStages(
        updateImageStage(createInitialImageStages(), "img_upload", { status: "running" }),
      );

      const task = (async () => {
        let originalSaved = false;
        try {
          const ticket = await postJson(
            `${endpoint}/upload`,
            {
              fileName: file.name,
              mime: file.type as AllowedImageMime,
              size: file.size,
              rightsConfirmed: true,
            },
            controller.signal,
          );
          if (runId !== runIdRef.current) return;

          setStatusText("Đang tải ảnh gốc lên kho riêng…");
          const uploaded = await fetch(ticket.signedUrl, {
            method: "PUT",
            headers: {
              "content-type": file.type,
              "x-upsert": "false",
            },
            body: file,
            signal: controller.signal,
          });
          if (!uploaded.ok) {
            throw new Error("Không tải được ảnh lên kho riêng. Vui lòng thử lại.");
          }
          if (runId !== runIdRef.current) return;

          setStatusText("Đang xác nhận định dạng ảnh…");
          await postJson(
            `${endpoint}/complete`,
            {
              assetId: ticket.assetId,
              mime: file.type,
              hasIdentifiablePeople: peopleAtStart,
              rightsConfirmed: true,
            },
            controller.signal,
          );
          if (runId !== runIdRef.current) return;
          originalSaved = true;

          setImageStages((prev) =>
            updateImageStage(
              updateImageStage(prev, "img_upload", { status: "done" }),
              "img_check",
              { status: "running" },
            ),
          );
          setStatusText("Đang kiểm ảnh…");

          const response = await fetch(`${endpoint}/process`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ assetId: ticket.assetId }),
            signal: controller.signal,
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
              setImageStages((prev) => applyProcessStepToImageStages(prev, evt.step));
              if (evt.step === "check") setStatusText("AI đang đọc ảnh…");
              if (evt.step === "resize") setStatusText("Đang tạo bản ảnh theo kênh…");
            } else if (evt.kind === "error") {
              throw new Error(evt.message);
            } else if (evt.kind === "success") {
              finalResult = evt.result;
            }
          };

          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (runId !== runIdRef.current) return;
            pending += decoder.decode(value, { stream: true });
            const lines = pending.split("\n");
            pending = lines.pop() ?? "";
            for (const line of lines) handleLine(line);
          }
          if (pending.trim()) handleLine(pending);
          if (runId !== runIdRef.current) return;
          if (!finalResult) {
            throw new Error("Kết nối bị ngắt trước khi hoàn tất xử lý ảnh.");
          }
          const processed: ProcessImageResult = finalResult;

          setStatusText("Đang tải ảnh xem trước…");
          const [igPreviewRes, fbPreviewRes] = await Promise.all([
            getAttachedImagePreviewAction(workspace, processed.assetId),
            processed.fbAssetId && processed.fbAssetId !== processed.assetId
              ? getAttachedImagePreviewAction(workspace, processed.fbAssetId)
              : Promise.resolve(null),
          ]);
          if (runId !== runIdRef.current) return;

          const previewUrl = igPreviewRes.ok ? igPreviewRes.signedUrl : null;
          const fbPreviewUrl = fbPreviewRes
            ? fbPreviewRes.ok
              ? fbPreviewRes.signedUrl
              : null
            : previewUrl;

          const nextAttached: AttachedImageState = {
            originalAssetId: ticket.assetId,
            editedAssetId: processed.assetId,
            fbAssetId: processed.fbAssetId ?? null,
            fileName: file.name,
            previewUrl,
            fbPreviewUrl,
            igAction: processed.igAction,
            padded: processed.padded,
            flags: processed.flags.map((f) => ({ ...f, detected_by: "image" })),
            description: processed.description ?? null,
            warning: processed.warning,
            hasIdentifiablePeople: peopleAtStart,
          };

          setImageStages((prev) => prev.map((s) => ({ ...s, status: "done" })));
          onChangeRef.current(nextAttached);
          pendingFileRef.current = null;

          // Nếu người dùng đã đổi tick "Ảnh có người nhận diện được" trong lúc ảnh đang xử lý:
          // chạy lại ngay riêng bước AI đọc ảnh với thiết lập mới nhất.
          if (hasPeopleRef.current !== peopleAtStart) {
            await runReanalyzeOnly(nextAttached, hasPeopleRef.current, runId);
            return;
          }
        } catch (err) {
          if (runId !== runIdRef.current) return;
          if (err instanceof DOMException && err.name === "AbortError") return;
          const msg = err instanceof Error ? err.message : "Không tải được ảnh.";
          const displayMsg = originalSaved ? `${msg} Ảnh gốc vẫn còn trong kho.` : msg;
          setErrorText(displayMsg);
          setImageStages((prev) => failRunningImageStages(prev, displayMsg));
        } finally {
          if (runId === runIdRef.current) {
            setBusy(false);
            setStatusText("");
            abortRef.current = null;
            activePromiseRef.current = null;
          }
        }
      })();

      activePromiseRef.current = task;
    },
    [abortActiveRun, runReanalyzeOnly, workspace],
  );

  const selectFile = useCallback(
    (file: File | null) => {
      if (!file) return;
      startUploadAndProcess(file);
    },
    [startUploadAndProcess],
  );

  const setRightsConfirmed = useCallback(
    (checked: boolean) => {
      rightsConfirmedRef.current = checked;
      setRightsConfirmedState(checked);
      setErrorText(null);

      if (!checked) {
        abortActiveRun();
        setBusy(false);
        setStatusText("");
        setImageStages(createInitialImageStages());
        if (attachedRef.current || selectedFileName) {
          setRightsWarning(
            "Đã gỡ ảnh khỏi bài vì chưa xác nhận quyền sử dụng ảnh cho thương hiệu.",
          );
        } else {
          setRightsWarning(
            "Bạn cần xác nhận quyền sử dụng ảnh cho thương hiệu để đính ảnh vào bài.",
          );
        }
        onChangeRef.current(null);
        return;
      }

      setRightsWarning(null);
      if (pendingFileRef.current) {
        startUploadAndProcess(pendingFileRef.current);
      }
    },
    [abortActiveRun, selectedFileName, startUploadAndProcess],
  );

  const setHasIdentifiablePeople = useCallback(
    (checked: boolean) => {
      hasPeopleRef.current = checked;
      setHasIdentifiablePeopleState(checked);
      // Nếu ảnh đã xử lý xong và không đang tải mới: chỉ chạy lại bước AI đọc ảnh.
      if (attachedRef.current && !activePromiseRef.current) {
        void runReanalyzeOnly(attachedRef.current, checked);
      }
    },
    [runReanalyzeOnly],
  );

  const cancelSelection = useCallback(() => {
    abortActiveRun();
    pendingFileRef.current = null;
    setBusy(false);
    setStatusText("");
    setErrorText(null);
    setRightsWarning(null);
    setSelectedFileName(null);
    if (!attachedRef.current) {
      setImageStages(createInitialImageStages());
    }
  }, [abortActiveRun]);

  const removeImage = useCallback(() => {
    abortActiveRun();
    pendingFileRef.current = null;
    setBusy(false);
    setStatusText("");
    setErrorText(null);
    setRightsWarning(null);
    setSelectedFileName(null);
    setImageStages(createInitialImageStages());
    onChangeRef.current(null);
  }, [abortActiveRun]);

  const getActivePromise = useCallback(() => activePromiseRef.current, []);

  const hasImageActivity =
    busy ||
    Boolean(attached) ||
    Boolean(errorText) ||
    imageStages.some((s) => s.status !== "pending");

  return {
    attached,
    busy,
    statusText,
    errorText,
    rightsWarning,
    rightsConfirmed,
    hasIdentifiablePeople,
    selectedFileName,
    imageStages,
    hasImageActivity,
    selectFile,
    setRightsConfirmed,
    setHasIdentifiablePeople,
    cancelSelection,
    removeImage,
    getActivePromise,
  };
}
