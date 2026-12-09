import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FacebookPostPreview } from "./FacebookPostPreview";
import { InstagramPostPreview } from "./InstagramPostPreview";
import {
  IG_MAX_RATIO,
  IG_MIN_RATIO,
  TIKTOK_MAX_PHOTO_ITEMS,
  TIKTOK_VIEWPORT_RATIO,
  classifyBatch,
  computeCropWarning,
  getStrictOrientation,
  resolveFacebookLayout,
  resolveInstagramLayout,
  resolvePreviewLayout,
  resolveTikTokLayout,
  type MediaItem,
} from "./layoutEngine";

function img(id: string, width: number, height: number): MediaItem {
  return {
    id,
    type: "image",
    width,
    height,
    url: `https://example.test/${id}.jpg`,
  };
}

describe("getStrictOrientation", () => {
  it("so sánh chặt W > H (mẹo 1000x998 là landscape, 998x1000 là portrait, 1000x1000 là square)", () => {
    expect(getStrictOrientation(1000, 998)).toBe("landscape");
    expect(getStrictOrientation(1920, 1080)).toBe("landscape");
    expect(getStrictOrientation(998, 1000)).toBe("portrait");
    expect(getStrictOrientation(1080, 1350)).toBe("portrait");
    expect(getStrictOrientation(1000, 1000)).toBe("square");
  });

  it("trả về square khi kích thước không hợp lệ", () => {
    expect(getStrictOrientation(0, 1000)).toBe("square");
    expect(getStrictOrientation(-500, 500)).toBe("square");
    expect(getStrictOrientation(Number.NaN, 100)).toBe("square");
  });
});

describe("classifyBatch", () => {
  it("trả về single khi có 0 hoặc 1 ảnh", () => {
    expect(classifyBatch([])).toBe("single");
    expect(classifyBatch([img("1", 1080, 1350)])).toBe("single");
  });

  it("trả về uniform khi mọi tỷ lệ lệch <= 3% so với ảnh đầu", () => {
    expect(classifyBatch([img("1", 1000, 1000), img("2", 1020, 1000)])).toBe("uniform");
    expect(classifyBatch([img("1", 1000, 1000), img("2", 1030, 1000)])).toBe("uniform");
  });

  it("trả về mixed khi có ảnh lệch > 3% so với ảnh đầu", () => {
    expect(classifyBatch([img("1", 1000, 1000), img("2", 1040, 1000)])).toBe("mixed");
    expect(classifyBatch([img("1", 1080, 1080), img("2", 1920, 1080)])).toBe("mixed");
  });
});

describe("computeCropWarning", () => {
  it("contain luôn có severity none và cropLossPercent = 0", () => {
    const warn = computeCropWarning(img("1", 1920, 1080), 0, 9 / 16, "contain");
    expect(warn.severity).toBe("none");
    expect(warn.cropLossPercent).toBe(0);
    expect(warn.axisCut).toBe("none");
  });

  it("tính đúng loss và ngưỡng moderate >= 15%, high >= 30% (theo postpilot-engine-spec.md)", () => {
    // Ảnh 1:1 vào ô 4:5 (0.8): loss = 1 - 0.8 = 20% -> moderate, cắt hai bên (horizontal)
    const mod = computeCropWarning(img("1", 1000, 1000), 0, 0.8, "cover");
    expect(mod.cropLossPercent).toBe(20);
    expect(mod.severity).toBe("moderate");
    expect(mod.axisCut).toBe("horizontal");
    expect(mod.message).toContain("20%");
    expect(mod.message).toContain("hai bên");

    // Ảnh 1:1 vào ô 3:4 (0.75): loss = 25% -> moderate (vì ngưỡng high của engine spec là 30%)
    const igGrid = computeCropWarning(img("2", 1080, 1080), 0, 0.75, "cover");
    expect(igGrid.cropLossPercent).toBe(25);
    expect(igGrid.severity).toBe("moderate");

    // Ảnh dọc 9:16 vào ô ngang 3:2 (1.5): loss = 1 - (0.5625 / 1.5) = 62.5% -> 63% high, cắt trên dưới (vertical)
    const high = computeCropWarning(img("3", 1080, 1920), 2, 1.5, "cover");
    expect(high.cropLossPercent).toBe(63);
    expect(high.severity).toBe("high");
    expect(high.axisCut).toBe("vertical");
    expect(high.message).toContain("63%");
    expect(high.message).toContain("trên dưới");

    // Ảnh 4:5 vào ô 3:4: loss = 1 - (0.75 / 0.8) = 6.25% -> 6% none
    const safe = computeCropWarning(img("4", 1080, 1350), 0, 0.75, "cover");
    expect(safe.cropLossPercent).toBe(6);
    expect(safe.severity).toBe("none");
  });

  it("không báo cảnh báo giả khi chưa có kích thước ảnh (width/height = 0)", () => {
    const unknown = computeCropWarning(img("u", 0, 0), 0, 1, "cover");
    expect(unknown.severity).toBe("none");
    expect(unknown.cropLossPercent).toBe(0);
  });
});

