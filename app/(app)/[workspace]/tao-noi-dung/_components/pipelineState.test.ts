// MT-P1 (D45, D46): unit test cho thanh 9 giai đoạn, logic điểm dừng 1 (Kiểm tra nhanh) và tách kết quả bước 4.
import { describe, expect, it } from "vitest";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import {
  PIPELINE_STAGE_DEFS,
  createInitialStages,
  evaluateQuickCheckStop,
  getActivePipelineProgress,
  getVisiblePipelineStages,
  summarizeReviewStages,
  updateStage,
} from "./pipelineState";

describe("MT-P1: thanh 9 giai đoạn", () => {
  it("khởi tạo đủ 9 giai đoạn theo đúng thứ tự tên mới, mọi vạch pending, có giải thích thường ngày không lộ thuật ngữ", () => {
    const stages = createInitialStages();
    expect(stages).toHaveLength(9);
    expect(stages.map((s) => s.id)).toEqual(PIPELINE_STAGE_DEFS.map((d) => d.id));
    expect(stages.map((s) => s.label)).toEqual([
      "Đang đọc bài viết hoặc mô tả của bạn",
      "Tóm tắt ý chính",
      "Kiểm tra kho dữ liệu",
      "Xác định tệp khách hàng",
      "Đang viết nội dung",
      "Tối ưu hóa nội dung theo thương hiệu",
      "Kiểm tra chính sách nền tảng",
      "Kiểm tra từ ngữ và chủ đề nhạy cảm",
      "Đang hoàn thiện bản nháp",
    ]);
    expect(stages.every((s) => s.status === "pending" && s.summary === "")).toBe(true);
    for (const s of stages) {
      expect(s.description.length).toBeGreaterThan(10);
      expect(s.description).not.toMatch(/gemini|model|rag|rule_id|json|prompt/i);
    }
  });

  it("getActivePipelineProgress trả đúng N/9, trạng thái và câu giải thích cho đang chạy, tạm dừng 2 điểm dừng, xong và lỗi", () => {
    const runningStages = updateStage(createInitialStages(), "write_captions", { status: "running" });
    expect(getActivePipelineProgress(runningStages, "passed", "idle")).toMatchObject({
      title: "PostPilot đang xử lý",
      stepNumber: 5,
      total: 9,
      stageLabel: "Đang viết nội dung",
      status: "running",
    });

    // Điểm dừng 1: sau bước 2 (Tóm tắt ý chính)
    let stop1Stages = createInitialStages();
    stop1Stages = updateStage(stop1Stages, "read_source", { status: "done" });
    stop1Stages = updateStage(stop1Stages, "extract_facts", { status: "done" });
    expect(getActivePipelineProgress(stop1Stages, "paused", "idle", "topic_facts")).toMatchObject({
      stepNumber: 2,
      total: 9,
      stageLabel: "Tóm tắt ý chính",
      status: "paused",
    });

    // Điểm dừng 2: sau bước 4 (Xác định tệp khách hàng) — báo đúng bước 4/9 dù bước 3 RAG chạy cùng bước viết
    const stop2Stages = updateStage(stop1Stages, "assess_segments", { status: "done" });
    expect(getActivePipelineProgress(stop2Stages, "paused", "idle", "segments")).toMatchObject({
      stepNumber: 4,
      total: 9,
      stageLabel: "Xác định tệp khách hàng",
      status: "paused",
    });

    const doneStages = createInitialStages().map((s) => ({ ...s, status: "done" as const }));
    expect(getActivePipelineProgress(doneStages, "passed", "ready")).toMatchObject({
      stepNumber: 9,
      total: 9,
      stageLabel: "Đang hoàn thiện bản nháp",
      status: "done",
    });

    const errorStages = updateStage(createInitialStages(), "check_platform", {
      status: "error",
      summary: "Mạng bị gián đoạn",
    });
    expect(getActivePipelineProgress(errorStages, "passed", "idle")).toMatchObject({
      stepNumber: 7,
      total: 9,
      stageLabel: "Kiểm tra chính sách nền tảng",
      stageDescription: "Mạng bị gián đoạn",
      status: "error",
    });
  });

  it("getVisiblePipelineStages hiện dần bước đã xong nối tiếp nhau, đặt bước đang chạy ở cuối và ẩn bước pending", () => {
    expect(getVisiblePipelineStages(createInitialStages()).map((s) => s.id)).toEqual(["read_source"]);

    let stages = createInitialStages();
    stages = updateStage(stages, "read_source", { status: "done" });
    stages = updateStage(stages, "extract_facts", { status: "done" });
    stages = updateStage(stages, "assess_segments", { status: "done" });
    stages = updateStage(stages, "retrieve_rag", { status: "running" });
    stages = updateStage(stages, "write_captions", { status: "running" });

    expect(getVisiblePipelineStages(stages).map((s) => `${s.id}:${s.status}`)).toEqual([
      "read_source:done",
      "extract_facts:done",
      "assess_segments:done",
      "retrieve_rag:running",
      "write_captions:running",
    ]);
  });

  it("updateStage chỉ cập nhật đúng vạch mục tiêu, không làm đổi các vạch khác", () => {
    const next = updateStage(createInitialStages(), "extract_facts", {
      status: "done",
      summary: "Đã rút 5 ý chính.",
    });
    expect(next.find((s) => s.id === "extract_facts")).toMatchObject({
      status: "done",
      summary: "Đã rút 5 ý chính.",
    });
    expect(next.filter((s) => s.status === "pending")).toHaveLength(8);
  });
});

