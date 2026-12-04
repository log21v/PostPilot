// Người giữ: Thùy (C12). D60 (Long 04/12/2026, Q-AG-35, giấy 2.16): nguồn câu tương tác ghi Instagram §2.3,
// thêm cụm nhiều chữ cần cảnh báo (bỏ qua được), không thêm từ ngắn, bỏ nhóm gợi ý đổi tên nền tảng.
import { describe, expect, it } from "vitest";
import { CHANNEL_POLICY_SUMMARIES, TIER1_EUPHEMISM_GROUPS, lookupTier1Euphemism } from "@/lib/policy";
import { checkContent } from "./content";
import { checkEngagementBait } from "./policyChecks";

const WARN_RULES = new Set(["CNT-07", "CNT-08"]);

describe("D60: cụm nhiều chữ mới → chỉ cảnh báo, bỏ qua được", () => {
  const phrases = [
    "đánh bạc",
    "cá độ",
    "xổ số",
    "cầm đồ",
    "nâng mũi",
    "cắt mí",
    "lột xác",
    "đánh bay",
    "rụng tóc từng mảng",
    "mua bán BM",
    "bộ phận cơ thể người",
    "động vật hoang dã quý hiếm",
  ];
  for (const phrase of phrases) {
    it(`"${phrase}"`, () => {
      const flags = checkContent(`Bài viết có nhắc tới ${phrase} trong câu.`).filter((f) => WARN_RULES.has(f.rule_id));
      expect(flags.length, phrase).toBeGreaterThan(0);
      for (const f of flags) expect(f).toMatchObject({ severity: "review", overridable: true });
    });
  }
});

describe("D60: KHÔNG thêm từ ngắn dễ bắt nhầm", () => {
  it.each(["trĩ", "nấm", "súng", "đạn", "chính phủ"])("%s không bị cờ từ nhạy cảm", (word) => {
    const flags = checkContent(`Hôm nay nói về ${word} một chút.`);
    expect(flags.filter((f) => ["CNT-01", "CNT-07", "CNT-08"].includes(f.rule_id))).toEqual([]);
  });
});

describe("D60: bỏ nhóm gợi ý đổi tên nền tảng", () => {
  it("không còn nhóm reach_killers, không gợi ý thay giá/link/tên nền tảng", () => {
    expect(TIER1_EUPHEMISM_GROUPS.map((g) => g.id as string)).not.toContain("reach_killers");
    for (const term of ["giá", "link", "shopee", "tiktok", "youtube", "zalo"]) {
      expect(lookupTier1Euphemism(term), term).toBeNull();
    }
  });
});

describe("D60: câu tương tác ghi nguồn Instagram §2.3", () => {
  it.each(["facebook", "instagram"] as const)("%s", (channel) => {
    const [flag] = checkEngagementBait(channel, "Tag 3 người bạn để cùng nhận quà nhé!");
    expect(flag.rule_id).toBe("POL_ENGAGEMENT_BAIT");
    expect(flag.policy_source).toContain("CHINH_SACH_INSTAGRAM_2026.md — Mục 2, ý 3");
  });
  it("tóm tắt Facebook cho bước 4 vẫn giữ ý không câu tương tác, ghi rõ Instagram §2.3", () => {
    expect(CHANNEL_POLICY_SUMMARIES.facebook.bullets.join(" ")).toContain("Instagram §2.3");
  });
});
