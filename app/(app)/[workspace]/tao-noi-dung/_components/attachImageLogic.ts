// Logic thuần cho luồng đính kèm 1 ảnh ở màn Tạo bài mới (MT-P3).
// Không đụng thư mục của Ngân; chỉ đọc/chuẩn hóa dữ liệu giữa UI, route kho-media và pipeline 9 bước.
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import { draftRefOf } from "./draftEditLogic";

export const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"] as const);
export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

export const MISSING_SOCIAL_IMAGE_ERROR =
  "Bài Facebook/Instagram cần 1 ảnh. Bấm Thêm ảnh ở cột trái.";

export type ImageProcessStep = "check" | "resize" | "crop";
export type InstagramCropAction = "keep" | "crop_4x5" | "crop_191";

export type ImageStageId = "img_upload" | "img_check" | "img_ai" | "img_resize" | "img_crop";
export type ImageStageStatus = "pending" | "running" | "done" | "error";

export interface ImagePipelineStage {
  id: ImageStageId;
  order: number;
  label: string;
  description: string;
  status: ImageStageStatus;
  summary: string;
}

export const IMAGE_STAGE_DEFS: readonly {
  id: ImageStageId;
  order: number;
  label: string;
  description: string;
}[] = [
  {
    id: "img_upload",
    order: 1,
    label: "Lưu ảnh vào kho riêng",
    description: "Tải ảnh gốc lên kho riêng tư của thương hiệu và xác nhận định dạng.",
  },
  {
    id: "img_check",
    order: 2,
    label: "Kiểm ảnh",
    description: "Kiểm tra ảnh gốc đọc được, kích thước và dung lượng đạt quy cách.",
  },
  {
    id: "img_ai",
    order: 3,
    label: "AI đọc ảnh",
    description: "Nhận diện phần quan trọng trong ảnh và kiểm tra các lưu ý trước khi đăng.",
  },
  {
    id: "img_resize",
    order: 4,
    label: "Giảm dung lượng",
    description: "Tối ưu dung lượng và chất lượng ảnh để hiển thị rõ khi đăng.",
  },
  {
    id: "img_crop",
    order: 5,
    label: "Tạo bản theo kênh",
    description: "Tạo bản riêng cho Facebook (giữ tỷ lệ gốc) và Instagram (cắt khi ngoài 4:5 đến 1.91:1).",
  },
];

export function createInitialImageStages(): ImagePipelineStage[] {
  return IMAGE_STAGE_DEFS.map((def) => ({
    ...def,
    status: "pending",
    summary: "",
  }));
}

export function updateImageStage(
  stages: readonly ImagePipelineStage[],
  id: ImageStageId,
  patch: Partial<Pick<ImagePipelineStage, "status" | "summary">>,
): ImagePipelineStage[] {
  return stages.map((stage) => (stage.id === id ? { ...stage, ...patch } : stage));
}

export function applyProcessStepToImageStages(
  stages: readonly ImagePipelineStage[],
  step: ImageProcessStep,
): ImagePipelineStage[] {
  if (step === "check") {
    return stages.map((s) => {
      if (s.id === "img_upload" || s.id === "img_check") return { ...s, status: "done" };
      if (s.id === "img_ai") return { ...s, status: "running" };
      return s;
    });
  }
  if (step === "resize") {
    return stages.map((s) => {
      if (s.id === "img_upload" || s.id === "img_check" || s.id === "img_ai" || s.id === "img_resize") {
        return { ...s, status: "done" };
      }
      if (s.id === "img_crop") return { ...s, status: "running" };
      return s;
    });
  }
  // step === "crop"
  return stages.map((s) => ({ ...s, status: "done" }));
}

export function failRunningImageStages(
  stages: readonly ImagePipelineStage[],
  message: string,
): ImagePipelineStage[] {
  const hasRunning = stages.some((s) => s.status === "running");
  if (!hasRunning) {
    return updateImageStage(stages, "img_upload", { status: "error", summary: message });
  }
  return stages.map((s) =>
    s.status === "running" ? { ...s, status: "error", summary: message } : s,
  );
}

export interface ProcessImageResult {
  assetId: string;
  fbAssetId?: string;
  igAction?: InstagramCropAction;
  padded: boolean;
  flags: CheckFlag[];
  description?: string | null;
  warning: string | null;
  model?: string | null;
  usedFallback?: boolean;
  calls?: number;
}

export interface AttachedImageState {
  originalAssetId: string;
  editedAssetId: string;
  fbAssetId?: string | null;
  fileName: string;
  previewUrl: string | null;
  fbPreviewUrl?: string | null;
  igAction?: InstagramCropAction;
  padded: boolean;
  flags: CheckFlag[];
  description: string | null;
  warning: string | null;
  hasIdentifiablePeople: boolean;
}

export type ProcessNdjsonEvent =
  | { kind: "step"; step: ImageProcessStep }
  | { kind: "success"; result: ProcessImageResult }
  | { kind: "error"; message: string }
  | { kind: "ignore" };

