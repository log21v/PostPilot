import { describe, expect, it } from "vitest";
import sharp from "sharp";
import type { ImageRegion } from "@/lib/types/image";
import {
  decideInstagramCrop,
  prepareFacebookImage,
  prepareInstagramImage,
} from "./channel";

async function solidPng(width: number, height: number, channels: 3 | 4 = 3) {
  return sharp({
    create: {
      width,
      height,
      channels,
      background: channels === 4 ? { r: 30, g: 120, b: 200, alpha: 0.5 } : "#1e78c8",
    },
  })
    .png()
    .toBuffer();
}

async function horizontalStripes(width: number, height: number) {
  const half = Math.floor(width / 2);
  const left = await sharp({
    create: { width: half, height, channels: 3, background: "#f00000" },
  })
    .png()
    .toBuffer();
  const right = await sharp({
    create: { width: width - half, height, channels: 3, background: "#0000f0" },
  })
    .png()
    .toBuffer();
  return sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .composite([
      { input: left, left: 0, top: 0 },
      { input: right, left: half, top: 0 },
    ])
    .png()
    .toBuffer();
}

function region(x: number, y: number, w: number, h: number, must_keep = true): ImageRegion {
  return { label: "subject", x, y, w, h, must_keep };
}

async function pixel(image: Buffer, x: number, y: number) {
  const { data } = await sharp(image)
    .extract({ left: x, top: y, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return [...data];
}

describe("decideInstagramCrop", () => {
  it("phân loại đúng các tỷ lệ chuẩn: 2:3 cắt, 3:2 giữ, 16:9 giữ, 1:1 giữ, 9:16 cắt, 3:1 xử lý ngang", () => {
    expect(decideInstagramCrop(800, 1200)).toBe("crop_4x5"); // 2:3
    expect(decideInstagramCrop(1200, 800)).toBe("keep"); // 3:2
    expect(decideInstagramCrop(1600, 900)).toBe("keep"); // 16:9
    expect(decideInstagramCrop(1000, 1000)).toBe("keep"); // 1:1
    expect(decideInstagramCrop(900, 1600)).toBe("crop_4x5"); // 9:16
    expect(decideInstagramCrop(1800, 600)).toBe("crop_191"); // 3:1
  });

  it("giữ nguyên tại đúng 2 biên 4:5 và 1.91:1", () => {
    expect(decideInstagramCrop(800, 1000)).toBe("keep"); // 4:5 = 0.8
    expect(decideInstagramCrop(1910, 1000)).toBe("keep"); // 1.91:1
  });
});

describe("prepareFacebookImage", () => {
  it("giữ nguyên tỷ lệ gốc (kể cả ảnh dọc 2:3 hay ngang 3:1), thu cạnh dài ≤ 2048px, JPEG sRGB và flatten alpha", async () => {
    const bigPortrait = await solidPng(2000, 3000, 4);
    const fbPortrait = await prepareFacebookImage(bigPortrait);
    const metaPortrait = await sharp(fbPortrait.image).metadata();
    expect(metaPortrait).toMatchObject({ format: "jpeg", space: "srgb" });
    expect(Math.max(fbPortrait.width, fbPortrait.height)).toBeLessThanOrEqual(2048);
    expect(fbPortrait.width / fbPortrait.height).toBeCloseTo(2 / 3, 2);
    expect(fbPortrait.image.length).toBeLessThanOrEqual(8 * 1024 * 1024);

    const wide = await solidPng(1500, 500, 3);
    const fbWide = await prepareFacebookImage(wide);
    expect(fbWide.width).toBe(1500);
    expect(fbWide.height).toBe(500);
  });
});

describe("prepareInstagramImage", () => {
  it("ảnh 1:1, 3:2, 16:9 giữ nguyên tỷ lệ và thu rộng ≤ 1440px", async () => {
    const square = await prepareInstagramImage(await solidPng(2000, 2000), []);
    expect(square.action).toBe("keep");
    expect(square.padded).toBe(false);
    expect(square.width).toBe(1440);
    expect(square.height).toBe(1440);

    const photo3x2 = await prepareInstagramImage(await solidPng(1800, 1200), []);
    expect(photo3x2.action).toBe("keep");
    expect(photo3x2.padded).toBe(false);
    expect(photo3x2.width).toBe(1440);
    expect(photo3x2.height).toBe(960);

    const wide16x9 = await prepareInstagramImage(await solidPng(1600, 900), []);
    expect(wide16x9.action).toBe("keep");
    expect(wide16x9.width).toBe(1440);
    expect(wide16x9.height).toBe(810);
    expect(wide16x9.width / wide16x9.height).toBeGreaterThanOrEqual(4 / 5);
    expect(wide16x9.width / wide16x9.height).toBeLessThanOrEqual(1.91);
  });

  it("ảnh 2:3 và 9:16 cắt về 4:5 (1080×1350)", async () => {
    const portrait2x3 = await prepareInstagramImage(await solidPng(800, 1200), []);
    expect(portrait2x3.action).toBe("crop_4x5");
    expect(portrait2x3.width).toBe(1080);
    expect(portrait2x3.height).toBe(1350);

    const tall9x16 = await prepareInstagramImage(await solidPng(900, 1600), []);
    expect(tall9x16.action).toBe("crop_4x5");
    expect(tall9x16.width).toBe(1080);
    expect(tall9x16.height).toBe(1350);
  });

  it("ảnh 3:1 cắt về 1.91:1 (1080×566); nếu must_keep ở 2 mép quá rộng thì thêm viền trắng", async () => {
    const panorama = await horizontalStripes(1800, 600);
    const cropped = await prepareInstagramImage(panorama, [region(0.85, 0.2, 0.1, 0.5)]);
    expect(cropped.action).toBe("crop_191");
    expect(cropped.padded).toBe(false);
    expect(cropped.width).toBe(1080);
    expect(cropped.height).toBe(566);
    expect(cropped.width / cropped.height).toBeLessThanOrEqual(1.91);
    // Vùng phải (xanh dương) phải được giữ lại
    expect((await pixel(cropped.image, 1000, 283))[2]).toBeGreaterThan(150);

    const padded = await prepareInstagramImage(panorama, [
      region(0.02, 0.2, 0.1, 0.5),
      region(0.88, 0.2, 0.1, 0.5),
    ]);
    expect(padded.action).toBe("crop_191");
    expect(padded.padded).toBe(true);
    expect(padded.width).toBe(1080);
    expect(padded.height).toBe(566);
    // Viền trắng ở mép trên
    expect((await pixel(padded.image, 540, 10)).every((v) => v > 230)).toBe(true);
  });
});
