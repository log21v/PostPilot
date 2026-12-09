import "server-only";
import sharp from "sharp";
import { requireMembership } from "@/lib/auth/membership";
import { createAdminClient } from "@/lib/supabase/server";
import {
  createSignedUpload,
  isAllowedImageMime,
  isAllowedVideoMime,
  MEDIA_BUCKET,
  MediaValidationError,
  MIME_TO_EXT,
} from "./signed";

// Ảnh gốc được giữ nguyên. Giới hạn đầu vào để tránh tải ảnh quá lớn về server.
export const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;
// Video ngắn cho Facebook video và Instagram Reels: tối đa 45 MB, dài 3–90 giây.
export const MAX_VIDEO_BYTES = 45 * 1024 * 1024;
export const MIN_VIDEO_DURATION_SECONDS = 3;
export const MAX_VIDEO_DURATION_SECONDS = 90;
const VIDEO_HEADER_PROBE_BYTES = 64 * 1024;
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UUID_ANY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FORMATS = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

/** Kiểm tra 64 KB đầu của file MP4/MOV có chứa nhãn box ISO BMFF `ftyp`. */
export function hasVideoFtypBox(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  const limit = Math.min(bytes.length, VIDEO_HEADER_PROBE_BYTES) - 3;
  for (let i = 0; i < limit; i += 1) {
    if (
      bytes[i] === 0x66 && // 'f'
      bytes[i + 1] === 0x74 && // 't'
      bytes[i + 2] === 0x79 && // 'y'
      bytes[i + 3] === 0x70 // 'p'
    ) {
      return true;
    }
  }
  return false;
}

export function validateVideoDuration(durationSeconds: number): string | null {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return "Không đọc được thời lượng video. Hãy chọn video MP4 hoặc MOV hợp lệ.";
  }
  if (durationSeconds < MIN_VIDEO_DURATION_SECONDS) {
    return `Video quá ngắn (tối thiểu ${MIN_VIDEO_DURATION_SECONDS} giây). Hãy chọn video dài từ ${MIN_VIDEO_DURATION_SECONDS} đến ${MAX_VIDEO_DURATION_SECONDS} giây.`;
  }
  if (durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
    return `Video dài quá ${MAX_VIDEO_DURATION_SECONDS} giây. Hãy cắt ngắn còn tối đa ${MAX_VIDEO_DURATION_SECONDS} giây để đăng Facebook và Instagram Reels.`;
  }
  return null;
}

export async function requestImageUpload(
  userId: string, workspaceId: string, fileName: string, mime: string, size: number
) {
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_ORIGINAL_BYTES) {
    throw new MediaValidationError("Ảnh gốc phải có dung lượng từ 1 byte đến 20 MB.");
  }
  if (!isAllowedImageMime(mime)) {
    throw new MediaValidationError("Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.");
  }
  return createSignedUpload(userId, workspaceId, fileName, mime);
}

export async function requestVideoUpload(
  userId: string, workspaceId: string, fileName: string, mime: string, size: number
) {
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_VIDEO_BYTES) {
    throw new MediaValidationError("Video phải có dung lượng từ 1 byte đến 45 MB.");
  }
  if (!isAllowedVideoMime(mime)) {
    throw new MediaValidationError("Chỉ hỗ trợ video định dạng MP4 hoặc MOV.");
  }
  return createSignedUpload(userId, workspaceId, fileName, mime);
}

export async function requestMediaUpload(
  userId: string, workspaceId: string, fileName: string, mime: string, size: number
) {
  if (isAllowedImageMime(mime)) {
    return requestImageUpload(userId, workspaceId, fileName, mime, size);
  }
  if (isAllowedVideoMime(mime)) {
    return requestVideoUpload(userId, workspaceId, fileName, mime, size);
  }
  throw new MediaValidationError("Chỉ hỗ trợ ảnh (JPEG, PNG, WebP) hoặc video (MP4, MOV).");
}

/**
 * Chỉ ghi Asset sau khi server đọc lại ảnh trong bucket và xác nhận bytes thật.
 * Không tin kích thước, MIME, path hay thông tin từ trình duyệt.
 */
