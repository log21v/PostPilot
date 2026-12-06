// Các hàm thuần hỗ trợ bố cục tab Kế hoạch (không dùng "server-only").
import type { PlanSummaryCounts } from "@/lib/platform-feed/merge";
import type { PlanItem, PlanItemSource, PlatformFeedPermissionIssue } from "@/lib/platform-feed/types";
import type { ChannelType } from "@/lib/types/db";

export interface PlanSummaryChip {
  key: string;
  label: string;
  count: number;
  kind: "status" | "platform";
  tone?: "waiting" | "ok" | "action";
  platform?: ChannelType;
}

const PLATFORM_CHIP_LABELS: Record<ChannelType, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

/**
 * Tạo danh sách chip số liệu gọn cho hàng tóm tắt dưới thanh công cụ:
 * Đã lên lịch · Đã đăng · (Lỗi nếu > 0) · Facebook · Instagram · TikTok.
 */
export function buildPlanSummaryChips(summary: PlanSummaryCounts): PlanSummaryChip[] {
  const chips: PlanSummaryChip[] = [
    {
      key: "scheduled",
      label: "Đã lên lịch",
      count: summary.scheduled,
      kind: "status",
      tone: "waiting",
    },
    {
      key: "published",
      label: "Đã đăng",
      count: summary.published,
      kind: "status",
      tone: "ok",
    },
  ];

  if (summary.failed > 0) {
    chips.push({
      key: "failed",
      label: "Lỗi",
      count: summary.failed,
      kind: "status",
      tone: "action",
    });
  }

  for (const platform of ["facebook", "instagram", "tiktok"] as const) {
    chips.push({
      key: platform,
      label: PLATFORM_CHIP_LABELS[platform],
      count: summary.byPlatform[platform],
      kind: "platform",
      platform,
    });
  }

  return chips;
}

/** Nhãn nguồn ngắn gọn cho thẻ bài (không xuống dòng thành chữ rời). */
export function getPlanSourceShortLabel(source: PlanItemSource): string {
  return source === "postpilot" ? "PostPilot" : "Nền tảng";
}

/**
 * Rút gọn tiêu đề/caption hiển thị trên thẻ bài:
 * ưu tiên dòng nội dung đầu tiên có chữ, loại bỏ khoảng trắng thừa, cắt gọn kèm dấu "…".
 */
export function formatPlanCardHeadline(
  item: Pick<PlanItem, "title" | "captionExcerpt">,
  maxChars = 90,
): string {
  const raw = (item.captionExcerpt || item.title || "").replace(/\s+/g, " ").trim();
  if (!raw) return "Bài đăng chưa có tiêu đề";
  if (raw.length <= maxChars) return raw;
  return `${raw.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/** Khóa ổn định để đóng từng banner thiếu quyền đọc bài. */
export function getPlanIssueKey(issue: Pick<PlatformFeedPermissionIssue, "platform" | "reason">): string {
  return `${issue.platform}:${issue.reason}`;
}

/** Lọc danh sách banner thiếu quyền chưa bị người dùng đóng. */
export function filterVisiblePlanIssues(
  issues: readonly PlatformFeedPermissionIssue[],
  dismissedKeys: ReadonlySet<string>,
): PlatformFeedPermissionIssue[] {
  return issues.filter((issue) => !dismissedKeys.has(getPlanIssueKey(issue)));
}
