import "server-only";
import { resolveGraphVersion } from "@/lib/publish/facebook";
import { PLATFORM_FEED_MAX_ITEMS, PLATFORM_FEED_TIMEOUT_MS, type PlatformFeedFetchDeps } from "./facebook";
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

export interface InstagramFeedInput {
  igId: string;
  accessToken: string;
  startUtcIso: string;
  endUtcIso: string;
  version?: string;
}

interface InstagramMediaNode {
  id?: string;
  caption?: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
}

interface MetaGraphErrorBody {
  error?: {
    message?: string;
    type?: string;
    code?: number;
  };
}

function classifyInstagramError(
  status: number,
  body: MetaGraphErrorBody | null,
): PlatformFeedPermissionIssue {
  const code = body?.error?.code;
  const msg = (body?.error?.message ?? "").toLowerCase();

  if (code === 190 || status === 401) {
    return {
      platform: "instagram",
      reason: "token_expired",
      message: "Chưa đọc được bài trên Instagram: phiên kết nối đã hết hạn. Kết nối lại để cập nhật quyền đọc bài.",
      canReconnectViaOAuth: false,
    };
  }

  const isPermission =
    status === 403 ||
    code === 10 ||
    code === 200 ||
    code === 283 ||
    msg.includes("permission") ||
    msg.includes("instagram_basic") ||
    msg.includes("requires") ||
    msg.includes("oauth");

  if (isPermission) {
    return {
      platform: "instagram",
      reason: "missing_scope",
      message: "Chưa đọc được bài trên Instagram: thiếu quyền đọc bài. Kết nối lại để cấp quyền.",
      canReconnectViaOAuth: false,
    };
  }

  return {
    platform: "instagram",
    reason: "error",
    message: "Chưa tải được bài từ Instagram lúc này. Trang vẫn hiển thị đầy đủ bài trong PostPilot.",
    canReconnectViaOAuth: false,
  };
}

function mapInstagramKind(mediaType: string | undefined): PlatformFeedKind {
  const normalized = (mediaType ?? "").toUpperCase();
  if (normalized === "VIDEO" || normalized === "REELS") return "video";
  if (normalized === "CAROUSEL_ALBUM") return "carousel";
  return "image";
}

/**
 * Đọc bài đã đăng trên Instagram Professional qua Graph API `/{ig-user-id}/media`.
 * Token gửi qua header Authorization Bearer (không gắn trên URL).
 */
export async function fetchInstagramMediaFeed(
  input: InstagramFeedInput,
  deps: PlatformFeedFetchDeps = {},
): Promise<PlatformFeedFetchResult> {
  const igId = input.igId.trim();
  const accessToken = input.accessToken.trim();
  if (!ID_PATTERN.test(igId) || !accessToken) {
    return { items: [], issue: null };
  }

  const version = resolveGraphVersion("instagram", input.version);
  const fetchFn = deps.fetch ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = deps.timeoutMs ?? PLATFORM_FEED_TIMEOUT_MS;
  const startMs = Date.parse(input.startUtcIso);
  const endMs = Date.parse(input.endUtcIso);

  const fields = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp";
  const url = `${GRAPH_ORIGIN}/${version}/${igId}/media?fields=${encodeURIComponent(
    fields,
  )}&limit=${PLATFORM_FEED_MAX_ITEMS}`;

  let response: Response;
  try {
    response = await fetchFn(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError" || err.message.toLowerCase().includes("timeout"));
    return {
      items: [],
      issue: {
        platform: "instagram",
        reason: isTimeout ? "timeout" : "error",
        message: isTimeout
          ? "Kết nối tới Instagram quá lâu nên tạm bỏ qua bài ngoài PostPilot."
          : "Chưa tải được bài từ Instagram lúc này. Trang vẫn hiển thị đầy đủ bài trong PostPilot.",
        canReconnectViaOAuth: false,
      },
    };
  }

  let parsed: (MetaGraphErrorBody & { data?: InstagramMediaNode[] }) | null = null;
  try {
    parsed = (await response.json()) as MetaGraphErrorBody & { data?: InstagramMediaNode[] };
  } catch {
    parsed = null;
  }

  if (!response.ok || parsed?.error) {
    return {
      items: [],
      issue: classifyInstagramError(response.status, parsed),
    };
  }

  const nodes = Array.isArray(parsed?.data) ? parsed.data.slice(0, PLATFORM_FEED_MAX_ITEMS) : [];
  const items: PlatformFeedItem[] = [];

  for (const node of nodes) {
    if (!node.id || !node.timestamp) continue;
    const ms = Date.parse(node.timestamp);
    if (!Number.isFinite(ms) || ms < startMs || ms >= endMs) continue;
    const kind = mapInstagramKind(node.media_type);
    const thumbnailUrl =
      kind === "video"
        ? (node.thumbnail_url?.trim() || node.media_url?.trim() || null)
        : (node.media_url?.trim() || node.thumbnail_url?.trim() || null);
    const fullCaption = (node.caption ?? "").trim();

    items.push({
      platform: "instagram",
      externalId: node.id,
      postedAt: new Date(ms).toISOString(),
      status: "published",
      kind,
      thumbnailUrl,
      caption: truncateCaption(fullCaption),
      fullCaption,
      permalink: sanitizePlatformPermalink(node.permalink),
      source: "external",
    });
  }

  return {
    items: items.slice(0, PLATFORM_FEED_MAX_ITEMS),
    issue: null,
  };
}

export interface InstagramMediaPermalinkInput {
  mediaId: string;
  accessToken: string;
  version?: string;
}

/**
 * Lấy permalink cho một bài Instagram đã đăng từ PostPilot qua `GET /{ig-media-id}?fields=permalink`.
 * - Token gửi qua header Authorization Bearer (không gắn trên URL).
 * - Timeout mặc định 8 giây; mọi lỗi đều được bỏ qua (trả về null) để không làm hỏng trang.
 */
export async function fetchInstagramMediaPermalink(
  input: InstagramMediaPermalinkInput,
  deps: PlatformFeedFetchDeps = {},
): Promise<string | null> {
  const mediaId = input.mediaId.trim();
  const accessToken = input.accessToken.trim();
  if (!ID_PATTERN.test(mediaId) || !accessToken) {
    return null;
  }

  let version: string;
  try {
    version = resolveGraphVersion("instagram", input.version);
  } catch {
    return null;
  }

  const fetchFn = deps.fetch ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = deps.timeoutMs ?? PLATFORM_FEED_TIMEOUT_MS;
  const url = `${GRAPH_ORIGIN}/${version}/${mediaId}?fields=permalink`;

  let response: Response;
  try {
    response = await fetchFn(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return null;
  }

  if (!response.ok) {
    return null;
  }

  let parsed: (MetaGraphErrorBody & { permalink?: unknown }) | null = null;
  try {
    parsed = (await response.json()) as MetaGraphErrorBody & { permalink?: unknown };
  } catch {
    return null;
  }

  if (!parsed || parsed.error || typeof parsed.permalink !== "string") {
    return null;
  }

  return sanitizePlatformPermalink(parsed.permalink);
}
