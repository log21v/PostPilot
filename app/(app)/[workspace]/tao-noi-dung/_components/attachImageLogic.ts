// Logic thuần cho luồng đính kèm 1 ảnh ở màn Tạo bài mới (MT-P3).
// Không đụng thư mục của Ngân; chỉ đọc/chuẩn hóa dữ liệu giữa UI, route kho-media và pipeline 9 bước.
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import { draftRefOf } from "./draftEditLogic";

export const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"] as const);
export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

export const ALLOWED_VIDEO_MIMES = new Set(["video/mp4", "video/quicktime"] as const);
export type AllowedVideoMime = "video/mp4" | "video/quicktime";

export type AllowedMediaMime = AllowedImageMime | AllowedVideoMime;

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 45 * 1024 * 1024;
export const MIN_VIDEO_DURATION_SECONDS = 3;
export const MAX_VIDEO_DURATION_SECONDS = 90;

export const MISSING_SOCIAL_IMAGE_ERROR =
  "Bài Facebook/Instagram cần 1 ảnh hoặc 1 video. Bấm Thêm ảnh/video ở cột trái.";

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
  width?: number;
  height?: number;
  fbWidth?: number;
  fbHeight?: number;
  igAction?: InstagramCropAction;
  padded: boolean;
  flags: CheckFlag[];
  description?: string | null;
  warning: string | null;
  model?: string | null;
  usedFallback?: boolean;
  calls?: number;
}

export type AttachedImageStatus = "uploading" | "processing" | "ready" | "error";

export const MAX_COMBINED_IMAGE_DESCRIPTION_LENGTH = 600;

let fallbackImageIdCounter = 0;

