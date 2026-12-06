import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { requireMembership } from "@/lib/auth/membership";
import { isGeminiPaidKey } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/server";
import { analyzeImage } from "@/lib/pipeline/analyzeImage";
import type { ImageAnalysis } from "@/lib/types/image";
import { prepareFacebookImage, prepareInstagramImage } from "./channel";
import { MAX_ORIGINAL_BYTES } from "@/lib/media/upload";
import { MEDIA_BUCKET, MediaValidationError } from "@/lib/media/signed";

type Step = "check" | "resize" | "crop";
type Progress = (step: Step) => void;
type Analyzer = typeof analyzeImage;
type ProcessOptions = { paidKey?: boolean };

/** Cảnh báo khi ảnh được đánh dấu có người nhưng GEMINI_PAID_KEY chưa bật (D36). */
export const PAID_KEY_IMAGE_WARNING =
  "Chưa cho AI xem ảnh vì ảnh được đánh dấu có người và hệ thống chưa bật chế độ bảo mật trả phí. Người duyệt tự xem kỹ ảnh.";

/**
 * Xử lý ảnh gốc đã xác nhận trong kho riêng. Không nhận bytes/path từ client.
 * Ảnh có người chỉ gửi qua Gemini khi GEMINI_PAID_KEY=true (key trả phí, D36); mặc định bỏ qua AI.
 */
