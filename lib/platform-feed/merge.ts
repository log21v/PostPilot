// Các hàm thuần gộp, khử trùng, lọc và thống kê bài trên Kế hoạch (không dùng "server-only").
import { formatVnDateTime, formatVnTime, utcIsoToVnLocalInput } from "@/lib/scheduler/time";
import { getVnDateKeyFromIso } from "@/lib/scheduler/calendar";
import type { ChannelType } from "@/lib/types/db";
import { deriveFacebookPermalink, sanitizePlatformPermalink } from "./permalink";
import type {
  PlanContentTypeFilter,
  PlanItem,
  PlanPlatformFilter,
  PlatformFeedItem,
} from "./types";

const MAX_EXCERPT_CHARS = 140;

export function truncateCaption(raw: string | null | undefined, maxChars = MAX_EXCERPT_CHARS): string {
  const cleaned = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/**
 * Chuẩn hóa externalId để đối chiếu khử trùng.
 * Facebook đôi khi lưu `{post_id}` trong publish_records nhưng Graph API `/published_posts` trả `{page_id}_{post_id}`.
 */
export function buildExternalIdKeys(platform: ChannelType, externalId: string | null | undefined): string[] {
  const trimmed = (externalId ?? "").trim();
  if (!trimmed) return [];
  const keys = [`${platform}:${trimmed}`];
  if (platform === "facebook" && trimmed.includes("_")) {
    const parts = trimmed.split("_");
    const suffix = parts[parts.length - 1]?.trim();
    if (suffix && suffix !== trimmed) {
      keys.push(`${platform}:suffix:${suffix}`);
    }
  } else if (platform === "facebook") {
    keys.push(`${platform}:suffix:${trimmed}`);
  }
  return keys;
}

function externalFeedItemToPlanItem(item: PlatformFeedItem): PlanItem {
  const fullCaption = (item.fullCaption ?? item.caption ?? "").trim();
  const excerpt = truncateCaption(item.caption || fullCaption);
  const firstLine = fullCaption.split(/\r?\n/).find((line) => line.trim().length > 0)?.trim() ?? "";
  const title = truncateCaption(firstLine || excerpt || "Bài đăng trên nền tảng", 72);

  return {
    id: `ext:${item.platform}:${item.externalId}`,
    source: "external",
    platform: item.platform,
    status: item.status === "scheduled" ? "scheduled" : "published",
    timestampIso: item.postedAt,
    dateKey: getVnDateKeyFromIso(item.postedAt),
    timeLabel: formatVnTime(item.postedAt),
    dateTimeLabel: formatVnDateTime(item.postedAt),
    vnInputValue: utcIsoToVnLocalInput(item.postedAt),
    kind: item.kind,
    title,
    captionExcerpt: excerpt,
    fullCaption,
    thumbnailUrl: item.thumbnailUrl,
    permalink: sanitizePlatformPermalink(item.permalink),
    externalId: item.externalId,
    contentItemId: null,
    variantId: null,
    actorName: null,
    lastError: null,
    canModifySchedule: false,
    tiktokPrivacyLevel: null,
    siblingChannelCount: 1,
    preview: null,
  };
}

/**
 * Gộp danh sách bài từ PostPilot với danh sách bài đọc từ nền tảng và khử trùng theo `(platform, externalId)`.
 * - Nếu trùng: giữ mục PostPilot (`source: "postpilot"`), bổ sung `permalink` và `thumbnailUrl` từ nền tảng nếu thiếu.
 * - Nếu chỉ có ở nền tảng: thêm mục với `source: "external"`.
 * - Sắp xếp tăng dần theo thời gian `timestampIso`.
 */
export function mergeAndDeduplicatePlanItems(
  postPilotItems: readonly PlanItem[],
  externalItems: readonly PlatformFeedItem[],
): PlanItem[] {
  const merged = postPilotItems.map((item) => ({ ...item }));
  const indexByKey = new Map<string, number>();

  merged.forEach((item, index) => {
    const keys = [
      ...buildExternalIdKeys(item.platform, item.externalId),
      ...buildExternalIdKeys(item.platform, item.publishId),
    ];
    for (const key of keys) {
      if (!indexByKey.has(key)) {
        indexByKey.set(key, index);
      }
    }
  });

  const seenExternalKeys = new Set<string>();

  for (const ext of externalItems) {
    const keys = buildExternalIdKeys(ext.platform, ext.externalId);
    if (keys.length === 0) continue;

    // Kiểm tra trùng với bài từ PostPilot
    let matchedIndex: number | undefined;
    for (const key of keys) {
      const idx = indexByKey.get(key);
      if (idx !== undefined) {
        matchedIndex = idx;
        break;
      }
    }

    if (matchedIndex !== undefined) {
      const existing = merged[matchedIndex];
      const safeExtPermalink = sanitizePlatformPermalink(ext.permalink);
      const safeExistingPermalink = sanitizePlatformPermalink(existing.permalink);
      merged[matchedIndex] = {
        ...existing,
        permalink: safeExtPermalink ?? safeExistingPermalink,
        thumbnailUrl: existing.thumbnailUrl ?? ext.thumbnailUrl,
      };
      for (const key of keys) {
        seenExternalKeys.add(key);
      }
      continue;
    }

    // Kiểm tra trùng giữa các mục external (ví dụ FB published_posts vs scheduled_posts)
    if (keys.some((key) => seenExternalKeys.has(key))) {
      continue;
    }
    for (const key of keys) {
      seenExternalKeys.add(key);
    }

    merged.push(externalFeedItemToPlanItem(ext));
  }

  for (let i = 0; i < merged.length; i += 1) {
    const item = merged[i];
    let permalink = sanitizePlatformPermalink(item.permalink);
    if (!permalink && item.platform === "facebook" && item.status === "published" && item.externalId) {
      permalink = deriveFacebookPermalink(item.externalId, item.kind);
    }
    if (permalink !== item.permalink) {
      merged[i] = { ...item, permalink };
    }
  }

  merged.sort((a, b) => {
    const ta = Date.parse(a.timestampIso);
    const tb = Date.parse(b.timestampIso);
    if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) {
      return ta - tb;
    }
    return a.id.localeCompare(b.id);
  });

  return merged;
}

