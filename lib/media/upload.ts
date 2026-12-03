import "server-only";
import sharp from "sharp";
import { requireMembership } from "@/lib/auth/membership";
import { createAdminClient } from "@/lib/supabase/server";
import { createSignedUpload, isAllowedImageMime, MEDIA_BUCKET, MediaValidationError } from "./signed";

// Ảnh gốc được giữ nguyên. Giới hạn đầu vào để tránh tải ảnh quá lớn về server.
export const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;
const FORMATS = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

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
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId) ||
      !isAllowedImageMime(mime)) {
    throw new MediaValidationError("Thông tin ảnh không hợp lệ.");
  }
  const path = `${workspaceId}/${assetId}.${EXTENSIONS[mime]}`;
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
