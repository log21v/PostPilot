import { describe, expect, it } from "vitest";
import { SYSTEM_STATUSES, statusView, type StatusView, type SystemStatus } from "./status";

describe("statusView", () => {
  it("bao phủ đúng 8 trạng thái hệ thống", () => {
    expect(SYSTEM_STATUSES).toHaveLength(8);
  });

  it("quy đổi đúng tone, icon và nhãn mặc định cho đủ 8 trạng thái", () => {
    const expected: Record<SystemStatus, StatusView> = {
      Nháp: {
        tone: "draft",
        icon: "✎",
        label: "Đang soạn",
      },
      "Chờ duyệt": {
        tone: "waiting",
        icon: "⏳",
        label: "Chờ duyệt",
      },
      "Cần sửa": {
        tone: "action",
        icon: "!",
        label: "Cần sửa",
      },
      "Đã duyệt": {
        tone: "ok",
        icon: "✓",
        label: "Đã duyệt — chọn giờ đăng",
      },
      "Đã lên lịch": {
        tone: "ok",
        icon: "✓",
        label: "Đã hẹn giờ đăng",
      },
      "Đang đăng": {
        tone: "waiting",
        icon: "⏳",
        label: "Đang đăng…",
      },
      "Đã đăng": {
        tone: "ok",
        icon: "✓",
        label: "Đã đăng — xem bài",
      },
      "Lỗi – cần xử lý": {
        tone: "action",
        icon: "!",
        label: "Chưa đăng được — bấm để xem cách sửa",
      },
    };

    for (const status of SYSTEM_STATUSES) {
      expect(statusView(status)).toEqual(expected[status]);
    }
  });

  it("chèn đúng ngữ cảnh tên người, giờ hẹn và tên kênh khi được truyền vào", () => {
    expect(statusView("Chờ duyệt", { actorName: "Tuấn" })).toEqual({
      tone: "waiting",
      icon: "⏳",
      label: "Chờ Tuấn duyệt",
    });

    expect(statusView("Cần sửa", { actorName: "Tuấn" })).toEqual({
      tone: "action",
      icon: "!",
      label: "Tuấn nhờ bạn sửa",
    });

    expect(
      statusView("Đã lên lịch", { scheduledAtLabel: "9 giờ sáng thứ Tư" }),
    ).toEqual({
      tone: "ok",
      icon: "✓",
      label: "Sẽ đăng lúc 9 giờ sáng thứ Tư",
    });

    expect(statusView("Đang đăng", { channelName: "Facebook" })).toEqual({
      tone: "waiting",
      icon: "⏳",
      label: "Đang đăng lên Facebook…",
    });
  });

  it("bỏ qua ngữ cảnh chỉ có khoảng trắng và dùng nhãn mặc định", () => {
    expect(statusView("Chờ duyệt", { actorName: "   " }).label).toBe("Chờ duyệt");
    expect(statusView("Cần sửa", { actorName: " " }).label).toBe("Cần sửa");
    expect(statusView("Đã lên lịch", { scheduledAtLabel: "  " }).label).toBe(
      "Đã hẹn giờ đăng",
    );
    expect(statusView("Đang đăng", { channelName: "" }).label).toBe("Đang đăng…");
  });
});
