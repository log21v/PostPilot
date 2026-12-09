import { describe, expect, it } from "vitest";
import {
  facebookGridLayout,
  orientationOfRatio,
  type ImageOrientation,
} from "./facebookGridLayout";

const ORIENTATIONS: readonly ImageOrientation[] = ["landscape", "portrait", "square"];

describe("orientationOfRatio", () => {
  it("phân loại chặt ngang (> 1), dọc (< 1) và vuông (= 1) theo Facebook Classic Grid", () => {
    expect(orientationOfRatio(16 / 9)).toBe("landscape");
    expect(orientationOfRatio(1000 / 998)).toBe("landscape");
    expect(orientationOfRatio(1)).toBe("square");
    expect(orientationOfRatio(998 / 1000)).toBe("portrait");
    expect(orientationOfRatio(4 / 5)).toBe("portrait");
  });

  it("trả về square với tỷ lệ không hợp lệ", () => {
    expect(orientationOfRatio(0)).toBe("square");
    expect(orientationOfRatio(-1.5)).toBe("square");
    expect(orientationOfRatio(Number.NaN)).toBe("square");
    expect(orientationOfRatio(Number.POSITIVE_INFINITY)).toBe("square");
  });
});

describe("facebookGridLayout", () => {
  it("xử lý 0 ảnh hoặc số âm trả về trạng thái rỗng", () => {
    for (const orientation of ORIENTATIONS) {
      const zero = facebookGridLayout(0, orientation);
      expect(zero.mode).toBe("empty");
      expect(zero.tiles).toEqual([]);
      expect(zero.hidden).toBe(0);
      expect(zero.aspectRatio).toBeNull();
    }
    expect(facebookGridLayout(-3, "landscape").mode).toBe("empty");
  });

  it("1 ảnh: luôn giữ chế độ single (đúng tỷ lệ gốc) cho cả 3 hướng", () => {
    for (const orientation of ORIENTATIONS) {
      const layout = facebookGridLayout(1, orientation);
      expect(layout.mode).toBe("single");
      expect(layout.aspectRatio).toBeNull();
      expect(layout.hidden).toBe(0);
      expect(layout.tiles).toEqual([
        { index: 0, colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      ]);
    }
  });

  it("2 ảnh: ngang xếp trên-dưới (1/1), dọc xếp cạnh nhau (1/1), vuông xếp cạnh nhau (2/1)", () => {
    const land = facebookGridLayout(2, "landscape");
    expect(land.mode).toBe("grid");
    expect(land.aspectRatio).toBe("1 / 1");
    expect(land.hidden).toBe(0);
    expect(land.tiles).toEqual([
      { index: 0, colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { index: 1, colStart: 1, colSpan: 1, rowStart: 2, rowSpan: 1 },
    ]);

    const port = facebookGridLayout(2, "portrait");
    expect(port.mode).toBe("grid");
    expect(port.aspectRatio).toBe("1 / 1");
    expect(port.hidden).toBe(0);
    expect(port.tiles).toEqual([
      { index: 0, colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { index: 1, colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
    ]);

    const sq = facebookGridLayout(2, "square");
    expect(sq.mode).toBe("grid");
    expect(sq.aspectRatio).toBe("2 / 1");
    expect(sq.hidden).toBe(0);
    expect(sq.tiles).toEqual([
      { index: 0, colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { index: 1, colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
    ]);
  });

  it("3 ảnh: ngang 1 lớn trên + 2 nhỏ dưới; dọc/vuông 1 lớn trái + 2 dọc phải", () => {
    const land = facebookGridLayout(3, "landscape");
    expect(land.mode).toBe("grid");
    expect(land.aspectRatio).toBe("1 / 1");
    expect(land.hidden).toBe(0);
    expect(land.tiles).toEqual([
      { index: 0, colStart: 1, colSpan: 2, rowStart: 1, rowSpan: 1 },
      { index: 1, colStart: 1, colSpan: 1, rowStart: 2, rowSpan: 1 },
      { index: 2, colStart: 2, colSpan: 1, rowStart: 2, rowSpan: 1 },
    ]);

    for (const orientation of ["portrait", "square"] as const) {
      const side = facebookGridLayout(3, orientation);
      expect(side.mode).toBe("grid");
      expect(side.aspectRatio).toBe("1 / 1");
      expect(side.hidden).toBe(0);
      expect(side.tiles).toEqual([
        { index: 0, colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 2 },
        { index: 1, colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
        { index: 2, colStart: 2, colSpan: 1, rowStart: 2, rowSpan: 1 },
      ]);
    }
  });

  it("4 ảnh: ngang 1 lớn trên + 3 nhỏ dưới; dọc 1 lớn trái + 3 dọc phải; vuông lưới 2x2", () => {
    const land = facebookGridLayout(4, "landscape");
    expect(land.aspectRatio).toBe("1 / 1");
    expect(land.hidden).toBe(0);
    expect(land.tiles).toEqual([
      { index: 0, colStart: 1, colSpan: 3, rowStart: 1, rowSpan: 1 },
      { index: 1, colStart: 1, colSpan: 1, rowStart: 2, rowSpan: 1 },
      { index: 2, colStart: 2, colSpan: 1, rowStart: 2, rowSpan: 1 },
      { index: 3, colStart: 3, colSpan: 1, rowStart: 2, rowSpan: 1 },
    ]);

    const port = facebookGridLayout(4, "portrait");
    expect(port.aspectRatio).toBe("1 / 1");
    expect(port.hidden).toBe(0);
    expect(port.tiles).toEqual([
      { index: 0, colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 3 },
      { index: 1, colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { index: 2, colStart: 2, colSpan: 1, rowStart: 2, rowSpan: 1 },
      { index: 3, colStart: 2, colSpan: 1, rowStart: 3, rowSpan: 1 },
    ]);

    const sq = facebookGridLayout(4, "square");
    expect(sq.aspectRatio).toBe("1 / 1");
    expect(sq.hidden).toBe(0);
    expect(sq.tiles).toEqual([
      { index: 0, colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { index: 1, colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { index: 2, colStart: 1, colSpan: 1, rowStart: 2, rowSpan: 1 },
      { index: 3, colStart: 2, colSpan: 1, rowStart: 2, rowSpan: 1 },
    ]);
  });

  it("5, 6, 20 ảnh x 3 hướng: ngang 2 trái + 3 phải (fb_5_land); vuông/dọc 2 trên + 3 dưới (fb_5_sq_port)", () => {
    const cases: Array<{ count: number; expectedHidden: number }> = [
      { count: 5, expectedHidden: 0 },
      { count: 6, expectedHidden: 1 },
      { count: 20, expectedHidden: 15 },
    ];

    for (const { count, expectedHidden } of cases) {
      const land = facebookGridLayout(count, "landscape");
      expect(land.mode).toBe("grid");
      expect(land.aspectRatio).toBe("1 / 1");
      expect(land.hidden).toBe(expectedHidden);
      expect(land.tiles).toEqual([
        { index: 0, colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 3 },
        { index: 1, colStart: 1, colSpan: 1, rowStart: 4, rowSpan: 3 },
        { index: 2, colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 2 },
        { index: 3, colStart: 2, colSpan: 1, rowStart: 3, rowSpan: 2 },
        { index: 4, colStart: 2, colSpan: 1, rowStart: 5, rowSpan: 2 },
      ]);

      for (const orientation of ["portrait", "square"] as const) {
        const side = facebookGridLayout(count, orientation);
        expect(side.mode).toBe("grid");
        expect(side.aspectRatio).toBe("6 / 5");
        expect(side.hidden).toBe(expectedHidden);
        expect(side.tiles).toEqual([
          { index: 0, colStart: 1, colSpan: 3, rowStart: 1, rowSpan: 1 },
          { index: 1, colStart: 4, colSpan: 3, rowStart: 1, rowSpan: 1 },
          { index: 2, colStart: 1, colSpan: 2, rowStart: 2, rowSpan: 1 },
          { index: 3, colStart: 3, colSpan: 2, rowStart: 2, rowSpan: 1 },
          { index: 4, colStart: 5, colSpan: 2, rowStart: 2, rowSpan: 1 },
        ]);
      }
    }
  });

  it("hỗ trợ giới hạn maxTiles tùy chỉnh nhỏ hơn 5", () => {
    const layout = facebookGridLayout(8, "square", 4);
    expect(layout.tiles).toHaveLength(4);
    expect(layout.hidden).toBe(4);
  });
});
