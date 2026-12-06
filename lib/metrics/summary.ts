// Người giữ: Thùy (C16, tab Kết quả, 06/12/2026). Tổng hợp số liệu bài đã đăng cho tab Kết quả.
// Hàm thuần (không gọi DB, không gọi mạng), dùng được ở server và client.
// Quy ước: null = chưa đọc được (thiếu quyền, chưa lấy số, kênh chưa hỗ trợ), KHÁC 0.

export type ResultChannel = "facebook" | "instagram" | "tiktok";
export type ChannelFilter = "all" | ResultChannel;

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

export interface PostResultRow {
  recordId: string;
  channel: ResultChannel;
  publishedAt: string;
  dayKey: string;
  label: string;
  assetId: string | null;
  permalink: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  interactions: number | null;
  capturedAt: string | null;
}

export interface MetricTotals {
  posts: number;
  /** Số bài đã có ít nhất 1 lần lấy số. */
  measured: number;
  views: number | null;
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
  interactions: number;
}

export interface ResultsView {
  channel: ChannelFilter;
  days: RangeDays;
  rangeStartKey: string;
  rangeEndKey: string;
  totals: MetricTotals;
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

function sumKnown(values: (number | null)[]): number | null {
  let total = 0;
  let any = false;
  for (const v of values) {
    if (typeof v === "number") {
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
    measured: rows.filter((r) => r.capturedAt !== null).length,
    views: sumKnown(rows.map((r) => r.views)),
    interactions: sumKnown(rows.map((r) => r.interactions)),
    likes: sumKnown(rows.map((r) => r.likes)),
    comments: sumKnown(rows.map((r) => r.comments)),
    shares: sumKnown(rows.map((r) => r.shares)),
  };
}

export function buildResultsView(input: {
  posts: readonly PublishedPost[];
  snapshots: readonly SnapshotRow[];
  channel: ChannelFilter;
  days: RangeDays;
  now: Date;
}): ResultsView {
  const { channel, days, now } = input;
  const latest = latestSnapshots(input.snapshots);
  const rangeEndKey = vnDayKey(now);
  const startMs = Date.parse(`${rangeEndKey}T00:00:00Z`) - (days - 1) * DAY_MS;
  const rangeStartKey = new Date(startMs).toISOString().slice(0, 10);

  const rows: PostResultRow[] = input.posts
    .filter((p) => channel === "all" || p.channel === channel)
    .map((p) => ({ post: p, dayKey: vnDayKey(p.publishedAt) }))
    .filter(({ dayKey }) => dayKey >= rangeStartKey && dayKey <= rangeEndKey)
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
        assetId: post.assetId,
        permalink: snap?.permalink ?? null,
        views: snap?.views ?? null,
        likes,
        comments,
        shares,
        saves,
        interactions: snap ? sumKnown([likes, comments, shares, saves]) : null,
        capturedAt: snap?.capturedAt ?? null,
      };
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

  const channelsPresent = (["facebook", "instagram", "tiktok"] as const).filter((c) => rows.some((r) => r.channel === c));
  const byChannel: ChannelResult[] = channelsPresent.map((c) => ({
    channel: c,
    ...totalsOf(rows.filter((r) => r.channel === c)),
  }));

  const daily: DailyPoint[] = [];
  for (let i = 0; i < days; i++) {
    const dayKey = new Date(startMs + i * DAY_MS).toISOString().slice(0, 10);
    const dayRows = rows.filter((r) => r.dayKey === dayKey);
    daily.push({
      dayKey,
      posts: dayRows.length,
      interactions: dayRows.reduce((s, r) => s + (r.interactions ?? 0), 0),
    });
  }

  const captured = rows.map((r) => r.capturedAt).filter((v): v is string => v !== null);
  const lastCapturedAt = captured.length
    ? captured.reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b))
    : null;

  const viewsUnavailable = channelsPresent.filter((c) => {
    const measured = rows.filter((r) => r.channel === c && r.capturedAt !== null);
    return c === "tiktok" || (measured.length > 0 && measured.every((r) => r.views === null));
  });

  return {
    channel,
    days,
    rangeStartKey,
    rangeEndKey,
    totals: totalsOf(rows),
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

/** Số kiểu Việt Nam: 1.234. null → "–". */
export function formatCount(value: number | null): string {
  if (value === null) return "–";
  return value.toLocaleString("vi-VN");
}
