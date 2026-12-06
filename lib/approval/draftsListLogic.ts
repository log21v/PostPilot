import type { StatusIcon, StatusTone } from "@/components/ui/status";
import type { PublishDeleteStatus } from "@/lib/types/db";

export type DraftTabKey = "pending" | "approved" | "published" | "cancelled";

export type DraftDateRange = "7" | "28" | "90" | "all";

export type DraftSortDir = "desc" | "asc";

export type DraftContentKind = "video" | "image" | "text";

export interface DraftChannelPublishStatus {
  channel: string;
  status: "success" | "failed" | "publishing";
  postId: string | null;
  deleteStatus: PublishDeleteStatus | null;
  deleteError: string | null;
}

export interface DraftListItem {
  id: string;
  title: string;
  status: string;
  tab: DraftTabKey;
  contentKind: DraftContentKind;
  mediaCount: number;
  thumbnailUrl: string | null;
  channels: string[];
  authorId: string | null;
  authorName: string;
  submittedAt: string;
  publishedAt: string | null;
  channelStatuses: DraftChannelPublishStatus[];
  scheduledAt: string | null;
  scheduledAtLabel: string | null;
  canceledAt: string | null;
  cancelReason: string | null;
  canEdit: boolean;
  canCancel: boolean;
  canRestore: boolean;
  canDelete: boolean;
}

export const DRAFT_RETENTION_DAYS = 20;
export const DEFAULT_DRAFTS_PAGE_SIZE = 20;

const PENDING_STATUSES = new Set(["pending_review", "changes_requested"]);
const APPROVED_STATUSES = new Set(["approved", "scheduled", "publishing", "error"]);

/**
 * Phân loại bài vào 4 mục con của màn Quản lý nội dung:
 * - Chờ duyệt: pending_review, changes_requested (khi chưa có kênh nào đăng thành công)
 * - Đã duyệt: approved, scheduled, publishing, error (chỉ khi chưa có kênh nào đăng thành công)
 * - Đã đăng: status === 'published' HOẶC đã có ít nhất 1 kênh đăng thành công (hasPublishedChannel)
 * - Đã hủy: cancelled
 * - Nháp chưa gửi (draft) trả về null (không hiện ở Quản lý nội dung).
 */
export function classifyDraftTab(
  status: string,
  hasPublishedChannel: boolean = false,
): DraftTabKey | null {
  if (status === "cancelled") return "cancelled";
  if (status === "published" || hasPublishedChannel) return "published";
  if (PENDING_STATUSES.has(status)) return "pending";
  if (APPROVED_STATUSES.has(status)) return "approved";
  return null;
}

export function countDraftsByTab(items: readonly DraftListItem[]): Record<DraftTabKey, number> {
  const counts: Record<DraftTabKey, number> = {
    pending: 0,
    approved: 0,
    published: 0,
    cancelled: 0,
  };
  for (const item of items) {
    counts[item.tab] += 1;
  }
  return counts;
}

/** Tính số ngày còn lại trước khi bài đã hủy bị tự động xóa vĩnh viễn (mặc định 20 ngày). */
export function computeDaysUntilAutoDelete(
  canceledAtIso: string | null | undefined,
  now: Date = new Date(),
  retentionDays: number = DRAFT_RETENTION_DAYS,
): number | null {
  if (!canceledAtIso) return null;
  const canceledMs = Date.parse(canceledAtIso);
  if (Number.isNaN(canceledMs)) return null;
  const expireMs = canceledMs + retentionDays * 24 * 60 * 60 * 1000;
  const remainingMs = expireMs - now.getTime();
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
}

export interface DraftFilterOptions {
  tab: DraftTabKey;
  query?: string;
  channel?: string;
  statusFilter?: string;
  dateRange?: DraftDateRange;
  sortDir?: DraftSortDir;
  now?: Date;
}

function getEffectiveDateIso(item: DraftListItem): string {
  if (item.tab === "cancelled" && item.canceledAt) {
    return item.canceledAt;
  }
  if (item.tab === "published" && item.publishedAt) {
    return item.publishedAt;
  }
  return item.submittedAt;
}