export function isAllowedImageMime(mime: string): mime is AllowedImageMime {
  return ALLOWED_IMAGE_MIMES.has(mime as AllowedImageMime);
}

/** Kiểm tra file ảnh và xác nhận quyền trước khi tải lên. Trả null nếu hợp lệ. */
export function validateSelectedImageFile(
  file: { type: string; size: number } | null,
  rightsConfirmed: boolean,
): string | null {
  if (!file) return "Hãy chọn 1 ảnh JPEG, PNG hoặc WebP từ máy.";
  if (file.type.startsWith("video/")) {
    return "Chưa hỗ trợ video. Hãy chọn ảnh JPEG, PNG hoặc WebP.";
  }
  if (!isAllowedImageMime(file.type)) {
    return "Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP (không nhận định dạng khác).";
  }
  if (!Number.isFinite(file.size) || file.size < 1 || file.size > MAX_IMAGE_BYTES) {
    return "Ảnh cần có dung lượng không quá 20 MB.";
  }
  if (!rightsConfirmed) {
    return "Hãy tích xác nhận bạn có quyền sử dụng ảnh này cho thương hiệu.";
  }
  return null;
}

/** Chỉ Facebook và Instagram gắn ảnh (tách bản FB/IG); Email/Tin nhắn không gắn ảnh. */
export function isSocialImageChannel(channel: string): boolean {
  return channel === "facebook" || channel === "instagram";
}

export function assetIdsForChannel(
  channel: string,
  editedAssetId: string | null | undefined,
  fbAssetId?: string | null,
): string[] {
  if (!isSocialImageChannel(channel)) return [];
  if (channel === "facebook") {
    const id = fbAssetId?.trim() || editedAssetId?.trim();
    return id ? [id] : [];
  }
  const id = editedAssetId?.trim();
  return id ? [id] : [];
}

/** Chọn URL xem trước theo kênh; ảnh cũ chưa có bản FB riêng sẽ dùng chung previewUrl. */
export function previewUrlForChannel(
  channel: string,
  attached: Pick<AttachedImageState, "previewUrl" | "fbPreviewUrl"> | null | undefined,
): string | null {
  if (!attached || !isSocialImageChannel(channel)) return null;
  if (channel === "facebook") return attached.fbPreviewUrl ?? attached.previewUrl ?? null;
  return attached.previewUrl ?? null;
}

/** Kiểm tra bài có kênh FB/IG nhưng chưa đính kèm ảnh 4:5. */
export function hasSocialChannelMissingImage(
  drafts: readonly Pick<VariantDraft, "channel">[] | null | undefined,
  editedAssetId: string | null | undefined,
): boolean {
  if (!drafts || drafts.length === 0) return false;
  const hasSocial = drafts.some((d) => isSocialImageChannel(d.channel));
  if (!hasSocial) return false;
  return !editedAssetId || !editedAssetId.trim();
}

export function isImageFlag(flag: Pick<CheckFlag, "rule_id"> & Partial<Pick<CheckFlag, "detected_by">>): boolean {
  return flag.detected_by === "image" || flag.rule_id.startsWith("IMG-");
}

/** Mã cờ khi ảnh chưa được AI kiểm (giấy 2.16 mục 5, D51: không tự cho qua). */
export const IMAGE_UNCHECKED_RULE_ID = "IMG-UNCHECKED";

/** Cờ "Cần người duyệt: chưa kiểm được nội dung ảnh". */
export function imageUncheckedFlag(): CheckFlag {
  return {
    rule_id: IMAGE_UNCHECKED_RULE_ID,
    category: "image",
    severity: "review",
    evidence: "Ảnh đính kèm",
    explanation: "Chưa kiểm được nội dung ảnh. Người duyệt cần tự xem kỹ ảnh trước khi đăng.",
    suggestion: "Xem kỹ ảnh (người trong ảnh, chữ, logo, nội dung nhạy cảm) hoặc đổi ảnh khác.",
    overridable: true,
    detected_by: "image",
  };
}

/**
 * Cờ ảnh đưa vào bước 4. Ảnh không qua được bước AI kiểm (có `warning` từ xử lý ảnh, không có cờ AI)
 * thì thêm cờ "chưa kiểm được" thay vì để trống như ảnh đạt (giấy 2.16 mục 5, D51).
 * Tạm lấy từ kết quả xử lý ảnh ở trình duyệt; khi có cột `assets.image_flags` (Q-AG-31) sẽ đọc ở server.
 */
export function reviewFlagsForAttachedImage(
  attached: Pick<AttachedImageState, "flags" | "warning"> | null | undefined,
): CheckFlag[] {
  if (!attached) return [];
  const flags = attached.flags.filter((f) => f.rule_id !== IMAGE_UNCHECKED_RULE_ID);
  if (attached.warning?.trim() && flags.length === 0) return [imageUncheckedFlag()];
  return flags;
}

