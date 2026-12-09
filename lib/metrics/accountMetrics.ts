// Đọc số liệu cấp Page Facebook & tài khoản Instagram (followers + chuỗi ngày insights 90 ngày).
// Mỗi metric gọi riêng để 1 metric không hỗ trợ (#100) không làm mất các metric khác.
// Không bao giờ log token.
import { classifyGraphError, graphGet, parseMetricNumber } from "./graphMetrics";
import { vnDayKey } from "./summary";

export type AccountMetricName =
  | "followers_total"
  | "followers_new"
  | "views"
  | "reach"
  | "interactions";

export interface AccountDailyPoint {
  platform: "facebook" | "instagram" | "tiktok";
  metric: AccountMetricName;
  day: string; // YYYY-MM-DD
  value: number | null;
}

export interface AccountMetricsFetchResult {
  points: AccountDailyPoint[];
  insightsDenied: boolean;
  tokenError: boolean;
  errors: string[];
}

const PLAIN_ID = /^\d{1,32}$/;
const VERSION_PATTERN = /^v\d+\.\d+$/;
const DAY_SEC = 86_400;

/** Đọc chuỗi { value, end_time } từ phản hồi Graph insights period=day. */
export function readDailyInsightSeries(body: Record<string, unknown>, fallbackDay: string): { day: string; value: number }[] {
  const data = Array.isArray(body.data) ? body.data : [];
  const out: { day: string; value: number }[] = [];
  for (const item of data) {
    if (typeof item !== "object" || item === null) continue;
    const row = item as { values?: unknown; total_value?: { value?: unknown } };
    if (Array.isArray(row.values) && row.values.length > 0) {
      for (const entry of row.values) {
        if (typeof entry !== "object" || entry === null) continue;
        const e = entry as { value?: unknown; end_time?: unknown };
        const val = parseMetricNumber(e.value);
        if (val === null) continue;
        const day =
          typeof e.end_time === "string" && Number.isFinite(Date.parse(e.end_time))
            ? vnDayKey(e.end_time)
            : fallbackDay;
        out.push({ day, value: val });
      }
    } else if (row.total_value) {
      const val = parseMetricNumber(row.total_value.value);
      if (val !== null) out.push({ day: fallbackDay, value: val });
    }
  }
  return out;
}

const FB_PAGE_DAILY_METRICS: readonly { graphMetric: string; target: AccountMetricName }[] = [
  { graphMetric: "page_media_view", target: "views" },
  { graphMetric: "page_total_media_view_unique", target: "reach" },
  { graphMetric: "page_daily_follows_unique", target: "followers_new" },
  { graphMetric: "page_post_engagements", target: "interactions" },
];

export async function fetchFacebookPageMetrics(opts: {
  pageId: string;
  accessToken: string;
  version: string;
  days?: number;
  now?: Date;
  fetch?: typeof fetch;
}): Promise<AccountMetricsFetchResult> {
  const result: AccountMetricsFetchResult = { points: [], insightsDenied: false, tokenError: false, errors: [] };
  const pageId = opts.pageId.trim();
  if (!PLAIN_ID.test(pageId) || !VERSION_PATTERN.test(opts.version) || !opts.accessToken.trim()) {
    return result;
  }
  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const now = opts.now ?? new Date();
  const todayKey = vnDayKey(now);
  const days = Math.min(Math.max(opts.days ?? 90, 1), 90);

  // 1. Tổng người theo dõi Page (followers_count / fan_count)
  const profile = await graphGet(opts.version, `${pageId}?fields=followers_count,fan_count`, opts.accessToken, doFetch);
  if (profile.ok) {
    const followers = parseMetricNumber(profile.body.followers_count) ?? parseMetricNumber(profile.body.fan_count);
    if (followers !== null) {
      result.points.push({ platform: "facebook", metric: "followers_total", day: todayKey, value: followers });
    }
  } else {
    const cat = classifyGraphError(profile.status, profile.code);
    console.warn("[metrics][fb_page] profile_failed", { category: cat, status: profile.status, code: profile.code });
    if (cat === "token") {
      result.tokenError = true;
      return result;
    }
    if (cat === "permission") result.insightsDenied = true;
  }

  // 2. Insights theo ngày (mỗi metric gọi riêng, chấp nhận thiếu)
  const untilSec = Math.floor(now.getTime() / 1000);
  const sinceSec = untilSec - days * DAY_SEC;

  for (const { graphMetric, target } of FB_PAGE_DAILY_METRICS) {
    const path = `${pageId}/insights?metric=${graphMetric}&period=day&since=${sinceSec}&until=${untilSec}`;
    const res = await graphGet(opts.version, path, opts.accessToken, doFetch);
    if (res.ok) {
      for (const pt of readDailyInsightSeries(res.body, todayKey)) {
        result.points.push({ platform: "facebook", metric: target, day: pt.day, value: pt.value });
      }
    } else {
      const cat = classifyGraphError(res.status, res.code);
      if (cat === "token") {
        result.tokenError = true;
        console.warn("[metrics][fb_page] token_error", { metric: graphMetric, status: res.status, code: res.code });
        return result;
      }
      if (cat === "permission") {
        result.insightsDenied = true;
        console.warn("[metrics][fb_page] permission_denied", { metric: graphMetric, status: res.status, code: res.code });
      } else if (cat === "unsupported_metric") {
        console.info("[metrics][fb_page] metric_unsupported", { metric: graphMetric, code: res.code });
      } else {
        console.warn("[metrics][fb_page] insight_error", { metric: graphMetric, category: cat, status: res.status, code: res.code });
        result.errors.push(`FB ${graphMetric}: lỗi ${res.code ?? res.status}`);
      }
    }
  }

  return result;
}