function matchesStatusFilter(item: DraftListItem, statusFilter: string): boolean {
  if (statusFilter === "all") return true;
  if (item.tab === "published") {
    if (statusFilter === "published_all") {
      return (
        item.channelStatuses.length > 0 &&
        item.channelStatuses.every((ch) => ch.status === "success")
      );
    }
    if (statusFilter === "published_partial") {
      return item.channelStatuses.some((ch) => ch.status === "failed");
    }
    if (statusFilter === "manual_delete_pending") {
      return item.channelStatuses.some((ch) => ch.deleteStatus === "manual_required");
    }
  }
  return item.status === statusFilter;
}

export function filterAndSortDrafts(
  items: readonly DraftListItem[],
  options: DraftFilterOptions,
): DraftListItem[] {
  const {
    tab,
    query = "",
    channel = "all",
    statusFilter = "all",
    dateRange = "all",
    sortDir = "desc",
    now = new Date(),
  } = options;

  const normalizedQuery = query.trim().toLocaleLowerCase("vi");
  const cutoffMs =
    dateRange === "all"
      ? null
      : now.getTime() - Number(dateRange) * 24 * 60 * 60 * 1000;

  const filtered = items.filter((item) => {
    if (item.tab !== tab) return false;
    if (normalizedQuery && !item.title.toLocaleLowerCase("vi").includes(normalizedQuery)) {
      return false;
    }
    if (channel !== "all" && !item.channels.includes(channel)) {
      return false;
    }
    if (!matchesStatusFilter(item, statusFilter)) {
      return false;
    }
    if (cutoffMs !== null) {
      const ts = Date.parse(getEffectiveDateIso(item));
      if (!Number.isNaN(ts) && ts < cutoffMs) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    const ta = Date.parse(getEffectiveDateIso(a)) || 0;
    const tb = Date.parse(getEffectiveDateIso(b)) || 0;
    return sortDir === "asc" ? ta - tb : tb - ta;
  });
}

export interface PaginatedDraftsResult {
  items: DraftListItem[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export function paginateDrafts(
  items: readonly DraftListItem[],
  page: number,
  pageSize: number = DEFAULT_DRAFTS_PAGE_SIZE,
): PaginatedDraftsResult {
  const safeSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    totalItems,
    totalPages,
  };
}

/** MỘT nhãn trạng thái duy nhất cho bảng Quản lý nội dung (gọn, không lặp nhiều huy hiệu). */
export function singleDraftStatusBadge(item: {
  status: string;
  scheduledAtLabel?: string | null;
}): { tone: StatusTone; icon: StatusIcon; label: string } {
  switch (item.status) {
    case "pending_review":
      return { tone: "waiting", icon: "⏳", label: "Chờ duyệt" };
    case "changes_requested":
      return { tone: "action", icon: "!", label: "Cần sửa" };
    case "approved":
      return { tone: "ok", icon: "✓", label: "Đã duyệt" };
    case "scheduled":
      return {
        tone: "ok",
        icon: "✓",
        label: item.scheduledAtLabel ? `Đã hẹn ${item.scheduledAtLabel}` : "Đã hẹn giờ",
      };
    case "publishing":
      return { tone: "waiting", icon: "⏳", label: "Đang đăng" };
    case "error":
      return { tone: "action", icon: "!", label: "Lỗi đăng" };
    case "cancelled":
      return { tone: "draft", icon: "✎", label: "Đã hủy" };
    case "published":
      return { tone: "ok", icon: "✓", label: "Đã đăng" };
    default:
      return { tone: "draft", icon: "✎", label: "Nháp" };
  }
}

export function contentKindLabel(kind: DraftContentKind, mediaCount: number): string {
  if (kind === "video") return "Video";
  if (kind === "image") return mediaCount > 1 ? `${mediaCount} ảnh` : "Ảnh";
  return "Bài viết";
}
