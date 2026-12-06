// Người giữ: Thùy (C12). Giấy 2.17 việc 2 (Q-AG-31): server đọc cờ ảnh `assets.image_flags` theo workspace.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { CheckFlag } from "@/lib/checks/types";

const StoredImageFlagSchema = z.object({
  rule_id: z.string().min(1).max(100),
  category: z.literal("image").optional(),
  severity: z.enum(["block", "review", "info"]),
  overridable: z.boolean(),
  evidence: z.string().max(1000),
  explanation: z.string().max(1000),
  suggestion: z.string().max(1000),
  policy_source: z.string().max(500).optional(),
});

/**
 * Định dạng đề xuất (BAO_CAO_THUY.md, mục cờ ảnh 05/12): `image_flags` là mảng `CheckFlag`.
 * - mảng (kể cả rỗng `[]` = đã kiểm, không có vấn đề) → trả mảng cờ ảnh;
 * - NULL, không tìm thấy ảnh trong workspace, lỗi đọc, dữ liệu sai định dạng → trả `null` (chưa có dữ liệu ở server).
 */
export function parseStoredImageFlags(value: unknown): CheckFlag[] | null {
  if (!Array.isArray(value)) return null;
  const parsed = z.array(StoredImageFlagSchema).max(20).safeParse(value);
  if (!parsed.success) return null;
  return parsed.data.map((f) => ({ ...f, category: "image", detected_by: "image" }));
}

/** Đọc `image_flags` của 1 ảnh, chỉ trong workspace của người gọi (không tin workspace từ trình duyệt). */
export async function loadAssetImageFlags(
  db: SupabaseClient,
  workspaceId: string,
  assetId: string,
): Promise<CheckFlag[] | null> {
  try {
    const { data, error } = await db
      .from("assets")
      .select("image_flags")
      .eq("id", assetId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (error || !data) return null;
    return parseStoredImageFlags((data as { image_flags?: unknown }).image_flags);
  } catch {
    return null;
  }
}

/**
 * Chọn cờ ảnh đưa vào bước 4 cho từng bản Facebook/Instagram:
 * - server đọc được cờ (kể cả `[]`) → dùng cờ ở server, bỏ cờ trình duyệt gửi lên;
 * - server chưa có dữ liệu (`null`, vd Ngân chưa ghi cột) → giữ cờ trình duyệt gửi (đã có cờ "chưa kiểm được", PR #56).
 */
export function resolveImageFlagsByRef(
  refs: readonly { ref: string; channel: string }[],
  serverFlags: CheckFlag[] | null,
  clientFlags: Readonly<Record<string, CheckFlag[]>> | undefined,
): Record<string, CheckFlag[]> | undefined {
  if (serverFlags === null) return clientFlags;
  const map: Record<string, CheckFlag[]> = {};
  for (const r of refs) {
    if (r.channel !== "facebook" && r.channel !== "instagram") continue;
    if (serverFlags.length > 0) map[r.ref] = serverFlags.map((f) => ({ ...f }));
  }
  return map;
}
