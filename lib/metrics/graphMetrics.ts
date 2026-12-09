// Người giữ: Thùy (C16, tab Kết quả). Đọc số liệu 1 bài đã đăng từ Graph API (Facebook, Instagram).
// Chỉ GET, token đi trong header Authorization (không đặt trên URL). Lỗi trả về dạng mã lý do, không chứa token
// hay phản hồi thô. Số nào Meta không trả (thiếu quyền, loại bài không có số đó) là null, KHÔNG coi là 0.
//
// Metric hiện hành 2025–2026:
// - FB bài ảnh/chữ ({page}_{post}): reactions/comments/shares qua fields; insights: post_media_view (views),
//   post_total_media_view_unique (reach). Nếu gọi gộp bị lỗi #100 sẽ tự tách gọi từng metric riêng.
// - FB video/Reel (id số đơn): likes/comments qua fields; /{video-id}/video_insights?metric=total_video_views,
//   total_video_impressions_unique (tách từng metric nếu #100; fallback post_media_view trên post id).
// - IG media: like_count, comments_count, permalink qua fields; /{id}/insights với views, reach, saved, shares,
//   total_interactions (tách từng metric nếu #100).

export const GRAPH_ORIGIN = "https://graph.facebook.com";
const VERSION_PATTERN = /^v\d+\.\d+$/;
const FB_FEED_POST_ID = /^\d{1,32}_\d{1,32}$/;
const PLAIN_ID = /^\d{1,32}$/;
const TIMEOUT_MS = 20_000;

export type MetricValue = number | null;

export interface PostMetrics {
  views: MetricValue;
  reach: MetricValue;
  /** FB: tổng cảm xúc (bài) hoặc lượt thích (video). IG: lượt thích. */
  likes: MetricValue;
  comments: MetricValue;
  shares: MetricValue;
  saves: MetricValue;
  permalink: string | null;
  /** Chỉ true khi Meta trả lỗi quyền thật sự (10, 200, 403) — không bật cho #100 metric không hỗ trợ. */
  insightsDenied: boolean;
}

export type MetricsFailureReason = "token" | "not_found" | "rate_limit" | "network" | "invalid";

export type GraphErrorCategory = "permission" | "token" | "unsupported_metric" | "rate_limit" | "network" | "other";

export type PostMetricsResult = { ok: true; metrics: PostMetrics } | { ok: false; reason: MetricsFailureReason };

export interface GraphMetricsRequest {
  channel: "facebook" | "instagram";
  platformPostId: string;
  accessToken: string;
  version: string;
  /** Tùy chọn cho FB video/Reel: page_id để fallback /{pageId}_{videoId}/insights?metric=post_media_view. */
  pageId?: string | null;
  fetch?: typeof fetch;
}

export type GraphResponse =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; status: number; code: number | null; subcode?: number | null };

