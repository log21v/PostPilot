// Người giữ: Thùy (C16, tab Kết quả, 06/12/2026). Đọc số liệu 1 bài đã đăng từ Graph API (Facebook, Instagram).
// Chỉ GET, token đi trong header Authorization (không đặt trên URL). Lỗi trả về dạng mã lý do, không chứa token
// hay phản hồi thô. Số nào Meta không trả (thiếu quyền, loại bài không có số đó) là null, KHÔNG coi là 0.
//
// Đã dò thật 06/12 trên v27.0 (scripts/thu-so-lieu.ts):
// - FB bài ảnh/chữ (id dạng {page}_{post}): fields reactions/comments/shares chạy; /insights cần read_insights.
// - FB video/Reel (id số đơn): là node Video, dùng likes/comments; /video_insights cần read_insights.
// - IG: like_count, comments_count, permalink chạy; /insights cần quyền insights của Instagram (lỗi #10 khi thiếu).

const GRAPH_ORIGIN = "https://graph.facebook.com";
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
  /** Meta trả số tương tác nhưng không cho đọc lượt xem/tiếp cận vì token thiếu quyền insights. */
  insightsDenied: boolean;
}

export type MetricsFailureReason = "token" | "not_found" | "rate_limit" | "network" | "invalid";

export type PostMetricsResult = { ok: true; metrics: PostMetrics } | { ok: false; reason: MetricsFailureReason };

export interface GraphMetricsRequest {
  channel: "facebook" | "instagram";
  platformPostId: string;
  accessToken: string;
  version: string;
  fetch?: typeof fetch;
}

type GraphResponse = { ok: true; body: Record<string, unknown> } | { ok: false; status: number; code: number | null };

async function graphGet(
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
    const code = (body as { error?: { code?: unknown } } | null)?.error?.code;
    return { ok: false, status: res.status, code: typeof code === "number" ? code : null };
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, status: 0, code: null };
  }
  return { ok: true, body: body as Record<string, unknown> };
}

/** Lỗi Graph → lý do. 190: token hết hạn/không hợp lệ. 4, 17, 32, 613: giới hạn số lần gọi. 100 + 404: bài không còn. */
export function failureReason(status: number, code: number | null): MetricsFailureReason {
  if (status === 0) return "network";
  if (code === 190 || status === 401) return "token";
  if (code === 4 || code === 17 || code === 32 || code === 613 || status === 429) return "rate_limit";
  if (status === 404 || code === 100) return "not_found";
  return "invalid";
}

/** Lỗi thiếu quyền đọc insights: #10 (Instagram), #200 hoặc 403 (Facebook read_insights). */
export function isInsightsPermissionError(status: number, code: number | null): boolean {
  return code === 10 || code === 200 || status === 403;
}

function num(value: unknown): MetricValue {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return Math.round(value);
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return null;
}