const IG_ACCOUNT_METRICS: readonly {
  graphMetric: string;
  target: AccountMetricName;
  maxDays: number;
  metricType: "time_series" | "total_value";
}[] = [
  { graphMetric: "reach", target: "reach", maxDays: 90, metricType: "time_series" },
  { graphMetric: "views", target: "views", maxDays: 90, metricType: "time_series" },
  // Meta quy định follower_count chỉ hỗ trợ period=day trong 30 ngày gần nhất.
  { graphMetric: "follower_count", target: "followers_new", maxDays: 30, metricType: "time_series" },
  { graphMetric: "total_interactions", target: "interactions", maxDays: 90, metricType: "time_series" },
  { graphMetric: "accounts_engaged", target: "interactions", maxDays: 90, metricType: "time_series" },
];

export async function fetchInstagramAccountMetrics(opts: {
  igUserId: string;
  accessToken: string;
  version: string;
  days?: number;
  now?: Date;
  fetch?: typeof fetch;
}): Promise<AccountMetricsFetchResult> {
  const result: AccountMetricsFetchResult = { points: [], insightsDenied: false, tokenError: false, errors: [] };
  const igId = opts.igUserId.trim();
  if (!PLAIN_ID.test(igId) || !VERSION_PATTERN.test(opts.version) || !opts.accessToken.trim()) {
    return result;
  }
  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const now = opts.now ?? new Date();
  const todayKey = vnDayKey(now);
  const requestedDays = Math.min(Math.max(opts.days ?? 90, 1), 90);

  // 1. Tổng người theo dõi IG (followers_count, media_count)
  const profile = await graphGet(opts.version, `${igId}?fields=followers_count,media_count`, opts.accessToken, doFetch);
  if (profile.ok) {
    const followers = parseMetricNumber(profile.body.followers_count);
    if (followers !== null) {
      result.points.push({ platform: "instagram", metric: "followers_total", day: todayKey, value: followers });
    }
  } else {
    const cat = classifyGraphError(profile.status, profile.code);
    console.warn("[metrics][ig_account] profile_failed", { category: cat, status: profile.status, code: profile.code });
    if (cat === "token") {
      result.tokenError = true;
      return result;
    }
    if (cat === "permission") result.insightsDenied = true;
  }

  // 2. Insights theo ngày: chia khung tối đa 30 ngày/lần (giới hạn IG API), mỗi metric gọi riêng.
  const untilSec = Math.floor(now.getTime() / 1000);
  let hasInteractions = false;

  for (const cfg of IG_ACCOUNT_METRICS) {
    if (cfg.graphMetric === "accounts_engaged" && hasInteractions) continue;
    const totalDays = Math.min(requestedDays, cfg.maxDays);
    const windowDays = 30;
    let metricSupported = true;

    for (let offset = 0; offset < totalDays && metricSupported; offset += windowDays) {
      const winEnd = untilSec - offset * DAY_SEC;
      const winSpan = Math.min(windowDays, totalDays - offset);
      const winStart = winEnd - winSpan * DAY_SEC;
      const path = `${igId}/insights?metric=${cfg.graphMetric}&period=day&metric_type=${cfg.metricType}&since=${winStart}&until=${winEnd}`;
      let res = await graphGet(opts.version, path, opts.accessToken, doFetch);

      // Nếu time_series báo #100, thử fallback sang total_value cho cửa sổ gần nhất (offset === 0).
      if (!res.ok && res.code === 100 && cfg.metricType === "time_series" && offset === 0) {
        const fallbackPath = `${igId}/insights?metric=${cfg.graphMetric}&period=day&metric_type=total_value&since=${winStart}&until=${winEnd}`;
        res = await graphGet(opts.version, fallbackPath, opts.accessToken, doFetch);
        metricSupported = false; // total_value chỉ cần gọi 1 lần
      }

      if (res.ok) {
        const series = readDailyInsightSeries(res.body, vnDayKey(new Date(winEnd * 1000)));
        for (const pt of series) {
          result.points.push({ platform: "instagram", metric: cfg.target, day: pt.day, value: pt.value });
          if (cfg.target === "interactions") hasInteractions = true;
        }
      } else {
        const cat = classifyGraphError(res.status, res.code);
        if (cat === "token") {
          result.tokenError = true;
          console.warn("[metrics][ig_account] token_error", { metric: cfg.graphMetric, status: res.status, code: res.code });
          return result;
        }
        if (cat === "permission") {
          result.insightsDenied = true;
          console.warn("[metrics][ig_account] permission_denied", { metric: cfg.graphMetric, status: res.status, code: res.code });
          metricSupported = false;
        } else if (cat === "unsupported_metric") {
          console.info("[metrics][ig_account] metric_unsupported", { metric: cfg.graphMetric, code: res.code });
          metricSupported = false;
        } else {
          console.warn("[metrics][ig_account] insight_error", { metric: cfg.graphMetric, category: cat, status: res.status, code: res.code });
          result.errors.push(`IG ${cfg.graphMetric}: lỗi ${res.code ?? res.status}`);
          metricSupported = false;
        }
      }
    }
  }

  return result;
}
