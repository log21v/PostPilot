// Người giữ: Thùy (C16, tab Kết quả, 06/12/2026). Lấy số liệu mới cho mọi bài đã đăng Facebook/Instagram
// của 1 workspace rồi lưu 1 bản ghi metric_snapshots cho mỗi bài. Hàm gọi phải kiểm Membership trước.
// Token chỉ giải mã ở server, không trả ra ngoài. TikTok chưa có quyền đọc số liệu nên bỏ qua.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { decryptToken } from "@/lib/supabase/crypto";
import { fetchPostMetrics, type MetricsFailureReason, type PostMetricsResult } from "./graphMetrics";

type MetaChannel = "facebook" | "instagram";
const META_CHANNELS: readonly MetaChannel[] = ["facebook", "instagram"];

/** Không lấy lại nếu lần trước mới cách chưa tới 60 giây (tránh bấm liên tục làm Meta giới hạn). */
export const MIN_REFRESH_INTERVAL_MS = 60_000;
const CONCURRENCY = 3;

export interface RefreshSummary {
  status: "done" | "too_soon" | "nothing";
  updated: number;
  failed: number;
  /** Kênh có token hỏng/hết hạn: cần kết nối lại. */
  tokenProblem: MetaChannel[];
  /** Kênh đọc được tương tác nhưng không đọc được lượt xem (thiếu quyền insights). */
  insightsDenied: MetaChannel[];
  /** Kênh chưa kết nối mà có bài cần lấy số. */
  notConnected: MetaChannel[];
  capturedAt: string | null;
}

interface RecordRow {
  id: string;
  variant_id: string;
  channel: MetaChannel;
  platform_post_id: string;
}

export interface RefreshDeps {
  fetch?: typeof fetch;
  now?: () => Date;
  decrypt?: (encrypted: string) => string;
  version?: string;
}

async function runLimited<T, R>(items: readonly T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function lane() {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return results;
}

export async function refreshWorkspaceMetrics(
  db: SupabaseClient,
  workspaceId: string,
  deps: RefreshDeps = {},
): Promise<RefreshSummary> {
  const now = deps.now?.() ?? new Date();
  const empty: RefreshSummary = {
    status: "nothing",
    updated: 0,
    failed: 0,
    tokenProblem: [],
    insightsDenied: [],
    notConnected: [],
    capturedAt: null,
  };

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

  const { data: recordRows, error: recordError } = await db
    .from("publish_records")
    .select("id,variant_id,channel,platform_post_id")
    .eq("workspace_id", workspaceId)
    .eq("status", "success")
    .in("channel", [...META_CHANNELS])
    .not("platform_post_id", "is", null);
  if (recordError) throw new Error("Không đọc được danh sách bài đã đăng.");
  const records = (recordRows ?? []) as RecordRow[];
  if (records.length === 0) return empty;

  const { data: connRows, error: connError } = await db
    .from("channel_connections")
    .select("channel,token_encrypted,token_expires_at")
    .eq("workspace_id", workspaceId)
    .eq("status", "active")
    .in("channel", [...META_CHANNELS]);
  if (connError) throw new Error("Không đọc được kết nối kênh.");

  const decrypt = deps.decrypt ?? decryptToken;
  const tokens = new Map<MetaChannel, string>();
  const tokenProblem = new Set<MetaChannel>();
  for (const conn of (connRows ?? []) as { channel: MetaChannel; token_encrypted: string; token_expires_at: string | null }[]) {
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

  const notConnected = new Set<MetaChannel>();
  const runnable = records.filter((r) => {
    if (tokens.has(r.channel)) return true;
    if (!tokenProblem.has(r.channel)) notConnected.add(r.channel);
    return false;
  });

  const version = deps.version ?? serverEnv().META_GRAPH_VERSION;
  const results = await runLimited(runnable, CONCURRENCY, (r) =>
    fetchPostMetrics({
      channel: r.channel,
      platformPostId: r.platform_post_id,
      accessToken: tokens.get(r.channel)!,
      version,
      fetch: deps.fetch,
    }),
  );

  const capturedAt = now.toISOString();
  const insightsDenied = new Set<MetaChannel>();
  const failures: MetricsFailureReason[] = [];
  const rows: Record<string, unknown>[] = [];
  runnable.forEach((r, i) => {
    const res: PostMetricsResult = results[i];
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

  if (rows.length > 0) {
    const { error: insertError } = await db.from("metric_snapshots").insert(rows);
    if (insertError) throw new Error("Không lưu được số liệu.");
  }

  return {
    status: "done",
    updated: rows.length,
    failed: failures.length,
    tokenProblem: [...tokenProblem],
    insightsDenied: [...insightsDenied],
    notConnected: [...notConnected],
    capturedAt: rows.length > 0 ? capturedAt : null,
  };
}
