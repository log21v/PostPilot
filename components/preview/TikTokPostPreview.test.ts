import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  formatTikTokAccountLabel,
  isLongTikTokCaption,
  TikTokPostPreview,
} from "./TikTokPostPreview";

describe("TikTokPostPreview", () => {
  it("formatTikTokAccountLabel chuẩn hóa tên hiển thị và handle", () => {
    expect(formatTikTokAccountLabel("Ecomdy Demo")).toEqual({
      displayName: "Ecomdy Demo",
      handle: "@ecomdy_demo",
    });
    expect(formatTikTokAccountLabel("@studio_vn")).toEqual({
      displayName: "studio_vn",
      handle: "@studio_vn",
    });
  });

  it("isLongTikTokCaption nhận diện caption dài theo số dòng hoặc độ dài", () => {
    expect(isLongTikTokCaption("Ngắn gọn")).toBe(false);
    expect(isLongTikTokCaption("Dòng 1\nDòng 2\nDòng 3")).toBe(true);
    expect(isLongTikTokCaption("a".repeat(101))).toBe(true);
  });

  it("bản máy tính dựng đúng bố cục TikTok web tối giản, video có controls, caption chỉ hiện 1 lần và không bịa số liệu", () => {
    const caption = "Ưu đãi cuối tuần cho nhà quảng cáo TikTok #ecomdy\nDòng 2\nDòng 3 chi tiết thêm";
    const html = renderToStaticMarkup(
      createElement(TikTokPostPreview, {
        accountName: "Ecomdy Demo",
        caption,
        videoUrl: "https://example.test/video.mp4",
        privacyLevel: "SELF_ONLY",
        device: "desktop",
      }),
    );

    expect(html).toContain('data-tiktok-preview="desktop"');
    expect(html).toContain("Tìm kiếm");
    expect(html).toContain("Đề xuất");
    expect(html).toContain("Follow");
    expect(html).toContain("Riêng tư");
    expect(html).toContain("<video");
    expect(html).toContain("controls");
    expect(html).toContain(">thêm<");
    // Caption chỉ xuất hiện đúng 1 lần (không lặp giữa video và dưới đáy)
    expect(html.match(/Ưu đãi cuối tuần cho nhà quảng cáo TikTok/g)?.length).toBe(1);
    // Không bịa số liệu tương tác (1.2K, 100K, ...)
    expect(html).not.toMatch(/\b\d+(\.\d+)?[KM]\b/);
  });

  it("bản điện thoại chỉ hiện caption 1 lần, có controls phát/dừng và ẩn nhãn Riêng tư khi công khai", () => {
    const html = renderToStaticMarkup(
      createElement(TikTokPostPreview, {
        accountName: "Ecomdy Demo",
        caption: "Video giới thiệu sản phẩm mới #postpilot",
        videoUrl: "https://example.test/video.mp4",
        privacyLevel: "PUBLIC_TO_EVERYONE",
        device: "mobile",
      }),
    );

    expect(html).toContain('data-tiktok-preview="mobile"');
    expect(html).toContain("<video");
    expect(html).toContain("controls");
    expect(html).not.toContain("Riêng tư");
    expect(html.match(/Video giới thiệu sản phẩm mới/g)?.length).toBe(1);
  });
});
