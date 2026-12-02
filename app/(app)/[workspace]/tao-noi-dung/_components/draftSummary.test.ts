// Unit test cho các hàm tóm tắt gọn: dòng tiến độ, "Đạt" / "Cần xem N chỗ", và báo cáo tối đa 3 dòng.
import { describe, expect, it } from "vitest";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import {
  buildDraftReportLines,
  formatPipelineStatusLine,
  summarizeDraftStatus,
} from "./draftSummary";
import { createInitialStages, updateStage } from "./pipelineState";

function makeFlag(overrides: Partial<CheckFlag> = {}): CheckFlag {
  return {
    rule_id: "TEST_RULE",
    category: "content",
    severity: "review",
    overridable: true,
    evidence: "đoạn mẫu",
    explanation: "giải thích",
    suggestion: "gợi ý",
    detected_by: "code",
    ...overrides,
  };
}

describe("formatPipelineStatusLine", () => {
  it("hiện đúng 1 dòng với bước đang chạy, ví dụ bước 4 trên 9", () => {
    const stages = updateStage(createInitialStages(), "assess_segments", {
      status: "running",
      summary: "Đang đánh giá…",
    });
    expect(formatPipelineStatusLine(stages, "idle", "idle")).toBe(
      "Đang viết bài, bước 4 trên 9: xác định tệp khách hàng",
    );
  });

  it("hiện đúng 1 dòng khi tạm dừng ở Điểm dừng 1", () => {
    let stages = createInitialStages();
    stages = updateStage(stages, "read_source", { status: "done" });
    stages = updateStage(stages, "extract_facts", { status: "done" });
    stages = updateStage(stages, "assess_segments", { status: "done" });
    expect(formatPipelineStatusLine(stages, "paused", "idle")).toBe(
      "Đang tạm dừng để bạn kiểm tra nhanh (bước 3 trên 9)",
    );
  });

  it("hiện đúng 1 dòng khi đã xong (Điểm dừng 2)", () => {
    const stages = createInitialStages().map((s) => ({ ...s, status: "done" as const }));
    expect(formatPipelineStatusLine(stages, "passed", "ready")).toBe(
      "Đã viết và kiểm tra xong (9 trên 9 bước)",
    );
  });

  it("hiện đúng 1 dòng khi có bước bị lỗi", () => {
    const stages = updateStage(createInitialStages(), "write_captions", {
      status: "error",
      summary: "Lỗi mạng",
    });
    expect(formatPipelineStatusLine(stages, "passed", "idle")).toBe(
      "Chưa xong ở bước 5 trên 9: đang viết nội dung",
    );
  });
});

describe("summarizeDraftStatus (Đạt / Cần xem N chỗ)", () => {
  it("chưa có kết quả kiểm tra → Đang kiểm tra", () => {
    expect(summarizeDraftStatus(undefined)).toEqual({
      label: "Đang kiểm tra",
      tone: "draft",
      count: 0,
      blocking: false,
    });
  });

  it("không có cờ nào → Đạt", () => {
    const review: DraftReview = {
      ref: "facebook:public",
      blocking: false,
      needs_review: false,
      flags: [],
    };
    expect(summarizeDraftStatus(review)).toEqual({
      label: "Đạt",
      tone: "ok",
      count: 0,
      blocking: false,
    });
  });

  it("chỉ có cờ mức info → vẫn Đạt (ẩn thông tin phụ vào Xem chi tiết)", () => {
    const review: DraftReview = {
      ref: "facebook:public",
      blocking: false,
      needs_review: false,
      flags: [makeFlag({ severity: "info", category: "voice" })],
    };
    expect(summarizeDraftStatus(review)).toEqual({
      label: "Đạt",
      tone: "ok",
      count: 0,
      blocking: false,
    });
  });

  it("có cờ review (không có block) → Cần xem N chỗ với tone waiting", () => {
    const review: DraftReview = {
      ref: "instagram:public",
      blocking: false,
      needs_review: true,
      flags: [
        makeFlag({ severity: "review", rule_id: "R1" }),
        makeFlag({ severity: "review", rule_id: "R2" }),
        makeFlag({ severity: "info", rule_id: "I1" }),
      ],
    };
    expect(summarizeDraftStatus(review)).toEqual({
      label: "Cần xem 2 chỗ",
      tone: "waiting",
      count: 2,
      blocking: false,
    });
  });

  it("có cờ block + review → Cần xem N chỗ với tone action và blocking=true", () => {
    const review: DraftReview = {
      ref: "facebook:public",
      blocking: true,
      needs_review: true,
      flags: [
        makeFlag({ severity: "block", rule_id: "FB_MAX", category: "platform_spec", overridable: false }),
        makeFlag({ severity: "review", rule_id: "BANNED", category: "content" }),
        makeFlag({ severity: "review", rule_id: "CLAIM", category: "grounding" }),
      ],
    };
    expect(summarizeDraftStatus(review)).toEqual({
      label: "Cần xem 3 chỗ",
      tone: "action",
      count: 3,
      blocking: true,
    });
  });
});

