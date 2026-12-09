// Người giữ: Ngân (C04).
import "server-only";
import { randomUUID } from "node:crypto";
import { requireMembership } from "@/lib/auth/membership";
import { createAdminClient } from "@/lib/supabase/server";
import type {
  AllowedImageMimeType,
  AllowedMediaMimeType,
  AllowedVideoMimeType,
} from "@/lib/types/db";

export const MEDIA_BUCKET = "media";

export const MIME_TO_EXT: Record<AllowedMediaMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

export class MediaValidationError extends Error {
  readonly status = 400;

  constructor(message: string) {
    super(message);
    this.name = "MediaValidationError";
  }
}

export class MediaNotFoundError extends Error {
  readonly status = 404;

  constructor(message = "Không tìm thấy ảnh") {
    super(message);
    this.name = "MediaNotFoundError";
  }
}

export function isAllowedImageMime(mime: string): mime is AllowedImageMimeType {
  return mime === "image/jpeg" || mime === "image/png" || mime === "image/webp";
}

export function isAllowedVideoMime(mime: string): mime is AllowedVideoMimeType {
  return mime === "video/mp4" || mime === "video/quicktime";
}

export function isAllowedMediaMime(mime: string): mime is AllowedMediaMimeType {
  return isAllowedImageMime(mime) || isAllowedVideoMime(mime);
}

export interface SignedUploadResult {
  assetId: string;
  storagePath: string;
  signedUrl: string;
  token: string;
  path: string;
}

/**
 * Cấp signed upload URL để trình duyệt tải ảnh hoặc video thẳng lên bucket riêng tư `media`.
 * Đường dẫn cố định `{workspace_id}/{asset_id}.{ext}`, chỉ nhận JPEG/PNG/WebP và MP4/MOV.
 */
export async function createSignedUpload(
  userId: string,
  workspaceId: string,
  fileName: string,
  mime: string
): Promise<SignedUploadResult> {
  await requireMembership(userId, workspaceId);

  if (!fileName.trim()) {
    throw new MediaValidationError("Tên file không được để trống");
  }

  if (!isAllowedMediaMime(mime)) {
    throw new MediaValidationError(
      "Chỉ hỗ trợ ảnh (JPEG, PNG, WebP) hoặc video (MP4, MOV)"
    );
  }

  const assetId = randomUUID();
  const ext = MIME_TO_EXT[mime];
  const storagePath = `${workspaceId}/${assetId}.${ext}`;

  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from(MEDIA_BUCKET)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    throw new Error(`Không tạo được URL tải ảnh lên: ${error?.message ?? "lỗi không xác định"}`);
  }

  return {
    assetId,
    storagePath,
    signedUrl: data.signedUrl,
    token: data.token,
    path: data.path,
  };
}

export interface SignedMediaUrlResult {
  signedUrl: string;
  expiresIn: number;
}

/**
 * Tạo URL ký tạm để đọc ảnh từ bucket riêng tư `media`.
 * Kiểm Membership theo workspace của ảnh trước khi cấp URL.
 */
export async function getSignedMediaUrl(
  userId: string,
  assetId: string,
  ttlSeconds = 3600
): Promise<SignedMediaUrlResult> {
  if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
    throw new MediaValidationError("Thời hạn URL ký phải lớn hơn 0 giây");
  }

  const admin = createAdminClient();
  const { data: asset, error: assetError } = await admin
    .from("assets")
    .select("id, workspace_id, storage_path")
    .eq("id", assetId)
    .maybeSingle();

  if (assetError || !asset) {
    throw new MediaNotFoundError();
  }

  await requireMembership(userId, asset.workspace_id as string);

  const { data, error } = await admin.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(asset.storage_path as string, ttlSeconds);

  if (error || !data) {
    throw new Error(`Không tạo được URL xem ảnh: ${error?.message ?? "lỗi không xác định"}`);
  }

  return {
    signedUrl: data.signedUrl,
    expiresIn: ttlSeconds,
  };
}

/**
 * Tạo URL ký tạm hàng loạt để đọc nhiều ảnh từ bucket riêng tư `media`.
 * Kiểm Membership một lần, truy vấn `assets` một lần theo workspace, và gọi `createSignedUrls` một lần.
 */
export async function getSignedMediaUrls(
  userId: string,
  workspaceId: string,
  assetIds: string[],
  ttlSeconds = 3600
): Promise<Map<string, string>> {
  if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
    throw new MediaValidationError("Thời hạn URL ký phải lớn hơn 0 giây");
  }

  await requireMembership(userId, workspaceId);

  const uniqueIds = [...new Set(assetIds.filter(Boolean))];
  if (uniqueIds.length === 0) {
    return new Map();
  }

  const admin = createAdminClient();
  const { data: assets, error: assetsError } = await admin
    .from("assets")
    .select("id, storage_path")
    .in("id", uniqueIds)
    .eq("workspace_id", workspaceId);

  if (assetsError) {
    throw new Error(`Không đọc được danh sách ảnh: ${assetsError.message}`);
  }

  const rows = (assets ?? []) as Array<{ id: string; storage_path: string }>;
  if (rows.length === 0) {
    return new Map();
  }

  const paths = rows.map((row) => row.storage_path);
  const { data, error } = await admin.storage
    .from(MEDIA_BUCKET)
    .createSignedUrls(paths, ttlSeconds);

  if (error || !data) {
    throw new Error(`Không tạo được URL xem ảnh: ${error?.message ?? "lỗi không xác định"}`);
  }

  const pathToUrl = new Map<string, string>();
  data.forEach((item, index) => {
    if (!item.error && item.signedUrl) {
      const key = item.path ?? paths[index];
      if (key) pathToUrl.set(key, item.signedUrl);
    }
  });

  const result = new Map<string, string>();
  for (const row of rows) {
    const signedUrl = pathToUrl.get(row.storage_path);
    if (signedUrl) {
      result.set(row.id, signedUrl);
    }
  }

  return result;
}
