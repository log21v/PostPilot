import "server-only";
import sharp from "sharp";
import { MEDIA_BUCKET } from "@/lib/media/signed";
import { createAdminClient } from "@/lib/supabase/server";

export class PublishImageError extends Error {
  readonly overridable = false;
  constructor(message: string) {
    super(message);
    this.name = "PublishImageError";
  }
}

/** Inspect the bytes in the private bucket, not client-supplied MIME/dimensions. */
export async function validateInstagramImage(path: string, workspaceId: string): Promise<void> {
  if (!path.startsWith(`${workspaceId}/`)) {
    throw new PublishImageError("Ảnh không thuộc thương hiệu này.");
  }
  const { data, error } = await createAdminClient().storage.from(MEDIA_BUCKET).download(path);
  if (error || !data) throw new PublishImageError("Không đọc được ảnh trong kho riêng.");
  const bytes = Buffer.from(await data.arrayBuffer());
  if (bytes.length > 8 * 1024 * 1024) {
    throw new PublishImageError("Ảnh Instagram phải không quá 8 MB.");
  }
  try {
    const { format, width, height } = await sharp(bytes).metadata();
    if (format !== "jpeg") throw new PublishImageError("Ảnh Instagram cần ở định dạng JPEG.");
    if (!width || !height || width < 320 || width > 1440) {
      throw new PublishImageError("Ảnh Instagram cần rộng từ 320 đến 1440 px.");
    }
    if (width / height < 4 / 5 || width / height > 1.91) {
      throw new PublishImageError("Tỷ lệ ảnh Instagram cần từ 4:5 đến 1.91:1.");
    }
  } catch (error) {
    if (error instanceof PublishImageError) throw error;
    throw new PublishImageError("Không đọc được định dạng ảnh Instagram.");
  }
}

/**
 * Create a fresh signed URL for an image or video in the private bucket,
 * then verify the public HEAD response (HTTP 200) before handing it to Meta.
 */
export async function signedMediaForPublish(
  path: string,
  workspaceId: string,
  request: typeof fetch = fetch,
  label: "ảnh" | "tệp" = "tệp"
): Promise<string> {
  const cap = label === "ảnh" ? "Ảnh" : "Tệp";
  if (!path.startsWith(`${workspaceId}/`)) {
    throw new PublishImageError(`${cap} không thuộc thương hiệu này.`);
  }
  const { data, error } = await createAdminClient().storage.from(MEDIA_BUCKET)
    .createSignedUrl(path, 7200);
  if (error || !data?.signedUrl) throw new PublishImageError(`Không tạo được liên kết ${label} để đăng.`);
  const url = data.signedUrl;
  if (!url.startsWith("https://")) throw new PublishImageError(`Liên kết ${label} không an toàn.`);
  let response: Response;
  try {
    response = await request(url, { method: "HEAD", redirect: "error", signal: AbortSignal.timeout(10000) });
  } catch {
    throw new PublishImageError(`Chưa kiểm tra được liên kết ${label}. Vui lòng thử lại.`);
  }
  if (response.status !== 200) {
    throw new PublishImageError(`Liên kết ${label} chưa mở được (cần HTTP 200).`);
  }
  return url;
}

/** Alias giữ tương thích ngược cho luồng ảnh hiện có. */
export async function signedImageForPublish(
  path: string,
  workspaceId: string,
  request: typeof fetch = fetch
): Promise<string> {
  return signedMediaForPublish(path, workspaceId, request, "ảnh");
}
