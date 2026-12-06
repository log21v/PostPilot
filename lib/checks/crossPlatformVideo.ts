// Người giữ: Thùy. Giấy 2.20 T4 (Long 06/12/2026): cùng một video đăng cả TikTok và Instagram → cảnh báo.
// Lý do: video tải về từ TikTok thường còn logo/watermark TikTok; Instagram chặn đề xuất nội dung có watermark
// nền tảng khác (Instagram §2 ý 2). Mức "Nên xem lại" (review), bỏ qua được. Cờ gắn vào bản Instagram.
// Không gọi AI (không đọc khung hình): chỉ so mã video giữa bản TikTok và bản Instagram của cùng một bài.
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatPolicySource, POLICY_SOURCES } from "@/lib/policy";
import type { CheckFlag } from "./types";

export interface DraftMedia {
  ref: string;
  channel: string;
  assetIds: readonly string[];
}

/** Tỉ lệ Instagram sau khi xử lý: ảnh dọc hơn 4:5 bị cắt về 4:5, ngang hơn 1.91:1 bị cắt về 1.91:1 (lib/image/channel.ts). */
export function instagramProcessedRatio(width: number, height: number): number {
  return Math.min(1.91, Math.max(0.8, width / height));
}

/**
 * IG_CAROUSEL_MIXED_RATIO (Long 07/12/2026, mục #4: để ý kỹ Instagram, ngang/dọc/vuông):
 * Instagram cắt mọi ảnh trong bộ nhiều ảnh theo tỉ lệ của ảnh đầu tiên. Bộ ảnh trộn ngang với dọc/vuông thì
 * ảnh sau bị cắt mất nội dung → cảnh báo "Nên xem lại", bỏ qua được. Lệch dưới 3% coi như cùng tỉ lệ.
 */
export function checkInstagramCarouselRatios(
  drafts: readonly DraftMedia[],
  dims: ReadonlyMap<string, { width: number; height: number }>,
): Map<string, CheckFlag[]> {
  const out = new Map<string, CheckFlag[]>();
  for (const d of drafts) {
    if (d.channel !== "instagram" || d.assetIds.length < 2) continue;
    const ratios = d.assetIds
      .map((id) => dims.get(id))
      .filter((v): v is { width: number; height: number } => Boolean(v && v.width > 0 && v.height > 0))
      .map((v) => instagramProcessedRatio(v.width, v.height));
    if (ratios.length < 2) continue;
    const first = ratios[0];
    if (ratios.every((r) => Math.abs(r - first) / first < 0.03)) continue;
    out.set(d.ref, [
      {
        rule_id: "IG_CAROUSEL_MIXED_RATIO",
        category: "platform_spec",
        severity: "review",
        evidence: `Bộ ${d.assetIds.length} ảnh có tỉ lệ khác nhau`,
        explanation:
          "Instagram cắt mọi ảnh trong bộ nhiều ảnh theo tỉ lệ của ảnh đầu tiên, nên ảnh ngang lẫn ảnh dọc hoặc vuông sẽ bị cắt mất nội dung.",
        suggestion: "Dùng cùng một tỉ lệ cho mọi ảnh trong bộ (ví dụ cùng 4:5 hoặc cùng 1:1), hoặc đưa ảnh quan trọng nhất lên đầu.",
        overridable: true,
        detected_by: "code",
        policy_source: formatPolicySource(POLICY_SOURCES.igLimits),
      },
    ]);
  }
  return out;
}

