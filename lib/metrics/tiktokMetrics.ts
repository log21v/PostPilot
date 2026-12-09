// Đọc số liệu video và tài khoản TikTok (v2 Display API).
// - Ưu tiên POST /v2/video/list/?fields=... (phân trang max_count=20, lọc 90 ngày gần nhất) để tránh lỗi
//   invalid_params khi bài Sandbox/SELF_ONLY chỉ lưu publish_id (không có video_id công khai).
// - Chỉ gọi POST /v2/video/query/?fields=... theo từng nhóm tối đa 20 video_id số hợp lệ chưa có trong video/list.
// - Người theo dõi: dùng GET /v2/user/info/ khi có scope user.info.stats (thiếu scope → báo cờ, không bịa số).
// Không bao giờ log hay in accessToken.
import { parseMetricNumber, type MetricValue } from "./graphMetrics";
import type { AccountDailyPoint } from "./accountMetrics";
import { vnDayKey } from "./summary";

const TIKTOK_API_ORIGIN = "https://open.tiktokapis.com";
export const TIKTOK_VIDEO_FIELDS =
  "id,view_count,like_count,comment_count,share_count,create_time,share_url,title";
const USER_STATS_FIELDS = "open_id,follower_count,likes_count,video_count";
const TIMEOUT_MS = 20_000;
export const TIKTOK_QUERY_BATCH_SIZE = 20;
const LIST_MAX_COUNT = 20;
const MAX_LIST_PAGES = 10;
const DEFAULT_LOOKBACK_DAYS = 90;
const PUBLISH_TIME_MATCH_WINDOW_MS = 15 * 60_000;

export const TIKTOK_PRIVATE_SANDBOX_NOTE =
  "TikTok: chưa đọc được số liệu (video ở chế độ riêng tư/Sandbox chưa có số liệu công khai)";

export interface TikTokVideoMetrics {
  videoId: string;
  views: MetricValue;
  likes: MetricValue;
  comments: MetricValue;
  shares: MetricValue;
  createTime: number | null;
  title: string | null;
  permalink: string | null;
}

export type TikTokErrorKind =
  | "scope_not_authorized"
  | "access_token_invalid"
  | "invalid_params"
  | "rate_limit_exceeded"
  | "other";

export interface TikTokClassifiedError {
  kind: TikTokErrorKind;
  code: string;
  logId: string | null;
  message: string;
}

