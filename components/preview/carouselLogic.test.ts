import { describe, expect, it } from "vitest";
import {
  IG_CAROUSEL_MAX_RATIO,
  IG_CAROUSEL_MIN_RATIO,
  clampCarouselIndex,
  clampInstagramCarouselRatio,
  getCarouselDotWindow,
  resolvePreviewImageUrls,
} from "./carouselLogic";

describe("resolvePreviewImageUrls", () => {
  it("ưu tiên imageUrls khi được truyền và lọc chuỗi rỗng", () => {
    expect(
      resolvePreviewImageUrls([" https://a.jpg ", "", "   ", "https://b.jpg"], "https://old.jpg"),
    ).toEqual(["https://a.jpg", "https://b.jpg"]);
    expect(resolvePreviewImageUrls([], "https://old.jpg")).toEqual([]);
  });

  it("tương thích ngược khi chỉ truyền imageUrl đơn", () => {
    expect(resolvePreviewImageUrls(undefined, "https://a.jpg")).toEqual(["https://a.jpg"]);
    expect(resolvePreviewImageUrls(undefined, "   ")).toEqual([]);
    expect(resolvePreviewImageUrls(undefined, null)).toEqual([]);
    expect(resolvePreviewImageUrls(undefined, undefined)).toEqual([]);
  });
});

describe("clampInstagramCarouselRatio", () => {
  it("kẹp tỷ lệ vào khoảng [3/4, 1.91/1]", () => {
    expect(clampInstagramCarouselRatio(0.5)).toBe(IG_CAROUSEL_MIN_RATIO);
    expect(clampInstagramCarouselRatio(0.75)).toBe(0.75);
    expect(clampInstagramCarouselRatio(0.8)).toBe(0.8);
    expect(clampInstagramCarouselRatio(1)).toBe(1);
    expect(clampInstagramCarouselRatio(1.5)).toBe(1.5);
    expect(clampInstagramCarouselRatio(2.5)).toBe(IG_CAROUSEL_MAX_RATIO);
  });

  it("trả về 1 khi tỷ lệ không hợp lệ", () => {
    expect(clampInstagramCarouselRatio(0)).toBe(1);
    expect(clampInstagramCarouselRatio(-1)).toBe(1);
    expect(clampInstagramCarouselRatio(Number.NaN)).toBe(1);
    expect(clampInstagramCarouselRatio(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe("clampCarouselIndex", () => {
  it("kẹp chỉ số an toàn trong biên [0, total - 1]", () => {
    expect(clampCarouselIndex(-2, 5)).toBe(0);
    expect(clampCarouselIndex(0, 5)).toBe(0);
    expect(clampCarouselIndex(4, 5)).toBe(4);
    expect(clampCarouselIndex(9, 5)).toBe(4);
    expect(clampCarouselIndex(2, 0)).toBe(0);
    expect(clampCarouselIndex(Number.NaN, 5)).toBe(0);
  });
});

describe("getCarouselDotWindow", () => {
  it("không hiện chấm khi có <= 1 ảnh", () => {
    expect(getCarouselDotWindow(0, 0)).toEqual({
      indices: [],
      hasLeftMore: false,
      hasRightMore: false,
      compact: false,
    });
    expect(getCarouselDotWindow(1, 0)).toEqual({
      indices: [],
      hasLeftMore: false,
      hasRightMore: false,
      compact: false,
    });
  });

  it("hiện đủ chấm khi có từ 2 đến 10 ảnh", () => {
    const five = getCarouselDotWindow(5, 2);
    expect(five).toEqual({
      indices: [0, 1, 2, 3, 4],
      hasLeftMore: false,
      hasRightMore: false,
      compact: false,
    });

    const ten = getCarouselDotWindow(10, 9);
    expect(ten.indices).toHaveLength(10);
    expect(ten.compact).toBe(false);
    expect(ten.hasLeftMore).toBe(false);
    expect(ten.hasRightMore).toBe(false);
  });

  it("rút gọn thành cửa sổ chấm trượt khi có nhiều hơn 10 ảnh", () => {
    const atStart = getCarouselDotWindow(15, 0, 7);
    expect(atStart).toEqual({
      indices: [0, 1, 2, 3, 4, 5, 6],
      hasLeftMore: false,
      hasRightMore: true,
      compact: true,
    });

    const atMiddle = getCarouselDotWindow(20, 10, 7);
    expect(atMiddle).toEqual({
      indices: [7, 8, 9, 10, 11, 12, 13],
      hasLeftMore: true,
      hasRightMore: true,
      compact: true,
    });

    const atEnd = getCarouselDotWindow(12, 11, 7);
    expect(atEnd).toEqual({
      indices: [5, 6, 7, 8, 9, 10, 11],
      hasLeftMore: true,
      hasRightMore: false,
      compact: true,
    });
  });
});
