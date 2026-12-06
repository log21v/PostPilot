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
): Promise<{ drafts: DraftMedia[]; videoAssetIds: Set<string> }> {
  const empty = { drafts: [] as DraftMedia[], videoAssetIds: new Set<string>() };
  const relevant = variants.filter((v) => v.channel === "tiktok" || v.channel === "instagram");
  if (!relevant.some((v) => v.channel === "tiktok") || !relevant.some((v) => v.channel === "instagram")) return empty;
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
      .select("id,kind,mime_type")
      .eq("workspace_id", workspaceId)
      .in("id", allIds);
    if (assetError || !assets) return empty;
    const videoAssetIds = new Set(
      (assets as { id: string; kind: string | null; mime_type: string | null }[])
        .filter((a) => a.kind === "video" || (a.mime_type ?? "").startsWith("video/"))
        .map((a) => a.id),
    );
    return { drafts, videoAssetIds };
  } catch {
    return empty;
  }
}