export interface TikTokMetricsResult {
  videos: Map<string, TikTokVideoMetrics>;
  listedVideos: TikTokVideoMetrics[];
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

/**
 * TikTok Display API v2 (`video/query`) chỉ nhận video_id dạng chuỗi số (int64).
 * Mã `publish_id` (vd `v_pub_file~v2-1.73...`) của bài Sandbox/SELF_ONLY không phải video_id hợp lệ.
 */
export function isValidTikTokVideoId(raw: string | null | undefined): boolean {
  if (typeof raw !== "string") return false;
  return /^\d+$/.test(raw.trim());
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

export function classifyTikTokMetricsError(opts: {
  status: number;
  code?: string | null;
  logId?: string | null;
}): TikTokClassifiedError {
  const normalized = opts.code?.trim().toLowerCase() ?? "";
  const rawCode = opts.code?.trim() || (opts.status ? `http_${opts.status}` : "unknown");
  const cleanLogId = opts.logId?.trim() || null;
  const meta = cleanLogId ? `mã ${rawCode}, log_id ${cleanLogId}` : `mã ${rawCode}`;

  if (
    normalized === "access_token_invalid" ||
    normalized === "access_token_expired" ||
    normalized === "token_expired" ||
    normalized === "invalid_token" ||
    opts.status === 401
  ) {
    return {
      kind: "access_token_invalid",
      code: rawCode,
      logId: cleanLogId,
      message: `TikTok: chưa đọc được số liệu (phiên kết nối hết hạn, cần kết nối lại; ${meta})`,
    };
  }

  if (
    normalized === "scope_not_authorized" ||
    normalized === "scope_permission_missed" ||
    opts.status === 403
  ) {
    return {
      kind: "scope_not_authorized",
      code: rawCode,
      logId: cleanLogId,
      message: `TikTok: chưa đọc được số liệu (chưa có quyền đọc danh sách video; ${meta})`,
    };
  }

  if (normalized === "rate_limit_exceeded" || opts.status === 429) {
    return {
      kind: "rate_limit_exceeded",
      code: rawCode,
      logId: cleanLogId,
      message: `TikTok: chưa đọc được số liệu (tạm vượt giới hạn truy cập, thử lại sau; ${meta})`,
    };
  }

  if (normalized === "invalid_params" || normalized === "invalid_param") {
    return {
      kind: "invalid_params",
      code: rawCode,
      logId: cleanLogId,
      message: `TikTok: chưa đọc được số liệu (tham số không hợp lệ hoặc bài riêng tư chưa có số; ${meta})`,
    };
  }

  return {
    kind: "other",
    code: rawCode,
    logId: cleanLogId,
    message: `TikTok: chưa đọc được số liệu (lỗi phản hồi từ TikTok; ${meta})`,
  };
}

/**
 * Chuẩn hóa ghi chú đồng bộ cũ (nếu DB vẫn còn lưu chuỗi thô như "TikTok video/query: lỗi invalid_params")
 * sang tiếng Việt dễ hiểu trên trang Kết quả.
 */
export function formatSyncNoteForDisplay(raw: string | null | undefined): string | null {
  const text = raw?.trim();
  if (!text) return null;
  if (text.startsWith("TikTok: chưa đọc được số liệu")) return text;
  if (/tiktok/i.test(text)) {
    if (/invalid_params?/i.test(text)) return TIKTOK_PRIVATE_SANDBOX_NOTE;
    if (/scope_not_authorized|scope_permission_missed/i.test(text)) {
      return "TikTok: chưa đọc được số liệu (chưa có quyền đọc danh sách video)";
    }
    if (/access_token_invalid|token_expired|invalid_token/i.test(text)) {
      return "TikTok: chưa đọc được số liệu (phiên kết nối hết hạn, cần kết nối lại)";
    }
    if (/rate_limit_exceeded/i.test(text)) {
      return "TikTok: chưa đọc được số liệu (tạm vượt giới hạn truy cập, thử lại sau)";
    }
  }
  return text;
}

function parseCreateTime(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return Math.floor(raw);
  if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
    const n = Number(raw.trim());
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
  }
  return null;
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
      createTime: parseCreateTime(v.create_time),
      title: typeof v.title === "string" && v.title.trim() ? v.title.trim() : null,
      permalink: normalizeTikTokPermalink(v.share_url),
    });
  }
  return out;
}

function extractTikTokError(body: unknown): { code?: string; logId?: string } {
  if (typeof body !== "object" || body === null) return {};
  const obj = body as Record<string, unknown>;
  const errObj =
    typeof obj.error === "object" && obj.error !== null ? (obj.error as Record<string, unknown>) : null;
  const code =
    typeof errObj?.code === "string"
      ? errObj.code.trim()
      : typeof obj.error === "string"
        ? obj.error.trim()
        : undefined;
  const logId =
    typeof errObj?.log_id === "string"
      ? errObj.log_id.trim()
      : typeof obj.log_id === "string"
        ? obj.log_id.trim()
        : undefined;
  return { code, logId };
}

function pushUnique(arr: string[], msg: string): void {
  if (!arr.includes(msg)) arr.push(msg);
}

/**
 * Ghép một bài TikTok đã lưu trong app với số liệu đọc được từ TikTok:
 * 1. Khớp trực tiếp theo `video_id` nếu có.
 * 2. Nếu bản ghi chỉ lưu `publish_id` (không phải số), thử khớp theo thời điểm tạo (`create_time`)
 *    trong cửa sổ ±15 phút so với `published_at`.
 */
