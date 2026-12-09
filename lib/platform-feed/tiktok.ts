import "server-only";
import { hasTikTokReadScope } from "@/lib/publish/tiktokOAuth";
import { PLATFORM_FEED_MAX_ITEMS, PLATFORM_FEED_TIMEOUT_MS, type PlatformFeedFetchDeps } from "./facebook";
import { truncateCaption } from "./merge";
import { sanitizePlatformPermalink } from "./permalink";
import type {
  PlatformFeedFetchResult,
  PlatformFeedItem,
  PlatformFeedPermissionIssue,
} from "./types";

export const TIKTOK_VIDEO_LIST_URL =
  "https://open.tiktokapis.com/v2/video/list/?fields=id,cover_image_url,create_time,share_url,video_description";

const TIKTOK_PAGE_SIZE = 20;
const TIKTOK_MAX_PAGES = 3; // 3 * 20 = 60, cắt còn tối đa 50 mục

export interface TikTokFeedInput {
  accessToken: string;
  grantedScope?: string | null;
  startUtcIso: string;
  endUtcIso: string;
}

interface TikTokVideoNode {
  id?: string;
  cover_image_url?: string;
  create_time?: number;
  share_url?: string;
  video_description?: string;
}

interface TikTokVideoListResponse {
  data?: {
    videos?: TikTokVideoNode[];
    cursor?: number;
    has_more?: boolean;
  };
  error?: {
    code?: string;
    message?: string;
  };
}

function missingTikTokReadScopeIssue(): PlatformFeedPermissionIssue {
  return {
    platform: "tiktok",
    reason: "missing_scope",
    message: "Chưa đọc được bài trên TikTok: thiếu quyền đọc bài. Kết nối lại để cấp quyền.",
    canReconnectViaOAuth: true,
  };
}

function classifyTikTokError(
  status: number,
  apiCode: string | undefined,
): PlatformFeedPermissionIssue {
  const code = (apiCode ?? "").trim().toLowerCase();
  if (code === "scope_not_authorized" || status === 403) {
    return missingTikTokReadScopeIssue();
  }
  if (code === "access_token_invalid" || status === 401) {
    return {
      platform: "tiktok",
      reason: "token_expired",
      message: "Chưa đọc được bài trên TikTok: phiên kết nối đã hết hạn. Kết nối lại để cấp quyền.",
      canReconnectViaOAuth: true,
    };
  }
  return {
    platform: "tiktok",
    reason: "error",
    message: "Chưa tải được bài từ TikTok lúc này. Trang vẫn hiển thị đầy đủ bài trong PostPilot.",
    canReconnectViaOAuth: true,
  };
}

/**
 * Đọc danh sách video đã đăng trên TikTok qua `POST /v2/video/list/` (cần scope `video.list`).
 * Token gửi qua header Authorization Bearer (không gắn trên URL).
 */
export async function fetchTikTokVideoFeed(
  input: TikTokFeedInput,
  deps: PlatformFeedFetchDeps = {},
): Promise<PlatformFeedFetchResult> {
  const accessToken = input.accessToken.trim();
  if (!accessToken) {
    return { items: [], issue: null };
  }

  // Nếu DB đã lưu granted_scope và thiếu video.list thì báo thiếu quyền ngay
  if (typeof input.grantedScope === "string" && input.grantedScope.trim() && !hasTikTokReadScope(input.grantedScope)) {
    return {
      items: [],
      issue: missingTikTokReadScopeIssue(),
    };
  }

  const fetchFn = deps.fetch ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = deps.timeoutMs ?? PLATFORM_FEED_TIMEOUT_MS;
  const startMs = Date.parse(input.startUtcIso);
  const endMs = Date.parse(input.endUtcIso);

  const items: PlatformFeedItem[] = [];
  let cursor: number | undefined;

  for (let page = 0; page < TIKTOK_MAX_PAGES && items.length < PLATFORM_FEED_MAX_ITEMS; page += 1) {
    const bodyPayload: Record<string, unknown> = { max_count: TIKTOK_PAGE_SIZE };
    if (cursor !== undefined) {
      bodyPayload.cursor = cursor;
    }

    let response: Response;
    try {
      response = await fetchFn(TIKTOK_VIDEO_LIST_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
          Accept: "application/json",
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const isTimeout =
        err instanceof Error &&
        (err.name === "TimeoutError" || err.name === "AbortError" || err.message.toLowerCase().includes("timeout"));
      return {
        items,
        issue:
          items.length > 0
            ? null
            : {
                platform: "tiktok",
                reason: isTimeout ? "timeout" : "error",
                message: isTimeout
                  ? "Kết nối tới TikTok quá lâu nên tạm bỏ qua bài ngoài PostPilot."
                  : "Chưa tải được bài từ TikTok lúc này. Trang vẫn hiển thị đầy đủ bài trong PostPilot.",
                canReconnectViaOAuth: true,
              },
      };
    }

    let parsed: TikTokVideoListResponse | null = null;
    try {
      parsed = (await response.json()) as TikTokVideoListResponse;
    } catch {
      parsed = null;
    }

    const apiCode = parsed?.error?.code;
    if (!response.ok || (apiCode && apiCode !== "ok")) {
      return {
        items,
        issue: items.length > 0 ? null : classifyTikTokError(response.status, apiCode),
      };
    }

    const videos = Array.isArray(parsed?.data?.videos) ? parsed.data.videos : [];
    let reachedBeforeStart = false;

    for (const video of videos) {
      if (!video.id || typeof video.create_time !== "number" || !Number.isFinite(video.create_time)) {
        continue;
      }
      const ms = video.create_time > 1e12 ? video.create_time : video.create_time * 1000;
      if (ms < startMs) {
        reachedBeforeStart = true;
        continue;
      }
      if (ms >= endMs) {
        continue;
      }
      const fullCaption = (video.video_description ?? "").trim();
      items.push({
        platform: "tiktok",
        externalId: video.id,
        postedAt: new Date(ms).toISOString(),
        status: "published",
        kind: "video",
        thumbnailUrl: video.cover_image_url?.trim() || null,
        caption: truncateCaption(fullCaption),
        fullCaption,
        permalink: sanitizePlatformPermalink(video.share_url),
        source: "external",
      });
      if (items.length >= PLATFORM_FEED_MAX_ITEMS) break;
    }

    const hasMore = Boolean(parsed?.data?.has_more);
    const nextCursor = parsed?.data?.cursor;
    if (!hasMore || reachedBeforeStart || typeof nextCursor !== "number" || !Number.isFinite(nextCursor)) {
      break;
    }
    cursor = nextCursor;
  }

  return {
    items: items.slice(0, PLATFORM_FEED_MAX_ITEMS),
    issue: null,
  };
}
