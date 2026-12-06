// Người giữ: Thùy (C16, tab Kết quả). Lấy số liệu mới cho bài đã đăng (Facebook, Instagram, TikTok)
// và số liệu cấp Page/tài khoản theo ngày (90 ngày) rồi lưu metric_snapshots + account_metric_daily.
// Hàm gọi từ UI phải kiểm Membership trước; hàm cron chạy qua service_role.
// Token chỉ giải mã ở server, không bao giờ log hoặc trả ra ngoài.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { ensureValidTikTokAccessToken } from "@/lib/publish/tiktokOAuth";
import { decryptToken } from "@/lib/supabase/crypto";
import {
  fetchFacebookPageMetrics,
  fetchInstagramAccountMetrics,
  type AccountDailyPoint,
} from "./accountMetrics";
import { fetchPostMetrics, type MetricsFailureReason, type PostMetricsResult } from "./graphMetrics";
import {
  TIKTOK_PRIVATE_SANDBOX_NOTE,
  fetchTikTokMetrics,
  isValidTikTokVideoId,
  matchTikTokVideoForPost,
} from "./tiktokMetrics";

export type SyncChannel = "facebook" | "instagram" | "tiktok";
const ALL_CHANNELS: readonly SyncChannel[] = ["facebook", "instagram", "tiktok"];

/** Không lấy lại thủ công nếu lần trước mới cách chưa tới 60 giây (tránh bấm liên tục làm Meta giới hạn). */
export const MIN_REFRESH_INTERVAL_MS = 60_000;
const CONCURRENCY = 3;
const DEFAULT_SYNC_INTERVAL_MINUTES = 10;
const DEFAULT_SYNC_LIMIT = 2;

export interface RefreshSummary {
  status: "done" | "too_soon" | "nothing";
  updated: number;
  failed: number;
  accountPointsSaved: number;
  /** Kênh có token hỏng/hết hạn: cần kết nối lại. */
  tokenProblem: SyncChannel[];
  /** Kênh thật sự bị Meta từ chối quyền insights (mã 10/200/403). */
  insightsDenied: SyncChannel[];
  /** Kênh chưa kết nối mà có bài cần lấy số. */
  notConnected: SyncChannel[];
  /** Lý do lỗi ngắn khác (nếu có). */
  otherError: string | null;
  capturedAt: string | null;
}

interface RecordRow {
  id: string;
  variant_id: string;
  channel: SyncChannel;
  platform_post_id: string;
  published_at?: string | null;
}

interface ConnectionRow {
  id?: string;
  channel: SyncChannel;
  page_id?: string | null;
  ig_id?: string | null;
  token_encrypted: string;
  token_expires_at: string | null;
  refresh_token_encrypted?: string | null;
  refresh_token_expires_at?: string | null;
  granted_scope?: string | null;
}

export interface RefreshDeps {
  fetch?: typeof fetch;
  now?: () => Date;
  decrypt?: (encrypted: string) => string;
  version?: string;
  /** Bỏ qua giới hạn 60s (dùng cho đồng bộ tự động qua cron). */
  skipCooldown?: boolean;
  /** Chỉ lấy bài đăng trong N ngày gần nhất (vd 90 cho cron). */
  lookbackDays?: number;
  /** Mốc thời gian (ms epoch) dừng sớm để tôn trọng giới hạn thời gian serverless. */
  deadlineMs?: number;
}

