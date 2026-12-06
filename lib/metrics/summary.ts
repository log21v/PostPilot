// Người giữ: Thùy (C16, tab Kết quả). Tổng hợp số liệu bài đã đăng và chuỗi ngày cấp tài khoản.
// Hàm thuần (không gọi DB, không gọi mạng), dùng được ở server và client.
// Quy ước: null = chưa đọc được (thiếu quyền, chưa lấy số, kênh chưa hỗ trợ), KHÁC 0.

export type ResultChannel = "facebook" | "instagram" | "tiktok";
export type ChannelFilter = "all" | ResultChannel;
export type KpiKey = "views" | "followers" | "reach" | "interactions" | "posts";

export const RANGE_OPTIONS = [7, 28, 90] as const;
export type RangeDays = (typeof RANGE_OPTIONS)[number];
export const DEFAULT_RANGE: RangeDays = 28;

export const CHANNEL_LABELS: Record<ResultChannel, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

/** Dưới mức này thì chỉ báo số, không so sánh hay kết luận (A10 của C16). */
export const FEW_POSTS_THRESHOLD = 5;

const VN_OFFSET_MS = 7 * 3600 * 1000;
const DAY_MS = 86_400_000;

export interface PublishedPost {
  recordId: string;
  channel: ResultChannel;
  publishedAt: string;
  text: string;
  assetId: string | null;
  isVideo?: boolean;
}

export interface SnapshotRow {
  recordId: string;
  capturedAt: string;
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  permalink: string | null;
}

export interface AccountDailyRow {
  platform: ResultChannel;
  metric: string;
  day: string; // YYYY-MM-DD
  value: number | null;
  fetchedAt?: string;
}

export interface PostResultRow {
  recordId: string;
  channel: ResultChannel;
  publishedAt: string;
  dayKey: string;
  label: string;
  excerpt: string;
  assetId: string | null;
  isVideo: boolean;
  permalink: string | null;
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  interactions: number | null;
  capturedAt: string | null;
}

export interface MetricTotals {
  posts: number;
  videos: number;
  /** Số bài đã có ít nhất 1 lần lấy số. */
  measured: number;
  views: number | null;
  reach: number | null;
  interactions: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
}

export interface ChannelResult extends MetricTotals {
  channel: ResultChannel;
}

export interface DailyPoint {
  dayKey: string;
  posts: number;
  views: number | null;
  reach: number | null;
  interactions: number | null;
  followersNew: number | null;
}

export interface SparklineSeries {
  points: { dayKey: string; value: number | null }[];
  hasData: boolean;
}

export interface KpiCardData {
  key: KpiKey;
  label: string;
  value: number | null;
  /** Thay đổi % so với kỳ trước cùng độ dài; null khi không đủ dữ liệu. */
  changePct: number | null;
  /** Ghi chú phụ ngắn (vd "+12 mới", "3 video", hoặc lý do chưa có số). */
  subtitle: string;
  unit: string;
  chartType: "line" | "bar";
  series: { dayKey: string; value: number | null }[];
}

export interface ResultsView {
  channel: ChannelFilter;
  days: RangeDays;
  rangeStartKey: string;
  rangeEndKey: string;
  totals: MetricTotals;
  kpis: KpiCardData[];
  byChannel: ChannelResult[];
  daily: DailyPoint[];
  posts: PostResultRow[];
  lastCapturedAt: string | null;
  /** Kênh có bài đã lấy số nhưng không bài nào đọc được lượt xem. */
  viewsUnavailable: ResultChannel[];
  fewPosts: boolean;
}

export function parseChannelFilter(raw: unknown): ChannelFilter {
  return raw === "facebook" || raw === "instagram" || raw === "tiktok" ? raw : "all";
}

export function parseRangeDays(raw: unknown): RangeDays {
  const n = typeof raw === "string" ? Number(raw) : raw;
  return (RANGE_OPTIONS as readonly unknown[]).includes(n) ? (n as RangeDays) : DEFAULT_RANGE;
}

