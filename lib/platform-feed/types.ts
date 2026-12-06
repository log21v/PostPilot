// Kiểu dữ liệu dùng chung giữa server và giao diện Kế hoạch (không dùng "server-only").
import type { ChannelType } from "@/lib/types/db";

export type PlatformFeedKind = "image" | "carousel" | "video";

export type PlanItemSource = "postpilot" | "external";

export type PlanItemStatus = "published" | "scheduled" | "running" | "failed";

export type PlanPlatformFilter = "all" | ChannelType;

export type PlanContentTypeFilter = "all" | "image" | "video";

/** Mục bài đăng chuẩn hóa đọc từ API thật của nền tảng (Facebook / Instagram / TikTok). */
export interface PlatformFeedItem {
  platform: ChannelType;
  externalId: string;
  /** Thời điểm đăng hoặc giờ hẹn trên nền tảng (UTC ISO). */
  postedAt: string;
  /** Trạng thái trên nền tảng: đã đăng hoặc đã lên lịch (scheduled_posts của Facebook). */
  status: "published" | "scheduled";
  kind: PlatformFeedKind;
  thumbnailUrl: string | null;
  /** Caption rút gọn cho thẻ lịch. */
  caption: string;
  /** Caption đầy đủ hơn cho khung chi tiết (tùy chọn). */
  fullCaption?: string;
  permalink: string | null;
  source: "external";
}

export interface PlatformFeedPermissionIssue {
  platform: ChannelType;
  reason: "missing_scope" | "token_expired" | "timeout" | "error";
  message: string;
  /** True với TikTok (có nút Kết nối lại qua /api/tiktok/connect); Meta hiện hướng dẫn. */
  canReconnectViaOAuth: boolean;
}

export interface PlatformFeedFetchResult {
  items: PlatformFeedItem[];
  issue: PlatformFeedPermissionIssue | null;
}

/** Dữ liệu preview chi tiết cho bài do PostPilot tạo/đăng/lên lịch. */
export interface PlanItemPreviewData {
  accountName: string;
  caption: string;
  imageUrls: string[];
  videoUrl: string | null;
  videoPosterUrl: string | null;
  videoWidth: number | null;
  videoHeight: number | null;
  tiktokPrivacyLevel: string | null;
}

/** Một mục hiển thị thống nhất trên lịch Kế hoạch (gộp từ PostPilot và nền tảng). */
export interface PlanItem {
  id: string;
  source: PlanItemSource;
  platform: ChannelType;
  status: PlanItemStatus;
  /** Thời điểm hiển thị trên lịch (UTC ISO). */
  timestampIso: string;
  /** Khóa ngày Việt Nam `YYYY-MM-DD`. */
  dateKey: string;
  /** Giờ Việt Nam `HH:mm`. */
  timeLabel: string;
  /** Ngày giờ Việt Nam `HH:mm, DD/MM/YYYY`. */
  dateTimeLabel: string;
  /** Giá trị `YYYY-MM-DDTHH:mm` giờ Việt Nam cho input Đổi giờ. */
  vnInputValue: string;
  kind: PlatformFeedKind;
  /** Tiêu đề hoặc dòng đầu caption. */
  title: string;
  /** Caption rút gọn hiển thị trên thẻ. */
  captionExcerpt: string;
  /** Caption đầy đủ hiển thị trong chi tiết. */
  fullCaption: string;
  thumbnailUrl: string | null;
  permalink: string | null;
  /** ID bài trên nền tảng (nếu đã đăng hoặc từ nền tảng). */
  externalId: string | null;
  /** ID phiên đăng bổ sung (ví dụ TikTok `publish_id` để khử trùng với `video/list`). */
  publishId?: string | null;
  /** Thông tin riêng của bài PostPilot (null nếu bài chỉ có từ nền tảng). */
  contentItemId: string | null;
  variantId: string | null;
  actorName: string | null;
  lastError: string | null;
  canModifySchedule: boolean;
  tiktokPrivacyLevel: string | null;
  /** Có bao nhiêu kênh cùng lịch với bài này trong PostPilot (để nhắc khi Đổi giờ / Hủy hẹn). */
  siblingChannelCount: number;
  /** Dữ liệu xem trước chuẩn nền tảng cho bài PostPilot. */
  preview: PlanItemPreviewData | null;
}

export interface PlanFeedResponse {
  workspaceSlug: string;
  workspaceName: string;
  timezone: string;
  startUtcIso: string;
  endUtcIso: string;
  items: PlanItem[];
  issues: PlatformFeedPermissionIssue[];
  connectedPlatforms: ChannelType[];
  fetchedAt: string;
  fromCache: boolean;
}
