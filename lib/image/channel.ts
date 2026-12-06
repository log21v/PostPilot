import sharp, { type Sharp } from "sharp";
import { z } from "zod";
import { ImageRegionSchema, MAX_IMAGE_REGIONS, type ImageRegion } from "@/lib/types/image";
import { cropImage4x5 } from "./crop4x5";

export const IG_MIN_RATIO = 4 / 5;
export const IG_MAX_RATIO = 1.91;
export const IG_MIN_WIDTH = 320;
export const IG_MAX_WIDTH = 1440;
export const IG_LANDSCAPE_WIDTH = 1080;
export const IG_LANDSCAPE_HEIGHT = 566; // 1080 / 566 ≈ 1.9081 <= 1.91
export const FB_MAX_LONG_EDGE = 2048;
const MAX_JPEG_BYTES = 8 * 1024 * 1024;
const LIMIT_INPUT_PIXELS = 40_000_000;
const JPEG_QUALITIES = [85, 70, 55, 40, 25] as const;

const regionsSchema = z.array(ImageRegionSchema).max(MAX_IMAGE_REGIONS);

export type InstagramCropAction = "keep" | "crop_4x5" | "crop_191";

export interface PreparedChannelImage {
  image: Buffer;
  width: number;
  height: number;
}

export interface PreparedInstagramImage extends PreparedChannelImage {
  padded: boolean;
  action: InstagramCropAction;
}

/**
 * Quyết định xử lý tỷ lệ cho Instagram dựa trên kích thước sau khi xoay EXIF:
 * - Trong [4/5, 1.91]: giữ nguyên tỷ lệ (chỉ chỉnh chiều rộng về [320, 1440] nếu cần).
 * - Dọc hơn 4/5 (ví dụ 2:3, 9:16): cắt về 4:5 (1080×1350).
 * - Ngang hơn 1.91 (ví dụ 3:1): cắt về 1.91:1 (1080×566) hoặc thêm viền trắng nếu vùng must_keep không vừa.
 */
export function decideInstagramCrop(width: number, height: number): InstagramCropAction {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error("Kích thước ảnh không hợp lệ.");
  }
  const ratio = width / height;
  if (ratio < IG_MIN_RATIO) return "crop_4x5";
  if (ratio > IG_MAX_RATIO) return "crop_191";
  return "keep";
}

async function encodeJpegWithinLimit(pipeline: Sharp): Promise<PreparedChannelImage> {
  for (const quality of JPEG_QUALITIES) {
    const { data, info } = await pipeline
      .clone()
      .flatten({ background: "#ffffff" })
      .toColourspace("srgb")
      .jpeg({ quality })
      .toBuffer({ resolveWithObject: true });
    if (data.length <= MAX_JPEG_BYTES) {
      return { image: data, width: info.width, height: info.height };
    }
  }
  throw new Error("Không thể xuất JPEG trong giới hạn 8 MB.");
}

/**
 * Chuẩn bị ảnh cho Facebook: giữ tỷ lệ gốc sau khi xoay EXIF, xóa EXIF/GPS,
 * nền trắng nếu có alpha, JPEG sRGB, cạnh dài tối đa 2048px, dung lượng ≤ 8 MB.
 */
export async function prepareFacebookImage(image: Buffer): Promise<PreparedChannelImage> {
  const rotated = await sharp(image, { limitInputPixels: LIMIT_INPUT_PIXELS }).rotate().toBuffer();
  const { width, height } = await sharp(rotated).metadata();
  if (!width || !height) throw new Error("Không đọc được kích thước ảnh.");

  let pipeline = sharp(rotated);
  if (Math.max(width, height) > FB_MAX_LONG_EDGE) {
    pipeline = pipeline.resize({
      width: FB_MAX_LONG_EDGE,
      height: FB_MAX_LONG_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    });
  }
  return encodeJpegWithinLimit(pipeline);
}

/**
 * Cắt hoặc thêm viền trắng cho ảnh ngang hơn 1.91:1 về chuẩn 1080×566 (1.908:1 ≤ 1.91).
 * Giữ cùng chiến lược với cropImage4x5: giữ trọn các vùng must_keep; nếu các vùng trải rộng hơn khung
 * thì thêm viền trắng (fit: contain) để không mất nội dung quan trọng.
 */