/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function vnDayKey(iso: string | Date): string {
  const t = typeof iso === "string" ? Date.parse(iso) : iso.getTime();
  return new Date(t + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** Dòng đầu có chữ của bài, tối đa `max` ký tự. */
export function postLabel(text: string, max = 90): string {
  const line =
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 0) ?? "";
  if (!line) return "(Bài không có chữ)";
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/** Đoạn caption gọn (tối đa ~160 ký tự) cho bảng 2 dòng. */
export function postExcerpt(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "(Bài không có chữ)";
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** % thay đổi giữa kỳ hiện tại và kỳ trước cùng độ dài; null nếu không đủ dữ liệu hoặc kỳ trước = 0. */
export function computePercentChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous <= 0) return null;
  const raw = ((current - previous) / previous) * 100;
  if (!Number.isFinite(raw)) return null;
  return Math.round(raw * 10) / 10;
}

/** Chuẩn hóa chuỗi ngày thành dữ liệu sparkline SVG (tọa độ x,y trong khung [0..width, 0..height]). */
export function buildSparklinePath(
  values: readonly (number | null)[],
  width = 100,
  height = 28,
  padY = 3,
): { linePath: string; areaPath: string; hasData: boolean } {
  const numeric = values.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null));
  const known = numeric.filter((v): v is number => v !== null);
  if (known.length === 0) return { linePath: "", areaPath: "", hasData: false };

  const min = Math.min(...known, 0);
  const max = Math.max(...known, 1);
  const span = max - min || 1;
  const n = numeric.length;
  const usableH = Math.max(1, height - padY * 2);

  const coords: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const v = numeric[i] ?? 0;
    const x = n <= 1 ? width / 2 : (i / (n - 1)) * width;
    const y = height - padY - ((v - min) / span) * usableH;
    coords.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  }

  if (coords.length === 1) {
    const c = coords[0];
    return {
      linePath: `M 0 ${c.y} L ${width} ${c.y}`,
      areaPath: `M 0 ${height} L 0 ${c.y} L ${width} ${c.y} L ${width} ${height} Z`,
      hasData: true,
    };
  }

  const linePath = coords.map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x} ${c.y}`).join(" ");
  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x} ${height} L ${first.x} ${height} Z`;
  return { linePath, areaPath, hasData: true };
}

function sumKnown(values: (number | null)[]): number | null {
  let total = 0;
  let any = false;
  for (const v of values) {
    if (typeof v === "number" && Number.isFinite(v)) {
      total += v;
      any = true;
    }
  }
  return any ? total : null;
}

/** Bản lấy số mới nhất của từng bài. */
export function latestSnapshots(rows: readonly SnapshotRow[]): Map<string, SnapshotRow> {
  const out = new Map<string, SnapshotRow>();
  for (const row of rows) {
    const prev = out.get(row.recordId);
    if (!prev || Date.parse(row.capturedAt) > Date.parse(prev.capturedAt)) out.set(row.recordId, row);
  }
  return out;
}

function totalsOf(rows: readonly PostResultRow[]): MetricTotals {
  return {
    posts: rows.length,
    videos: rows.filter((r) => r.isVideo).length,
    measured: rows.filter((r) => r.capturedAt !== null).length,
    views: sumKnown(rows.map((r) => r.views)),
    reach: sumKnown(rows.map((r) => r.reach)),
    interactions: sumKnown(rows.map((r) => r.interactions)),
    likes: sumKnown(rows.map((r) => r.likes)),
    comments: sumKnown(rows.map((r) => r.comments)),
    shares: sumKnown(rows.map((r) => r.shares)),
  };
}

function dayKeysInRange(startMs: number, count: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(new Date(startMs + i * DAY_MS).toISOString().slice(0, 10));
  }
  return out;
}

