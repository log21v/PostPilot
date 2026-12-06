// Người giữ: Thùy (C16, tab Kết quả, 06/12/2026). Đọc bài đã đăng + số liệu đã lưu cho tab Kết quả.
// Hàm gọi phải kiểm Membership trước. Chỉ đọc DB, không gọi Meta.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublishedPost, ResultChannel, SnapshotRow } from "./summary";

const CHANNELS: readonly ResultChannel[] = ["facebook", "instagram", "tiktok"];
const SNAPSHOT_LIMIT = 3000;

export interface StoredResults {
  posts: PublishedPost[];
  snapshots: SnapshotRow[];
  /** Chưa chạy migration 0015 (thiếu cột views/permalink): vẫn hiện số cũ, nhưng chưa lưu được số mới. */
  schemaOutdated: boolean;
}

type RecordRow = {
  id: string;
  channel: string;
  published_at: string | null;
  created_at: string;
  variants: { body: string | null; asset_ids: string[] | null } | { body: string | null; asset_ids: string[] | null }[] | null;
};

function n(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export async function loadStoredResults(db: SupabaseClient, workspaceId: string): Promise<StoredResults> {
  const { data: recordRows, error } = await db
    .from("publish_records")
    .select("id,channel,published_at,created_at,variants(body,asset_ids)")
    .eq("workspace_id", workspaceId)
    .eq("status", "success")
    .order("published_at", { ascending: false });
  if (error) throw new Error("Không đọc được danh sách bài đã đăng.");

  const posts: PublishedPost[] = ((recordRows ?? []) as RecordRow[])
    .filter((r) => (CHANNELS as readonly string[]).includes(r.channel))
    .map((r) => {
      const variant = Array.isArray(r.variants) ? r.variants[0] : r.variants;
      return {
        recordId: r.id,
        channel: r.channel as ResultChannel,
        publishedAt: r.published_at ?? r.created_at,
        text: variant?.body ?? "",
        assetId: variant?.asset_ids?.[0] ?? null,
      };
    });

  if (posts.length === 0) return { posts, snapshots: [], schemaOutdated: false };

  let schemaOutdated = false;
  let snapRows: Record<string, unknown>[] = [];
  const full = await db
    .from("metric_snapshots")
    .select("publish_record_id,captured_at,views,reach,likes,comments,shares,saves,permalink")
    .eq("workspace_id", workspaceId)
    .order("captured_at", { ascending: false })
    .limit(SNAPSHOT_LIMIT);
  if (full.error) {
    // 42703: cột chưa có (chưa chạy 0015). Đọc bằng các cột cũ.
    if (full.error.code !== "42703") throw new Error("Không đọc được số liệu đã lưu.");
    schemaOutdated = true;
    const legacy = await db
      .from("metric_snapshots")
      .select("publish_record_id,captured_at,reach,likes,comments,shares,saves")
      .eq("workspace_id", workspaceId)
      .order("captured_at", { ascending: false })
      .limit(SNAPSHOT_LIMIT);
    if (legacy.error) throw new Error("Không đọc được số liệu đã lưu.");
    snapRows = (legacy.data ?? []) as Record<string, unknown>[];
  } else {
    snapRows = (full.data ?? []) as Record<string, unknown>[];
  }

  const snapshots: SnapshotRow[] = snapRows.map((s) => ({
    recordId: String(s.publish_record_id),
    capturedAt: String(s.captured_at),
    views: n(s.views),
    reach: n(s.reach),
    likes: n(s.likes),
    comments: n(s.comments),
    shares: n(s.shares),
    saves: n(s.saves),
    permalink: typeof s.permalink === "string" ? s.permalink : null,
  }));

  return { posts, snapshots, schemaOutdated };
}