export async function completeImageUpload(
  userId: string,
  workspaceId: string,
  assetId: string,
  mime: string,
  hasIdentifiablePeople: boolean
) {
  await requireMembership(userId, workspaceId);
  if (!UUID_V4_RE.test(assetId) || !isAllowedImageMime(mime)) {
    throw new MediaValidationError("Thông tin ảnh không hợp lệ.");
  }
  const path = `${workspaceId}/${assetId}.${MIME_TO_EXT[mime]}`;
  const db = createAdminClient();
  const { data: existing, error: lookupError } = await db.from("assets").select("id,mime_type,storage_path")
    .eq("workspace_id", workspaceId).eq("id", assetId).maybeSingle();
  if (lookupError) throw new Error("Không kiểm tra được ảnh trong kho.");
  if (existing) {
    if (existing.storage_path !== path || existing.mime_type !== mime) {
      throw new MediaValidationError("Thông tin ảnh đã lưu không khớp.");
    }
    return { assetId, storagePath: path };
  }
  const { data, error } = await db.storage.from(MEDIA_BUCKET).download(path);
  if (error || !data) throw new MediaValidationError("Chưa tải được ảnh lên kho riêng.");
  const bytes = Buffer.from(await data.arrayBuffer());
  if (bytes.length < 1 || bytes.length > MAX_ORIGINAL_BYTES) {
    throw new MediaValidationError("Ảnh gốc phải có dung lượng từ 1 byte đến 20 MB.");
  }
  let width: number | undefined;
  let height: number | undefined;
  let format: keyof typeof FORMATS | undefined;
  try {
    const image = sharp(bytes, { limitInputPixels: 40_000_000 });
    const metadata = await image.metadata();
    format = metadata.format as keyof typeof FORMATS;
    width = metadata.width;
    height = metadata.height;
    if (!format || FORMATS[format] !== mime || !width || !height || width * height > 40_000_000) {
      throw new Error("invalid image");
    }
    await image.stats(); // giải mã ảnh, bắt file bị hỏng thay vì chỉ tin header
  } catch {
    throw new MediaValidationError("Ảnh không hợp lệ hoặc định dạng thật khác với file đã chọn.");
  }
  const saved = await db.from("assets").insert({
    id: assetId, workspace_id: workspaceId, storage_path: path,
    kind: "original", mime_type: mime, width, height,
    size_bytes: bytes.length, created_by: userId,
    rights_status: "user_confirmed",
    has_identifiable_people: hasIdentifiablePeople,
  });
  if (saved.error) {
    // Hai lần xác nhận đồng thời không làm ghi đè bản gốc.
    if (saved.error.code === "23505") {
      const repeat = await db.from("assets").select("id,mime_type,storage_path")
        .eq("workspace_id", workspaceId).eq("id", assetId).maybeSingle();
      if (!repeat.error && repeat.data?.storage_path === path && repeat.data.mime_type === mime) {
        return { assetId, storagePath: path };
      }
    }
    throw new Error("Không lưu được ảnh trong kho.");
  }
  return { assetId, storagePath: path };
}

export interface CompleteVideoUploadInput {
  userId: string;
  workspaceId: string;
  assetId: string;
  mime: string;
  hasIdentifiablePeople: boolean;
  durationSeconds?: number;
  thumbnailAssetId?: string | null;
  width?: number;
  height?: number;
}

/**
 * Xác nhận video đã tải lên bucket riêng tư:
 * - Không tải toàn bộ video vào RAM server (tránh vượt giới hạn serverless).
 * - Tạo signed URL ngắn hạn -> HEAD kiểm dung lượng <= 45 MB -> GET 64 KB đầu kiểm chữ ký `ftyp` của MP4/MOV.
 * - Kiểm tra thời lượng (3–90 giây) và thumbnail_asset_id (nếu có) thuộc cùng thương hiệu.
 */
