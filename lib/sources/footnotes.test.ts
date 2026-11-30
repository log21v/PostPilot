// Test ghép ký hiệu chú thích ↔ nguồn số liệu (T9, TC-FACT-02). Dữ liệu tự viết, không tải trang thật.
import { describe, expect, it } from "vitest";
import { extractFootnotes } from "./footnotes";

const RAW = `Smart+ automates the process. We have seen strong results, with advertisers seeing a 52% improvement in their return on ad spend (2).
With 61% of users having purchased something (1), people act.
In initial testing, merchants saw an average of 30% GMV uplift (3). Research shows 79% are not attributed (4) and conversions are undervalued by 73% (5).

- Study A, 2022

- Ads Manager Internal Data, Aug - Sept 2024

- Shop Ads Internal Data, Aug 2024
- Meta study June 2023
- Analysis 2022`;

describe("extractFootnotes", () => {
  const notes = extractFootnotes(RAW);

  it("ghép đúng ký hiệu với dòng nguồn theo thứ tự", () => {
    expect(notes.map((n) => [n.marker, n.note])).toEqual([
      [2, "Ads Manager Internal Data, Aug - Sept 2024"],
      [1, "Study A, 2022"],
      [3, "Shop Ads Internal Data, Aug 2024"],
      [4, "Meta study June 2023"],
      [5, "Analysis 2022"],
    ]);
  });

  it("đoạn câu là câu chứa số liệu, đã bỏ ký hiệu, không lấn sang câu trước", () => {
    expect(notes[0].excerpt).toBe("We have seen strong results, with advertisers seeing a 52% improvement in their return on ad spend");
    expect(notes[2].excerpt).toBe("In initial testing, merchants saw an average of 30% GMV uplift");
  });

  it("hai ký hiệu trong cùng một câu → đoạn sau bắt đầu sau ký hiệu trước", () => {
    expect(notes[3].excerpt).toBe("Research shows 79% are not attributed");
    expect(notes[4].excerpt).toBe("and conversions are undervalued by 73%");
  });

  it("không có danh sách nguồn ở cuối → không ghép", () => {
    expect(extractFootnotes("ROAS tăng 52% (2). Hết bài.")).toEqual([]);
  });

  it("ký hiệu vượt số dòng nguồn → bỏ qua, không đoán", () => {
    expect(extractFootnotes("Số liệu A (1). Số liệu B (7).\n\n- Nguồn một")).toEqual([
      { marker: 1, excerpt: "Số liệu A", note: "Nguồn một" },
    ]);
  });

  it("số đánh mục đầu dòng không phải ký hiệu chú thích", () => {
    expect(extractFootnotes("(1) Bước một\n(2) Bước hai\n\n- Nguồn")).toEqual([]);
  });
});