async function runLimited<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
  shouldStop?: () => boolean,
): Promise<(R | undefined)[]> {
  const results = new Array<R | undefined>(items.length);
  let next = 0;
  async function lane() {
    while (next < items.length) {
      if (shouldStop?.()) break;
      const i = next++;
      results[i] = await worker(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return results;
}

function isMissingRelationError(err: { code?: string; message?: string } | null | undefined): boolean {
  return err?.code === "42P01" || err?.code === "42703" || Boolean(err?.message?.includes("does not exist"));
}

async function saveAccountDailyPoints(
  db: SupabaseClient,
  workspaceId: string,
  points: readonly AccountDailyPoint[],
  fetchedAt: string,
): Promise<number> {
  if (points.length === 0) return 0;
  // Gộp trùng (platform, metric, day) giữ giá trị cuối cùng
  const dedup = new Map<string, AccountDailyPoint>();
  for (const pt of points) {
    dedup.set(`${pt.platform}:${pt.metric}:${pt.day}`, pt);
  }
  const rows = [...dedup.values()].map((pt) => ({
    workspace_id: workspaceId,
    platform: pt.platform,
    metric: pt.metric,
    day: pt.day,
    value: pt.value,
    fetched_at: fetchedAt,
  }));

  try {
    const { error } = await db
      .from("account_metric_daily")
      .upsert(rows, { onConflict: "workspace_id,platform,metric,day" });
    if (error) {
      if (!isMissingRelationError(error)) {
        console.warn("[metrics] account_daily_upsert_failed", { code: error.code });
      }
      return 0;
    }
    return rows.length;
  } catch {
    return 0;
  }
}

async function recordWorkspaceSyncState(
  db: SupabaseClient,
  workspaceId: string,
  state: {
    lastSyncedAt: string | null;
    lastError: string | null;
    permissionDeniedChannels: SyncChannel[];
  },
): Promise<void> {
  try {
    const { error } = await db.from("workspace_metrics_sync").upsert(
      {
        workspace_id: workspaceId,
        last_synced_at: state.lastSyncedAt,
        last_error: state.lastError,
        locked_until: null,
        permission_denied_channels: state.permissionDeniedChannels,
      },
      { onConflict: "workspace_id" },
    );
    if (error && !isMissingRelationError(error)) {
      console.warn("[metrics] sync_state_upsert_failed", { code: error.code });
    }
  } catch {
    // Bỏ qua nếu migration 0018 chưa chạy
  }
}

export async function refreshWorkspaceMetrics(
  db: SupabaseClient,
  workspaceId: string,
  deps: RefreshDeps = {},
): Promise<RefreshSummary> {
  const now = deps.now?.() ?? new Date();
  const isOverDeadline = () => typeof deps.deadlineMs === "number" && Date.now() >= deps.deadlineMs;
  const empty: RefreshSummary = {
    status: "nothing",
    updated: 0,
    failed: 0,
    accountPointsSaved: 0,
    tokenProblem: [],
    insightsDenied: [],
    notConnected: [],
    otherError: null,
    capturedAt: null,
  };

  if (!deps.skipCooldown) {
    const { data: last } = await db
      .from("metric_snapshots")
      .select("captured_at")
      .eq("workspace_id", workspaceId)
      .order("captured_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const lastAt = last?.captured_at ? Date.parse(last.captured_at as string) : NaN;
    if (Number.isFinite(lastAt) && now.getTime() - lastAt < MIN_REFRESH_INTERVAL_MS) {
      return { ...empty, status: "too_soon", capturedAt: last!.captured_at as string };
    }
  }

  let recordQuery = db
    .from("publish_records")
    .select("id,variant_id,channel,platform_post_id,published_at")
    .eq("workspace_id", workspaceId)
    .eq("status", "success")
    .in("channel", [...ALL_CHANNELS])
    .not("platform_post_id", "is", null);

  if (typeof deps.lookbackDays === "number" && deps.lookbackDays > 0) {
    const cutoffIso = new Date(now.getTime() - deps.lookbackDays * 86_400_000).toISOString();
    recordQuery = recordQuery.gte("published_at", cutoffIso);
  }

  const { data: recordRows, error: recordError } = await recordQuery;
  if (recordError) throw new Error("Không đọc được danh sách bài đã đăng.");
  const records = (recordRows ?? []) as RecordRow[];

  const { data: connRows, error: connError } = await db
    .from("channel_connections")
    .select("id,channel,page_id,ig_id,token_encrypted,token_expires_at,refresh_token_encrypted,refresh_token_expires_at,granted_scope")
    .eq("workspace_id", workspaceId)
    .eq("status", "active")
    .in("channel", [...ALL_CHANNELS]);
  if (connError) throw new Error("Không đọc được kết nối kênh.");
  const connections = (connRows ?? []) as ConnectionRow[];

  if (records.length === 0 && connections.length === 0) return empty;

  const decrypt = deps.decrypt ?? decryptToken;
  const tokens = new Map<SyncChannel, string>();
  const connByChannel = new Map<SyncChannel, ConnectionRow>();
  const tokenProblem = new Set<SyncChannel>();

  for (const conn of connections) {
    connByChannel.set(conn.channel, conn);
    if (conn.channel === "tiktok") {
      if (conn.refresh_token_encrypted && !deps.decrypt) {
        try {
          const valid = await ensureValidTikTokAccessToken(db, workspaceId, conn, {
            fetch: deps.fetch,
            now: () => now.getTime(),
          });
          tokens.set("tiktok", valid.accessToken);
        } catch {
          tokenProblem.add("tiktok");
        }
        continue;
      }
      const expires = conn.token_expires_at ? Date.parse(conn.token_expires_at) : NaN;
      if (conn.token_expires_at && (!Number.isFinite(expires) || expires <= now.getTime())) {
        tokenProblem.add("tiktok");
        continue;
      }
      try {
        tokens.set("tiktok", decrypt(conn.token_encrypted));
      } catch {
        tokenProblem.add("tiktok");
      }
      continue;
    }

    const expires = conn.token_expires_at ? Date.parse(conn.token_expires_at) : NaN;
    if (conn.token_expires_at && (!Number.isFinite(expires) || expires <= now.getTime())) {
      tokenProblem.add(conn.channel);
      continue;
    }
    try {
      tokens.set(conn.channel, decrypt(conn.token_encrypted));
    } catch {
      tokenProblem.add(conn.channel);
    }
  }

  const notConnected = new Set<SyncChannel>();
  const metaRunnable: RecordRow[] = [];
  const tiktokRunnable: RecordRow[] = [];

  for (const r of records) {
    if (!tokens.has(r.channel)) {
      if (!tokenProblem.has(r.channel)) notConnected.add(r.channel);
      continue;
    }
    if (r.channel === "tiktok") tiktokRunnable.push(r);
    else metaRunnable.push(r);
  }

  const version = deps.version ?? serverEnv().META_GRAPH_VERSION;
  const capturedAt = now.toISOString();
  const insightsDenied = new Set<SyncChannel>();
  const failures: MetricsFailureReason[] = [];
  const otherErrors: string[] = [];
  const rows: Record<string, unknown>[] = [];
  const accountPoints: AccountDailyPoint[] = [];

  // 1. Lấy số liệu bài đăng Facebook & Instagram
  const fbPageId = connByChannel.get("facebook")?.page_id ?? null;
  if (metaRunnable.length > 0 && !isOverDeadline()) {
    const metaResults = await runLimited(
      metaRunnable,
      CONCURRENCY,
      (r) =>
        fetchPostMetrics({
          channel: r.channel as "facebook" | "instagram",
          platformPostId: r.platform_post_id,
          accessToken: tokens.get(r.channel)!,
          version,
          pageId: r.channel === "facebook" ? fbPageId : null,
          fetch: deps.fetch,
        }),
      isOverDeadline,
    );

    metaRunnable.forEach((r, i) => {
      const res: PostMetricsResult | undefined = metaResults[i];
      if (!res) return;
      if (!res.ok) {
        failures.push(res.reason);
        if (res.reason === "token") tokenProblem.add(r.channel);
        return;
      }
      if (res.metrics.insightsDenied) insightsDenied.add(r.channel);
      rows.push({
        workspace_id: workspaceId,
        publish_record_id: r.id,
        variant_id: r.variant_id,
        views: res.metrics.views,
        reach: res.metrics.reach,
        likes: res.metrics.likes,
        comments: res.metrics.comments,
        shares: res.metrics.shares,
        saves: res.metrics.saves,
        permalink: res.metrics.permalink,
        captured_at: capturedAt,
      });
    });
  }

  // 2. Lấy số liệu video & tài khoản TikTok (nếu kết nối còn hiệu lực).
  // Lỗi TikTok không được làm hỏng đồng bộ Facebook/Instagram.
  const tiktokToken = tokens.get("tiktok");
  if (tiktokToken && !isOverDeadline()) {
    try {
      const ttConn = connByChannel.get("tiktok");
      const ttRes = await fetchTikTokMetrics({
        accessToken: tiktokToken,
        grantedScope: ttConn?.granted_scope ?? null,
        videoIds: tiktokRunnable.map((r) => r.platform_post_id),
        lookbackDays: deps.lookbackDays ?? 90,
        now,
        fetch: deps.fetch,
      });
      if (ttRes.tokenError) {
        tokenProblem.add("tiktok");
        otherErrors.push(...ttRes.errors);
      } else {
        accountPoints.push(...ttRes.accountPoints);
        otherErrors.push(...ttRes.errors);
        const usedVideoIds = new Set<string>();
        let unmatchedPublishIds = 0;
        for (const r of tiktokRunnable) {
          const vm = matchTikTokVideoForPost(
            { platformPostId: r.platform_post_id, publishedAt: r.published_at },
            ttRes.videos,
            ttRes.listedVideos,
            usedVideoIds,
          );
          if (!vm) {
            if (!isValidTikTokVideoId(r.platform_post_id)) unmatchedPublishIds++;
            continue;
          }
          rows.push({
            workspace_id: workspaceId,
            publish_record_id: r.id,
            variant_id: r.variant_id,
            views: vm.views,
            reach: null,
            likes: vm.likes,
            comments: vm.comments,
            shares: vm.shares,
            saves: null,
            permalink: vm.permalink,
            captured_at: capturedAt,
          });
        }
        if (unmatchedPublishIds > 0 && ttRes.errors.length === 0) {
          otherErrors.push(TIKTOK_PRIVATE_SANDBOX_NOTE);
        }
      }
    } catch {
      console.warn("[metrics][tiktok] unexpected_sync_error");
      otherErrors.push("TikTok: chưa đọc được số liệu (lỗi không xác định khi đồng bộ)");
    }
  }

  // 3. Lấy số liệu cấp Page FB & tài khoản IG (90 ngày)
  const accountDays = deps.lookbackDays ?? 90;
  const fbToken = tokens.get("facebook");
  if (fbToken && fbPageId && !tokenProblem.has("facebook") && !isOverDeadline()) {
    const fbPage = await fetchFacebookPageMetrics({
      pageId: fbPageId,
      accessToken: fbToken,
      version,
      days: accountDays,
      now,
      fetch: deps.fetch,
    });
    if (fbPage.tokenError) tokenProblem.add("facebook");
    if (fbPage.insightsDenied) insightsDenied.add("facebook");
    accountPoints.push(...fbPage.points);
    otherErrors.push(...fbPage.errors);
  }

  const igToken = tokens.get("instagram");
  const igUserId = connByChannel.get("instagram")?.ig_id ?? null;
  if (igToken && igUserId && !tokenProblem.has("instagram") && !isOverDeadline()) {
    const igAcc = await fetchInstagramAccountMetrics({
      igUserId,
      accessToken: igToken,
      version,
      days: accountDays,
      now,
      fetch: deps.fetch,
    });
    if (igAcc.tokenError) tokenProblem.add("instagram");
    if (igAcc.insightsDenied) insightsDenied.add("instagram");
    accountPoints.push(...igAcc.points);
    otherErrors.push(...igAcc.errors);
  }

  // 4. Lưu snapshot bài viết và chuỗi ngày tài khoản
  if (rows.length > 0) {
    const { error: insertError } = await db.from("metric_snapshots").insert(rows);
    if (insertError) throw new Error("Không lưu được số liệu.");
  }

  const accountPointsSaved = await saveAccountDailyPoints(db, workspaceId, accountPoints, capturedAt);

  const shortError =
    otherErrors.length > 0
      ? otherErrors[0].slice(0, 240)
      : tokenProblem.size > 0
        ? `Token ${[...tokenProblem].join(", ")} cần kết nối lại`
        : null;

  await recordWorkspaceSyncState(db, workspaceId, {
    lastSyncedAt: capturedAt,
    lastError: shortError,
    permissionDeniedChannels: [...insightsDenied],
  });

  return {
    status: "done",
    updated: rows.length,
    failed: failures.length,
    accountPointsSaved,
    tokenProblem: [...tokenProblem],
    insightsDenied: [...insightsDenied],
    notConnected: [...notConnected],
    otherError: shortError,
    capturedAt: rows.length > 0 || accountPointsSaved > 0 ? capturedAt : null,
  };
}

export interface ScheduledSyncResult {
  claimed: number;
  synced: number;
  failed: number;
  skippedDueToSchema?: boolean;
}

/**
 * Chạy đồng bộ số liệu định kỳ cho tối đa 2 workspace đủ hạn (mặc định 10 phút).
 * Gọi từ /api/cron/publish sau phần đăng bài; tự tôn trọng deadlineMs để không vượt maxDuration.
 */
export async function runScheduledMetricsSync(
  db: SupabaseClient,
  opts: {
    intervalMinutes?: number;
    limit?: number;
    deadlineMs?: number;
    deps?: Omit<RefreshDeps, "skipCooldown" | "lookbackDays" | "deadlineMs">;
  } = {},
): Promise<ScheduledSyncResult> {
  const intervalMinutes = opts.intervalMinutes ?? DEFAULT_SYNC_INTERVAL_MINUTES;
  const limit = opts.limit ?? DEFAULT_SYNC_LIMIT;

  const { data, error } = await db.rpc("claim_workspaces_for_metrics_sync", {
    p_interval_minutes: intervalMinutes,
    p_limit: limit,
  });

  if (error) {
    if (isMissingRelationError(error) || error.code === "42883") {
      return { claimed: 0, synced: 0, failed: 0, skippedDueToSchema: true };
    }
    throw new Error(`Không claim được workspace đồng bộ số liệu (${error.code ?? "unknown"}).`);
  }

  const workspaceIds = ((data ?? []) as { workspace_id?: string }[])
    .map((r) => r.workspace_id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);

  let synced = 0;
  let failed = 0;

  for (const workspaceId of workspaceIds) {
    if (typeof opts.deadlineMs === "number" && Date.now() >= opts.deadlineMs) break;
    try {
      await refreshWorkspaceMetrics(db, workspaceId, {
        ...opts.deps,
        skipCooldown: true,
        lookbackDays: 90,
        deadlineMs: opts.deadlineMs,
      });
      synced++;
    } catch (err) {
      failed++;
      const msg = err instanceof Error ? err.message.slice(0, 160) : "Lỗi đồng bộ số liệu";
      console.error("[cron][metrics_sync] workspace_failed", { workspaceId, message: msg });
      await recordWorkspaceSyncState(db, workspaceId, {
        lastSyncedAt: new Date().toISOString(),
        lastError: msg,
        permissionDeniedChannels: [],
      });
    }
  }

  return { claimed: workspaceIds.length, synced, failed };
}