describe("buildDraftReportLines (báo cáo tối đa 3 dòng chữ thường ngày)", () => {
  it("bài Facebook đạt chuẩn, dựa trên 5 ý, không dùng thêm tài liệu → 2 dòng đúng mẫu", () => {
    const review: DraftReview = {
      ref: "facebook:public",
      blocking: false,
      needs_review: false,
      flags: [],
    };
    const lines = buildDraftReportLines({
      channel: "facebook",
      factCount: 5,
      knowledgeCount: 0,
      review,
    });
    expect(lines).toEqual([
      "Bài dựa trên 5 ý trong bài gốc",
      "Đã kiểm tra: đúng quy định Facebook, không có từ nhạy cảm",
    ]);
    expect(lines.length).toBeLessThanOrEqual(3);
  });

  it("bài Instagram có lỗi thật và 2 tài liệu tham khảo → tối đa 3 dòng, số liệu thật, không lộ mã luật", () => {
    const review: DraftReview = {
      ref: "instagram:public",
      blocking: true,
      needs_review: true,
      flags: [
        makeFlag({ rule_id: "IG_CAPTION_MAX", category: "platform_spec", severity: "block" }),
        makeFlag({ rule_id: "AI_BANNED_TERM", category: "content", severity: "review" }),
        makeFlag({ rule_id: "VOICE_TONE", category: "voice", severity: "info" }),
      ],
    };
    const lines = buildDraftReportLines({
      channel: "instagram",
      factCount: 3,
      knowledgeCount: 2,
      review,
    });
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe("Bài dựa trên 3 ý trong bài gốc");
    expect(lines[1]).toBe(
      "Đã kiểm tra: cần xem 1 chỗ quy định Instagram, có 1 chỗ nội dung cần xem lại",
    );
    expect(lines[2]).toBe("Có tham khảo 2 tài liệu của thương hiệu");
    // Không lộ mã luật kỹ thuật trên bề mặt 3 dòng
    const joined = lines.join(" ");
    expect(joined).not.toContain("IG_CAPTION_MAX");
    expect(joined).not.toContain("AI_BANNED_TERM");
    expect(joined).not.toContain("VOICE_TONE");
  });

  it("không bịa số khi 0 ý và chưa có kết quả kiểm tra", () => {
    const lines = buildDraftReportLines({
      channel: "facebook",
      factCount: 0,
      knowledgeCount: 0,
      review: undefined,
    });
    expect(lines).toEqual([
      "Bài chưa gắn ý cụ thể từ bài gốc",
      "Đang chờ kết quả kiểm tra",
    ]);
    expect(lines.length).toBeLessThanOrEqual(3);
  });

  it("khi bước kiểm tra dùng model dự phòng (usedFallback = true) → ghi bằng chữ thường ngày, không lộ tên model", () => {
    const review: DraftReview = {
      ref: "facebook:public",
      blocking: false,
      needs_review: false,
      flags: [],
    };
    const lines = buildDraftReportLines({
      channel: "facebook",
      factCount: 4,
      knowledgeCount: 1,
      review,
      reviewUsedFallback: true,
    });
    expect(lines).toEqual([
      "Bài dựa trên 4 ý trong bài gốc",
      "Đã kiểm tra (dùng bộ kiểm tra dự phòng): đúng quy định Facebook, không có từ nhạy cảm",
      "Có tham khảo 1 tài liệu của thương hiệu",
    ]);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(" ")).not.toMatch(/gemini/i);
  });

  it("MT-P1: khi có chủ đề chọn → thêm dòng 'Chủ đề: ...'; chủ đề rỗng → không thêm", () => {
    const review: DraftReview = {
      ref: "facebook:public",
      blocking: false,
      needs_review: false,
      flags: [],
    };
    const withTopic = buildDraftReportLines({
      channel: "facebook",
      factCount: 5,
      knowledgeCount: 0,
      review,
      topic: "  Nhắc quy định an toàn khi LIVE  ",
    });
    expect(withTopic[0]).toBe("Chủ đề: Nhắc quy định an toàn khi LIVE");
    expect(withTopic).toContain("Bài dựa trên 5 ý trong bài gốc");

    const emptyTopic = buildDraftReportLines({
      channel: "facebook",
      factCount: 5,
      knowledgeCount: 0,
      review,
      topic: "   ",
    });
    expect(emptyTopic.some((l) => l.startsWith("Chủ đề:"))).toBe(false);

    const longTopic = "Mô tả rất chi tiết ".repeat(20);
    const truncated = buildDraftReportLines({
      channel: "facebook",
      factCount: 5,
      knowledgeCount: 0,
      review,
      topic: longTopic,
    });
    expect(truncated[0].startsWith("Chủ đề: ")).toBe(true);
    expect(truncated[0].endsWith("…")).toBe(true);
    expect(truncated[0].length).toBeLessThanOrEqual("Chủ đề: ".length + 90);
  });
});