function summaryCount(body: Record<string, unknown>, key: string): MetricValue {
  const edge = body[key] as { summary?: { total_count?: unknown } } | undefined;
  return num(edge?.summary?.total_count);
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
    let value: MetricValue = num(row.total_value?.value);
    if (value === null && Array.isArray(row.values) && row.values.length > 0) {
      const last = row.values[row.values.length - 1] as { value?: unknown } | undefined;
      value = num(last?.value);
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

/** Tên metric lượt xem / tiếp cận theo từng loại bài (Meta đổi tên qua các phiên bản; lấy cái nào có). */
const FB_POST_VIEWS = ["post_media_view", "post_impressions"] as const;
const FB_POST_REACH = ["post_total_media_view_unique", "post_impressions_unique"] as const;
const FB_VIDEO_VIEWS = ["blue_reels_play_count", "fb_reels_total_plays", "total_video_views", "post_video_views"] as const;
const FB_VIDEO_REACH = ["post_impressions_unique", "total_video_impressions_unique", "post_video_reach"] as const;

async function facebookMetrics(req: GraphMetricsRequest, doFetch: typeof fetch): Promise<PostMetricsResult> {
  const id = req.platformPostId.trim();
  const isFeedPost = FB_FEED_POST_ID.test(id);
  if (!isFeedPost && !PLAIN_ID.test(id)) return { ok: false, reason: "invalid" };

  const fields = isFeedPost
    ? "permalink_url,reactions.summary(true).limit(0),comments.summary(true).limit(0),shares"
    : "permalink_url,likes.summary(true).limit(0),comments.summary(true).limit(0)";
  const base = await graphGet(req.version, `${id}?fields=${fields}`, req.accessToken, doFetch);
  if (!base.ok) return { ok: false, reason: failureReason(base.status, base.code) };

  const body = base.body;
  const metrics: PostMetrics = {
    views: null,
    reach: null,
    likes: isFeedPost ? summaryCount(body, "reactions") : summaryCount(body, "likes"),
    comments: summaryCount(body, "comments"),
    // Graph bỏ hẳn trường shares khi bài chưa có lượt chia sẻ nào. Video không có trường này → null.
    shares: isFeedPost ? (num((body.shares as { count?: unknown } | undefined)?.count) ?? 0) : null,
    saves: null,
    permalink: normalizePermalink(body.permalink_url),
    insightsDenied: false,
  };

  const insightsPath = isFeedPost
    ? `${id}/insights?metric=post_media_view,post_total_media_view_unique&period=lifetime`
    : `${id}/video_insights`;
  const insights = await graphGet(req.version, insightsPath, req.accessToken, doFetch);
  if (insights.ok) {
    const values = readInsightValues(insights.body);
    metrics.views = firstOf(values, isFeedPost ? FB_POST_VIEWS : FB_VIDEO_VIEWS);
    metrics.reach = firstOf(values, isFeedPost ? FB_POST_REACH : FB_VIDEO_REACH);
  } else if (isInsightsPermissionError(insights.status, insights.code)) {
    metrics.insightsDenied = true;
  }
  // Lỗi khác ở insights (tên metric đổi, mạng): giữ số tương tác, lượt xem để null.
  return { ok: true, metrics };
}

async function instagramMetrics(req: GraphMetricsRequest, doFetch: typeof fetch): Promise<PostMetricsResult> {
  const id = req.platformPostId.trim();
  if (!PLAIN_ID.test(id)) return { ok: false, reason: "invalid" };

  const base = await graphGet(req.version, `${id}?fields=permalink,like_count,comments_count`, req.accessToken, doFetch);
  if (!base.ok) return { ok: false, reason: failureReason(base.status, base.code) };

  const metrics: PostMetrics = {
    views: null,
    reach: null,
    likes: num(base.body.like_count),
    comments: num(base.body.comments_count),
    shares: null,
    saves: null,
    permalink: normalizePermalink(base.body.permalink),
    insightsDenied: false,
  };

  const insights = await graphGet(req.version, `${id}/insights?metric=views,reach,saved,shares`, req.accessToken, doFetch);
  if (insights.ok) {
    const values = readInsightValues(insights.body);
    metrics.views = firstOf(values, ["views"]);
    metrics.reach = firstOf(values, ["reach"]);
    metrics.saves = firstOf(values, ["saved"]);
    metrics.shares = firstOf(values, ["shares"]);
  } else if (isInsightsPermissionError(insights.status, insights.code)) {
    metrics.insightsDenied = true;
  }
  return { ok: true, metrics };
}

/** Đọc số liệu 1 bài. Không ném lỗi: mọi lỗi trả về `{ ok: false, reason }`. */
export async function fetchPostMetrics(req: GraphMetricsRequest): Promise<PostMetricsResult> {
  if (!VERSION_PATTERN.test(req.version) || !req.accessToken?.trim()) return { ok: false, reason: "invalid" };
  const doFetch = req.fetch ?? globalThis.fetch.bind(globalThis);
  return req.channel === "facebook" ? facebookMetrics(req, doFetch) : instagramMetrics(req, doFetch);
}
