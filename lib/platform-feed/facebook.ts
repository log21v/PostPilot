import "server-only";
import { resolveGraphVersion } from "@/lib/publish/facebook";
import { truncateCaption } from "./merge";
import { sanitizePlatformPermalink } from "./permalink";
import type {
  PlatformFeedFetchResult,
  PlatformFeedItem,
  PlatformFeedKind,
  PlatformFeedPermissionIssue,
} from "./types";

const GRAPH_ORIGIN = "https://graph.facebook.com";
const ID_PATTERN = /^\d{1,32}$/;
export const PLATFORM_FEED_TIMEOUT_MS = 8_000;
export const PLATFORM_FEED_MAX_ITEMS = 50;

export interface FacebookFeedInput {
  pageId: string;
  accessToken: string;
  startUtcIso: string;
  endUtcIso: string;
  version?: string;
}

export interface PlatformFeedFetchDeps {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

interface MetaGraphErrorBody {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

interface FacebookAttachmentItem {
  media_type?: string;
  type?: string;
}

interface FacebookPostNode {
  id?: string;
  created_time?: string;
  scheduled_publish_time?: number | string;
  message?: string;
  full_picture?: string;
  permalink_url?: string;
  attachments?: {
    data?: FacebookAttachmentItem[];
  };
}

function classifyMetaError(
  platform: "facebook" | "instagram",
  status: number,
  body: MetaGraphErrorBody | null,
): PlatformFeedPermissionIssue {
  const code = body?.error?.code;
  const msg = (body?.error?.message ?? "").toLowerCase();
  const label = platform === "facebook" ? "Facebook" : "Instagram";

  if (code === 190 || status === 401) {
    return {
      platform,
      reason: "token_expired",
      message: `Chưa đọc được bài trên ${label}: phiên kết nối đã hết hạn. Kết nối lại để cập nhật quyền đọc bài.`,
      canReconnectViaOAuth: false,
    };
  }

  const isPermission =
    status === 403 ||
    code === 10 ||
    code === 200 ||
    code === 283 ||
    msg.includes("permission") ||
    msg.includes("pages_read_engagement") ||
    msg.includes("instagram_basic") ||
    msg.includes("requires") ||
    msg.includes("oauth");

  if (isPermission) {
    return {
      platform,
      reason: "missing_scope",
      message: `Chưa đọc được bài trên ${label}: thiếu quyền đọc bài. Kết nối lại để cấp quyền.`,
      canReconnectViaOAuth: false,
    };
  }

  return {
    platform,
    reason: "error",
    message: `Chưa tải được bài từ ${label} lúc này. Trang vẫn hiển thị đầy đủ bài trong PostPilot.`,
    canReconnectViaOAuth: false,
  };
}

function mapFacebookKind(node: FacebookPostNode): PlatformFeedKind {
  const firstAttachment = node.attachments?.data?.[0];
  const raw = (firstAttachment?.media_type ?? firstAttachment?.type ?? "").toLowerCase();
  if (raw.includes("video") || raw.includes("reel")) return "video";
  if (raw === "album" || raw.includes("multi") || raw.includes("carousel")) return "carousel";
  return "image";
}

function parseTimestampIso(raw: number | string | undefined): string | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const ms = raw > 1e12 ? raw : raw * 1000;
    return new Date(ms).toISOString();
  }
  if (typeof raw === "string" && raw.trim()) {
    const trimmed = raw.trim();
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      const ms = num > 1e12 ? num : num * 1000;
      return new Date(ms).toISOString();
    }
    const ms = Date.parse(trimmed);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  return null;
}

function isInRange(iso: string, startMs: number, endMs: number): boolean {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && ms >= startMs && ms < endMs;
}

