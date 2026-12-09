"use client";
// Hook dùng chung quản lý tải lên NHIỀU ảnh ngay khi chọn tệp, xử lý song song tối đa 3 ảnh
// qua luồng upload -> complete -> process (NDJSON), hủy/thử lại/đổi từng ảnh độc lập,
// chạy lại bước AI đọc ảnh theo lô (tối đa 2 đồng thời) khi đổi tick "Ảnh có người nhận diện được",
// và cung cấp Promise chờ mọi ảnh đang chạy xong để nút "Viết bài" chạy song song an toàn.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MAX_SOCIAL_IMAGES_HARD } from "@/lib/publish/limits";
import {
  getAttachedImagePreviewAction,
  reanalyzeAttachedImageAction,
} from "../actions";
import {
  applyProcessStepToImageStages,
  createAttachedImageId,
  createInitialImageStages,
  failRunningImageStages,
  hasAttachedVideo,
  isAllowedVideoMime,
  isAttachedImageReady,
  moveImage,
  parseProcessNdjsonLine,
  removeImage as removeImageFromList,
  replaceImage as replaceImageInList,
  updateImageStage,
  validateSelectedImageFile,
  type AllowedMediaMime,
  type AttachedImageState,
  type ImagePipelineStage,
  type ProcessImageResult,
} from "./attachImageLogic";
import {
  MAX_REANALYZE_CONCURRENCY,
  MAX_UPLOAD_CONCURRENCY,
  planBatchAddFiles,
  runWithConcurrency,
  type AttachedMediaMode,
} from "./uploadQueueLogic";
import { extractVideoMetadataAndThumbnail } from "./videoClient";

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

function createObjectUrlSafe(file: File): string | null {
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    try {
      return URL.createObjectURL(file);
    } catch {
      return null;
    }
  }
  return null;
}

function revokeObjectUrlSafe(url: string | null | undefined) {
  if (!url) return;
  if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Bỏ qua nếu môi trường không hỗ trợ
    }
  }
}

interface UploadQueueTask {
  id: string;
  file: File;
}

export interface AttachedImageController {
  /** Danh sách toàn bộ ảnh theo thứ tự (đang chờ/tải, đang xử lý, sẵn sàng, lỗi). */
  images: readonly AttachedImageState[];
  /** Ảnh sẵn sàng đầu tiên (tương thích nhanh cho các nơi đọc ảnh đại diện). */
  attached: AttachedImageState | null;
  /** Có ít nhất 1 ảnh đang tải, xử lý hoặc đang chạy lại AI đọc ảnh. */
  busy: boolean;
  /** Số ảnh đang chờ, tải lên hoặc xử lý. */
  inFlightCount: number;
  statusText: string;
  errorText: string | null;
  rightsWarning: string | null;
  rightsConfirmed: boolean;
  hasIdentifiablePeople: boolean;
  imageStages: readonly ImagePipelineStage[];
  hasImageActivity: boolean;
  /** Thêm một hoặc nhiều tệp ảnh (tự kiểm tra định dạng, dung lượng và trần 30 ảnh). */
  addFiles: (files: FileList | readonly File[]) => void;
  /** Đổi 1 ảnh tại chỗ theo id (giữ nguyên thứ tự trong danh sách). */
  replaceFile: (id: string, file: File) => void;
  /** Thử tải và xử lý lại 1 ảnh đang ở trạng thái lỗi. */
  retryImage: (id: string) => void;
  /** Hủy đang tải (nếu đang chạy) và gỡ 1 ảnh theo id. */
  removeImage: (id: string) => void;
  /** Hủy mọi tác vụ đang tải và gỡ toàn bộ ảnh khỏi bài. */
  clearAllImages: () => void;
  /** Đổi thứ tự ảnh (chuẩn bị sẵn cho phần C2 kéo thả). */
  reorderImages: (from: number, to: number) => void;
  setRightsConfirmed: (checked: boolean) => void;
  setHasIdentifiablePeople: (checked: boolean) => void;
  /** Trả Promise chờ MỌI ảnh đang tải/xử lý/đọc lại xong (nuốt lỗi) để nút Viết bài chờ. */
  getActivePromise: () => Promise<void> | null;
}

