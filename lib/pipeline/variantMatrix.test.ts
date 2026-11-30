// D25, TC-GEN-01, TC-SEG-06 (E3). Thuần code, không gọi Gemini.
import { describe, expect, it } from "vitest";
import type { SegmentStatus } from "./assessSegments";
import { buildVariantMatrix, slotRef } from "./variantMatrix";

const A3: { segment_id: string; status: SegmentStatus }[] = [
  { segment_id: "S1", status: "applies" },
  { segment_id: "S2", status: "other_product" },
  { segment_id: "S3", status: "applies" },
  { segment_id: "S4", status: "conditional" },
  { segment_id: "S5", status: "unclear" },
];

describe("buildVariantMatrix (D25)", () => {
  it("Smart+: 1 Facebook, 1 Instagram, 4 email (S1–S4), 4 tin nhắn; S5 không có bản", () => {
    const m = buildVariantMatrix(A3, ["facebook", "instagram"]);
    expect(m.slots.map(slotRef)).toEqual([
      "facebook:public",
      "instagram:public",
      "email:S1",
      "email:S2",
      "email:S3",
      "email:S4",
      "message:S1",
      "message:S2",
      "message:S3",
      "message:S4",
    ]);
    expect(m.skipped_segments).toEqual([{ segment_id: "S5", status: "unclear" }]);
    expect(m.needs_expert_input).toBe(false);
  });

  it("tệp Không áp dụng cũng không có bản", () => {
    const m = buildVariantMatrix([{ segment_id: "S1", status: "not_applicable" }], ["facebook"]);
    expect(m.slots.map(slotRef)).toEqual(["facebook:public"]);
  });

  it("TC-SEG-06 / E3: mọi tệp Chưa rõ → chỉ bài công khai, nhắc cần góp ý chuyên môn", () => {
    const m = buildVariantMatrix(
      A3.map((s) => ({ ...s, status: "unclear" as const })),
      ["facebook", "instagram"],
    );
    expect(m.slots.map(slotRef)).toEqual(["facebook:public", "instagram:public"]);
    expect(m.needs_expert_input).toBe(true);
  });

  it("chỉ chọn Facebook → không có Instagram; kênh trùng chỉ tính một lần", () => {
    const m = buildVariantMatrix([], ["facebook", "facebook"]);
    expect(m.slots.map(slotRef)).toEqual(["facebook:public"]);
  });
});
