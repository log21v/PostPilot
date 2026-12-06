// Đọc số liệu video và tài khoản TikTok (v2 API).
// - Video đã đăng qua app: dùng video/query (fallback video/list) khi kết nối có scope video.list.
// - Người theo dõi: dùng user/info khi có scope user.info.stats (nếu không có → trả cờ thiếu scope, không bịa số).
// Không bao giờ log accessToken.
import { parseMetricNumber, type MetricValue } from "./graphMetrics";
import type { AccountDailyPoint } from "./accountMetrics";
import { vnDayKey } from "./summary";

const TIKTOK_API_ORIGIN = "https://open.tiktokapis.com";
const VIDEO_QUERY_FIELDS = "id,view_count,like_count,comment_count,share_count,share_url";
const USER_STATS_FIELDS = "open_id,follower_count,likes_count,video_count";
const TIMEOUT_MS = 20_000;
const QUERY_BATCH_SIZE = 20;

export interface TikTokVideoMetrics {
  videoId: string;
  views: MetricValue;
  likes: MetricValue;
  comments: MetricValue;
  shares: MetricValue;
  permalink: string | null;
}

export interface TikTokMetricsResult {
  videos: Map<string, TikTokVideoMetrics>;
  accountPoints: AccountDailyPoint[];
  tokenError: boolean;
  missingVideoListScope: boolean;
  missingStatsScope: boolean;
  errors: string[];
}

export function parseScopeList(raw: string | null | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export function normalizeTikTokPermalink(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:") return null;
    if (!/(^|\.)tiktok\.com$/.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function isTikTokTokenError(status: number, errCode: string | undefined): boolean {
  if (status === 401) return true;
  return errCode === "access_token_invalid" || errCode === "token_expired" || errCode === "invalid_token";
}

function isTikTokScopeError(status: number, errCode: string | undefined): boolean {
  if (status === 403) return true;
  return errCode === "scope_not_authorized" || errCode === "scope_permission_missed";
}

function parseVideoItems(rawVideos: unknown): TikTokVideoMetrics[] {
  if (!Array.isArray(rawVideos)) return [];
  const out: TikTokVideoMetrics[] = [];
  for (const item of rawVideos) {
    if (typeof item !== "object" || item === null) continue;
    const v = item as Record<string, unknown>;
    const id = typeof v.id === "string" && v.id.trim() ? v.id.trim() : null;
    if (!id) continue;
    out.push({
      videoId: id,
      views: parseMetricNumber(v.view_count),
      likes: parseMetricNumber(v.like_count),
      comments: parseMetricNumber(v.comment_count),
      shares: parseMetricNumber(v.share_count),
      permalink: normalizeTikTokPermalink(v.share_url),
    });
  }
  return out;
}

export async function fetchTikTokMetrics(opts: {
  accessToken: string;
  grantedScope?: string | null;
  videoIds: readonly string[];
  now?: Date;
  fetch?: typeof fetch;
}): Promise<TikTokMetricsResult> {
  const result: TikTokMetricsResult = {
    videos: new Map(),
    accountPoints: [],
    tokenError: false,
    missingVideoListScope: false,
    missingStatsScope: false,
    errors: [],
  };
  if (!opts.accessToken.trim()) return result;

  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const scopes = parseScopeList(opts.grantedScope);
  const hasScopeInfo = scopes.size > 0;
  const canReadVideos = !hasScopeInfo || scopes.has("video.list");
  const canReadStats = scopes.has("user.info.stats");

  if (!canReadVideos) {
    result.missingVideoListScope = true;
  }
  if (!canReadStats) {
    result.missingStatsScope = true;
  }

  const cleanIds = [...new Set(opts.videoIds.map((id) => id.trim()).filter(Boolean))];

  // 1. Lấy số liệu video qua video/query (từng nhóm tối đa 20 video_ids)
  if (canReadVideos && cleanIds.length > 0) {
    for (let i = 0; i < cleanIds.length; i += QUERY_BATCH_SIZE) {
      const batch = cleanIds.slice(i, i + QUERY_BATCH_SIZE);
      try {
        const res = await doFetch(`${TIKTOK_API_ORIGIN}/v2/video/query/?fields=${VIDEO_QUERY_FIELDS}`, {
          method: "POST",
          headers: {
            authorization: `Bearer ${opts.accessToken}`,
            "content-type": "application/json; charset=UTF-8",
          },
          body: JSON.stringify({ filters: { video_ids: batch } }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const body = (await res.json().catch(() => null)) as {
          data?: { videos?: unknown };
          error?: { code?: string; message?: string };
        } | null;
        const errCode = body?.error?.code;
        if (!res.ok || (errCode && errCode !== "ok")) {
          console.warn("[metrics][tiktok] video_query_failed", { status: res.status, code: errCode ?? null });
          if (isTikTokTokenError(res.status, errCode)) {
            result.tokenError = true;
            return result;
          }
          if (isTikTokScopeError(res.status, errCode)) {
            result.missingVideoListScope = true;
            break;
          }
          result.errors.push(`TikTok video/query: lỗi ${errCode ?? res.status}`);
          continue;
        }
        for (const item of parseVideoItems(body?.data?.videos)) {
          result.videos.set(item.videoId, item);
        }
      } catch {
        console.warn("[metrics][tiktok] video_query_network_error");
        result.errors.push("TikTok: lỗi kết nối mạng");
      }
    }
  }

  // 2. Lấy follower_count nếu có scope user.info.stats
  if (canReadStats) {
    try {
      const res = await doFetch(`${TIKTOK_API_ORIGIN}/v2/user/info/?fields=${USER_STATS_FIELDS}`, {
        method: "GET",
        headers: { authorization: `Bearer ${opts.accessToken}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { user?: { follower_count?: unknown } };
        error?: { code?: string };
      } | null;
      const errCode = body?.error?.code;
      if (!res.ok || (errCode && errCode !== "ok")) {
        console.warn("[metrics][tiktok] user_stats_failed", { status: res.status, code: errCode ?? null });
        if (isTikTokTokenError(res.status, errCode)) {
          result.tokenError = true;
          return result;
        }
        if (isTikTokScopeError(res.status, errCode)) {
          result.missingStatsScope = true;
        }
      } else {
        const followers = parseMetricNumber(body?.data?.user?.follower_count);
        if (followers !== null) {
          const todayKey = vnDayKey(opts.now ?? new Date());
          result.accountPoints.push({
            platform: "tiktok",
            metric: "followers_total",
            day: todayKey,
            value: followers,
          });
        }
      }
    } catch {
      console.warn("[metrics][tiktok] user_stats_network_error");
    }
  }

  return result;
}