export function matchTikTokVideoForPost(
  post: { platformPostId: string; publishedAt?: string | null },
  videos: ReadonlyMap<string, TikTokVideoMetrics>,
  listedVideos: readonly TikTokVideoMetrics[],
  usedVideoIds?: Set<string>,
): TikTokVideoMetrics | null {
  const cleanId = post.platformPostId.trim();
  const direct = videos.get(cleanId);
  if (direct) {
    usedVideoIds?.add(direct.videoId);
    return direct;
  }

  if (isValidTikTokVideoId(cleanId) || !post.publishedAt) return null;
  const pubMs = Date.parse(post.publishedAt);
  if (!Number.isFinite(pubMs)) return null;

  let best: TikTokVideoMetrics | null = null;
  let bestDiff = PUBLISH_TIME_MATCH_WINDOW_MS + 1;
  for (const v of listedVideos) {
    if (usedVideoIds?.has(v.videoId)) continue;
    if (v.createTime === null) continue;
    const diff = Math.abs(v.createTime * 1000 - pubMs);
    if (diff <= PUBLISH_TIME_MATCH_WINDOW_MS && diff < bestDiff) {
      best = v;
      bestDiff = diff;
    }
  }
  if (best) usedVideoIds?.add(best.videoId);
  return best;
}

