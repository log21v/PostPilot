import type { StatusIcon, StatusTone } from "@/components/ui/status";
import { formatVnDate, formatVnTime, getVnDateParts } from "@/lib/scheduler/time";
import type { PublishDeleteStatus, ScheduleJobStatus } from "@/lib/types/db";

export type DraftTabKey = "pending" | "approved" | "published" | "cancelled";

export type DraftDateRange = "7" | "28" | "90" | "all";

export type DraftSortDir = "desc" | "asc";

export type DraftContentKind = "video" | "image" | "text";

export type DraftScheduleStatusKind = "scheduled" | "unscheduled" | "due" | "failed";

export interface DraftScheduleJobInput {
  scheduledAt: string;
  status: ScheduleJobStatus | string;
  channel?: string | null;
}

export interface DraftScheduleStatus {
  kind: DraftScheduleStatusKind;
  tone: "waiting" | "draft" | "action";
  label: string;
}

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
  scheduleStatus?: DraftScheduleStatus | null;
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

const SCHEDULE_CHANNEL_ORDER = ["facebook", "instagram", "tiktok", "email", "message"] as const;
const SCHEDULE_CHANNEL_LABELS: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  email: "Email",
  message: "Tin nhắn",
};

function scheduleChannelRank(channel: string | null | undefined): number {
  if (!channel) return 99;
  const idx = SCHEDULE_CHANNEL_ORDER.indexOf(channel as (typeof SCHEDULE_CHANNEL_ORDER)[number]);
  return idx === -1 ? 98 : idx;
}

/** Định dạng giờ hẹn theo giờ Việt Nam: `HH:mm DD/MM/YYYY`. */
export function formatVnScheduleDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (!Number.isFinite(date.getTime())) return "";
  const parts = getVnDateParts(date);
  return `${formatVnTime(date)} ${formatVnDate(parts.year, parts.month, parts.day)}`;
}

/**
 * Phân loại trạng thái lịch đăng cho bài ở mục "Đã duyệt" (và khung chi tiết):
 * - Có lịch sắp tới (`scheduled`): màu vàng nhạt, "Đã hẹn giờ đăng lúc HH:mm DD/MM/YYYY" (hoặc gộp theo kênh nếu khác giờ)
 * - Đã đến hạn mà chưa chạy hoặc đang chạy (`due`): màu vàng, "Đang chờ đăng"
 * - Job lỗi (`failed`): màu đỏ nhạt, "Hẹn giờ lỗi — cần kiểm tra"
 * - Chưa có lịch (`unscheduled`): màu xám nhạt, "Chưa có lịch đăng"
 */
export function buildDraftScheduleStatus(
  jobs: readonly DraftScheduleJobInput[],
  now: Date = new Date(),
): DraftScheduleStatus {
  const nonCancelled = jobs.filter((job) => job.status !== "cancelled");
  if (nonCancelled.length === 0) {
    return { kind: "unscheduled", tone: "draft", label: "Chưa có lịch đăng" };
  }

  const activeJobs = nonCancelled.filter(
    (job) => job.status === "pending" || job.status === "running",
  );

  if (activeJobs.length > 0) {
    const nowMs = now.getTime();
    const hasRunning = activeJobs.some((job) => job.status === "running");
    const hasDuePending = activeJobs.some((job) => {
      const ms = Date.parse(job.scheduledAt);
      return Number.isFinite(ms) && ms <= nowMs;
    });

    if (hasRunning || hasDuePending) {
      return { kind: "due", tone: "waiting", label: "Đang chờ đăng" };
    }

    // Sắp xếp theo thời gian tăng dần để giữ giờ sớm nhất cho mỗi kênh nếu trùng kênh
    const sortedByTime = [...activeJobs].sort((a, b) => {
      const ta = Date.parse(a.scheduledAt) || 0;
      const tb = Date.parse(b.scheduledAt) || 0;
      if (ta !== tb) return ta - tb;
      return scheduleChannelRank(a.channel) - scheduleChannelRank(b.channel);
    });

    type ParsedEntry = {
      channel: string | null;
      scheduledMs: number;
      timeStr: string;
      dateStr: string;
      fullStr: string;
    };
    const seenChannels = new Set<string>();
    const entries: ParsedEntry[] = [];
    for (const job of sortedByTime) {
      const ms = Date.parse(job.scheduledAt);
      if (!Number.isFinite(ms)) continue;
      const ch = job.channel ? String(job.channel) : null;
      if (ch) {
        if (seenChannels.has(ch)) continue;
        seenChannels.add(ch);
      }
      const date = new Date(ms);
      const parts = getVnDateParts(date);
      const timeStr = formatVnTime(date);
      const dateStr = formatVnDate(parts.year, parts.month, parts.day);
      entries.push({
        channel: ch,
        scheduledMs: ms,
        timeStr,
        dateStr,
        fullStr: `${timeStr} ${dateStr}`,
      });
    }

    if (entries.length === 0) {
      return { kind: "unscheduled", tone: "draft", label: "Chưa có lịch đăng" };
    }

    const uniqueFull = new Set(entries.map((e) => e.fullStr));
    if (uniqueFull.size === 1) {
      return {
        kind: "scheduled",
        tone: "waiting",
        label: `Đã hẹn giờ đăng lúc ${entries[0].fullStr}`,
      };
    }

    // Nhiều kênh có giờ hẹn khác nhau -> sắp theo thứ tự kênh rồi giờ
    const orderedEntries = [...entries].sort((a, b) => {
      const rankDiff = scheduleChannelRank(a.channel) - scheduleChannelRank(b.channel);
      return rankDiff !== 0 ? rankDiff : a.scheduledMs - b.scheduledMs;
    });
    const uniqueDates = new Set(orderedEntries.map((e) => e.dateStr));
    if (uniqueDates.size === 1) {
      const channelTimes = orderedEntries.map((e) => {
        const chName = e.channel ? (SCHEDULE_CHANNEL_LABELS[e.channel] ?? e.channel) : null;
        return chName ? `${chName} ${e.timeStr}` : e.timeStr;
      });
      return {
        kind: "scheduled",
        tone: "waiting",
        label: `Đã hẹn giờ đăng: ${channelTimes.join(" · ")} (${orderedEntries[0].dateStr})`,
      };
    }

    const channelDateTimes = orderedEntries.map((e) => {
      const chName = e.channel ? (SCHEDULE_CHANNEL_LABELS[e.channel] ?? e.channel) : null;
      return chName ? `${chName} ${e.fullStr}` : e.fullStr;
    });
    return {
      kind: "scheduled",
      tone: "waiting",
      label: `Đã hẹn giờ đăng: ${channelDateTimes.join(" · ")}`,
    };
  }

  const hasFailed = nonCancelled.some(
    (job) => job.status === "failed" || job.status === "needs_review",
  );
  if (hasFailed) {
    return { kind: "failed", tone: "action", label: "Hẹn giờ lỗi — cần kiểm tra" };
  }

  return { kind: "unscheduled", tone: "draft", label: "Chưa có lịch đăng" };
}
