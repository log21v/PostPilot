import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  formatTikTokAccountLabel,
  isLongTikTokCaption,
  resolveTikTokVideoOrientation,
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

  it("resolveTikTokVideoOrientation phân biệt video ngang 16:9 và dọc 9:16", () => {
    expect(resolveTikTokVideoOrientation(1920, 1080)).toBe("landscape");
    expect(resolveTikTokVideoOrientation(1280, 720)).toBe("landscape");
    expect(resolveTikTokVideoOrientation(1080, 1920)).toBe("portrait");
    expect(resolveTikTokVideoOrientation(1080, 1080)).toBe("portrait");
    expect(resolveTikTokVideoOrientation(null, null)).toBe("portrait");
  });

  it("bản máy tính video ngang (16:9) dùng khung ngang aspect-video rộng, gọn <=560px, caption trong video chỉ 1 lần và Riêng tư ở ngoài", () => {
    const caption = "Ưu đãi cuối tuần cho nhà quảng cáo TikTok #ecomdy\nDòng 2\nDòng 3 chi tiết thêm";
    const html = renderToStaticMarkup(
      createElement(TikTokPostPreview, {
        accountName: "Ecomdy Demo",
        caption,
        videoUrl: "https://example.test/video-16x9.mp4",
        videoWidth: 1920,
        videoHeight: 1080,
        privacyLevel: "SELF_ONLY",
        device: "desktop",
      }),
    );

    expect(html).toContain('data-tiktok-preview="desktop"');
    expect(html).toContain('data-video-orientation="landscape"');
    expect(html).toContain('data-tiktok-video-frame="landscape"');
    expect(html).toContain("aspect-video");
    expect(html).toContain("max-h-[560px]");
    expect(html).toContain("bg-gradient-to-t");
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

  it("bản máy tính video dọc (9:16) dựng khung dọc căn giữa aspect-[9/16]", () => {
    const html = renderToStaticMarkup(
      createElement(TikTokPostPreview, {
        accountName: "Ecomdy Demo",
        caption: "Video dọc giới thiệu studio",
        videoUrl: "https://example.test/video-9x16.mp4",
        videoWidth: 1080,
        videoHeight: 1920,
        privacyLevel: "SELF_ONLY",
        device: "desktop",
      }),
    );

    expect(html).toContain('data-tiktok-preview="desktop"');
    expect(html).toContain('data-video-orientation="portrait"');
    expect(html).toContain('data-tiktok-video-frame="portrait"');
    expect(html).toContain("aspect-[9/16]");
    expect(html.match(/Video dọc giới thiệu studio/g)?.length).toBe(1);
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

  it("bài ảnh TikTok dựng carousel ảnh dọc với ảnh đầu, chấm trang, bộ đếm, caption và không có thẻ video", () => {
    const html = renderToStaticMarkup(
      createElement(TikTokPostPreview, {
        accountName: "Ecomdy Demo",
        caption: "Bộ ảnh sản phẩm mới lên kệ #postpilot",
        imageUrls: [
          "https://example.test/photo-1.jpg",
          "https://example.test/photo-2.jpg",
          "https://example.test/photo-3.jpg",
        ],
        privacyLevel: "SELF_ONLY",
        device: "mobile",
      }),
    );

    expect(html).toContain('data-tiktok-preview="mobile"');
    expect(html).toContain('data-video-orientation="portrait"');
    expect(html).toContain('data-tiktok-photo-carousel="true"');
    expect(html).toContain('data-tiktok-blurred-backdrop="true"');
    expect(html).toContain('data-tiktok-safe-zone-toggle="true"');
    expect(html).toContain('data-tiktok-photo-dots="true"');
    expect(html).toContain("https://example.test/photo-1.jpg");
    expect(html).toContain("1/3");
    expect(html).toContain("Bộ ảnh sản phẩm mới lên kệ");
    expect(html).not.toContain("<video");
  });

  it("bài ảnh TikTok hỗ trợ bật lớp phủ vùng an toàn và giới hạn tối đa 35 ảnh", () => {
    const urls = Array.from({ length: 38 }, (_, i) => `https://example.test/p-${i + 1}.jpg`);
    const html = renderToStaticMarkup(
      createElement(TikTokPostPreview, {
        accountName: "Ecomdy Demo",
        caption: "Bộ ảnh dài",
        imageUrls: urls,
        defaultShowSafeZone: true,
        device: "mobile",
      }),
    );

    expect(html).toContain('data-tiktok-safe-zone-overlay="true"');
    expect(html).toContain("1/35");
    expect(html).toContain("+3");
  });
});
