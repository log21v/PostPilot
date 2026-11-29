export const SYSTEM_STATUSES = [
  "Nháp",
  "Chờ duyệt",
  "Cần sửa",
  "Đã duyệt",
  "Đã lên lịch",
  "Đang đăng",
  "Đã đăng",
  "Lỗi – cần xử lý",
] as const;

export type SystemStatus = (typeof SYSTEM_STATUSES)[number];

export type StatusTone = "draft" | "waiting" | "ok" | "action";

export type StatusIcon = "✎" | "⏳" | "✓" | "!";

export interface StatusView {
  tone: StatusTone;
  icon: StatusIcon;
  label: string;
}

export interface StatusContext {
  actorName?: string;
  scheduledAtLabel?: string;
  channelName?: string;
}

function cleanText(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Quy đổi 8 trạng thái hệ thống (GIC_01 §8) sang 4 nhóm màu + biểu tượng + nhãn tiếng Việt
 * theo bảng quy đổi trong app/globals.css và docs/thiet-ke/tokens.css.
 */
export function statusView(
  status: SystemStatus,
  context: StatusContext = {},
): StatusView {
  const actorName = cleanText(context.actorName);
  const scheduledAtLabel = cleanText(context.scheduledAtLabel);
  const channelName = cleanText(context.channelName);

  switch (status) {
    case "Nháp":
      return {
        tone: "draft",
        icon: "✎",
        label: "Đang soạn",
      };
    case "Chờ duyệt":
      return {
        tone: "waiting",
        icon: "⏳",
        label: actorName ? `Chờ ${actorName} duyệt` : "Chờ duyệt",
      };
    case "Cần sửa":
      return {
        tone: "action",
        icon: "!",
        label: actorName ? `${actorName} nhờ bạn sửa` : "Cần sửa",
      };
    case "Đã duyệt":
      return {
        tone: "ok",
        icon: "✓",
        label: "Đã duyệt — chọn giờ đăng",
      };
    case "Đã lên lịch":
      return {
        tone: "ok",
        icon: "✓",
        label: scheduledAtLabel
          ? `Sẽ đăng lúc ${scheduledAtLabel}`
          : "Đã hẹn giờ đăng",
      };
    case "Đang đăng":
      return {
        tone: "waiting",
        icon: "⏳",
        label: channelName ? `Đang đăng lên ${channelName}…` : "Đang đăng…",
      };
    case "Đã đăng":
      return {
        tone: "ok",
        icon: "✓",
        label: "Đã đăng — xem bài",
      };
    case "Lỗi – cần xử lý":
      return {
        tone: "action",
        icon: "!",
        label: "Chưa đăng được — bấm để xem cách sửa",
      };
  }
}