async function fetchFacebookEdge(params: {
  version: string;
  pageId: string;
  edge: "published_posts" | "scheduled_posts";
  fields: string;
  accessToken: string;
  fetchFn: typeof fetch;
  timeoutMs: number;
}): Promise<{ nodes: FacebookPostNode[]; issue: PlatformFeedPermissionIssue | null }> {
  const url = `${GRAPH_ORIGIN}/${params.version}/${params.pageId}/${params.edge}?fields=${encodeURIComponent(
    params.fields,
  )}&limit=${PLATFORM_FEED_MAX_ITEMS}`;

  let response: Response;
  try {
    response = await params.fetchFn(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(params.timeoutMs),
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError" || err.message.toLowerCase().includes("timeout"));
    return {
      nodes: [],
      issue: {
        platform: "facebook",
        reason: isTimeout ? "timeout" : "error",
        message: isTimeout
          ? "Kết nối tới Facebook quá lâu nên tạm bỏ qua bài ngoài PostPilot."
          : "Chưa tải được bài từ Facebook lúc này. Trang vẫn hiển thị đầy đủ bài trong PostPilot.",
        canReconnectViaOAuth: false,
      },
    };
  }

  let parsed: (MetaGraphErrorBody & { data?: FacebookPostNode[] }) | null = null;
  try {
    parsed = (await response.json()) as MetaGraphErrorBody & { data?: FacebookPostNode[] };
  } catch {
    parsed = null;
  }

  if (!response.ok || parsed?.error) {
    return {
      nodes: [],
      issue: classifyMetaError("facebook", response.status, parsed),
    };
  }

  const nodes = Array.isArray(parsed?.data) ? parsed.data.slice(0, PLATFORM_FEED_MAX_ITEMS) : [];
  return { nodes, issue: null };
}

/**
 * Đọc bài đã đăng và bài đã hẹn lịch trên Facebook Page qua Graph API.
 * Token gửi qua header Authorization Bearer (không gắn trên URL).
 */
export async function fetchFacebookPageFeed(
  input: FacebookFeedInput,
  deps: PlatformFeedFetchDeps = {},
): Promise<PlatformFeedFetchResult> {
  const pageId = input.pageId.trim();
  const accessToken = input.accessToken.trim();
  if (!ID_PATTERN.test(pageId) || !accessToken) {
    return { items: [], issue: null };
  }

  const version = resolveGraphVersion("facebook", input.version);
  const fetchFn = deps.fetch ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = deps.timeoutMs ?? PLATFORM_FEED_TIMEOUT_MS;
  const startMs = Date.parse(input.startUtcIso);
  const endMs = Date.parse(input.endUtcIso);

  const [publishedRes, scheduledRes] = await Promise.all([
    fetchFacebookEdge({
      version,
      pageId,
      edge: "published_posts",
      fields: "id,created_time,message,full_picture,permalink_url,attachments{media_type}",
      accessToken,
      fetchFn,
      timeoutMs,
    }),
    fetchFacebookEdge({
      version,
      pageId,
      edge: "scheduled_posts",
      fields: "id,scheduled_publish_time,created_time,message,full_picture,permalink_url,attachments{media_type}",
      accessToken,
      fetchFn,
      timeoutMs,
    }),
  ]);

  const items: PlatformFeedItem[] = [];

  for (const node of publishedRes.nodes) {
    if (!node.id) continue;
    const postedAt = parseTimestampIso(node.created_time);
    if (!postedAt || !isInRange(postedAt, startMs, endMs)) continue;
    const fullCaption = (node.message ?? "").trim();
    items.push({
      platform: "facebook",
      externalId: node.id,
      postedAt,
      status: "published",
      kind: mapFacebookKind(node),
      thumbnailUrl: typeof node.full_picture === "string" && node.full_picture.trim() ? node.full_picture.trim() : null,
      caption: truncateCaption(fullCaption),
      fullCaption,
      permalink: sanitizePlatformPermalink(node.permalink_url),
      source: "external",
    });
  }

  for (const node of scheduledRes.nodes) {
    if (!node.id) continue;
    const scheduledAt = parseTimestampIso(node.scheduled_publish_time ?? node.created_time);
    if (!scheduledAt || !isInRange(scheduledAt, startMs, endMs)) continue;
    const fullCaption = (node.message ?? "").trim();
    items.push({
      platform: "facebook",
      externalId: node.id,
      postedAt: scheduledAt,
      status: "scheduled",
      kind: mapFacebookKind(node),
      thumbnailUrl: typeof node.full_picture === "string" && node.full_picture.trim() ? node.full_picture.trim() : null,
      caption: truncateCaption(fullCaption),
      fullCaption,
      permalink: sanitizePlatformPermalink(node.permalink_url),
      source: "external",
    });
  }

  // Nếu published_posts đọc thành công, chỉ trả issue nếu cả hai đều thất bại hoặc published_posts lỗi quyền/hết hạn
  const issue = publishedRes.issue ?? (publishedRes.nodes.length === 0 ? scheduledRes.issue : null);

  return {
    items: items.slice(0, PLATFORM_FEED_MAX_ITEMS),
    issue,
  };
}