function mapPostRows(
  posts: readonly PublishedPost[],
  latest: Map<string, SnapshotRow>,
  channel: ChannelFilter,
  startKey: string,
  endKey: string,
): PostResultRow[] {
  return posts
    .filter((p) => channel === "all" || p.channel === channel)
    .map((p) => ({ post: p, dayKey: vnDayKey(p.publishedAt) }))
    .filter(({ dayKey }) => dayKey >= startKey && dayKey <= endKey)
    .map(({ post, dayKey }) => {
      const snap = latest.get(post.recordId) ?? null;
      const likes = snap?.likes ?? null;
      const comments = snap?.comments ?? null;
      const shares = snap?.shares ?? null;
      const saves = snap?.saves ?? null;
      return {
        recordId: post.recordId,
        channel: post.channel,
        publishedAt: post.publishedAt,
        dayKey,
        label: postLabel(post.text),
        excerpt: postExcerpt(post.text),
        assetId: post.assetId,
        isVideo: Boolean(post.isVideo),
        permalink: snap?.permalink ?? null,
        views: snap?.views ?? null,
        reach: snap?.reach ?? null,
        likes,
        comments,
        shares,
        saves,
        interactions: snap ? sumKnown([likes, comments, shares, saves]) : null,
        capturedAt: snap?.capturedAt ?? null,
      };
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

export function buildResultsView(input: {
  posts: readonly PublishedPost[];
  snapshots: readonly SnapshotRow[];
  accountDaily?: readonly AccountDailyRow[];
  channel: ChannelFilter;
  days: RangeDays;
  now: Date;
  tiktokStatsMissing?: boolean;
}): ResultsView {
  const { channel, days, now } = input;
  const accountDaily = (input.accountDaily ?? []).filter((r) => channel === "all" || r.platform === channel);
  const latest = latestSnapshots(input.snapshots);

  const rangeEndKey = vnDayKey(now);
  const startMs = Date.parse(`${rangeEndKey}T00:00:00Z`) - (days - 1) * DAY_MS;
  const rangeStartKey = new Date(startMs).toISOString().slice(0, 10);

  const prevStartMs = startMs - days * DAY_MS;
  const prevStartKey = new Date(prevStartMs).toISOString().slice(0, 10);
  const prevEndKey = new Date(startMs - DAY_MS).toISOString().slice(0, 10);

  const rows = mapPostRows(input.posts, latest, channel, rangeStartKey, rangeEndKey);
  const prevRows = mapPostRows(input.posts, latest, channel, prevStartKey, prevEndKey);

  const channelsPresent = (["facebook", "instagram", "tiktok"] as const).filter((c) => rows.some((r) => r.channel === c));
  const byChannel: ChannelResult[] = channelsPresent.map((c) => ({
    channel: c,
    ...totalsOf(rows.filter((r) => r.channel === c)),
  }));

  // Gộp số liệu cấp tài khoản theo (metric, day) cho các kênh đã chọn
  const accByMetricDay = new Map<string, number>();
  for (const row of accountDaily) {
    if (typeof row.value !== "number" || !Number.isFinite(row.value)) continue;
    const key = `${row.metric}:${row.day}`;
    accByMetricDay.set(key, (accByMetricDay.get(key) ?? 0) + row.value);
  }

  // Tổng người theo dõi hiện tại: lấy bản ghi followers_total mới nhất của từng platform rồi cộng lại
  const latestFollowersByPlatform = new Map<ResultChannel, { day: string; value: number }>();
  for (const row of accountDaily) {
    if (row.metric !== "followers_total" || typeof row.value !== "number" || !Number.isFinite(row.value)) continue;
    const prev = latestFollowersByPlatform.get(row.platform);
    if (!prev || row.day > prev.day) {
      latestFollowersByPlatform.set(row.platform, { day: row.day, value: row.value });
    }
  }
  const followersTotal =
    latestFollowersByPlatform.size > 0
      ? [...latestFollowersByPlatform.values()].reduce((s, r) => s + r.value, 0)
      : null;

  const currKeys = dayKeysInRange(startMs, days);
  const prevKeys = dayKeysInRange(prevStartMs, days);

  const hasAccountMetric = (metric: string, keys: readonly string[]) =>
    keys.some((d) => accByMetricDay.has(`${metric}:${d}`));

  const useAccViews = hasAccountMetric("views", currKeys);
  const useAccReach = hasAccountMetric("reach", currKeys);
  const useAccInteractions = hasAccountMetric("interactions", currKeys);

  const daily: DailyPoint[] = currKeys.map((dayKey) => {
    const dayRows = rows.filter((r) => r.dayKey === dayKey);
    const accViews = accByMetricDay.get(`views:${dayKey}`);
    const accReach = accByMetricDay.get(`reach:${dayKey}`);
    const accInter = accByMetricDay.get(`interactions:${dayKey}`);
    const accFolNew = accByMetricDay.get(`followers_new:${dayKey}`);

    return {
      dayKey,
      posts: dayRows.length,
      views: useAccViews ? (accViews ?? 0) : sumKnown(dayRows.map((r) => r.views)),
      reach: useAccReach ? (accReach ?? 0) : sumKnown(dayRows.map((r) => r.reach)),
      interactions: useAccInteractions ? (accInter ?? 0) : sumKnown(dayRows.map((r) => r.interactions)),
      followersNew: accFolNew !== undefined ? accFolNew : null,
    };
  });

  const totals = totalsOf(rows);
  const prevTotals = totalsOf(prevRows);

  const currViews = useAccViews ? sumKnown(currKeys.map((d) => accByMetricDay.get(`views:${d}`) ?? null)) : totals.views;
  const prevViews = useAccViews
    ? sumKnown(prevKeys.map((d) => accByMetricDay.get(`views:${d}`) ?? null))
    : prevTotals.views;

  const currReach = useAccReach ? sumKnown(currKeys.map((d) => accByMetricDay.get(`reach:${d}`) ?? null)) : totals.reach;
  const prevReach = useAccReach
    ? sumKnown(prevKeys.map((d) => accByMetricDay.get(`reach:${d}`) ?? null))
    : prevTotals.reach;

  const currInter = useAccInteractions
    ? sumKnown(currKeys.map((d) => accByMetricDay.get(`interactions:${d}`) ?? null))
    : totals.interactions;
  const prevInter = useAccInteractions
    ? sumKnown(prevKeys.map((d) => accByMetricDay.get(`interactions:${d}`) ?? null))
    : prevTotals.interactions;

  const currFollowersNew = sumKnown(currKeys.map((d) => accByMetricDay.get(`followers_new:${d}`) ?? null));
  const prevFollowersNew = sumKnown(prevKeys.map((d) => accByMetricDay.get(`followers_new:${d}`) ?? null));

  const followersSubtitle =
    currFollowersNew !== null
      ? `+${formatCount(currFollowersNew)} mới trong ${days} ngày`
      : channel === "tiktok" && input.tiktokStatsMissing
        ? "Cần quyền user.info.stats"
        : followersTotal !== null
          ? "Tổng hiện tại"
          : "Chưa có dữ liệu";

  const postsSubtitle =
    totals.videos > 0
      ? `${totals.videos} video · ${totals.measured}/${totals.posts} bài có số`
      : `${totals.measured}/${totals.posts} bài đã có số`;

  const kpis: KpiCardData[] = [
    {
      key: "views",
      label: "Lượt xem",
      value: currViews,
      changePct: computePercentChange(currViews, prevViews),
      subtitle: currViews === null ? "Chưa đọc được" : useAccViews ? "Toàn trang / tài khoản" : "Tổng các bài đã đăng",
      unit: "lượt xem",
      chartType: "line",
      series: daily.map((d) => ({ dayKey: d.dayKey, value: d.views })),
    },
    {
      key: "followers",
      label: "Người theo dõi",
      value: followersTotal,
      changePct: computePercentChange(currFollowersNew, prevFollowersNew),
      subtitle: followersSubtitle,
      unit: "người mới",
      chartType: "line",
      series: daily.map((d) => ({ dayKey: d.dayKey, value: d.followersNew })),
    },
    {
      key: "reach",
      label: "Lượt tiếp cận",
      value: currReach,
      changePct: computePercentChange(currReach, prevReach),
      subtitle: currReach === null ? "Chưa đọc được" : useAccReach ? "Người tiếp cận theo ngày" : "Tổng các bài đã đăng",
      unit: "người",
      chartType: "line",
      series: daily.map((d) => ({ dayKey: d.dayKey, value: d.reach })),
    },
    {
      key: "interactions",
      label: "Lượt tương tác",
      value: currInter,
      changePct: computePercentChange(currInter, prevInter),
      subtitle: currInter === null ? "Chưa đọc được" : "Thích, bình luận, chia sẻ",
      unit: "lượt",
      chartType: "line",
      series: daily.map((d) => ({ dayKey: d.dayKey, value: d.interactions })),
    },
    {
      key: "posts",
      label: "Bài đã đăng",
      value: totals.posts,
      changePct: computePercentChange(totals.posts, prevTotals.posts),
      subtitle: postsSubtitle,
      unit: "bài",
      chartType: "bar",
      series: daily.map((d) => ({ dayKey: d.dayKey, value: d.posts })),
    },
  ];

  const captured = rows.map((r) => r.capturedAt).filter((v): v is string => v !== null);
  const lastCapturedAt = captured.length
    ? captured.reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b))
    : null;

  const viewsUnavailable = channelsPresent.filter((c) => {
    const measured = rows.filter((r) => r.channel === c && r.capturedAt !== null);
    return measured.length > 0 && measured.every((r) => r.views === null);
  });

  return {
    channel,
    days,
    rangeStartKey,
    rangeEndKey,
    totals,
    kpis,
    byChannel,
    daily,
    posts: rows,
    lastCapturedAt,
    viewsUnavailable,
    fewPosts: rows.length < FEW_POSTS_THRESHOLD,
  };
}

/** "6/12" từ "2026-12-06". */
export function shortDay(dayKey: string): string {
  const [, m, d] = dayKey.split("-");
  return `${Number(d)}/${Number(m)}`;
}

/** "18:26, 6/12/2026" theo giờ Việt Nam. */
export function formatVnDateTime(iso: string): string {
  const d = new Date(Date.parse(iso) + VN_OFFSET_MS);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}, ${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`;
}

/** "18:26" theo giờ Việt Nam. */
export function formatVnTime(iso: string): string {
  const d = new Date(Date.parse(iso) + VN_OFFSET_MS);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** Số kiểu Việt Nam: 1.234. null → "—". */
export function formatCount(value: number | null): string {
  if (value === null) return "—";
  return value.toLocaleString("vi-VN");
}
