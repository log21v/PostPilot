import { describe, expect, it } from "vitest";
import type { CheckFlag } from "@/lib/checks/types";
import {
  buildHighlightSegments,
  excerptCandidates,
  findExcerptRanges,
  flagTitle,
  locateFlags,
  sortFlagsBySeverity,
} from "./flagHighlightLogic";

function makeFlag(overrides: Partial<CheckFlag>): CheckFlag {
  return {
    rule_id: "AI_OVERGENERALIZATION",
    category: "grounding",
    severity: "block",
    evidence: "tăng 52% ROAS",
    explanation: "Số liệu thiếu điều kiện đi kèm.",
    suggestion: "Ghi rõ điều kiện.",
    overridable: false,
    detected_by: "gemini",
    ...overrides,
  };
}

describe("flagHighlightLogic", () => {
  it("sortFlagsBySeverity sắp xếp block → review → info và giữ nguyên thứ tự cùng mức", () => {
    const a = makeFlag({ rule_id: "INFO_1", severity: "info" });
    const b = makeFlag({ rule_id: "REV_1", severity: "review" });
    const c = makeFlag({ rule_id: "BLK_1", severity: "block" });
    const d = makeFlag({ rule_id: "REV_2", severity: "review" });
    expect(sortFlagsBySeverity([a, b, c, d]).map((f) => f.rule_id)).toEqual([
      "BLK_1",
      "REV_1",
      "REV_2",
      "INFO_1",
    ]);
  });

  it("flagTitle đổi mã luật sang lời thường và fallback về câu đầu của explanation", () => {
    expect(flagTitle(makeFlag({ rule_id: "AI_OVERGENERALIZATION" }))).toBe("Số liệu bị khái quát hóa");
    expect(flagTitle(makeFlag({ rule_id: "AI_NEEDS_VERIFICATION" }))).toBe("Cần kiểm chứng");
    expect(flagTitle(makeFlag({ rule_id: "IG_CAPTION_LENGTH" }))).toBe("Chưa đúng quy cách Instagram");
    expect(
      flagTitle(makeFlag({ rule_id: "CUSTOM_UNKNOWN", explanation: "Cần xem lại cấu trúc câu. Chi tiết thêm." })),
    ).toBe("Cần xem lại cấu trúc câu");

    // Thẻ gộp nhiều vấn đề cùng câu nối tiêu đề bằng " · "
    expect(
      flagTitle(
        makeFlag({
          rule_id: "AI_UNSUPPORTED_CLAIM",
          merged_sources: [
            { rule_id: "AI_UNSUPPORTED_CLAIM", evidence: "x", explanation: "Không có trong nguồn." },
            { rule_id: "CNT-01", evidence: '"tự tử"', explanation: "Từ nhạy cảm." },
            { rule_id: "CNT-08", evidence: '"cờ bạc"', explanation: "Nhóm hàng hạn chế." },
          ],
        }),
      ),
    ).toBe("Thông tin không có trong nguồn · Từ ngữ nhạy cảm · Nhóm hàng bị hạn chế");
  });

  it("findExcerptRanges chuẩn hóa khoảng trắng, giữ dấu tiếng Việt và không phân biệt hoa thường", () => {
    const text = "Smart+ giúp\n  Tăng 52% ROAS cho chiến dịch.";
    const ranges = findExcerptRanges(text, "giúp tăng 52% roas");
    expect(ranges).toHaveLength(1);
    expect(text.slice(ranges[0].start, ranges[0].end)).toBe("giúp\n  Tăng 52% ROAS");

    // Có dấu: "từ từ" không khớp "tự tử"
    expect(findExcerptRanges("Cứ từ từ triển khai từng bước.", "tự tử")).toEqual([]);
  });

  it("findExcerptRanges tìm nhiều lần xuất hiện và trả rỗng khi không tìm thấy", () => {
    const text = "Cam kết tăng doanh thu, cam kết giữ giá.";
    const ranges = findExcerptRanges(text, "cam kết", true);
    expect(ranges).toHaveLength(2);
    expect(ranges.map((r) => text.slice(r.start, r.end))).toEqual(["Cam kết", "cam kết"]);

    expect(findExcerptRanges(text, "không tồn tại")).toEqual([]);
  });

  it("wholeWord tránh khớp giữa chữ và excerptCandidates tách danh sách ngoặc kép", () => {
    const flag = makeFlag({ rule_id: "CNT-07", evidence: '"giá rẻ", "100%"' });
    expect(excerptCandidates(flag)).toEqual({ texts: ["giá rẻ", "100%"], wholeWord: true });

    const text = "Sản phẩm giá rẻo nhưng không có giá rẻ.";
    const ranges = findExcerptRanges(text, "giá rẻ", true);
    expect(ranges).toHaveLength(1);
    expect(text.slice(ranges[0].start, ranges[0].end)).toBe("giá rẻ");
    expect(ranges[0].start).toBeGreaterThan(20);
  });

  it("buildHighlightSegments xử lý 2 highlight chồng lấn và lấy mức nặng nhất cho đoạn giao", () => {
    const text = "abcdef";
    const segments = buildHighlightSegments(text, [
      { number: 1, severity: "review", start: 0, end: 4 }, // abcd
      { number: 2, severity: "block", start: 2, end: 6 }, // cdef
    ]);

    expect(segments).toEqual([
      { text: "ab", numbers: [1], severity: "review", startsNumbers: [1] },
      { text: "cd", numbers: [1, 2], severity: "block", startsNumbers: [2] },
      { text: "ef", numbers: [2], severity: "block", startsNumbers: [] },
    ]);
  });

  it("locateFlags gắn số thứ tự và đánh dấu không tìm thấy khi evidence không nằm trong bài", () => {
    const flags = sortFlagsBySeverity([
      makeFlag({ rule_id: "BRAND_SOURCE_DATE", severity: "info", evidence: "Không có ngày công bố" }),
      makeFlag({ rule_id: "AI_OVERGENERALIZATION", severity: "block", evidence: "tăng 52% ROAS" }),
    ]);
    const located = locateFlags("Smart+ giúp tăng 52% ROAS.", flags);
    expect(located.items[0].number).toBe(1);
    expect(located.items[0].ranges).toHaveLength(1);
    expect(located.items[1].number).toBe(2);
    expect(located.items[1].ranges).toEqual([]);
  });
});