async function cropImage191(
  rotated: Buffer,
  width: number,
  height: number,
  regions: ImageRegion[],
): Promise<PreparedInstagramImage> {
  const checked = regionsSchema.parse(regions);
  const cropHeight = height;
  const cropWidth = Math.min(width, Math.floor(height * IG_MAX_RATIO));
  if (cropWidth < 1 || cropHeight < 1) {
    throw new Error("Ảnh quá nhỏ để cắt tỷ lệ 1.91:1.");
  }

  const important = checked.filter((region) => region.must_keep);
  const bounds = important.length
    ? {
        left: Math.min(...important.map((r) => Math.max(0, Math.floor(r.x * width)))),
        top: Math.min(...important.map((r) => Math.max(0, Math.floor(r.y * height)))),
        right: Math.max(...important.map((r) => Math.min(width, Math.ceil((r.x + r.w) * width)))),
        bottom: Math.max(...important.map((r) => Math.min(height, Math.ceil((r.y + r.h) * height)))),
      }
    : null;

  const padded = Boolean(
    bounds && (bounds.right - bounds.left > cropWidth || bounds.bottom - bounds.top > cropHeight),
  );

  let pipeline: Sharp;
  if (padded) {
    pipeline = sharp(rotated).resize(IG_LANDSCAPE_WIDTH, IG_LANDSCAPE_HEIGHT, {
      fit: "contain",
      background: "#ffffff",
      withoutEnlargement: false,
    });
  } else {
    const centered =
      bounds === null
        ? Math.floor((width - cropWidth) / 2)
        : Math.round((bounds.left + bounds.right - cropWidth) / 2);
    const lower = bounds === null ? 0 : Math.max(0, bounds.right - cropWidth);
    const upper = bounds === null ? width - cropWidth : Math.min(width - cropWidth, bounds.left);
    const left = Math.max(lower, Math.min(upper, centered));

    pipeline = sharp(rotated)
      .extract({ left, top: 0, width: cropWidth, height: cropHeight })
      .resize(IG_LANDSCAPE_WIDTH, IG_LANDSCAPE_HEIGHT);
  }

  const encoded = await encodeJpegWithinLimit(pipeline);
  return { ...encoded, padded, action: "crop_191" };
}

/**
 * Chuẩn bị ảnh cho Instagram theo quy cách Graph API (JPEG sRGB, ≤ 8 MB, rộng 320–1440px, tỷ lệ 4:5–1.91:1).
 */
export async function prepareInstagramImage(
  image: Buffer,
  regions: ImageRegion[],
): Promise<PreparedInstagramImage> {
  const rotated = await sharp(image, { limitInputPixels: LIMIT_INPUT_PIXELS }).rotate().toBuffer();
  const { width, height } = await sharp(rotated).metadata();
  if (!width || !height) throw new Error("Không đọc được kích thước ảnh.");

  const action = decideInstagramCrop(width, height);
  if (action === "crop_4x5") {
    const cropped = await cropImage4x5(image, regions);
    return { ...cropped, action: "crop_4x5" };
  }
  if (action === "crop_191") {
    return cropImage191(rotated, width, height, regions);
  }

  // Giữ nguyên tỷ lệ gốc; chỉ thu nhỏ nếu rộng > 1440 (hoặc nâng lên 320 nếu ảnh nhỏ hơn mức tối thiểu IG).
  const targetWidth = Math.min(IG_MAX_WIDTH, Math.max(IG_MIN_WIDTH, width));
  let targetHeight = targetWidth === width ? height : Math.round((height * targetWidth) / width);
  // Bảo vệ sai số làm tròn 1px tại biên 4:5 và 1.91:1 để luôn đạt validateInstagramImage.
  if (targetWidth / targetHeight < IG_MIN_RATIO) {
    targetHeight = Math.floor((targetWidth * 5) / 4);
  } else if (targetWidth / targetHeight > IG_MAX_RATIO) {
    targetHeight = Math.ceil(targetWidth / IG_MAX_RATIO);
  }

  let pipeline = sharp(rotated);
  if (targetWidth !== width || targetHeight !== height) {
    pipeline = pipeline.resize(targetWidth, targetHeight, { fit: "cover" });
  }
  const encoded = await encodeJpegWithinLimit(pipeline);
  return { ...encoded, padded: false, action: "keep" };
}