export async function fetchTikTokMetrics(opts: {
  accessToken: string;
  grantedScope?: string | null;
  videoIds: readonly string[];
  lookbackDays?: number;
  now?: Date;
  fetch?: typeof fetch;
}): Promise<TikTokMetricsResult> {
  const result: TikTokMetricsResult = {
    videos: new Map(),
    listedVideos: [],
    accountPoints: [],
    tokenError: false,
    missingVideoListScope: false,
    missingStatsScope: false,
    errors: [],
  };
  if (!opts.accessToken.trim()) return result;

  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const now = opts.now ?? new Date();
  const lookbackDays = opts.lookbackDays ?? DEFAULT_LOOKBACK_DAYS;
  const cutoffEpochSec = Math.floor((now.getTime() - lookbackDays * 86_400_000) / 1000);

  const scopes = parseScopeList(opts.grantedScope);
  const hasScopeInfo = scopes.size > 0;
  const canReadVideos = !hasScopeInfo || scopes.has("video.list");
  const canReadStats = scopes.has("user.info.stats");

  if (!canReadVideos) {
    result.missingVideoListScope = true;
    pushUnique(result.errors, "TikTok: chưa đọc được số liệu (chưa có quyền đọc danh sách video)");
  }
  if (!canReadStats) {
    result.missingStatsScope = true;
  }

  const cleanIds = [...new Set(opts.videoIds.map((id) => id.trim()).filter(Boolean))];
  const validNumericIds = cleanIds.filter(isValidTikTokVideoId);
  const hasPublishOnlyIds = cleanIds.some((id) => !isValidTikTokVideoId(id));

  let videoScopeBlocked = !canReadVideos;

  // 1. Ưu tiên POST /v2/video/list/?fields=... (phân trang max_count=20, lọc 90 ngày gần nhất)
  if (canReadVideos) {
    let cursor: number | undefined;
    for (let page = 0; page < MAX_LIST_PAGES; page++) {
      const payload: Record<string, unknown> = { max_count: LIST_MAX_COUNT };
      if (cursor !== undefined) payload.cursor = cursor;

      try {
        const res = await doFetch(`${TIKTOK_API_ORIGIN}/v2/video/list/?fields=${TIKTOK_VIDEO_FIELDS}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${opts.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const body = (await res.json().catch(() => null)) as {
          data?: { videos?: unknown; cursor?: unknown; has_more?: unknown };
          error?: { code?: string; message?: string; log_id?: string };
        } | null;
        const { code: errCode, logId } = extractTikTokError(body);
        if (!res.ok || (errCode && errCode !== "ok")) {
          const classified = classifyTikTokMetricsError({ status: res.status, code: errCode, logId });
          console.warn("[metrics][tiktok] video_list_failed", {
            status: res.status,
            code: classified.code,
            logId: classified.logId,
          });
          pushUnique(result.errors, classified.message);
          if (classified.kind === "access_token_invalid") {
            result.tokenError = true;
            return result;
          }
          if (classified.kind === "scope_not_authorized") {
            result.missingVideoListScope = true;
            videoScopeBlocked = true;
          }
          break;
        }

        const items = parseVideoItems(body?.data?.videos);
        let reachedCutoff = false;
        for (const item of items) {
          if (item.createTime !== null && item.createTime < cutoffEpochSec) {
            reachedCutoff = true;
            continue;
          }
          if (!result.videos.has(item.videoId)) {
            result.listedVideos.push(item);
          }
          result.videos.set(item.videoId, item);
        }

        const hasMore = body?.data?.has_more === true;
        const rawCursor = body?.data?.cursor;
        const nextCursor =
          typeof rawCursor === "number" && Number.isFinite(rawCursor)
            ? rawCursor
            : typeof rawCursor === "string" && /^\d+$/.test(rawCursor.trim())
              ? Number(rawCursor.trim())
              : undefined;

        if (!hasMore || reachedCutoff || nextCursor === undefined || nextCursor === cursor) {
          break;
        }
        cursor = nextCursor;
      } catch {
        console.warn("[metrics][tiktok] video_list_network_error");
        pushUnique(result.errors, "TikTok: chưa đọc được số liệu (lỗi kết nối mạng)");
        break;
      }
    }
  }

  // 2. Chỉ gọi POST /v2/video/query/?fields=... cho các video_id số hợp lệ chưa có trong video/list (tối đa 20 id/lần)
  const missingNumericIds = validNumericIds.filter((id) => !result.videos.has(id));
  if (canReadVideos && !videoScopeBlocked && missingNumericIds.length > 0) {
    for (let i = 0; i < missingNumericIds.length; i += TIKTOK_QUERY_BATCH_SIZE) {
      const batch = missingNumericIds.slice(i, i + TIKTOK_QUERY_BATCH_SIZE);
      try {
        const res = await doFetch(`${TIKTOK_API_ORIGIN}/v2/video/query/?fields=${TIKTOK_VIDEO_FIELDS}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${opts.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ filters: { video_ids: batch } }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const body = (await res.json().catch(() => null)) as {
          data?: { videos?: unknown };
          error?: { code?: string; message?: string; log_id?: string };
        } | null;
        const { code: errCode, logId } = extractTikTokError(body);
        if (!res.ok || (errCode && errCode !== "ok")) {
          const classified = classifyTikTokMetricsError({ status: res.status, code: errCode, logId });
          console.warn("[metrics][tiktok] video_query_failed", {
            status: res.status,
            code: classified.code,
            logId: classified.logId,
          });
          pushUnique(result.errors, classified.message);
          if (classified.kind === "access_token_invalid") {
            result.tokenError = true;
            return result;
          }
          if (classified.kind === "scope_not_authorized") {
            result.missingVideoListScope = true;
            break;
          }
          continue;
        }
        for (const item of parseVideoItems(body?.data?.videos)) {
          result.videos.set(item.videoId, item);
        }
      } catch {
        console.warn("[metrics][tiktok] video_query_network_error");
        pushUnique(result.errors, "TikTok: chưa đọc được số liệu (lỗi kết nối mạng)");
      }
    }
  }

  // Nếu bài trong app chỉ có publish_id (Sandbox/SELF_ONLY) và video/list không trả video công khai nào → ghi chú nhẹ
  if (canReadVideos && !videoScopeBlocked && result.errors.length === 0 && hasPublishOnlyIds && result.videos.size === 0) {
    pushUnique(result.errors, TIKTOK_PRIVATE_SANDBOX_NOTE);
  }

  // 3. Lấy follower_count nếu có scope user.info.stats
  if (canReadStats) {
    try {
      const res = await doFetch(`${TIKTOK_API_ORIGIN}/v2/user/info/?fields=${USER_STATS_FIELDS}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${opts.accessToken}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { user?: { follower_count?: unknown } };
        error?: { code?: string; log_id?: string };
      } | null;
      const { code: errCode, logId } = extractTikTokError(body);
      if (!res.ok || (errCode && errCode !== "ok")) {
        const classified = classifyTikTokMetricsError({ status: res.status, code: errCode, logId });
        console.warn("[metrics][tiktok] user_stats_failed", {
          status: res.status,
          code: classified.code,
          logId: classified.logId,
        });
        if (classified.kind === "access_token_invalid") {
          result.tokenError = true;
          pushUnique(result.errors, classified.message);
          return result;
        }
        if (classified.kind === "scope_not_authorized") {
          result.missingStatsScope = true;
        }
      } else {
        const followers = parseMetricNumber(body?.data?.user?.follower_count);
        if (followers !== null) {
          const todayKey = vnDayKey(now);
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
