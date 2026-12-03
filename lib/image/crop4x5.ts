import sharp from "sharp";
import { z } from "zod";
import { ImageRegionSchema, MAX_IMAGE_REGIONS, type ImageRegion } from "@/lib/types/image";

const OUTPUT_WIDTH = 1080;
const OUTPUT_HEIGHT = 1350;
const MAX_JPEG_BYTES = 8 * 1024 * 1024;
const regionsSchema = z.array(ImageRegionSchema).max(MAX_IMAGE_REGIONS);

export interface Crop4x5Result {
  image: Buffer;
  width: 1080;
  height: 1350;
  padded: boolean;
}

/**
 * Ảnh đầu vào được xoay theo EXIF trước khi quy đổi các vùng chuẩn hóa.
 * Vùng `must_keep` không vừa khung cắt thì giữ cả ảnh và thêm viền trắng.
 * Không thay đổi ảnh gốc hay lưu ảnh vào kho ở bước này.
 */
export async function cropImage4x5(image: Buffer, regions: ImageRegion[]): Promise<Crop4x5Result> {
  const checked = regionsSchema.parse(regions);
  const rotated = await sharp(image, { limitInputPixels: 40_000_000 }).rotate().toBuffer();
  const { width, height } = await sharp(rotated).metadata();
  if (!width || !height) throw new Error("Không đọc được kích thước ảnh.");

  // Khung nguyên pixel 4:5 lớn nhất nằm trong ảnh sau khi xoay.
  const unit = Math.floor(Math.min(width / 4, height / 5));
  if (unit < 1) throw new Error("Ảnh quá nhỏ để cắt tỷ lệ 4:5.");
  const cropWidth = unit * 4;
  const cropHeight = unit * 5;
  const important = checked.filter(region => region.must_keep);
  const bounds = important.length ? {
    left: Math.min(...important.map(r => Math.max(0, Math.floor(r.x * width)))),
    top: Math.min(...important.map(r => Math.max(0, Math.floor(r.y * height)))),
    right: Math.max(...important.map(r => Math.min(width, Math.ceil((r.x + r.w) * width)))),
    bottom: Math.max(...important.map(r => Math.min(height, Math.ceil((r.y + r.h) * height)))),
  } : null;
  const padded = Boolean(bounds && (bounds.right - bounds.left > cropWidth ||
    bounds.bottom - bounds.top > cropHeight));

  let pipeline;
  if (padded) {
    pipeline = sharp(rotated).resize(OUTPUT_WIDTH, OUTPUT_HEIGHT, {
      fit: "contain", background: "#ffffff", withoutEnlargement: false,
    });
  } else {
    const locate = (length: number, crop: number, min?: number, max?: number) => {
      const centered = min === undefined || max === undefined
        ? Math.floor((length - crop) / 2)
        : Math.round((min + max - crop) / 2);
      const lower = max === undefined ? 0 : Math.max(0, max - crop);
      const upper = min === undefined ? length - crop : Math.min(length - crop, min);
      return Math.max(lower, Math.min(upper, centered));
    };
    pipeline = sharp(rotated).extract({
      left: locate(width, cropWidth, bounds?.left, bounds?.right),
      top: locate(height, cropHeight, bounds?.top, bounds?.bottom),
      width: cropWidth,
      height: cropHeight,
    }).resize(OUTPUT_WIDTH, OUTPUT_HEIGHT);
  }

  // Flatten alpha và xuất JPEG sRGB đúng profile IG; không silently trả ảnh >8 MB.
  for (const quality of [85, 70, 55, 40, 25]) {
    const output = await pipeline.clone().flatten({ background: "#ffffff" })
      .toColourspace("srgb").jpeg({ quality }).toBuffer();
    if (output.length <= MAX_JPEG_BYTES) {
      return { image: output, width: OUTPUT_WIDTH, height: OUTPUT_HEIGHT, padded };
    }
  }
  throw new Error("Không thể xuất JPEG trong giới hạn 8 MB.");
}
