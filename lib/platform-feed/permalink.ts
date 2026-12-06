// Các hàm thuần kiểm tra, suy ra và gom liên kết mở bài trên nền tảng (dùng chung client & server).
import type { ChannelType } from "@/lib/types/db";
import type { PlanItem, PlatformFeedKind } from "./types";

/** Danh sách domain gốc được phép mở ngoài (chỉ HTTPS, cho phép cả domain con). */
export const ALLOWED_PLATFORM_HOSTS = [
  "facebook.com",
  "fb.com",
  "instagram.com",
  "tiktok.com",
  "vt.tiktok.com",
] as const;

const CONTROL_OR_WHITESPACE_RE = /[\u0000-\u001f\u007f\s]/;
const FACEBOOK_ID_RE = /^\d+(?:_\d+)?$/;
const DIGITS_ONLY_RE = /^\d+$/;

/**
 * Kiểm tra host có thuộc danh sách nền tảng hợp lệ hay không (khớp chính xác hoặc domain con).
 */
export function isAllowedPlatformHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  if (!normalized || normalized.endsWith(".")) return false;
  return ALLOWED_PLATFORM_HOSTS.some(
    (allowed) => normalized === allowed || normalized.endsWith(`.${allowed}`),
  );
}

/**
 * Làm sạch và kiểm tra liên kết mở bài trên nền tảng:
 * - Bắt buộc giao thức `https:` (chặn `javascript:`, `data:`, `http:`, ...).
 * - Host phải nằm trong `ALLOWED_PLATFORM_HOSTS` hoặc domain con hợp lệ.
 * - Không chứa thông tin đăng nhập (username/password) hay ký tự điều khiển.
 * Trả về `null` nếu không hợp lệ để UI không render `href` nguy hiểm.
 */
export function sanitizePlatformPermalink(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_OR_WHITESPACE_RE.test(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (!isAllowedPlatformHost(parsed.hostname)) return null;

  return parsed.toString();
}

/**
 * Suy ra liên kết bài viết Facebook từ `platform_post_id` lưu trong `publish_records`:
 * - `publishFacebookVideo` lưu video ID dạng số thuần → `https://www.facebook.com/watch/?v={video_id}`.
 * - Các bài ảnh / nhiều ảnh / post dạng `{pageId}_{postId}` → `https://www.facebook.com/{post_id}`.
 */
export function deriveFacebookPermalink(
  externalId: string | null | undefined,
  kind?: PlatformFeedKind,
): string | null {
  if (typeof externalId !== "string") return null;
  const id = externalId.trim();
  if (!FACEBOOK_ID_RE.test(id)) return null;

  if (kind === "video" && DIGITS_ONLY_RE.test(id)) {
    return `https://www.facebook.com/watch/?v=${id}`;
  }
  return `https://www.facebook.com/${id}`;
}

export const TIKTOK_PRIVATE_NOTICE_TEXT =
  "Đăng ở chế độ riêng tư, xem trong ứng dụng TikTok";

/**
 * Bài TikTok đã đăng ở chế độ riêng tư (`SELF_ONLY`) và không có liên kết công khai.
 */
export function isTikTokPrivateWithoutLink(
  item: Pick<PlanItem, "platform" | "status" | "tiktokPrivacyLevel" | "permalink">,
): boolean {
  if (item.platform !== "tiktok") return false;
  if (item.status !== "published") return false;
  if (sanitizePlatformPermalink(item.permalink)) return false;
  return (item.tiktokPrivacyLevel ?? "").trim().toUpperCase() === "SELF_ONLY";
}

export interface PlatformPostLinkEntry {
  platform: ChannelType;
  permalink: string | null;
  isTikTokPrivate: boolean;
}

/**
 * Gom danh sách liên kết mở bài theo từng nền tảng cho khung chi tiết:
 * - Bài đơn nền tảng hoặc từ nền tảng: 1 mục cho chính bài đó.
 * - Bài PostPilot chung `contentItemId` trên nhiều nền tảng: mỗi nền tảng 1 mục riêng
 *   (nền tảng đang chọn hiển thị trước, theo sau là các nền tảng còn lại cùng bài).
 */
export function collectPlatformLinksForDetail(
  selectedItem: PlanItem,
  allItems: readonly PlanItem[] = [],
): PlatformPostLinkEntry[] {
  const candidates: PlanItem[] = [selectedItem];

  if (selectedItem.contentItemId) {
    for (const item of allItems) {
      if (item.id === selectedItem.id) continue;
      if (item.contentItemId !== selectedItem.contentItemId) continue;
      candidates.push(item);
    }
  }

  const byPlatform = new Map<ChannelType, PlatformPostLinkEntry>();

  for (const item of candidates) {
    const safeUrl = sanitizePlatformPermalink(item.permalink);
    const isPrivate = isTikTokPrivateWithoutLink(item);
    if (!safeUrl && !isPrivate) continue;

    const existing = byPlatform.get(item.platform);
    if (!existing) {
      byPlatform.set(item.platform, {
        platform: item.platform,
        permalink: safeUrl,
        isTikTokPrivate: isPrivate,
      });
    } else if (!existing.permalink && safeUrl) {
      byPlatform.set(item.platform, {
        platform: item.platform,
        permalink: safeUrl,
        isTikTokPrivate: false,
      });
    }
  }

  const orderedPlatforms: ChannelType[] = [
    selectedItem.platform,
    ...(["facebook", "instagram", "tiktok"] as const).filter(
      (p) => p !== selectedItem.platform,
    ),
  ];

  const entries: PlatformPostLinkEntry[] = [];
  for (const platform of orderedPlatforms) {
    const entry = byPlatform.get(platform);
    if (entry) entries.push(entry);
  }
  return entries;
}
