import { describe, expect, it } from "vitest";
import {
  closeLightboxState,
  createClosedLightboxState,
  openLightboxState,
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
});