/** Dựng map imageFlags theo ref cho bước 4: chỉ gắn cho variant Facebook và Instagram. */
export function buildImageFlagsByRef(
  drafts: readonly Pick<VariantDraft, "channel" | "segment_id">[],
  imageFlags: readonly CheckFlag[],
): Record<string, CheckFlag[]> {
  if (imageFlags.length === 0) return {};
  const map: Record<string, CheckFlag[]> = {};
  for (const d of drafts) {
    if (!isSocialImageChannel(d.channel)) continue;
    const ref = draftRefOf(d);
    map[ref] = imageFlags.map((f) => ({ ...f, detected_by: "image" }));
  }
  return map;
}

/**
 * Cập nhật cờ ảnh vào danh sách DraftReview hiện có khi người dùng thêm/đổi/gỡ ảnh sau bước 4
 * mà không gọi lại Gemini cho phần chữ.
 */
export function mergeImageFlagsIntoReviews(
  reviews: readonly DraftReview[] | null,
  drafts: readonly Pick<VariantDraft, "channel" | "segment_id">[] | null,
  nextImageFlags: readonly CheckFlag[],
): DraftReview[] | null {
  if (!reviews || !drafts) return reviews ? [...reviews] : null;
  const socialRefs = new Set(
    drafts.filter((d) => isSocialImageChannel(d.channel)).map((d) => draftRefOf(d)),
  );
  const normalizedFlags: CheckFlag[] = nextImageFlags.map((f) => ({
    ...f,
    detected_by: "image",
  }));

  return reviews.map((review) => {
    if (!socialRefs.has(review.ref)) return review;
    const textFlags = review.flags.filter((f) => !isImageFlag(f));
    const combined = [...textFlags, ...normalizedFlags];
    return {
      ref: review.ref,
      flags: combined,
      blocking: combined.some((f) => f.severity === "block" || f.overridable === false),
      needs_review: combined.some((f) => f.severity === "review"),
    };
  });
}

/** Lấy mô tả ảnh sạch gửi xuống pipeline viết bài; trả null nếu chưa có ảnh hoặc chưa đọc được mô tả. */
export function imageDescriptionForWriting(
  attached: Pick<AttachedImageState, "description"> | null | undefined,
): string | null {
  const text = attached?.description?.trim();
  return text ? text : null;
}

/** Giải mã 1 dòng NDJSON từ POST /[workspace]/kho-media/process. */
export function parseProcessNdjsonLine(line: string): ProcessNdjsonEvent {
  const trimmed = line.trim();
  if (!trimmed) return { kind: "ignore" };
  let raw: unknown;
  try {
    raw = JSON.parse(trimmed);
  } catch {
    return { kind: "ignore" };
  }
  if (!raw || typeof raw !== "object") return { kind: "ignore" };
  const event = raw as {
    step?: string;
    status?: string;
    message?: string;
    result?: ProcessImageResult;
  };
  if (
    event.status === "done" &&
    (event.step === "check" || event.step === "resize" || event.step === "crop")
  ) {
    return { kind: "step", step: event.step };
  }
  if (event.status === "error") {
    return { kind: "error", message: event.message || "Không xử lý được ảnh. Vui lòng thử lại." };
  }
  if (event.status === "success" && event.result && typeof event.result.assetId === "string") {
    const rawAction = event.result.igAction;
    const igAction: InstagramCropAction | undefined =
      rawAction === "keep" || rawAction === "crop_4x5" || rawAction === "crop_191"
        ? rawAction
        : undefined;
    return {
      kind: "success",
      result: {
        assetId: event.result.assetId,
        ...(typeof event.result.fbAssetId === "string" && event.result.fbAssetId.trim()
          ? { fbAssetId: event.result.fbAssetId }
          : {}),
        ...(igAction ? { igAction } : {}),
        padded: Boolean(event.result.padded),
        flags: Array.isArray(event.result.flags) ? event.result.flags : [],
        description:
          typeof event.result.description === "string" && event.result.description.trim()
            ? event.result.description.trim()
            : null,
        warning: typeof event.result.warning === "string" ? event.result.warning : null,
        model: event.result.model ?? null,
        usedFallback: Boolean(event.result.usedFallback),
        calls: typeof event.result.calls === "number" ? event.result.calls : undefined,
      },
    };
  }
  return { kind: "ignore" };
}

export function formatProcessPaddedNotice(
  padded: boolean,
  igAction?: InstagramCropAction,
): string | null {
  if (!padded) return null;
  if (igAction === "crop_191") {
    return "Ảnh gốc quá ngang so với khung 1.91:1 của Instagram nên hệ thống đã thêm viền trắng để giữ trọn phần quan trọng.";
  }
  return "Ảnh gốc không vừa khung 4:5 của Instagram nên hệ thống đã thêm viền trắng để giữ trọn phần quan trọng.";
}

export function formatProcessWarningNotice(warning: string | null | undefined): string | null {
  const text = warning?.trim();
  return text ? text : null;
}