describe("resolveFacebookLayout", () => {
  it("1 ảnh: kẹp trong [4:5, 1.91:1] và cảnh báo khi ảnh quá dọc (9:16)", () => {
    const tall = resolveFacebookLayout([img("1", 1080, 1920)]);
    expect(tall.containerType).toBe("single");
    expect(tall.caseKey).toBe("fb_single");
    expect(tall.slots[0].targetRatio).toBeCloseTo(0.8, 4);
    expect(tall.slots[0].cropWarning.severity).toBe("high");
    expect(tall.slots[0].cropWarning.cropLossPercent).toBe(30);
    expect(tall.warnings).toHaveLength(1);
  });

  it("giải đúng đủ 10 mẫu lưới Classic Grid (fb_2_land..fb_5_land)", () => {
    const fb2Land = resolveFacebookLayout([img("1", 1600, 900), img("2", 1600, 900)]);
    expect(fb2Land.caseKey).toBe("fb_2_land");
    expect(fb2Land.gridTemplateAreas).toEqual(['"a"', '"b"']);
    expect(fb2Land.slots.map((s) => s.targetRatio)).toEqual([2.0, 2.0]);

    const fb2Port = resolveFacebookLayout([img("1", 900, 1600), img("2", 900, 1600)]);
    expect(fb2Port.caseKey).toBe("fb_2_port");
    expect(fb2Port.gridTemplateAreas).toEqual(['"a b"']);
    expect(fb2Port.slots.map((s) => s.targetRatio)).toEqual([0.5, 0.5]);

    const fb2Sq = resolveFacebookLayout([img("1", 1080, 1080), img("2", 1080, 1080)]);
    expect(fb2Sq.caseKey).toBe("fb_2_sq");
    expect(fb2Sq.containerAspectRatio).toBe(2);
    expect(fb2Sq.slots.map((s) => s.targetRatio)).toEqual([1.0, 1.0]);

    const fb3Land = resolveFacebookLayout([img("1", 1600, 900), img("2", 1000, 1000), img("3", 1000, 1000)]);
    expect(fb3Land.caseKey).toBe("fb_3_land");
    expect(fb3Land.gridTemplateAreas).toEqual(['"a a"', '"b c"']);
    expect(fb3Land.slots.map((s) => s.targetRatio)).toEqual([2.0, 1.0, 1.0]);

    const fb3Port = resolveFacebookLayout([img("1", 1000, 1000), img("2", 1000, 1000), img("3", 1000, 1000)]);
    expect(fb3Port.caseKey).toBe("fb_3_port");
    expect(fb3Port.gridTemplateAreas).toEqual(['"a b"', '"a c"']);
    expect(fb3Port.slots.map((s) => s.targetRatio)).toEqual([0.5, 1.0, 1.0]);

    const fb4Sq = resolveFacebookLayout([
      img("1", 1000, 1000),
      img("2", 1000, 1000),
      img("3", 1000, 1000),
      img("4", 1000, 1000),
    ]);
    expect(fb4Sq.caseKey).toBe("fb_4_sq");
    expect(fb4Sq.gridTemplateAreas).toEqual(['"a b"', '"c d"']);

    const fb4Land = resolveFacebookLayout([
      img("1", 1500, 1000),
      img("2", 1000, 1000),
      img("3", 1000, 1000),
      img("4", 1000, 1000),
    ]);
    expect(fb4Land.caseKey).toBe("fb_4_land");
    expect(fb4Land.gridTemplateAreas).toEqual(['"a a a"', '"b c d"']);
    expect(fb4Land.slots.map((s) => s.targetRatio)).toEqual([1.5, 1.0, 1.0, 1.0]);

    const fb4Port = resolveFacebookLayout([
      img("1", 1000, 1500),
      img("2", 1000, 1000),
      img("3", 1000, 1000),
      img("4", 1000, 1000),
    ]);
    expect(fb4Port.caseKey).toBe("fb_4_port");
    expect(fb4Port.gridTemplateAreas).toEqual(['"a b"', '"a c"', '"a d"']);
    expect(fb4Port.slots[0].targetRatio).toBeCloseTo(2 / 3, 4);

    // 5+ ảnh: ảnh đầu vuông/dọc -> fb_5_sq_port (2 trên + 3 dưới)
    const fb5SqPort = resolveFacebookLayout([
      img("1", 1000, 1000),
      img("2", 1000, 1000),
      img("3", 1000, 1000),
      img("4", 1000, 1000),
      img("5", 1000, 1000),
    ]);
    expect(fb5SqPort.caseKey).toBe("fb_5_sq_port");
    expect(fb5SqPort.gridTemplateColumns).toBe("repeat(6, 1fr)");
    expect(fb5SqPort.gridTemplateRows).toBe("3fr 2fr");
    expect(fb5SqPort.slots.map((s) => s.targetRatio)).toEqual([1.0, 1.0, 1.0, 1.0, 1.0]);

    // 5+ ảnh: mẹo 1000x998 (ngang chặt) -> fb_5_land (2 trái + 3 phải) + overflow +3 khi có 8 ảnh
    const fb5Land8 = resolveFacebookLayout([
      img("1", 1000, 998),
      img("2", 1000, 998),
      img("3", 1500, 1000),
      img("4", 1500, 1000),
      img("5", 1500, 1000),
      img("6", 1000, 1000),
      img("7", 1000, 1000),
      img("8", 1000, 1000),
    ]);
    expect(fb5Land8.caseKey).toBe("fb_5_land");
    expect(fb5Land8.gridTemplateColumns).toBe("1fr 1fr");
    expect(fb5Land8.gridTemplateRows).toBe("repeat(6, 1fr)");
    expect(fb5Land8.slots.map((s) => s.targetRatio)).toEqual([1.0, 1.0, 1.5, 1.5, 1.5]);
    expect(fb5Land8.slots).toHaveLength(5);
    expect(fb5Land8.overflowCount).toBe(3);
    expect(fb5Land8.slots[4].overflowBadge).toBe(3);
  });
});

