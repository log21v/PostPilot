import { describe, expect, it } from "vitest";
import {
  clampLightboxIndex,
  closeLightboxState,
  createClosedLightboxState,
  getLightboxKeyAction,
  nextLightboxIndex,
  openLightboxGalleryState,
  openLightboxState,
  prevLightboxIndex,
  resolveLightboxUrls,
  shouldCloseLightboxOnBackdropClick,
  shouldCloseLightboxOnKey,
} from "./imageLightboxLogic";

describe("imageLightboxLogic", () => {
  it("mở lớp phủ khi có đường dẫn ảnh hợp lệ và bỏ qua khi rỗng", () => {
    expect(createClosedLightboxState()).toEqual({
      open: false,
      src: null,
      alt: "",
      caption: null,
    });

    expect(openLightboxState(null, "Ảnh")).toEqual(createClosedLightboxState());
    expect(openLightboxState("   ", "Ảnh")).toEqual(createClosedLightboxState());

    expect(openLightboxState("https://example.com/a.jpg", "Ảnh bài đăng", "anh-1.jpg")).toEqual({
      open: true,
      src: "https://example.com/a.jpg",
      alt: "Ảnh bài đăng",
      caption: "anh-1.jpg",
    });

    expect(openLightboxState("https://example.com/a.jpg", "  ")).toEqual({
      open: true,
      src: "https://example.com/a.jpg",
      alt: "Ảnh phóng to",
      caption: null,
    });
  });

  it("đóng lớp phủ trả về trạng thái đóng sạch", () => {
    expect(closeLightboxState()).toEqual({
      open: false,
      src: null,
      alt: "",
      caption: null,
    });
  });

  it("chỉ đóng bằng phím Escape và khi bấm đúng vùng nền ngoài ảnh", () => {
    expect(shouldCloseLightboxOnKey("Escape")).toBe(true);
    expect(shouldCloseLightboxOnKey("Enter")).toBe(false);
    expect(shouldCloseLightboxOnKey(" ")).toBe(false);

    expect(shouldCloseLightboxOnBackdropClick(true)).toBe(true);
    expect(shouldCloseLightboxOnBackdropClick(false)).toBe(false);
  });

  it("chuẩn hóa danh sách URL và mở chế độ nhiều ảnh tại đúng chỉ số", () => {
    expect(resolveLightboxUrls([" https://a.jpg ", "", "https://b.jpg"], "https://old.jpg")).toEqual([
      "https://a.jpg",
      "https://b.jpg",
    ]);
    expect(resolveLightboxUrls([], "https://only.jpg")).toEqual(["https://only.jpg"]);
    expect(resolveLightboxUrls(undefined, null)).toEqual([]);

    expect(openLightboxGalleryState([], 0, "Ảnh")).toEqual(createClosedLightboxState());
    expect(
      openLightboxGalleryState(["https://a.jpg", "https://b.jpg", "https://c.jpg"], 1, "Bộ ảnh"),
    ).toEqual({
      open: true,
      src: "https://b.jpg",
      urls: ["https://a.jpg", "https://b.jpg", "https://c.jpg"],
      initialIndex: 1,
      alt: "Bộ ảnh",
      caption: null,
    });
    expect(
      openLightboxGalleryState(["https://a.jpg", "https://b.jpg"], 99, "  "),
    ).toEqual({
      open: true,
      src: "https://b.jpg",
      urls: ["https://a.jpg", "https://b.jpg"],
      initialIndex: 1,
      alt: "Ảnh phóng to",
      caption: null,
    });
  });

  it("điều hướng next/prev có và không vòng, kẹp chỉ số an toàn", () => {
    expect(clampLightboxIndex(-1, 5)).toBe(0);
    expect(clampLightboxIndex(10, 5)).toBe(4);
    expect(clampLightboxIndex(undefined, 5)).toBe(0);
    expect(clampLightboxIndex(2, 0)).toBe(0);

    // Không vòng (mặc định)
    expect(nextLightboxIndex(0, 3)).toBe(1);
    expect(nextLightboxIndex(2, 3)).toBe(2);
    expect(prevLightboxIndex(2, 3)).toBe(1);
    expect(prevLightboxIndex(0, 3)).toBe(0);

    // Có vòng (wrap = true)
    expect(nextLightboxIndex(2, 3, true)).toBe(0);
    expect(prevLightboxIndex(0, 3, true)).toBe(2);

    // 0 hoặc 1 ảnh
    expect(nextLightboxIndex(0, 1, true)).toBe(0);
    expect(prevLightboxIndex(0, 1, true)).toBe(0);
    expect(nextLightboxIndex(0, 0, true)).toBe(0);
  });

  it("ánh xạ phím Escape, ArrowLeft, ArrowRight chính xác", () => {
    expect(getLightboxKeyAction("Escape")).toBe("close");
    expect(getLightboxKeyAction("ArrowLeft")).toBe("prev");
    expect(getLightboxKeyAction("ArrowRight")).toBe("next");
    expect(getLightboxKeyAction("ArrowUp")).toBeNull();
    expect(getLightboxKeyAction("Enter")).toBeNull();
  });
});