describe("MT-P1 (D46): Điểm dừng 2 (Xác định tệp khách hàng)", () => {
  it("dừng với lý do no_facts khi không trích được ý chính nào (facts.length === 0)", () => {
    const decision = evaluateQuickCheckStop([], [{ segment_id: "S1", status: "applies" }]);
    expect(decision).toEqual({ pause: true, reason: "no_facts", unclearSegmentIds: [] });
  });

  it("dừng với lý do unclear_segments khi có ít nhất 1 tệp khách ở trạng thái unclear", () => {
    const decision = evaluateQuickCheckStop(
      [{ id: "F1" }, { id: "F2" }],
      [
        { segment_id: "S1", status: "applies" },
        { segment_id: "S5", status: "unclear" },
      ],
    );
    expect(decision).toEqual({
      pause: true,
      reason: "unclear_segments",
      unclearSegmentIds: ["S5"],
    });
  });

  it("LUÔN dừng với lý do confirm_segments ngay cả khi không có tệp nào unclear", () => {
    const decision = evaluateQuickCheckStop(
      [{ id: "F1" }],
      [
        { segment_id: "S1", status: "applies" },
        { segment_id: "S2", status: "conditional" },
        { segment_id: "S3", status: "other_product" },
        { segment_id: "S4", status: "not_applicable" },
      ],
    );
    expect(decision).toEqual({ pause: true, reason: "confirm_segments", unclearSegmentIds: [] });
  });
});

describe("MT-P1: tóm tắt kết quả thật từ bước 4 cho các vạch thương hiệu, nền tảng và nhạy cảm", () => {
  it("không có cờ nào → cả 3 dòng đều báo đạt", () => {
    const reviews: DraftReview[] = [{ ref: "facebook:public", blocking: false, needs_review: false, flags: [] }];
    const s = summarizeReviewStages(reviews);
    expect(s.blockingCount).toBe(0);
    expect(s.reviewCount).toBe(0);
    expect(s.brandSummary).toContain("không có cờ");
    expect(s.platformSummary).toContain("Đạt");
    expect(s.sensitiveSummary).toContain("Không phát hiện");
  });

  it("phân tách đúng cờ platform_spec, voice/structure và content/grounding", () => {
    const reviews: DraftReview[] = [
      {
        ref: "instagram:public",
        blocking: true,
        needs_review: true,
        flags: [
          {
            rule_id: "IG_CAPTION_MAX",
            category: "platform_spec",
            detected_by: "code",
            severity: "block",
            overridable: false,
            evidence: "x",
            explanation: "Quá dài",
            suggestion: "Rút gọn",
          },
          {
            rule_id: "VOICE_TONE",
            category: "voice",
            detected_by: "gemini",
            severity: "info",
            overridable: true,
            evidence: "y",
            explanation: "Giọng hơi cứng",
            suggestion: "Mềm hơn",
          },
          {
            rule_id: "BANNED_TERM",
            category: "content",
            detected_by: "code",
            severity: "review",
            overridable: true,
            evidence: "z",
            explanation: "Từ cam kết tuyệt đối",
            suggestion: "Đổi từ",
          },
        ],
      },
    ];
    const s = summarizeReviewStages(reviews);
    expect(s.blockingCount).toBe(1);
    expect(s.brandSummary).toContain("1 lưu ý");
    expect(s.platformSummary).toContain("1 cờ quy cách");
    expect(s.sensitiveSummary).toContain("1 cờ nội dung");
  });
});