describe("resolveInstagramLayout", () => {
  it("kẹp tỷ lệ khung trong [3:4, 1.91:1] và khóa tất cả slide theo ảnh 1", () => {
    const tall = resolveInstagramLayout([img("1", 1080, 1920)]);
    expect(tall.containerType).toBe("single");
    expect(tall.containerAspectRatio).toBe(IG_MIN_RATIO); // 0.75
    expect(tall.slots[0].cropWarning.cropLossPercent).toBe(25);
    expect(tall.slots[0].cropWarning.severity).toBe("moderate");

    const wide = resolveInstagramLayout([img("1", 3000, 1000), img("2", 1080, 1350)]);
    expect(wide.containerType).toBe("locked_carousel");
    expect(wide.containerAspectRatio).toBe(IG_MAX_RATIO); // 1.91
    expect(wide.slots[0].targetRatio).toBe(IG_MAX_RATIO);
    expect(wide.slots[1].targetRatio).toBe(IG_MAX_RATIO);
    // Slide 2 (4:5 = 0.8) bị ép vào khung 1.91 -> cắt trên dưới rất nhiều
    expect(wide.slots[1].cropWarning.severity).toBe("high");
    expect(wide.slots[1].cropWarning.axisCut).toBe("vertical");
    // Ảnh bìa 3:1 bị cắt rất mạnh trên lưới hồ sơ 3:4
    expect(wide.slots[0].profileGridCropWarning?.severity).toBe("high");
    expect(wide.slots[0].profileGridCropWarning?.axisCut).toBe("horizontal");
  });

  it("tính cảnh báo lưới hồ sơ 3:4 cho ảnh vuông 1:1 (cắt 25% hai bên)", () => {
    const sq = resolveInstagramLayout([img("1", 1080, 1080)]);
    expect(sq.slots[0].cropWarning.severity).toBe("none");
    expect(sq.slots[0].profileGridCropWarning?.cropLossPercent).toBe(25);
    expect(sq.slots[0].profileGridCropWarning?.severity).toBe("moderate");
  });
});