export async function completeVideoUpload(
  input: CompleteVideoUploadInput,
  fetchImpl: typeof fetch = fetch
) {
  const {
    userId,
    workspaceId,
    assetId,
    mime,
    hasIdentifiablePeople,
    durationSeconds,
    thumbnailAssetId,
    width,
    height,
  } = input;

  await requireMembership(userId, workspaceId);
  if (!UUID_V4_RE.test(assetId) || !isAllowedVideoMime(mime)) {
    throw new MediaValidationError("Thông tin video không hợp lệ.");
  }
  if (durationSeconds !== undefined) {
    const durationErr = validateVideoDuration(durationSeconds);
    if (durationErr) throw new MediaValidationError(durationErr);
  }
  if (thumbnailAssetId !== undefined && thumbnailAssetId !== null && !UUID_ANY_RE.test(thumbnailAssetId)) {
    throw new MediaValidationError("Mã ảnh bìa video không hợp lệ.");
  }

  const path = `${workspaceId}/${assetId}.${MIME_TO_EXT[mime]}`;
  const db = createAdminClient();

  const { data: existing, error: lookupError } = await db
    .from("assets")
    .select("id,mime_type,storage_path,kind")
    .eq("workspace_id", workspaceId)
    .eq("id", assetId)
    .maybeSingle();
  if (lookupError) throw new Error("Không kiểm tra được video trong kho.");
  if (existing) {
    if (existing.storage_path !== path || existing.mime_type !== mime || existing.kind !== "video") {
      throw new MediaValidationError("Thông tin video đã lưu không khớp.");
    }
    return { assetId, storagePath: path };
  }

  if (thumbnailAssetId) {
    const { data: thumb, error: thumbErr } = await db
      .from("assets")
      .select("id,mime_type")
      .eq("workspace_id", workspaceId)
      .eq("id", thumbnailAssetId)
      .maybeSingle();
    if (thumbErr || !thumb || !isAllowedImageMime(String(thumb.mime_type))) {
      throw new MediaValidationError("Ảnh bìa video không hợp lệ hoặc không thuộc thương hiệu này.");
    }
  }

  const { data: signed, error: signedErr } = await db.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(path, 120);
  if (signedErr || !signed?.signedUrl) {
    throw new MediaValidationError("Chưa tải được video lên kho riêng.");
  }

  let sizeBytes = 0;
  try {
    const headRes = await fetchImpl(signed.signedUrl, { method: "HEAD" });
    if (!headRes.ok) {
      throw new MediaValidationError("Chưa tải được video lên kho riêng.");
    }
    const contentLength = Number(headRes.headers.get("content-length") ?? "0");
    if (!Number.isFinite(contentLength) || contentLength < 1 || contentLength > MAX_VIDEO_BYTES) {
      throw new MediaValidationError("Video phải có dung lượng từ 1 byte đến 45 MB.");
    }
    sizeBytes = contentLength;

    const rangeRes = await fetchImpl(signed.signedUrl, {
      method: "GET",
      headers: { Range: `bytes=0-${VIDEO_HEADER_PROBE_BYTES - 1}` },
    });
    if (!rangeRes.ok && rangeRes.status !== 206) {
      throw new MediaValidationError("Không đọc được phần đầu file video trong kho riêng.");
    }
    const headerBytes = new Uint8Array(await rangeRes.arrayBuffer());
    if (!hasVideoFtypBox(headerBytes)) {
      throw new MediaValidationError(
        "File video không hợp lệ hoặc định dạng thật không phải MP4/MOV."
      );
    }
  } catch (err) {
    if (err instanceof MediaValidationError) throw err;
    throw new MediaValidationError("Không kiểm tra được file video trong kho riêng.");
  }

  const safeWidth = typeof width === "number" && Number.isInteger(width) && width > 0 ? width : null;
  const safeHeight = typeof height === "number" && Number.isInteger(height) && height > 0 ? height : null;

  const saved = await db.from("assets").insert({
    id: assetId,
    workspace_id: workspaceId,
    storage_path: path,
    kind: "video",
    mime_type: mime,
    width: safeWidth,
    height: safeHeight,
    size_bytes: sizeBytes,
    duration_seconds: durationSeconds ?? null,
    thumbnail_asset_id: thumbnailAssetId ?? null,
    created_by: userId,
    rights_status: "user_confirmed",
    has_identifiable_people: hasIdentifiablePeople,
  });

  if (saved.error) {
    if (saved.error.code === "23505") {
      const repeat = await db
        .from("assets")
        .select("id,mime_type,storage_path,kind")
        .eq("workspace_id", workspaceId)
        .eq("id", assetId)
        .maybeSingle();
      if (
        !repeat.error &&
        repeat.data?.storage_path === path &&
        repeat.data.mime_type === mime &&
        repeat.data.kind === "video"
      ) {
        return { assetId, storagePath: path };
      }
    }
    throw new Error("Không lưu được video trong kho.");
  }

  return { assetId, storagePath: path };
}