/** Lọc bài theo nền tảng và loại nội dung (Ảnh gồm cả image & carousel; Video chỉ gồm video). */
export function filterPlanItems(
  items: readonly PlanItem[],
  filters: {
    platform: PlanPlatformFilter;
    contentType: PlanContentTypeFilter;
  },
): PlanItem[] {
  return items.filter((item) => {
    if (filters.platform !== "all" && item.platform !== filters.platform) {
      return false;
    }
    if (filters.contentType === "image" && item.kind === "video") {
      return false;
    }
    if (filters.contentType === "video" && item.kind !== "video") {
      return false;
    }
    return true;
  });
}

export function parsePlatformFilterParam(raw: string | string[] | undefined): PlanPlatformFilter {
  const value = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : "";
  const normalized = value.trim().toLowerCase();
  if (normalized === "facebook" || normalized === "instagram" || normalized === "tiktok") {
    return normalized;
  }
  return "all";
}

export function parseContentTypeFilterParam(
  raw: string | string[] | undefined,
): PlanContentTypeFilter {
  const value = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : "";
  const normalized = value.trim().toLowerCase();
  if (normalized === "image" || normalized === "video") {
    return normalized;
  }
  return "all";
}

export interface PlanSummaryCounts {
  total: number;
  scheduled: number;
  published: number;
  failed: number;
  byPlatform: Record<ChannelType, number>;
}

/** Đếm tóm tắt số bài trong khoảng đang xem cho panel bên phải. */
export function summarizePlanItems(items: readonly PlanItem[]): PlanSummaryCounts {
  const byPlatform: Record<ChannelType, number> = {
    facebook: 0,
    instagram: 0,
    tiktok: 0,
  };
  let scheduled = 0;
  let published = 0;
  let failed = 0;

  for (const item of items) {
    byPlatform[item.platform] += 1;
    if (item.status === "published") published += 1;
    else if (item.status === "failed") failed += 1;
    else scheduled += 1;
  }

  return {
    total: items.length,
    scheduled,
    published,
    failed,
    byPlatform,
  };
}
