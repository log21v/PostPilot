import { describe, expect, it } from "vitest";
import { formatTimings, type StepTiming } from "./timing";

describe("formatTimings (T20)", () => {
  it("định dạng các bước pipeline bình thường từng lần", () => {
    const list: StepTiming[] = [
      { step: "step1", attempt: 1, ms: 23_500, timeoutMs: 90_000, outcome: "ok" },
      { step: "step2", attempt: 1, ms: 8_100, timeoutMs: 90_000, outcome: "ok" },
    ];
    expect(formatTimings(list)).toBe("Bước 1 lần 1: 23,5 giây (xong) · Bước 2 lần 1: 8,1 giây (xong)");
  });

  it("cộng dồn nhiều lần AI sửa bài thành 1 mục gọn gồm số lần, tổng thời gian và lần gần nhất", () => {
    const list: StepTiming[] = [
      { step: "step1", attempt: 1, ms: 5_000, timeoutMs: 90_000, outcome: "ok" },
      { step: "edit", attempt: 1, ms: 2_000, timeoutMs: 90_000, outcome: "ok" },
      { step: "edit", attempt: 1, ms: 3_100, timeoutMs: 90_000, outcome: "ok" },
      { step: "edit", attempt: 1, ms: 1_500, timeoutMs: 90_000, outcome: "ok" },
      { step: "edit", attempt: 1, ms: 2_400, timeoutMs: 90_000, outcome: "ok" },
      { step: "edit", attempt: 1, ms: 3_000, timeoutMs: 90_000, outcome: "ok" },
      { step: "edit", attempt: 1, ms: 2_200, timeoutMs: 90_000, outcome: "ok" },
    ];
    expect(formatTimings(list)).toBe(
      "Bước 1 lần 1: 5,0 giây (xong) · AI sửa bài (6 lần, tổng 14,2 giây; gần nhất 2,2 giây)",
    );
  });

  it("hiển thị rõ trạng thái nếu lần AI sửa bài gần nhất bị lỗi/hết giờ", () => {
    const list: StepTiming[] = [
      { step: "edit", attempt: 1, ms: 2_000, timeoutMs: 90_000, outcome: "ok" },
      { step: "edit", attempt: 1, ms: 4_500, timeoutMs: 90_000, outcome: "timeout" },
    ];
    expect(formatTimings(list)).toBe("AI sửa bài (2 lần, tổng 6,5 giây; gần nhất 4,5 giây, hết giờ)");
  });
});