export async function graphGet(
  version: string,
  path: string,
  accessToken: string,
  doFetch: typeof fetch,
): Promise<GraphResponse> {
  let res: Response;
  try {
    res = await doFetch(`${GRAPH_ORIGIN}/${version}/${path}`, {
      method: "GET",
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { ok: false, status: 0, code: null };
  }
  let body: unknown = null;
  try {
    body = JSON.parse(await res.text());
  } catch {
    body = null;
  }
  if (!res.ok) {
    const errObj = (body as { error?: { code?: unknown; error_subcode?: unknown } } | null)?.error;
    const code = typeof errObj?.code === "number" ? errObj.code : null;
    const subcode = typeof errObj?.error_subcode === "number" ? errObj.error_subcode : null;
    return { ok: false, status: res.status, code, subcode };
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, status: 0, code: null };
  }
  return { ok: true, body: body as Record<string, unknown> };
}

/** Phân loại lỗi Graph API cho insights & tài khoản. */
export function classifyGraphError(status: number, code: number | null): GraphErrorCategory {
  if (status === 0) return "network";
  if (code === 190 || status === 401) return "token";
  if (code === 10 || code === 200 || status === 403) return "permission";
  if (code === 100) return "unsupported_metric";
  if (code === 4 || code === 17 || code === 32 || code === 613 || status === 429) return "rate_limit";
  return "other";
}

/** Lỗi Graph → lý do ở cấp node bài viết. 190: token hết hạn. 4/17/32/613: giới hạn. 100/404: bài không còn. */
export function failureReason(status: number, code: number | null): MetricsFailureReason {
  if (status === 0) return "network";
  if (code === 190 || status === 401) return "token";
  if (code === 4 || code === 17 || code === 32 || code === 613 || status === 429) return "rate_limit";
  if (status === 404 || code === 100) return "not_found";
  return "invalid";
}

/** Lỗi thiếu quyền đọc insights: #10 (Instagram), #200 hoặc 403 (Facebook read_insights). */
export function isInsightsPermissionError(status: number, code: number | null): boolean {
  return classifyGraphError(status, code) === "permission";
}

export function parseMetricNumber(value: unknown): MetricValue {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return Math.round(value);
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return null;
}

function summaryCount(body: Record<string, unknown>, key: string): MetricValue {
  const edge = body[key] as { summary?: { total_count?: unknown } } | undefined;
  return parseMetricNumber(edge?.summary?.total_count);
}

/** permalink Facebook Reel trả dạng tương đối "/reel/123/". Chỉ nhận link https của facebook.com / instagram.com. */
export function normalizePermalink(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const value = raw.trim().startsWith("/") ? `https://www.facebook.com${raw.trim()}` : raw.trim();
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    if (!/(^|\.)facebook\.com$|(^|\.)instagram\.com$/.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Đọc giá trị insights theo tên metric. Mỗi phần tử: { name, values: [{ value }] } hoặc { name, total_value: { value } }.
 * Giá trị không phải số (vd object theo loại cảm xúc) bỏ qua.
 */
export function readInsightValues(body: Record<string, unknown>): Map<string, number> {
  const out = new Map<string, number>();
  const data = Array.isArray(body.data) ? body.data : [];
  for (const item of data) {
    if (typeof item !== "object" || item === null) continue;
    const row = item as { name?: unknown; values?: unknown; total_value?: { value?: unknown } };
    if (typeof row.name !== "string") continue;
    let value: MetricValue = parseMetricNumber(row.total_value?.value);
    if (value === null && Array.isArray(row.values) && row.values.length > 0) {
      const last = row.values[row.values.length - 1] as { value?: unknown } | undefined;
      value = parseMetricNumber(last?.value);
    }
    if (value !== null) out.set(row.name, value);
  }
  return out;
}

function firstOf(values: Map<string, number>, names: readonly string[]): MetricValue {
  for (const name of names) {
    const v = values.get(name);
    if (v !== undefined) return v;
  }
  return null;
}

interface InsightsFetchResult {
  values: Map<string, number>;
  insightsDenied: boolean;
  tokenError: boolean;
}

/**
 * Gọi insights gộp; nếu lỗi #100 (metric không hỗ trợ) và có >1 metric thì tự tách gọi từng metric riêng
 * để 1 metric lỗi không làm mất cả bộ. Log server có mã lỗi (không bao giờ log token).
 */
async function fetchInsightsWithFallback(opts: {
  version: string;
  edgePath: string;
  metrics: readonly string[];
  extraQuery?: string;
  accessToken: string;
  doFetch: typeof fetch;
  channel: "facebook" | "instagram";
}): Promise<InsightsFetchResult> {
  const { version, edgePath, metrics, extraQuery, accessToken, doFetch, channel } = opts;
  const values = new Map<string, number>();
  let insightsDenied = false;
  let tokenError = false;

  const buildPath = (list: readonly string[]) => {
    const q = `metric=${list.join(",")}${extraQuery ? `&${extraQuery}` : ""}`;
    return `${edgePath}?${q}`;
  };

  const batch = await graphGet(version, buildPath(metrics), accessToken, doFetch);
  if (batch.ok) {
    for (const [k, v] of readInsightValues(batch.body)) values.set(k, v);
    return { values, insightsDenied, tokenError };
  }

  const batchCat = classifyGraphError(batch.status, batch.code);
  if (batchCat === "permission") {
    console.warn("[metrics][graph] insights_permission_denied", { channel, status: batch.status, code: batch.code });
    return { values, insightsDenied: true, tokenError: false };
  }
  if (batchCat === "token") {
    console.warn("[metrics][graph] insights_token_error", { channel, status: batch.status, code: batch.code });
    return { values, insightsDenied: false, tokenError: true };
  }

  if (batchCat === "unsupported_metric" && metrics.length > 1) {
    console.info("[metrics][graph] insights_batch_split", { channel, status: batch.status, code: batch.code, count: metrics.length });
    for (const metric of metrics) {
      const single = await graphGet(version, buildPath([metric]), accessToken, doFetch);
      if (single.ok) {
        for (const [k, v] of readInsightValues(single.body)) values.set(k, v);
      } else {
        const cat = classifyGraphError(single.status, single.code);
        if (cat === "permission") {
          insightsDenied = true;
          console.warn("[metrics][graph] metric_permission_denied", { channel, metric, status: single.status, code: single.code });
          break;
        }
        if (cat === "token") {
          tokenError = true;
          break;
        }
        console.info("[metrics][graph] metric_skipped", { channel, metric, category: cat, status: single.status, code: single.code });
      }
    }
    return { values, insightsDenied, tokenError };
  }

  console.info("[metrics][graph] insights_skipped", {
    channel,
    category: batchCat,
    status: batch.status,
    code: batch.code,
  });
  return { values, insightsDenied, tokenError };
}

/** Tên metric lượt xem / tiếp cận theo từng loại bài (Meta 2025–2026). */
const FB_POST_INSIGHT_METRICS = ["post_media_view", "post_total_media_view_unique"] as const;
const FB_VIDEO_INSIGHT_METRICS = ["total_video_views", "total_video_impressions_unique"] as const;
const IG_MEDIA_INSIGHT_METRICS = ["views", "reach", "saved", "shares", "total_interactions"] as const;

async function facebookMetrics(req: GraphMetricsRequest, doFetch: typeof fetch): Promise<PostMetricsResult> {
  const id = req.platformPostId.trim();
  const isFeedPost = FB_FEED_POST_ID.test(id);
  if (!isFeedPost && !PLAIN_ID.test(id)) return { ok: false, reason: "invalid" };

  const fields = isFeedPost
    ? "permalink_url,reactions.summary(true).limit(0),comments.summary(true).limit(0),shares"
    : "permalink_url,likes.summary(true).limit(0),comments.summary(true).limit(0)";
  const base = await graphGet(req.version, `${id}?fields=${fields}`, req.accessToken, doFetch);
  if (!base.ok) {
    console.warn("[metrics][graph] fb_base_failed", { status: base.status, code: base.code });
    return { ok: false, reason: failureReason(base.status, base.code) };
  }

  const body = base.body;
  const metrics: PostMetrics = {
    views: null,
    reach: null,
    likes: isFeedPost ? summaryCount(body, "reactions") : summaryCount(body, "likes"),
    comments: summaryCount(body, "comments"),
    // Graph bỏ hẳn trường shares khi bài chưa có lượt chia sẻ nào. Video không có trường này → null.
    shares: isFeedPost ? (parseMetricNumber((body.shares as { count?: unknown } | undefined)?.count) ?? 0) : null,
    saves: null,
    permalink: normalizePermalink(body.permalink_url),
    insightsDenied: false,
  };

  if (isFeedPost) {
    const ins = await fetchInsightsWithFallback({
      version: req.version,
      edgePath: `${id}/insights`,
      metrics: FB_POST_INSIGHT_METRICS,
      extraQuery: "period=lifetime",
      accessToken: req.accessToken,
      doFetch,
      channel: "facebook",
    });
    if (ins.tokenError) return { ok: false, reason: "token" };
    metrics.views = firstOf(ins.values, ["post_media_view"]);
    metrics.reach = firstOf(ins.values, ["post_total_media_view_unique"]);
    metrics.insightsDenied = ins.insightsDenied;
  } else {
    const ins = await fetchInsightsWithFallback({
      version: req.version,
      edgePath: `${id}/video_insights`,
      metrics: FB_VIDEO_INSIGHT_METRICS,
      accessToken: req.accessToken,
      doFetch,
      channel: "facebook",
    });
    if (ins.tokenError) return { ok: false, reason: "token" };
    metrics.views = firstOf(ins.values, ["total_video_views", "blue_reels_play_count", "fb_reels_total_plays"]);
    metrics.reach = firstOf(ins.values, ["total_video_impressions_unique"]);
    metrics.insightsDenied = ins.insightsDenied;

    // Fallback: nếu video_insights không có lượt xem (và không phải lỗi quyền), thử post_media_view trên post id.
    if (metrics.views === null && !metrics.insightsDenied) {
      const postIdForFallback =
        req.pageId && PLAIN_ID.test(req.pageId.trim()) ? `${req.pageId.trim()}_${id}` : id;
      const fb = await fetchInsightsWithFallback({
        version: req.version,
        edgePath: `${postIdForFallback}/insights`,
        metrics: ["post_media_view", "post_total_media_view_unique"],
        extraQuery: "period=lifetime",
        accessToken: req.accessToken,
        doFetch,
        channel: "facebook",
      });
      if (fb.tokenError) return { ok: false, reason: "token" };
      if (fb.insightsDenied) {
        metrics.insightsDenied = true;
      } else {
        metrics.views = firstOf(fb.values, ["post_media_view"]);
        if (metrics.reach === null) metrics.reach = firstOf(fb.values, ["post_total_media_view_unique"]);
      }
    }
  }

  return { ok: true, metrics };
}

async function instagramMetrics(req: GraphMetricsRequest, doFetch: typeof fetch): Promise<PostMetricsResult> {
  const id = req.platformPostId.trim();
  if (!PLAIN_ID.test(id)) return { ok: false, reason: "invalid" };

  const base = await graphGet(req.version, `${id}?fields=permalink,like_count,comments_count`, req.accessToken, doFetch);
  if (!base.ok) {
    console.warn("[metrics][graph] ig_base_failed", { status: base.status, code: base.code });
    return { ok: false, reason: failureReason(base.status, base.code) };
  }

  const metrics: PostMetrics = {
    views: null,
    reach: null,
    likes: parseMetricNumber(base.body.like_count),
    comments: parseMetricNumber(base.body.comments_count),
    shares: null,
    saves: null,
    permalink: normalizePermalink(base.body.permalink),
    insightsDenied: false,
  };

  const ins = await fetchInsightsWithFallback({
    version: req.version,
    edgePath: `${id}/insights`,
    metrics: IG_MEDIA_INSIGHT_METRICS,
    accessToken: req.accessToken,
    doFetch,
    channel: "instagram",
  });
  if (ins.tokenError) return { ok: false, reason: "token" };
  metrics.views = firstOf(ins.values, ["views"]);
  metrics.reach = firstOf(ins.values, ["reach"]);
  metrics.saves = firstOf(ins.values, ["saved"]);
  metrics.shares = firstOf(ins.values, ["shares"]);
  metrics.insightsDenied = ins.insightsDenied;

  return { ok: true, metrics };
}

/** Đọc số liệu 1 bài. Không ném lỗi: mọi lỗi trả về `{ ok: false, reason }`. */
export async function fetchPostMetrics(req: GraphMetricsRequest): Promise<PostMetricsResult> {
  if (!VERSION_PATTERN.test(req.version) || !req.accessToken?.trim()) return { ok: false, reason: "invalid" };
  const doFetch = req.fetch ?? globalThis.fetch.bind(globalThis);
  return req.channel === "facebook" ? facebookMetrics(req, doFetch) : instagramMetrics(req, doFetch);
}
