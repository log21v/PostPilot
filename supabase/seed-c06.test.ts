import { describe, expect, it } from "vitest";
import { WORKSPACE_SEEDS, engagementScore } from "./seed-c06-data.mjs";

describe("C06 demo seed", () => {
  it("có đủ S1–S5 trong đúng thương hiệu và không dùng tên/link Page studio thật", () => {
    expect(WORKSPACE_SEEDS[0].segments.map(s => s[0])).toEqual(["S1", "S2", "S3", "S4", "S5"]);
    expect(WORKSPACE_SEEDS[1].segments).toEqual([]);
    expect(WORKSPACE_SEEDS[1].documents.every(doc => !("source_url_or_path" in doc))).toBe(true);
  });
  it("giữ nguyên chỉ số chưa biết và tính điểm theo số đã biết", () => {
    const samples = WORKSPACE_SEEDS.flatMap(workspace => workspace.documents.filter(doc => doc.type === "sample_post"));
    expect(samples.map(engagementScore)).toEqual([1, 42, 6, 32]);
    expect(samples.every(doc => !("reach" in doc) && !("saves" in doc))).toBe(true);
  });
});
