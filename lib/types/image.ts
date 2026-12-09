// Người giữ: Thùy + Ngân (dùng chung). Hợp đồng AI đọc ảnh D51 (Long chốt 03/12 05:21, Q-AG-21).
// Thùy: `analyzeImage` (lib/pipeline/analyzeImage.ts) trả `ImageAnalysis`. Ngân: cắt 4:5 theo `regions`, đưa `flags`
// vào bước kiểm qua `imageFlags`. Sửa file này phải báo người kia.
import { z } from "zod";
import type { CheckFlag } from "@/lib/checks/types";

/** Tối đa số vùng một ảnh (D51). */
export const MAX_IMAGE_REGIONS = 6;

/** Số trong khoảng 0..1 (tọa độ chuẩn hóa). */
const unit = z.number().min(0).max(1);

/**
 * Một vùng cần chú ý trong ảnh. Tọa độ chuẩn hóa 0..1, gốc góc trên-trái, so với ẢNH ĐÃ XOAY theo EXIF
 * (không dùng px: ảnh giảm kích thước trước/sau khi gọi AI thì vùng vẫn đúng). Luôn có x + w ≤ 1, y + h ≤ 1.
 */
export const ImageRegionSchema = z
  .object({
    label: z.enum(["text", "subject", "logo"]),
    x: unit,
    y: unit,
    w: unit.refine((v) => v > 0, "w phải > 0"),
    h: unit.refine((v) => v > 0, "h phải > 0"),
    /** true: cắt mất vùng này là lỗi. Ngân cắt theo hộp bao mọi vùng must_keep; không vừa 4:5 thì thêm viền (D35). */
    must_keep: z.boolean(),
  })
  .refine((r) => r.x + r.w <= 1 + 1e-9 && r.y + r.h <= 1 + 1e-9, "vùng vượt ra ngoài ảnh");
export type ImageRegion = z.infer<typeof ImageRegionSchema>;

/** Cờ ảnh: đúng `CheckFlag` hiện có, `category` "image", `detected_by` "gemini", `rule_id` bắt đầu "IMG-". */
export const ImageFlagSchema = z.object({
  rule_id: z.string().regex(/^IMG-/),
  category: z.literal("image"),
  severity: z.enum(["block", "review", "info"]),
  evidence: z.string(),
  explanation: z.string(),
  suggestion: z.string(),
  overridable: z.boolean(),
  detected_by: z.literal("gemini"),
  policy_source: z.string().optional(),
});

export const ImageAnalysisSchema = z.object({
  /** 0–6 vùng. Rỗng: Ngân cắt giữa. */
  regions: z.array(ImageRegionSchema).max(MAX_IMAGE_REGIONS),
  flags: z.array(ImageFlagSchema),
  /** Mô tả ngắn gọn (1–3 câu tiếng Việt, khách quan) về cảnh, chủ thể, hoạt động, không khí, màu sắc/đồ vật chính; tuân D26. */
  description: z.string().optional(),
  /** Model đã cho ra kết quả. */
  model: z.string().min(1),
  /** true khi model rà soát lỗi (404/429/503) và kết quả đến từ model dự phòng (D47, D50). */
  usedFallback: z.boolean(),
});
export type ImageAnalysis = z.infer<typeof ImageAnalysisSchema>;

/** Kiểu đầu vào của `analyzeImage` (D51). */
export interface AnalyzeImageInput {
  /** Ảnh đã giảm dung lượng, đã xoay theo EXIF. */
  image: Buffer;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  channel: "facebook" | "instagram";
  /** Dùng chung ngân sách thời gian T20: hủy thì `analyzeImage` dừng và ném lỗi. */
  signal?: AbortSignal;
}

// Kiểm lúc biên dịch: cờ ảnh luôn gán được cho CheckFlag (imageFlags ở bước kiểm).
type _ImageFlagIsCheckFlag = z.infer<typeof ImageFlagSchema> extends CheckFlag ? true : never;
export const _IMAGE_FLAG_IS_CHECK_FLAG: _ImageFlagIsCheckFlag = true;
