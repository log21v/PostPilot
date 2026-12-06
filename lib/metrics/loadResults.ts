// Người giữ: Thùy (C16, tab Kết quả). Đọc bài đã đăng + số liệu bài + số liệu tài khoản theo ngày
// + trạng thái đồng bộ định kỳ cho tab Kết quả. Hàm gọi phải kiểm Membership trước. Chỉ đọc DB, không gọi mạng.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountDailyRow, PublishedPost, ResultChannel, SnapshotRow } from "./summary";
import { parseScopeList } from "./tiktokMetrics";

const CHANNELS: readonly ResultChannel[] = ["facebook", "instagram", "tiktok"];
const SNAPSHOT_LIMIT = 3000;
const ACCOUNT_DAILY_LIMIT = 2500;

export interface WorkspaceSyncInfo {
  lastSyncedAt: string | null;
  lastError: string | null;
  permissionDeniedChannels: ResultChannel[];
}

export interface StoredResults {
  posts: PublishedPost[];
  snapshots: SnapshotRow[];
  accountDaily: AccountDailyRow[];
  syncInfo: WorkspaceSyncInfo;
  tiktokStatsMissing: boolean;
  tiktokVideoScopeMissing: boolean;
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
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function isMissingTableOrColumn(err: { code?: string; message?: string } | null | undefined): boolean {
  return err?.code === "42P01" || err?.code === "42703" || Boolean(err?.message?.includes("does not exist"));
}

export async function loadStoredResults(db: SupabaseClient, workspaceId: string): Promise<StoredResults> {
  const { data: recordRows, error } = await db
    .from("publish_records")
    .select("id,channel,published_at,created_at,variants(body,asset_ids)")
    .eq("workspace_id", workspaceId)
    .eq("status", "success")
    .order("published_at", { ascending: false });
  if (error) throw new Error("Không đọc được danh sách bài đã đăng.");

  const rawPosts = ((recordRows ?? []) as RecordRow[])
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

  // Kiểm tra asset nào là video để thống kê số lượng video
  const assetIds = [...new Set(rawPosts.map((p) => p.assetId).filter((id): id is string => Boolean(id)))];
  const videoAssetIds = new Set<string>();
  if (assetIds.length > 0) {
    const { data: assets } = await db
      .from("assets")
      .select("id,kind,mime_type")
      .eq("workspace_id", workspaceId)
      .in("id", assetIds);
    for (const a of (assets ?? []) as { id: string; kind: string | null; mime_type: string | null }[]) {
      if (a.kind === "video" || (a.mime_type ?? "").startsWith("video/")) {
        videoAssetIds.add(a.id);
      }
    }
  }

  const posts: PublishedPost[] = rawPosts.map((p) => ({
    ...p,
    isVideo: p.channel === "tiktok" || (p.assetId !== null && videoAssetIds.has(p.assetId)),
  }));

  // Đọc snapshots bài đăng
  let schemaOutdated = false;
  let snapRows: Record<string, unknown>[] = [];
  if (posts.length > 0) {
    const full = await db
      .from("metric_snapshots")
      .select("publish_record_id,captured_at,views,reach,likes,comments,shares,saves,permalink")
      .eq("workspace_id", workspaceId)
      .order("captured_at", { ascending: false })
      .limit(SNAPSHOT_LIMIT);
    if (full.error) {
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

  // Đọc chuỗi ngày cấp tài khoản (180 ngày gần nhất để đủ so sánh 90 ngày với 90 ngày trước)
  const cutoffDay = new Date(Date.now() - 185 * 86_400_000).toISOString().slice(0, 10);
  let accountDaily: AccountDailyRow[] = [];
  try {
    const accRes = await db
      .from("account_metric_daily")
      .select("platform,metric,day,value,fetched_at")
      .eq("workspace_id", workspaceId)
      .gte("day", cutoffDay)
      .order("day", { ascending: true })
      .limit(ACCOUNT_DAILY_LIMIT);
    if (!accRes.error && Array.isArray(accRes.data)) {
      accountDaily = (accRes.data as Record<string, unknown>[])
        .filter((r) => (CHANNELS as readonly string[]).includes(String(r.platform)))
        .map((r) => ({
          platform: r.platform as ResultChannel,
          metric: String(r.metric),
          day: String(r.day).slice(0, 10),
          value: n(r.value),
          fetchedAt: typeof r.fetched_at === "string" ? r.fetched_at : undefined,
        }));
    }
  } catch {
    // Bỏ qua nếu chưa chạy migration 0018
  }

  // Đọc trạng thái đồng bộ định kỳ & danh sách kênh thật sự bị từ chối quyền
  let syncInfo: WorkspaceSyncInfo = {
    lastSyncedAt: null,
    lastError: null,
    permissionDeniedChannels: [],
  };
  try {
    const syncRes = await db
      .from("workspace_metrics_sync")
      .select("last_synced_at,last_error,permission_denied_channels")
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (!syncRes.error && syncRes.data) {
      const d = syncRes.data as {
        last_synced_at?: string | null;
        last_error?: string | null;
        permission_denied_channels?: unknown;
      };
      const denied = Array.isArray(d.permission_denied_channels)
        ? d.permission_denied_channels.filter((c): c is ResultChannel =>
            (CHANNELS as readonly string[]).includes(String(c)),
          )
        : [];
      syncInfo = {
        lastSyncedAt: d.last_synced_at ?? null,
        lastError: d.last_error ?? null,
        permissionDeniedChannels: denied,
      };
    } else if (syncRes.error && !isMissingTableOrColumn(syncRes.error)) {
      console.warn("[so-lieu] sync_info_read_failed", { code: syncRes.error.code });
    }
  } catch {
    // Bỏ qua nếu chưa chạy migration 0018
  }

  // Kiểm tra scope TikTok hiện có để hiện ghi chú rõ ràng nếu thiếu user.info.stats hoặc video.list
  let tiktokStatsMissing = false;
  let tiktokVideoScopeMissing = false;
  try {
    const ttConn = await db
      .from("channel_connections")
      .select("granted_scope")
      .eq("workspace_id", workspaceId)
      .eq("channel", "tiktok")
      .eq("status", "active")
      .maybeSingle();
    if (!ttConn.error && ttConn.data) {
      const scopes = parseScopeList((ttConn.data as { granted_scope?: string | null }).granted_scope);
      if (scopes.size > 0) {
        tiktokStatsMissing = !scopes.has("user.info.stats");
        tiktokVideoScopeMissing = !scopes.has("video.list");
      } else {
        tiktokStatsMissing = true;
      }
    }
  } catch {
    // Không chặn tải trang
  }

  return {
    posts,
    snapshots,
    accountDaily,
    syncInfo,
    tiktokStatsMissing,
    tiktokVideoScopeMissing,
    schemaOutdated,
  };
}