/** Tạo ID ổn định phía client cho mỗi ảnh đính kèm (dùng làm React key và nhận diện khi đổi/gỡ/sắp xếp). */
export function createAttachedImageId(): string {
  if (typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  fallbackImageIdCounter += 1;
  return `img_${Date.now().toString(36)}_${fallbackImageIdCounter.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface AttachedImageState {
  /** ID ổn định phía client (React key, đổi/gỡ/sắp xếp ảnh). */
  id: string;
  /** Trạng thái xử lý của ảnh này; bỏ trống được coi là "ready" (tương thích ngược). */
  status?: AttachedImageStatus;
  /** Tiến độ 0–100 cho ô ảnh khi đang tải/xử lý. */
  progress?: number;
  /** Chú thích tiến độ ngắn cho từng ảnh. */
  statusText?: string;
  /** Thông báo lỗi riêng của ảnh này khi status === "error". */
  errorText?: string | null;
  /** URL tạm (ObjectURL hoặc ảnh bìa trích từ video) để hiện ngay trong lúc đang tải lên. */
  localPreviewUrl?: string | null;
  /** Loại tệp đính kèm: ảnh (mặc định) hoặc video. */
  mediaType?: "image" | "video";
  /** MIME thật của tệp (ví dụ video/mp4, video/quicktime). */
  mimeType?: string;
  /** Thời lượng video (giây), chỉ có với video. */
  durationSeconds?: number | null;
  /** ID ảnh bìa đã lưu trong bảng assets cho video. */
  thumbnailAssetId?: string | null;
  /** Signed URL (hoặc data URL) ảnh bìa của video. */
  thumbnailUrl?: string | null;
  /** Đang chạy lại riêng bước AI đọc ảnh sau khi đổi ô "Ảnh có người nhận diện được". */
  reanalyzing?: boolean;
  originalAssetId: string;
  editedAssetId: string;
  fbAssetId?: string | null;
  fileName: string;
  previewUrl: string | null;
  fbPreviewUrl?: string | null;
  /** Kích thước (px) bản đã xử lý cho Instagram (dùng kiểm tra khác tỷ lệ giữa các ảnh). */
  width?: number | null;
  height?: number | null;
  /** Kích thước (px) bản Facebook giữ tỷ lệ gốc. */
  fbWidth?: number | null;
  fbHeight?: number | null;
  igAction?: InstagramCropAction;
  padded: boolean;
  flags: CheckFlag[];
  description: string | null;
  warning: string | null;
  hasIdentifiablePeople: boolean;
}

/** Kiểm tra ảnh đã xử lý xong và có assetId sẵn sàng đăng chưa. */
export function isAttachedImageReady(
  img: Pick<AttachedImageState, "status" | "editedAssetId"> | null | undefined,
): boolean {
  if (!img) return false;
  if (img.status && img.status !== "ready") return false;
  return Boolean(img.editedAssetId?.trim());
}

export type ProcessNdjsonEvent =
  | { kind: "step"; step: ImageProcessStep }
  | { kind: "success"; result: ProcessImageResult }
  | { kind: "error"; message: string }
  | { kind: "ignore" };

export function isAllowedImageMime(mime: string): mime is AllowedImageMime {
  return ALLOWED_IMAGE_MIMES.has(mime as AllowedImageMime);
}

export function isAllowedVideoMime(mime: string): mime is AllowedVideoMime {
  return ALLOWED_VIDEO_MIMES.has(mime as AllowedVideoMime);
}

export function isAllowedMediaMime(mime: string): mime is AllowedMediaMime {
  return isAllowedImageMime(mime) || isAllowedVideoMime(mime);
}

export function isAttachedVideo(
  item: Pick<AttachedImageState, "mediaType" | "mimeType"> | null | undefined,
): boolean {
  if (!item) return false;
  if (item.mediaType === "video") return true;
  return typeof item.mimeType === "string" && item.mimeType.startsWith("video/");
}

export function hasAttachedVideo(
  items: readonly Pick<AttachedImageState, "mediaType" | "mimeType">[],
): boolean {
  return items.some((item) => isAttachedVideo(item));
}

export function validateVideoDurationSeconds(durationSeconds: number): string | null {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return "Không đọc được thời lượng video. Hãy chọn tệp MP4 hoặc MOV hợp lệ.";
  }
  if (durationSeconds < MIN_VIDEO_DURATION_SECONDS) {
    return `Video quá ngắn (tối thiểu ${MIN_VIDEO_DURATION_SECONDS} giây). Hãy chọn video dài từ ${MIN_VIDEO_DURATION_SECONDS} đến ${MAX_VIDEO_DURATION_SECONDS} giây.`;
  }
  if (durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
    return `Video dài quá ${MAX_VIDEO_DURATION_SECONDS} giây. Hãy cắt ngắn còn tối đa ${MAX_VIDEO_DURATION_SECONDS} giây để đăng Facebook và Instagram Reels.`;
  }
  return null;
}

/** Kiểm tra file ảnh/video và xác nhận quyền trước khi tải lên. Trả null nếu hợp lệ. */
export function validateSelectedImageFile(
  file: { type: string; size: number } | null,
  rightsConfirmed: boolean,
): string | null {
  if (!file) return "Hãy chọn ảnh (JPEG, PNG, WebP) hoặc video (MP4, MOV) từ máy.";
  if (isAllowedVideoMime(file.type)) {
    if (!Number.isFinite(file.size) || file.size < 1 || file.size > MAX_VIDEO_BYTES) {
      return "Video cần có dung lượng không quá 45 MB.";
    }
    if (!rightsConfirmed) {
      return "Hãy tích xác nhận bạn có quyền sử dụng ảnh/video này cho thương hiệu.";
    }
    return null;
  }
  if (file.type.startsWith("video/")) {
    return "Chỉ hỗ trợ video định dạng MP4 hoặc MOV.";
  }
  if (!isAllowedImageMime(file.type)) {
    return "Chỉ hỗ trợ ảnh (JPEG, PNG, WebP) hoặc video (MP4, MOV).";
  }
  if (!Number.isFinite(file.size) || file.size < 1 || file.size > MAX_IMAGE_BYTES) {
    return "Ảnh cần có dung lượng không quá 20 MB.";
  }
  if (!rightsConfirmed) {
    return "Hãy tích xác nhận bạn có quyền sử dụng ảnh/video này cho thương hiệu.";
  }
  return null;
}

/** Chỉ Facebook, Instagram và TikTok gắn ảnh/video; Email/Tin nhắn không gắn media. */
export function isSocialImageChannel(channel: string): boolean {
  return channel === "facebook" || channel === "instagram" || channel === "tiktok";
}

export function assetIdsForChannel(
  channel: string,
  images: readonly Pick<AttachedImageState, "status" | "editedAssetId" | "fbAssetId">[],
): string[];
export function assetIdsForChannel(
  channel: string,
  editedAssetId: string | null | undefined,
  fbAssetId?: string | null,
): string[];
export function assetIdsForChannel(
  channel: string,
  imagesOrEditedAssetId:
    | readonly Pick<AttachedImageState, "status" | "editedAssetId" | "fbAssetId">[]
    | string
    | null
    | undefined,
  fbAssetId?: string | null,
): string[] {
  if (!isSocialImageChannel(channel)) return [];
  if (Array.isArray(imagesOrEditedAssetId)) {
    const out: string[] = [];
    for (const img of imagesOrEditedAssetId) {
      if (!isAttachedImageReady(img)) continue;
      const id =
        channel === "facebook"
          ? img.fbAssetId?.trim() || img.editedAssetId?.trim()
          : img.editedAssetId?.trim();
      if (id) out.push(id);
    }
    return out;
  }
  const editedAssetId = imagesOrEditedAssetId as string | null | undefined;
  if (channel === "facebook") {
    const id = fbAssetId?.trim() || editedAssetId?.trim();
    return id ? [id] : [];
  }
  const id = editedAssetId?.trim();
  return id ? [id] : [];
}

/** Chọn URL xem trước theo kênh cho 1 ảnh; ảnh cũ chưa có bản FB riêng sẽ dùng chung previewUrl. */
export function previewUrlForChannel(
  channel: string,
  attached: Pick<AttachedImageState, "previewUrl" | "fbPreviewUrl"> | null | undefined,
): string | null {
  if (!attached || !isSocialImageChannel(channel)) return null;
  if (channel === "facebook") return attached.fbPreviewUrl ?? attached.previewUrl ?? null;
  return attached.previewUrl ?? null;
}

export interface ChannelVideoPreview {
  videoUrl: string;
  posterUrl: string | null;
  durationSeconds: number | null;
}

/** Trả thông tin video xem trước cho kênh FB/IG nếu bài đang đính kèm 1 video sẵn sàng. */
export function videoPreviewForChannel(
  channel: string,
  images:
    | readonly Pick<
        AttachedImageState,
        "status" | "mediaType" | "mimeType" | "previewUrl" | "fbPreviewUrl" | "thumbnailUrl" | "localPreviewUrl" | "durationSeconds"
      >[]
    | null
    | undefined,
): ChannelVideoPreview | null {
  if (!images || images.length === 0 || !isSocialImageChannel(channel)) return null;
  const video = images.find((item) => isAttachedVideo(item) && (!item.status || item.status === "ready"));
  if (!video) return null;
  const videoUrl = channel === "facebook" ? (video.fbPreviewUrl ?? video.previewUrl) : video.previewUrl;
  if (!videoUrl || !videoUrl.trim()) return null;
  return {
    videoUrl,
    posterUrl: video.thumbnailUrl ?? video.localPreviewUrl ?? null,
    durationSeconds: video.durationSeconds ?? null,
  };
}

/** Trả danh sách URL xem trước theo thứ tự cho kênh FB/IG (chỉ ảnh sẵn sàng, bỏ video và ảnh đang tải/lỗi). */
export function previewUrlsForChannel(
  channel: string,
  images:
    | readonly Pick<AttachedImageState, "status" | "mediaType" | "mimeType" | "previewUrl" | "fbPreviewUrl">[]
    | null
    | undefined,
): string[] {
  if (!images || images.length === 0 || !isSocialImageChannel(channel)) return [];
  const out: string[] = [];
  for (const img of images) {
    if (img.status && img.status !== "ready") continue;
    if (isAttachedVideo(img)) continue;
    const url = channel === "facebook" ? (img.fbPreviewUrl ?? img.previewUrl) : img.previewUrl;
    if (url && url.trim()) out.push(url);
  }
  return out;
}

/** Trả về kích thước (width, height) tương ứng 1-1 với mảng URL từ previewUrlsForChannel. */
export function previewDimensionsForChannel(
  channel: string,
  images:
    | readonly Pick<
        AttachedImageState,
        "status" | "mediaType" | "mimeType" | "previewUrl" | "fbPreviewUrl" | "width" | "height" | "fbWidth" | "fbHeight"
      >[]
    | null
    | undefined,
): Array<{ width: number; height: number } | null> {
  if (!images || images.length === 0 || !isSocialImageChannel(channel)) return [];
  const out: Array<{ width: number; height: number } | null> = [];
  for (const img of images) {
    if (img.status && img.status !== "ready") continue;
    if (isAttachedVideo(img)) continue;
    const url = channel === "facebook" ? (img.fbPreviewUrl ?? img.previewUrl) : img.previewUrl;
    if (!url || !url.trim()) continue;
    const w = channel === "facebook" ? (img.fbWidth ?? img.width) : img.width;
    const h = channel === "facebook" ? (img.fbHeight ?? img.height) : img.height;
    if (
      typeof w === "number" &&
      typeof h === "number" &&
      Number.isFinite(w) &&
      Number.isFinite(h) &&
      w > 0 &&
      h > 0
    ) {
      out.push({ width: w, height: h });
    } else {
      out.push(null);
    }
  }
  return out;
}

/** Kiểm tra bài có kênh FB/IG nhưng chưa đính kèm ít nhất 1 ảnh sẵn sàng. */
export function hasSocialChannelMissingImage(
  drafts: readonly Pick<VariantDraft, "channel">[] | null | undefined,
  imagesOrAssetId:
    | readonly Pick<AttachedImageState, "status" | "editedAssetId">[]
    | string
    | null
    | undefined,
): boolean {
  if (!drafts || drafts.length === 0) return false;
  const hasSocial = drafts.some((d) => isSocialImageChannel(d.channel));
  if (!hasSocial) return false;
  if (Array.isArray(imagesOrAssetId)) {
    return !imagesOrAssetId.some((img) => isAttachedImageReady(img));
  }
  const single = imagesOrAssetId as string | null | undefined;
  return !single || !single.trim();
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

/**
 * Khi bài có từ 2 ảnh trở lên, gắn tiền tố "Ảnh k: " vào `evidence` để khóa khớp cờ bỏ qua
 * `(variantId, rule_id, evidence, explanation)` ở server không bị đè giữa các ảnh.
 * Khi chỉ có 1 ảnh (`total <= 1`), giữ nguyên cờ để tương thích ngược.
 */
export function withImageIndexPrefix(
  flags: readonly CheckFlag[],
  index: number,
  total: number,
): CheckFlag[] {
  if (total <= 1) return flags.map((f) => ({ ...f }));
  const label = `Ảnh ${index + 1}`;
  const prefix = `${label}: `;
  return flags.map((f) => {
    const trimmed = (f.evidence ?? "").trim();
    if (trimmed === label || trimmed.startsWith(prefix)) return { ...f };
    return {
      ...f,
      evidence: trimmed ? `${prefix}${trimmed}` : label,
    };
  });
}

/** Gộp cờ ảnh từ nhiều ảnh đính kèm sẵn sàng theo thứ tự; tự gắn tiền tố "Ảnh k: " khi có từ 2 ảnh trở lên. */
export function reviewFlagsForAttachedImages(
  images: readonly (Pick<AttachedImageState, "flags" | "warning"> &
    Partial<Pick<AttachedImageState, "status">>)[],
): CheckFlag[] {
  const ready = images.filter((img) => !img.status || img.status === "ready");
  const total = ready.length;
  if (total === 0) return [];
  return ready.flatMap((img, idx) =>
    withImageIndexPrefix(reviewFlagsForAttachedImage(img), idx, total),
  );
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

/**
 * Lấy mô tả ảnh sạch gửi xuống pipeline viết bài.
 * - 1 ảnh (hoặc object đơn): giữ y như cũ.
 * - >= 2 ảnh sẵn sàng: gộp theo thứ tự "Ảnh 1: ...; Ảnh 2: ..." và cắt tổng tối đa 600 ký tự, ưu tiên ảnh đầu.
 */
export function imageDescriptionForWriting(
  attached:
    | readonly (Pick<AttachedImageState, "description"> & Partial<Pick<AttachedImageState, "status">>)[]
    | Pick<AttachedImageState, "description">
    | null
    | undefined,
): string | null {
  if (!attached) return null;
  if (!Array.isArray(attached)) {
    const text = (attached as Pick<AttachedImageState, "description">).description?.trim();
    return text ? text : null;
  }

  const ready = attached.filter((img) => !img.status || img.status === "ready");
  if (ready.length === 0) return null;
  if (ready.length === 1) {
    const text = ready[0].description?.trim();
    return text ? text : null;
  }

  const parts: string[] = [];
  ready.forEach((img, idx) => {
    const text = img.description?.trim();
    if (text) parts.push(`Ảnh ${idx + 1}: ${text}`);
  });
  if (parts.length === 0) return null;

  const limit = MAX_COMBINED_IMAGE_DESCRIPTION_LENGTH;
  const separator = "; ";
  let combined = "";

  for (const part of parts) {
    if (!combined) {
      if (part.length <= limit) {
        combined = part;
      } else {
        return `${part.slice(0, limit - 1).trimEnd()}…`;
      }
      continue;
    }
    const candidate = `${combined}${separator}${part}`;
    if (candidate.length <= limit) {
      combined = candidate;
    } else {
      const remaining = limit - combined.length - separator.length;
      if (remaining >= 20) {
        combined = `${combined}${separator}${part.slice(0, remaining - 1).trimEnd()}…`;
      }
      break;
    }
  }

  return combined || null;
}

/** Đổi vị trí 1 phần tử trong mảng (thuần, không đột biến mảng gốc) — dùng cho C2 kéo thả sắp xếp ảnh. */
export function moveImage<T>(list: readonly T[], from: number, to: number): T[] {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= list.length ||
    to >= list.length ||
    from === to
  ) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Gỡ 1 ảnh theo id ổn định (thuần). */
export function removeImage<T extends { id: string }>(list: readonly T[], id: string): T[] {
  return list.filter((item) => item.id !== id);
}

/** Đếm số ảnh sẵn sàng hoặc đang tải/xử lý (không tính ảnh lỗi). */
export function countActiveAttachedImages(
  images: readonly Pick<AttachedImageState, "status">[],
): number {
  return images.filter((img) => img.status !== "error").length;
}

/**
 * Chữ ký danh sách ảnh sẵn sàng có tính đến THỨ TỰ.
 * Dùng để tránh gọi lại server thừa khi ảnh đang tải hoặc kéo đổi vị trí không làm đổi tập/thứ tự ảnh ready.
 */
export function readyImagesSignature(
  list: readonly (Pick<AttachedImageState, "editedAssetId" | "fbAssetId" | "flags" | "warning" | "description"> &
    Partial<Pick<AttachedImageState, "status">>)[],
): string {
  return list
    .filter((img) => isAttachedImageReady(img))
    .map(
      (img) =>
        `${img.editedAssetId}:${img.fbAssetId ?? ""}:${img.flags.length}:${img.warning ?? ""}:${img.description ?? ""}`,
    )
    .join("|");
}

/** Ngưỡng lệch tỷ lệ khung hình (width / height) so với ảnh đầu tiên trên Instagram carousel. */
export const INSTAGRAM_RATIO_MISMATCH_TOLERANCE = 0.15;

type ImageOrientation = "landscape" | "portrait" | "square";

function classifyImageOrientation(width: number, height: number): ImageOrientation {
  const ratio = width / height;
  if (Math.abs(ratio - 1) <= 0.05) return "square";
  return ratio > 1 ? "landscape" : "portrait";
}

/**
 * Kiểm tra bài nhiều ảnh cho Instagram có bị khác tỷ lệ với ảnh đầu tiên không.
 * Instagram carousel cắt toàn bộ ảnh theo tỷ lệ của ảnh đầu tiên.
 * Trả true khi >= 2 ảnh sẵn sàng (có width/height) và có ảnh lệch hướng (ngang/dọc/vuông)
 * hoặc lệch tỷ lệ khung hình quá ~0.15 so với ảnh đầu tiên.
 */
export function instagramRatioMismatch(
  images: readonly (Pick<AttachedImageState, "width" | "height"> &
    Partial<Pick<AttachedImageState, "status">>)[],
): boolean {
  const readyWithDims: { width: number; height: number }[] = [];
  for (const img of images) {
    if (img.status && img.status !== "ready") continue;
    if (
      typeof img.width === "number" &&
      typeof img.height === "number" &&
      Number.isFinite(img.width) &&
      Number.isFinite(img.height) &&
      img.width > 0 &&
      img.height > 0
    ) {
      readyWithDims.push({ width: img.width, height: img.height });
    }
  }
  if (readyWithDims.length < 2) return false;

  const first = readyWithDims[0];
  const firstRatio = first.width / first.height;
  const firstOrientation = classifyImageOrientation(first.width, first.height);

  for (let i = 1; i < readyWithDims.length; i += 1) {
    const curr = readyWithDims[i];
    const ratio = curr.width / curr.height;
    const orientation = classifyImageOrientation(curr.width, curr.height);
    if (
      orientation !== firstOrientation ||
      Math.abs(ratio - firstRatio) > INSTAGRAM_RATIO_MISMATCH_TOLERANCE
    ) {
      return true;
    }
  }
  return false;
}

/** Thay thế 1 ảnh tại chỗ theo id ổn định, giữ nguyên thứ tự (thuần). */
export function replaceImage<T extends { id: string }>(
  list: readonly T[],
  id: string,
  next: T,
): T[] {
  return list.map((item) => (item.id === id ? next : item));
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
        ...(typeof event.result.width === "number" && Number.isFinite(event.result.width) && event.result.width > 0
          ? { width: event.result.width }
          : {}),
        ...(typeof event.result.height === "number" && Number.isFinite(event.result.height) && event.result.height > 0
          ? { height: event.result.height }
          : {}),
        ...(typeof event.result.fbWidth === "number" && Number.isFinite(event.result.fbWidth) && event.result.fbWidth > 0
          ? { fbWidth: event.result.fbWidth }
          : {}),
        ...(typeof event.result.fbHeight === "number" && Number.isFinite(event.result.fbHeight) && event.result.fbHeight > 0
          ? { fbHeight: event.result.fbHeight }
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