export function useAttachedImageUpload({
  workspace,
  images,
  onChange,
}: {
  workspace: string;
  images: readonly AttachedImageState[];
  onChange: (next: AttachedImageState[]) => void;
}): AttachedImageController {
  const [rightsConfirmed, setRightsConfirmedState] = useState(true);
  const [hasIdentifiablePeople, setHasIdentifiablePeopleState] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [rightsWarning, setRightsWarning] = useState<string | null>(null);
  const [reanalyzingCount, setReanalyzingCount] = useState(0);
  const [imageStages, setImageStages] = useState<ImagePipelineStage[]>(createInitialImageStages);

  const imagesRef = useRef<AttachedImageState[]>([...images]);
  imagesRef.current = [...images];
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const rightsConfirmedRef = useRef(rightsConfirmed);
  rightsConfirmedRef.current = rightsConfirmed;
  const hasPeopleRef = useRef(hasIdentifiablePeople);
  hasPeopleRef.current = hasIdentifiablePeople;

  const queueRef = useRef<UploadQueueTask[]>([]);
  const activeCountRef = useRef(0);
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const filesByIdRef = useRef<Map<string, File>>(new Map());
  const objectUrlsRef = useRef<Map<string, string>>(new Map());
  const cancelledIdsRef = useRef<Set<string>>(new Set());
  const reanalyzeGenRef = useRef(0);
  const reanalyzingActiveRef = useRef(false);

  const drainPromiseRef = useRef<Promise<void> | null>(null);
  const drainResolveRef = useRef<(() => void) | null>(null);

  const ensureDrainPromise = useCallback(() => {
    if (!drainPromiseRef.current) {
      drainPromiseRef.current = new Promise<void>((resolve) => {
        drainResolveRef.current = resolve;
      });
    }
  }, []);

  const maybeResolveDrain = useCallback(() => {
    if (
      activeCountRef.current === 0 &&
      queueRef.current.length === 0 &&
      !reanalyzingActiveRef.current &&
      drainResolveRef.current
    ) {
      const resolve = drainResolveRef.current;
      drainPromiseRef.current = null;
      drainResolveRef.current = null;
      resolve();
    }
  }, []);

  const commitImages = useCallback(
    (updater: (prev: AttachedImageState[]) => AttachedImageState[]) => {
      const next = updater(imagesRef.current);
      imagesRef.current = next;
      onChangeRef.current(next);
    },
    [],
  );

  const patchImageById = useCallback(
    (id: string, patch: Partial<AttachedImageState>) => {
      commitImages((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      );
    },
    [commitImages],
  );

  const releaseObjectUrlForId = useCallback((id: string) => {
    const existing = objectUrlsRef.current.get(id);
    if (existing) {
      revokeObjectUrlSafe(existing);
      objectUrlsRef.current.delete(id);
    }
  }, []);

  // Dọn dẹp toàn bộ request đang chạy và ObjectURL khi unmount.
  useEffect(() => {
    const controllers = abortControllersRef.current;
    const objectUrls = objectUrlsRef.current;
    return () => {
      for (const ctrl of controllers.values()) ctrl.abort();
      controllers.clear();
      for (const url of objectUrls.values()) revokeObjectUrlSafe(url);
      objectUrls.clear();
    };
  }, []);

  const reanalyzeSingleTarget = useCallback(
    async (target: AttachedImageState, nextHasPeople: boolean, gen: number): Promise<void> => {
      if (!workspace || !target.originalAssetId) return;
      if (gen !== reanalyzeGenRef.current) return;
      if (!imagesRef.current.some((i) => i.id === target.id)) return;

      patchImageById(target.id, { reanalyzing: true, statusText: "AI đang đọc lại ảnh…" });
      try {
        const res = await reanalyzeAttachedImageAction({
          workspace,
          originalAssetId: target.originalAssetId,
          hasIdentifiablePeople: nextHasPeople,
        });
        if (gen !== reanalyzeGenRef.current) return;
        if (!imagesRef.current.some((i) => i.id === target.id)) return;
        if (!res.ok) {
          setErrorText(res.error);
          patchImageById(target.id, { reanalyzing: false, statusText: "" });
          return;
        }
        patchImageById(target.id, {
          flags: res.flags.map((f) => ({ ...f, detected_by: "image" })),
          description: res.description ?? null,
          warning: res.warning,
          hasIdentifiablePeople: nextHasPeople,
          reanalyzing: false,
          statusText: "",
        });
      } catch (err) {
        if (gen !== reanalyzeGenRef.current) return;
        const msg = err instanceof Error ? err.message : "Chưa đọc lại được ảnh.";
        setErrorText(msg);
        patchImageById(target.id, { reanalyzing: false, statusText: "" });
      }
    },
    [patchImageById, workspace],
  );

  const runSingleUploadTask = useCallback(
    async (task: UploadQueueTask): Promise<void> => {
      const { id, file } = task;
      if (cancelledIdsRef.current.has(id)) return;
      if (!imagesRef.current.some((item) => item.id === id)) return;
      if (!workspace) {
        patchImageById(id, {
          status: "error",
          progress: 0,
          statusText: "",
          errorText: "Không xác định được thương hiệu hiện tại.",
        });
        return;
      }

      const controller = new AbortController();
      abortControllersRef.current.set(id, controller);
      const peopleAtStart = hasPeopleRef.current;
      const endpoint = `/${encodeURIComponent(workspace)}/kho-media`;
      const isVideo = isAllowedVideoMime(file.type);

      let originalSaved = false;
      try {
        let videoDurationSeconds: number | null = null;
        let videoWidth: number | undefined;
        let videoHeight: number | undefined;
        let thumbnailAssetId: string | null = null;
        let thumbnailFallbackDataUrl: string | null = null;

        if (isVideo) {
          patchImageById(id, {
            status: "uploading",
            progress: 8,
            statusText: "Đang kiểm tra thời lượng video…",
            errorText: null,
            mediaType: "video",
            mimeType: file.type,
          });
          setImageStages((prev) =>
            prev.some((s) => s.status === "running")
              ? prev
              : updateImageStage(createInitialImageStages(), "img_upload", { status: "running" }),
          );

          const meta = await extractVideoMetadataAndThumbnail(file);
          if (cancelledIdsRef.current.has(id)) return;
          videoDurationSeconds = meta.durationSeconds;
          videoWidth = meta.width > 0 ? meta.width : undefined;
          videoHeight = meta.height > 0 ? meta.height : undefined;
          thumbnailFallbackDataUrl = meta.thumbnailDataUrl;

          patchImageById(id, {
            progress: 18,
            statusText: meta.thumbnailBlob ? "Đang tải ảnh bìa video…" : "Đang chuẩn bị tải video…",
            localPreviewUrl: meta.thumbnailDataUrl,
            durationSeconds: meta.durationSeconds,
            width: videoWidth ?? null,
            height: videoHeight ?? null,
          });

          if (meta.thumbnailBlob && meta.thumbnailBlob.size > 0) {
            const thumbTicket = await postJson(
              `${endpoint}/upload`,
              {
                fileName: `${file.name.replace(/\.[^.]+$/, "") || "video"}-cover.jpg`,
                mime: "image/jpeg",
                size: meta.thumbnailBlob.size,
                rightsConfirmed: true,
              },
              controller.signal,
            );
            if (cancelledIdsRef.current.has(id)) return;
            const thumbPut = await fetch(thumbTicket.signedUrl, {
              method: "PUT",
              headers: {
                "content-type": "image/jpeg",
                "x-upsert": "false",
              },
              body: meta.thumbnailBlob,
              signal: controller.signal,
            });
            if (!thumbPut.ok) {
              throw new Error("Không tải được ảnh bìa video lên kho riêng.");
            }
            if (cancelledIdsRef.current.has(id)) return;
            await postJson(
              `${endpoint}/complete`,
              {
                assetId: thumbTicket.assetId,
                mime: "image/jpeg",
                hasIdentifiablePeople: peopleAtStart,
                rightsConfirmed: true,
              },
              controller.signal,
            );
            if (cancelledIdsRef.current.has(id)) return;
            thumbnailAssetId = thumbTicket.assetId;
          }
        } else {
          patchImageById(id, {
            status: "uploading",
            progress: 15,
            statusText: "Đang tải lên…",
            errorText: null,
          });
          setImageStages((prev) =>
            prev.some((s) => s.status === "running")
              ? prev
              : updateImageStage(createInitialImageStages(), "img_upload", { status: "running" }),
          );
        }

        const ticket = await postJson(
          `${endpoint}/upload`,
          {
            fileName: file.name,
            mime: file.type as AllowedMediaMime,
            size: file.size,
            rightsConfirmed: true,
          },
          controller.signal,
        );
        if (cancelledIdsRef.current.has(id)) return;

        patchImageById(id, {
          progress: isVideo ? 40 : 35,
          statusText: isVideo ? "Đang tải video lên kho…" : "Đang lưu vào kho…",
        });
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
          throw new Error(
            isVideo
              ? "Không tải được video lên kho riêng. Vui lòng thử lại."
              : "Không tải được ảnh lên kho riêng. Vui lòng thử lại.",
          );
        }
        if (cancelledIdsRef.current.has(id)) return;

        patchImageById(id, {
          progress: isVideo ? 62 : 50,
          statusText: isVideo ? "Đang xác nhận video…" : "Đang xác nhận…",
        });
        await postJson(
          `${endpoint}/complete`,
          {
            assetId: ticket.assetId,
            mime: file.type,
            hasIdentifiablePeople: peopleAtStart,
            rightsConfirmed: true,
            ...(isVideo && videoDurationSeconds !== null ? { durationSeconds: videoDurationSeconds } : {}),
            ...(isVideo && thumbnailAssetId ? { thumbnailAssetId } : {}),
            ...(isVideo && videoWidth ? { width: videoWidth } : {}),
            ...(isVideo && videoHeight ? { height: videoHeight } : {}),
          },
          controller.signal,
        );
        if (cancelledIdsRef.current.has(id)) return;
        originalSaved = true;

        patchImageById(id, {
          status: "processing",
          progress: isVideo ? 72 : 60,
          statusText: isVideo ? "AI đang kiểm tra ảnh bìa…" : "Đang kiểm ảnh…",
          originalAssetId: ticket.assetId,
        });
        setImageStages((prev) =>
          updateImageStage(
            updateImageStage(prev, "img_upload", { status: "done" }),
            "img_check",
            { status: "running" },
          ),
        );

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
            if (evt.step === "check") {
              patchImageById(id, { progress: 74, statusText: "AI đang đọc ảnh…" });
            } else if (evt.step === "resize") {
              patchImageById(id, { progress: 88, statusText: "Đang cắt theo kênh…" });
            }
          } else if (evt.kind === "error") {
            throw new Error(evt.message);
          } else if (evt.kind === "success") {
            finalResult = evt.result;
          }
        };

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (cancelledIdsRef.current.has(id)) return;
          pending += decoder.decode(value, { stream: true });
          const lines = pending.split("\n");
          pending = lines.pop() ?? "";
          for (const line of lines) handleLine(line);
        }
        if (pending.trim()) handleLine(pending);
        if (cancelledIdsRef.current.has(id)) return;
        if (!finalResult) {
          throw new Error("Kết nối bị ngắt trước khi hoàn tất xử lý ảnh.");
        }
        const processed: ProcessImageResult = finalResult;

        patchImageById(id, { progress: 94, statusText: "Đang tải xem trước…" });
        const [igPreviewRes, fbPreviewRes, thumbPreviewRes] = await Promise.all([
          getAttachedImagePreviewAction(workspace, processed.assetId),
          processed.fbAssetId && processed.fbAssetId !== processed.assetId
            ? getAttachedImagePreviewAction(workspace, processed.fbAssetId)
            : Promise.resolve(null),
          isVideo && thumbnailAssetId
            ? getAttachedImagePreviewAction(workspace, thumbnailAssetId)
            : Promise.resolve(null),
        ]);
        if (cancelledIdsRef.current.has(id)) return;

        const previewUrl = igPreviewRes.ok ? igPreviewRes.signedUrl : null;
        const fbPreviewUrl = fbPreviewRes
          ? fbPreviewRes.ok
            ? fbPreviewRes.signedUrl
            : null
          : previewUrl;
        const thumbnailUrl = thumbPreviewRes?.ok
          ? thumbPreviewRes.signedUrl
          : thumbnailFallbackDataUrl;

        const readyState: AttachedImageState = {
          id,
          status: "ready",
          progress: 100,
          statusText: "",
          errorText: null,
          localPreviewUrl: null,
          mediaType: isVideo ? "video" : "image",
          mimeType: file.type,
          durationSeconds: isVideo ? videoDurationSeconds : null,
          thumbnailAssetId: isVideo ? thumbnailAssetId : null,
          thumbnailUrl: isVideo ? thumbnailUrl : null,
          reanalyzing: false,
          originalAssetId: ticket.assetId,
          editedAssetId: processed.assetId,
          fbAssetId: processed.fbAssetId ?? null,
          fileName: file.name,
          previewUrl,
          fbPreviewUrl,
          width: processed.width ?? videoWidth ?? null,
          height: processed.height ?? videoHeight ?? null,
          fbWidth: processed.fbWidth ?? videoWidth ?? null,
          fbHeight: processed.fbHeight ?? videoHeight ?? null,
          igAction: processed.igAction,
          padded: processed.padded,
          flags: processed.flags.map((f) => ({ ...f, detected_by: "image" })),
          description: processed.description ?? null,
          warning: processed.warning,
          hasIdentifiablePeople: peopleAtStart,
        };

        releaseObjectUrlForId(id);
        filesByIdRef.current.delete(id);
        commitImages((prev) => replaceImageInList(prev, id, readyState));

        // Nếu người dùng đã đổi tick "Ảnh có người nhận diện được" trong lúc ảnh này đang xử lý:
        // chạy lại ngay riêng bước AI đọc ảnh với thiết lập mới nhất.
        if (hasPeopleRef.current !== peopleAtStart) {
          const gen = reanalyzeGenRef.current;
          await reanalyzeSingleTarget(readyState, hasPeopleRef.current, gen);
        }
      } catch (err) {
        if (cancelledIdsRef.current.has(id)) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        const msg = err instanceof Error ? err.message : "Không tải được ảnh.";
        const displayMsg = originalSaved ? `${msg} Ảnh gốc vẫn còn trong kho.` : msg;
        patchImageById(id, {
          status: "error",
          progress: 0,
          statusText: "",
          errorText: displayMsg,
        });
        setImageStages((prev) => failRunningImageStages(prev, displayMsg));
      } finally {
        abortControllersRef.current.delete(id);
      }
    },
    [commitImages, patchImageById, reanalyzeSingleTarget, releaseObjectUrlForId, workspace],
  );

  const pumpQueueRef = useRef<() => void>(() => {});
  const pumpQueue = useCallback(() => {
    while (activeCountRef.current < MAX_UPLOAD_CONCURRENCY && queueRef.current.length > 0) {
      const nextTask = queueRef.current.shift()!;
      if (cancelledIdsRef.current.has(nextTask.id)) continue;
      activeCountRef.current += 1;
      ensureDrainPromise();

      void runSingleUploadTask(nextTask).finally(() => {
        activeCountRef.current = Math.max(0, activeCountRef.current - 1);
        pumpQueueRef.current();
        if (activeCountRef.current === 0 && queueRef.current.length === 0) {
          const hasAnyReady = imagesRef.current.some((img) => isAttachedImageReady(img));
          const hasAnyError = imagesRef.current.some((img) => img.status === "error");
          if (hasAnyReady && !hasAnyError) {
            setImageStages((prev) => prev.map((s) => ({ ...s, status: "done" })));
          }
        }
        maybeResolveDrain();
      });
    }
    maybeResolveDrain();
  }, [ensureDrainPromise, maybeResolveDrain, runSingleUploadTask]);

  useEffect(() => {
    pumpQueueRef.current = pumpQueue;
  }, [pumpQueue]);

  const addFiles = useCallback(
    (input: FileList | readonly File[]) => {
      const list = Array.from(input);
      if (list.length === 0) return;

      if (!workspace) {
        setErrorText("Không xác định được thương hiệu hiện tại.");
        return;
      }

      if (!rightsConfirmedRef.current) {
        setRightsWarning(
          "Bạn chưa xác nhận quyền sử dụng ảnh. Hãy tích lại ô xác nhận để đính ảnh vào bài.",
        );
        setErrorText(null);
        return;
      }

      const currentMode: AttachedMediaMode = hasAttachedVideo(imagesRef.current)
        ? "video"
        : imagesRef.current.length > 0
          ? "image"
          : "empty";
      const plan = planBatchAddFiles(
        list,
        imagesRef.current.length,
        MAX_SOCIAL_IMAGES_HARD,
        currentMode,
      );
      setErrorText(plan.errorMessage);
      setRightsWarning(null);
      if (plan.accepted.length === 0) return;

      const placeholders: AttachedImageState[] = [];
      const tasks: UploadQueueTask[] = [];

      for (const file of plan.accepted) {
        const id = createAttachedImageId();
        const isVideo = isAllowedVideoMime(file.type);
        cancelledIdsRef.current.delete(id);
        filesByIdRef.current.set(id, file);
        const localUrl = isVideo ? null : createObjectUrlSafe(file);
        if (localUrl) objectUrlsRef.current.set(id, localUrl);

        placeholders.push({
          id,
          status: "uploading",
          progress: 5,
          statusText: isVideo ? "Đang chờ kiểm tra video…" : "Đang chờ tải…",
          errorText: null,
          localPreviewUrl: localUrl,
          mediaType: isVideo ? "video" : "image",
          mimeType: file.type,
          durationSeconds: null,
          thumbnailAssetId: null,
          thumbnailUrl: null,
          reanalyzing: false,
          originalAssetId: "",
          editedAssetId: "",
          fbAssetId: null,
          fileName: file.name,
          previewUrl: null,
          fbPreviewUrl: null,
          padded: false,
          flags: [],
          description: null,
          warning: null,
          hasIdentifiablePeople: hasPeopleRef.current,
        });
        tasks.push({ id, file });
      }

      commitImages((prev) => [...prev, ...placeholders]);
      queueRef.current.push(...tasks);
      ensureDrainPromise();
      pumpQueue();
    },
    [commitImages, ensureDrainPromise, pumpQueue, workspace],
  );

  const replaceFile = useCallback(
    (id: string, file: File) => {
      const validationError = validateSelectedImageFile(file, true);
      if (validationError) {
        setErrorText(validationError);
        return;
      }
      if (!workspace) {
        setErrorText("Không xác định được thương hiệu hiện tại.");
        return;
      }
      if (!rightsConfirmedRef.current) {
        setRightsWarning(
          "Bạn chưa xác nhận quyền sử dụng ảnh. Hãy tích lại ô xác nhận để đính ảnh vào bài.",
        );
        return;
      }
      if (!imagesRef.current.some((item) => item.id === id)) return;
      const replacingIsVideo = isAllowedVideoMime(file.type);
      if (replacingIsVideo && imagesRef.current.length > 1) {
        setErrorText(
          "Không thể trộn ảnh và video trong cùng một bài. Hãy gỡ hết ảnh nếu muốn chọn video.",
        );
        return;
      }

      // Hủy tác vụ cũ của đúng ô ảnh/video này (nếu có) nhưng giữ nguyên vị trí.
      queueRef.current = queueRef.current.filter((t) => t.id !== id);
      const prevCtrl = abortControllersRef.current.get(id);
      if (prevCtrl) {
        prevCtrl.abort();
        abortControllersRef.current.delete(id);
      }
      releaseObjectUrlForId(id);

      const nextId = createAttachedImageId();
      cancelledIdsRef.current.add(id);
      cancelledIdsRef.current.delete(nextId);
      filesByIdRef.current.delete(id);
      filesByIdRef.current.set(nextId, file);

      const localUrl = replacingIsVideo ? null : createObjectUrlSafe(file);
      if (localUrl) objectUrlsRef.current.set(nextId, localUrl);

      const placeholder: AttachedImageState = {
        id: nextId,
        status: "uploading",
        progress: 5,
        statusText: replacingIsVideo ? "Đang chờ kiểm tra video…" : "Đang chờ tải…",
        errorText: null,
        localPreviewUrl: localUrl,
        mediaType: replacingIsVideo ? "video" : "image",
        mimeType: file.type,
        durationSeconds: null,
        thumbnailAssetId: null,
        thumbnailUrl: null,
        reanalyzing: false,
        originalAssetId: "",
        editedAssetId: "",
        fbAssetId: null,
        fileName: file.name,
        previewUrl: null,
        fbPreviewUrl: null,
        padded: false,
        flags: [],
        description: null,
        warning: null,
        hasIdentifiablePeople: hasPeopleRef.current,
      };

      setErrorText(null);
      setRightsWarning(null);
      commitImages((prev) => replaceImageInList(prev, id, placeholder));
      queueRef.current.push({ id: nextId, file });
      ensureDrainPromise();
      pumpQueue();
    },
    [commitImages, ensureDrainPromise, pumpQueue, releaseObjectUrlForId, workspace],
  );

  const retryImage = useCallback(
    (id: string) => {
      const file = filesByIdRef.current.get(id);
      if (!file) {
        setErrorText("Không còn tệp gốc để thử lại. Hãy chọn lại ảnh từ máy.");
        return;
      }
      if (!rightsConfirmedRef.current) {
        setRightsWarning(
          "Bạn chưa xác nhận quyền sử dụng ảnh. Hãy tích lại ô xác nhận để đính ảnh vào bài.",
        );
        return;
      }
      cancelledIdsRef.current.delete(id);
      setErrorText(null);
      patchImageById(id, {
        status: "uploading",
        progress: 5,
        statusText: "Đang chờ tải…",
        errorText: null,
      });
      queueRef.current.push({ id, file });
      ensureDrainPromise();
      pumpQueue();
    },
    [ensureDrainPromise, patchImageById, pumpQueue],
  );

  const removeImage = useCallback(
    (id: string) => {
      cancelledIdsRef.current.add(id);
      queueRef.current = queueRef.current.filter((t) => t.id !== id);
      const ctrl = abortControllersRef.current.get(id);
      if (ctrl) {
        ctrl.abort();
        abortControllersRef.current.delete(id);
      }
      filesByIdRef.current.delete(id);
      releaseObjectUrlForId(id);
      setErrorText(null);
      commitImages((prev) => {
        const next = removeImageFromList(prev, id);
        if (next.length === 0) {
          setImageStages(createInitialImageStages());
        }
        return next;
      });
      maybeResolveDrain();
    },
    [commitImages, maybeResolveDrain, releaseObjectUrlForId],
  );

  const clearAllImages = useCallback(() => {
    reanalyzeGenRef.current += 1;
    reanalyzingActiveRef.current = false;
    setReanalyzingCount(0);
    for (const item of imagesRef.current) {
      cancelledIdsRef.current.add(item.id);
    }
    queueRef.current = [];
    for (const ctrl of abortControllersRef.current.values()) ctrl.abort();
    abortControllersRef.current.clear();
    filesByIdRef.current.clear();
    for (const url of objectUrlsRef.current.values()) revokeObjectUrlSafe(url);
    objectUrlsRef.current.clear();
    setErrorText(null);
    setRightsWarning(null);
    setImageStages(createInitialImageStages());
    commitImages(() => []);
    maybeResolveDrain();
  }, [commitImages, maybeResolveDrain]);

  const reorderImages = useCallback(
    (from: number, to: number) => {
      commitImages((prev) => moveImage(prev, from, to));
    },
    [commitImages],
  );

  const setRightsConfirmed = useCallback(
    (checked: boolean) => {
      rightsConfirmedRef.current = checked;
      setRightsConfirmedState(checked);
      setErrorText(null);

      if (!checked) {
        const hadImages = imagesRef.current.length > 0;
        clearAllImages();
        setRightsWarning(
          hadImages
            ? "Đã gỡ tất cả ảnh khỏi bài vì chưa xác nhận quyền sử dụng ảnh cho thương hiệu."
            : "Bạn cần xác nhận quyền sử dụng ảnh cho thương hiệu để đính ảnh vào bài.",
        );
        return;
      }

      setRightsWarning(null);
    },
    [clearAllImages],
  );

  const setHasIdentifiablePeople = useCallback(
    (checked: boolean) => {
      hasPeopleRef.current = checked;
      setHasIdentifiablePeopleState(checked);

      const readyTargets = imagesRef.current.filter(
        (img) => isAttachedImageReady(img) && Boolean(img.originalAssetId),
      );
      if (readyTargets.length === 0) return;

      const gen = ++reanalyzeGenRef.current;
      reanalyzingActiveRef.current = true;
      setReanalyzingCount(readyTargets.length);
      setErrorText(null);
      ensureDrainPromise();
      setImageStages((prev) => {
        const base = prev.some((s) => s.status !== "pending")
          ? prev
          : createInitialImageStages().map((s) => ({ ...s, status: "done" as const }));
        return updateImageStage(base, "img_ai", {
          status: "running",
          summary: "AI đang đọc lại ảnh theo thiết lập mới…",
        });
      });

      void runWithConcurrency(readyTargets, MAX_REANALYZE_CONCURRENCY, async (target) => {
        await reanalyzeSingleTarget(target, checked, gen);
        if (gen === reanalyzeGenRef.current) {
          setReanalyzingCount((c) => Math.max(0, c - 1));
        }
      }).finally(() => {
        if (gen === reanalyzeGenRef.current) {
          reanalyzingActiveRef.current = false;
          setReanalyzingCount(0);
          setImageStages((prev) =>
            updateImageStage(prev, "img_ai", { status: "done", summary: "" }),
          );
          maybeResolveDrain();
        }
      });
    },
    [ensureDrainPromise, maybeResolveDrain, reanalyzeSingleTarget],
  );

  const getActivePromise = useCallback(() => drainPromiseRef.current, []);

  const inFlightCount = useMemo(
    () =>
      images.filter(
        (img) => img.status === "uploading" || img.status === "processing" || img.reanalyzing,
      ).length,
    [images],
  );

  const busy = inFlightCount > 0 || reanalyzingCount > 0;
  const attached = useMemo(
    () => images.find((img) => isAttachedImageReady(img)) ?? null,
    [images],
  );

  const statusText = useMemo(() => {
    if (reanalyzingCount > 0) {
      return reanalyzingCount === 1
        ? "AI đang đọc lại ảnh…"
        : `AI đang đọc lại ${reanalyzingCount} ảnh…`;
    }
    if (inFlightCount > 0) {
      const firstActive = images.find(
        (img) => img.status === "uploading" || img.status === "processing",
      );
      if (inFlightCount === 1 && firstActive?.statusText) return firstActive.statusText;
      return `Đang tải & xử lý ${inFlightCount} ảnh…`;
    }
    return "";
  }, [images, inFlightCount, reanalyzingCount]);

  const hasImageActivity =
    busy ||
    images.length > 0 ||
    Boolean(errorText) ||
    imageStages.some((s) => s.status !== "pending");

  return {
    images,
    attached,
    busy,
    inFlightCount,
    statusText,
    errorText,
    rightsWarning,
    rightsConfirmed,
    hasIdentifiablePeople,
    imageStages,
    hasImageActivity,
    addFiles,
    replaceFile,
    retryImage,
    removeImage,
    clearAllImages,
    reorderImages,
    setRightsConfirmed,
    setHasIdentifiablePeople,
    getActivePromise,
  };
}