describe("resolveTikTokLayout", () => {
  it("luôn khóa khung 9:16, contain không cắt ảnh và giới hạn tối đa 35 ảnh", () => {
    const photos = Array.from({ length: 40 }, (_, i) =>
      img(`p-${i}`, i % 2 === 0 ? 1920 : 1080, 1080),
    );
    const res = resolveTikTokLayout(photos);
    expect(res.containerType).toBe("fullscreen_carousel");
    expect(res.containerAspectRatio).toBe(TIKTOK_VIEWPORT_RATIO);
    expect(res.slots).toHaveLength(TIKTOK_MAX_PHOTO_ITEMS);
    expect(res.overflowCount).toBe(5);
    expect(res.slots[34].overflowBadge).toBe(5);
    expect(res.slots.every((s) => s.fitMode === "contain")).toBe(true);
    expect(res.warnings).toEqual([]);
  });

  it("resolvePreviewLayout điều phối đúng 3 nền tảng", () => {
    expect(resolvePreviewLayout("facebook", [img("1", 1000, 1000)]).platform).toBe("facebook");
    expect(resolvePreviewLayout("instagram", [img("1", 1000, 1000)]).platform).toBe("instagram");
    expect(resolvePreviewLayout("tiktok", [img("1", 1000, 1000)]).platform).toBe("tiktok");
  });
});

describe("SSR render preview với kích thước ảnh thật", () => {
  it("FacebookPostPreview hiển thị đúng case fb_5_land với ảnh đầu 1000x998 và nhãn cảnh báo cắt ảnh", () => {
    const html = renderToStaticMarkup(
      createElement(FacebookPostPreview, {
        pageName: "Demo Page",
        caption: "Bài viết nhiều ảnh",
        imageUrls: [
          "https://example.test/1.jpg",
          "https://example.test/2.jpg",
          "https://example.test/3.jpg",
          "https://example.test/4.jpg",
          "https://example.test/5.jpg",
          "https://example.test/6.jpg",
        ],
        imageDimensions: [
          { width: 1000, height: 998 },
          { width: 1000, height: 998 },
          { width: 1080, height: 1920 }, // ảnh dọc vào ô 3:2 -> bị cắt mạnh
          { width: 1500, height: 1000 },
          { width: 1500, height: 1000 },
          { width: 1000, height: 1000 },
        ],
      }),
    );

    expect(html).toContain('data-fb-layout-case="fb_5_land"');
    expect(html).toContain("+1");
    expect(html).toContain('data-crop-warning="high"');
    expect(html).toContain('data-fb-crop-summary="true"');
  });

  it("InstagramPostPreview hiển thị cảnh báo lưới hồ sơ 3:4 và cảnh báo slide bị cắt", () => {
    const html = renderToStaticMarkup(
      createElement(InstagramPostPreview, {
        username: "demo_shop",
        caption: "Bộ sưu tập mới",
        imageUrls: ["https://example.test/1.jpg", "https://example.test/2.jpg"],
        imageDimensions: [
          { width: 1080, height: 1080 }, // 1:1 -> cảnh báo lưới hồ sơ 3:4 (25%)
          { width: 1920, height: 1080 }, // 16:9 vào khung 1:1 -> cắt ~44% hai bên
        ],
      }),
    );

    expect(html).toContain('data-ig-locked-ratio="1.000"');
    expect(html).toContain('data-ig-profile-grid-warning="moderate"');
    expect(html).toContain('data-crop-warning="high"');
    expect(html).toContain("44%");
  });
});