export async function processOriginalImage(
  userId: string,
  workspaceId: string,
  originalId: string,
  onProgress: Progress = () => {},
  analyzer: Analyzer = analyzeImage,
  options: ProcessOptions = {},
) {
  await requireMembership(userId, workspaceId);
  const db = createAdminClient();
  const { data: original, error: originalError } = await db.from("assets")
    .select("id,storage_path,mime_type,kind,has_identifiable_people,rights_status,width,height,duration_seconds,thumbnail_asset_id")
    .eq("workspace_id", workspaceId).eq("id", originalId).maybeSingle();
  if (originalError || !original || (original.kind !== "original" && original.kind !== "video") ||
      !String(original.storage_path).startsWith(`${workspaceId}/`)) {
    throw new MediaValidationError("Không tìm thấy ảnh hoặc video gốc của thương hiệu.");
  }
  const storage = db.storage.from(MEDIA_BUCKET);

  // Video: không chạy sharp cắt/nén video; chỉ chạy AI đọc ảnh trên ảnh bìa (thumbnail_asset_id) nếu có.
  if (original.kind === "video") {
    onProgress("check");
    let analysis: ImageAnalysis | null = null;
    let warning: string | null = null;
    const paidKey = options.paidKey ?? isGeminiPaidKey();
    const thumbnailAssetId =
      typeof original.thumbnail_asset_id === "string" && original.thumbnail_asset_id.trim()
        ? original.thumbnail_asset_id.trim()
        : null;

    if (original.has_identifiable_people && !paidKey) {
      console.info(
        "[image] Bỏ qua AI đọc ảnh bìa video (processOriginalImage): video có người nhưng GEMINI_PAID_KEY chưa bật.",
        { workspaceId, originalId },
      );
      warning = PAID_KEY_IMAGE_WARNING;
    } else if (thumbnailAssetId) {
      try {
        const { data: thumb, error: thumbErr } = await db
          .from("assets")
          .select("id,storage_path")
          .eq("workspace_id", workspaceId)
          .eq("id", thumbnailAssetId)
          .maybeSingle();
        if (thumbErr || !thumb || !String(thumb.storage_path).startsWith(`${workspaceId}/`)) {
          warning = "Không tìm thấy ảnh bìa video; cần người kiểm lại trước khi đăng.";
        } else {
          const { data: thumbFile, error: thumbDownloadErr } = await storage.download(
            String(thumb.storage_path),
          );
          if (thumbDownloadErr || !thumbFile || thumbFile.size > MAX_ORIGINAL_BYTES) {
            warning = "Chưa đọc được ảnh bìa video; cần người kiểm lại trước khi đăng.";
          } else {
            const thumbBytes = Buffer.from(await thumbFile.arrayBuffer());
            const prepared = await sharp(thumbBytes, { limitInputPixels: 40_000_000 })
              .rotate()
              .resize({ width: 1080, withoutEnlargement: true })
              .flatten({ background: "#ffffff" })
              .jpeg({ quality: 78 })
              .toBuffer();
            analysis = await analyzer({ image: prepared, mimeType: "image/jpeg", channel: "instagram" });
          }
        }
      } catch {
        warning = "Chưa kiểm được nội dung ảnh bìa video; cần người kiểm lại trước khi đăng.";
      }
    } else {
      warning = "Video chưa có ảnh bìa để AI kiểm tra; cần người xem kỹ trước khi đăng.";
    }

    onProgress("resize");
    onProgress("crop");
    const width = typeof original.width === "number" ? original.width : 0;
    const height = typeof original.height === "number" ? original.height : 0;
    return {
      assetId: originalId,
      fbAssetId: originalId,
      width,
      height,
      fbWidth: width,
      fbHeight: height,
      igAction: "keep" as const,
      padded: false,
      flags: analysis?.flags ?? [],
      description: analysis?.description?.trim() || null,
      warning,
      model: analysis?.model ?? null,
      usedFallback: analysis?.usedFallback ?? false,
      calls: analysis ? (analysis.usedFallback ? 2 : 1) : 0,
    };
  }

  const { data: file, error: downloadError } = await storage.download(original.storage_path);
  if (downloadError || !file || file.size > MAX_ORIGINAL_BYTES) {
    throw new MediaValidationError("Không đọc được ảnh gốc trong kho riêng.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_ORIGINAL_BYTES) throw new MediaValidationError("Ảnh gốc quá lớn hoặc rỗng.");

  onProgress("check");
  let analysis: ImageAnalysis | null = null;
  let warning: string | null = null;
  const paidKey = options.paidKey ?? isGeminiPaidKey();
  if (original.has_identifiable_people && !paidKey) {
    console.info(
      "[image] Bỏ qua AI đọc ảnh (processOriginalImage): ảnh được đánh dấu có người nhưng GEMINI_PAID_KEY chưa bật.",
      { workspaceId, originalId },
    );
    warning = PAID_KEY_IMAGE_WARNING;
  } else {
    try {
      // Ảnh đưa vào AI đã xoay theo EXIF, giảm kích thước và bỏ metadata gốc; ảnh có người chỉ gửi khi key trả phí (D36).
      const prepared = await sharp(bytes, { limitInputPixels: 40_000_000 })
        .rotate().resize({ width: 1080, withoutEnlargement: true })
        .flatten({ background: "#ffffff" }).jpeg({ quality: 78 }).toBuffer();
      analysis = await analyzer({ image: prepared, mimeType: "image/jpeg", channel: "instagram" });
    } catch {
      warning = "Chưa kiểm được nội dung ảnh; cần người kiểm lại trước khi đăng.";
    }
  }

  onProgress("resize");
  // Tạo song song 2 bản dẫn xuất từ ảnh gốc sau xoay: IG (giữ tỷ lệ 4:5–1.91 hoặc cắt thông minh) và FB (giữ tỷ lệ gốc ≤ 2048px).
  const [igResult, fbResult] = await Promise.all([
    prepareInstagramImage(bytes, analysis?.regions ?? []),
    prepareFacebookImage(bytes),
  ]);
  const igId = randomUUID();
  const fbId = randomUUID();
  const igPath = `${workspaceId}/${igId}-ig.jpg`;
  const fbPath = `${workspaceId}/${fbId}-fb.jpg`;

  const { error: igUploadError } = await storage.upload(igPath, igResult.image, {
    contentType: "image/jpeg", upsert: false,
  });
  if (igUploadError) throw new Error("Không lưu được ảnh Instagram vào kho riêng.");

  const { error: fbUploadError } = await storage.upload(fbPath, fbResult.image, {
    contentType: "image/jpeg", upsert: false,
  });
  if (fbUploadError) {
    await storage.remove([igPath]);
    throw new Error("Không lưu được ảnh Facebook vào kho riêng.");
  }

  const { error: insertError } = await db.from("assets").insert([
    {
      id: igId, workspace_id: workspaceId, original_asset_id: originalId,
      storage_path: igPath, kind: "edited", mime_type: "image/jpeg",
      width: igResult.width, height: igResult.height, size_bytes: igResult.image.length,
      created_by: userId, rights_status: original.rights_status,
      has_identifiable_people: original.has_identifiable_people,
    },
    {
      id: fbId, workspace_id: workspaceId, original_asset_id: originalId,
      storage_path: fbPath, kind: "edited", mime_type: "image/jpeg",
      width: fbResult.width, height: fbResult.height, size_bytes: fbResult.image.length,
      created_by: userId, rights_status: original.rights_status,
      has_identifiable_people: original.has_identifiable_people,
    },
  ]);
  if (insertError) {
    await storage.remove([igPath, fbPath]); // chỉ dọn file dẫn xuất vừa tạo, không xóa ảnh gốc
    throw new Error("Không lưu được thông tin ảnh sau khi xử lý.");
  }
  onProgress("crop");
  return {
    assetId: igId,
    fbAssetId: fbId,
    width: igResult.width,
    height: igResult.height,
    fbWidth: fbResult.width,
    fbHeight: fbResult.height,
    igAction: igResult.action,
    padded: igResult.padded,
    flags: analysis?.flags ?? [],
    description: analysis?.description?.trim() || null,
    warning,
    model: analysis?.model ?? null,
    usedFallback: analysis?.usedFallback ?? false,
    calls: analysis ? (analysis.usedFallback ? 2 : 1) : 0,
  };
}