/** IG_CROSSPOST_VIDEO: trả cờ theo ref bản Instagram có video trùng với bản TikTok. */
export function checkCrossPlatformVideo(
  drafts: readonly DraftMedia[],
  videoAssetIds: ReadonlySet<string>,
): Map<string, CheckFlag[]> {
  const out = new Map<string, CheckFlag[]>();
  const tiktokVideos = new Set(
    drafts.filter((d) => d.channel === "tiktok").flatMap((d) => d.assetIds.filter((id) => videoAssetIds.has(id))),
  );
  if (tiktokVideos.size === 0) return out;
  for (const d of drafts) {
    if (d.channel !== "instagram") continue;
    const shared = d.assetIds.filter((id) => tiktokVideos.has(id));
    if (shared.length === 0) continue;
    out.set(d.ref, [
      {
        rule_id: "IG_CROSSPOST_VIDEO",
        category: "platform_spec",
        severity: "review",
        evidence: "Video dùng chung cho TikTok và Instagram",
        explanation:
          "Bài Instagram dùng chung video với bản TikTok. Nếu video còn logo TikTok (ví dụ tải về từ TikTok), Instagram sẽ hạn chế đề xuất bài.",
        suggestion: "Kiểm tra video không có logo TikTok hoặc CapCut; nên dùng bản xuất gốc chưa có logo cho Instagram.",
        overridable: true,
        detected_by: "code",
        policy_source: formatPolicySource(POLICY_SOURCES.igWatermark),
      },
    ]);
  }
  return out;
}

/** Gắn thêm cờ theo ref vào kết quả kiểm, tính lại `blocking`/`needs_review`. Không trùng cờ đã có cùng rule_id. */
export function addFlagsToReviews<R extends { ref: string; flags: CheckFlag[]; blocking: boolean; needs_review: boolean }>(
  reviews: readonly R[],
  extra: ReadonlyMap<string, CheckFlag[]>,
): R[] {
  if (extra.size === 0) return [...reviews];
  return reviews.map((r) => {
    const add = (extra.get(r.ref) ?? []).filter((f) => !r.flags.some((g) => g.rule_id === f.rule_id));
    if (add.length === 0) return r;
    const flags = [...r.flags, ...add];
    return {
      ...r,
      flags,
      blocking: flags.some((f) => f.severity === "block"),
      needs_review: flags.some((f) => f.severity === "review"),
    };
  });
}

/**
 * Đọc ảnh/video đã gắn của các bản nháp đã lưu (lọc theo workspace) và tập mã là video.
 * Lỗi đọc DB → trả rỗng (không chặn bước kiểm vì một cảnh báo phụ).
 */
export async function loadDraftMedia(
  db: SupabaseClient,
  workspaceId: string,
  variants: readonly { variantId: string; ref: string; channel: string }[],
): Promise<{
  drafts: DraftMedia[];
  videoAssetIds: Set<string>;
  dims: Map<string, { width: number; height: number }>;
}> {
  const empty = {
    drafts: [] as DraftMedia[],
    videoAssetIds: new Set<string>(),
    dims: new Map<string, { width: number; height: number }>(),
  };
  const relevant = variants.filter((v) => v.channel === "tiktok" || v.channel === "instagram");
  // Cần bản Instagram (T4 so với TikTok; mục #4 kiểm bộ nhiều ảnh Instagram).
  if (!relevant.some((v) => v.channel === "instagram")) return empty;
  try {
    const { data: rows, error } = await db
      .from("variants")
      .select("id,asset_ids")
      .eq("workspace_id", workspaceId)
      .in(
        "id",
        relevant.map((v) => v.variantId),
      );
    if (error || !rows) return empty;
    const assetsById = new Map((rows as { id: string; asset_ids: string[] | null }[]).map((r) => [r.id, r.asset_ids ?? []]));
    const drafts = relevant.map((v) => ({ ref: v.ref, channel: v.channel, assetIds: assetsById.get(v.variantId) ?? [] }));
    const allIds = [...new Set(drafts.flatMap((d) => d.assetIds))];
    if (allIds.length === 0) return empty;
    const { data: assets, error: assetError } = await db
      .from("assets")
      .select("id,kind,mime_type,width,height")
      .eq("workspace_id", workspaceId)
      .in("id", allIds);
    if (assetError || !assets) return empty;
    const assetRows = assets as { id: string; kind: string | null; mime_type: string | null; width: number | null; height: number | null }[];
    const videoAssetIds = new Set(
      assetRows.filter((a) => a.kind === "video" || (a.mime_type ?? "").startsWith("video/")).map((a) => a.id),
    );
    const dims = new Map(
      assetRows
        .filter((a) => typeof a.width === "number" && typeof a.height === "number")
        .map((a) => [a.id, { width: a.width as number, height: a.height as number }] as const),
    );
    return { drafts, videoAssetIds, dims };
  } catch {
    return empty;
  }
}
