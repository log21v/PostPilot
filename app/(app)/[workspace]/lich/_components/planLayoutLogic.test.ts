import { describe, expect, it } from "vitest";
import {
  buildPlanSummaryChips,
  filterVisiblePlanIssues,
  formatPlanCardHeadline,
  getPlanIssueKey,
  getPlanSourceShortLabel,
} from "./planLayoutLogic";

describe("planLayoutLogic", () => {
  describe("buildPlanSummaryChips", () => {
    it("tạo đủ 5 chip mặc định khi không có bài lỗi", () => {
      const chips = buildPlanSummaryChips({
        total: 10,
        scheduled: 0,
        published: 10,
        failed: 0,
        byPlatform: { facebook: 5, instagram: 3, tiktok: 2 },
      });

      expect(chips.map((c) => `${c.label} ${c.count}`)).toEqual([
        "Đã lên lịch 0",
        "Đã đăng 10",
        "Facebook 5",
        "Instagram 3",
        "TikTok 2",
      ]);
    });

    it("chèn thêm chip Lỗi khi có bài đăng thất bại", () => {
      const chips = buildPlanSummaryChips({
        total: 4,
        scheduled: 1,
        published: 2,
        failed: 1,
        byPlatform: { facebook: 2, instagram: 1, tiktok: 1 },
      });

      expect(chips.map((c) => `${c.label} ${c.count}`)).toEqual([
        "Đã lên lịch 1",
        "Đã đăng 2",
        "Lỗi 1",
        "Facebook 2",
        "Instagram 1",
        "TikTok 1",
      ]);
      expect(chips.find((c) => c.key === "failed")?.tone).toBe("action");
    });
  });

  describe("getPlanSourceShortLabel", () => {
    it("rút gọn nhãn nguồn thành PostPilot hoặc Nền tảng", () => {
      expect(getPlanSourceShortLabel("postpilot")).toBe("PostPilot");
      expect(getPlanSourceShortLabel("external")).toBe("Nền tảng");
    });
  });

  describe("formatPlanCardHeadline", () => {
    it("ưu tiên captionExcerpt, gộp khoảng trắng và cắt gọn khi quá dài", () => {
      const text = formatPlanCardHeadline(
        {
          title: "Tiêu đề ngắn",
          captionExcerpt: "  Đo lường   hiệu quả chiến dịch tháng 12 cho các kênh mạng xã hội  ",
        },
        30,
      );
      expect(text.length).toBeLessThanOrEqual(30);
      expect(text.endsWith("…")).toBe(true);
      expect(text).toContain("Đo lường hiệu quả");
    });

    it("dùng fallback rõ ràng khi cả tiêu đề và caption đều rỗng", () => {
      expect(formatPlanCardHeadline({ title: "  ", captionExcerpt: "" })).toBe(
        "Bài đăng chưa có tiêu đề",
      );
    });
  });

  describe("filterVisiblePlanIssues", () => {
    it("ẩn đúng các banner thiếu quyền đã đóng", () => {
      const issues = [
        {
          platform: "facebook" as const,
          reason: "missing_scope" as const,
          message: "Thiếu quyền Facebook",
          canReconnectViaOAuth: false,
        },
        {
          platform: "tiktok" as const,
          reason: "token_expired" as const,
          message: "Hết hạn TikTok",
          canReconnectViaOAuth: true,
        },
      ];

      const dismissed = new Set([getPlanIssueKey(issues[0])]);
      const visible = filterVisiblePlanIssues(issues, dismissed);

      expect(visible).toHaveLength(1);
      expect(visible[0]?.platform).toBe("tiktok");
    });
  });
});
