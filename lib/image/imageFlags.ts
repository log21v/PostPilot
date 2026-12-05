// Người giữ: Ngân (C09/C04). Ghi cờ kiểm ảnh vào `assets.image_flags` (Q-AG-31, D58 mục 4).
// Hợp đồng: mảng `CheckFlag` đúng như `analyzeImage` trả (rule_id `IMG-*`, category "image"),
// NULL = chưa kiểm, `[]` = đã kiểm và không có vấn đề (khớp bộ đọc `lib/pipeline/assetImageFlags.ts` của Thùy).
import "server-only";
import type { ImageAnalysis } from "@/lib/types/image";
import { createAdminClient } from "@/lib/supabase/server";

/** Bộ đọc của Thùy nhận tối đa 20 cờ; cắt bớt để cột luôn đọc được thay vì trả NULL. */
export const MAX_STORED_IMAGE_FLAGS = 20;

type StoredImageFlag = ImageAnalysis["flags"][number];

/** Bản sao đúng định dạng lưu: giữ nguyên cờ `analyzeImage` trả, tối đa 20 phần tử. */
export function toStoredImageFlags(flags: readonly StoredImageFlag[]): StoredImageFlag[] {
  return flags.slice(0, MAX_STORED_IMAGE_FLAGS).map(flag => ({ ...flag }));
}

/**
 * Lưu cờ cho ảnh 4:5 vừa cắt, chỉ trong workspace của người gọi và chỉ với `kind = "edited"`.
 * Không ném lỗi: cột `image_flags` có thể chưa được chạy migration (0008) trên môi trường đó,
 * khi ấy trả `false` để luồng xử lý ảnh hiện có không bị hỏng; cờ vẫn hiển thị ở màn Kho ảnh.
 */
export async function saveAssetImageFlags(
  workspaceId: string,
  assetId: string,
  flags: readonly StoredImageFlag[],
): Promise<boolean> {
  try {
    const db = createAdminClient();
    const { data, error } = await db.from("assets")
      .update({ image_flags: toStoredImageFlags(flags) })
      .eq("workspace_id", workspaceId).eq("id", assetId).eq("kind", "edited")
      .select("id").maybeSingle();
    return !error && Boolean(data);
  } catch {
    return false;
  }
}
