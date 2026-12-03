import { describe, expect, it } from "vitest";
import sharp from "sharp";
import type { ImageRegion } from "@/lib/types/image";
import { cropImage4x5 } from "./crop4x5";

async function stripes(width = 1000, height = 1000) {
  const left = await sharp({ create: { width: width / 2, height, channels: 3, background: "#f00000" } })
    .png().toBuffer();
  const right = await sharp({ create: { width: width / 2, height, channels: 3, background: "#0000f0" } })
    .png().toBuffer();
  return sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .composite([{ input: left, left: 0, top: 0 }, { input: right, left: width / 2, top: 0 }])
    .png().toBuffer();
}

function region(x: number, y: number, w: number, h: number, must_keep = true): ImageRegion {
  return { label: "subject", x, y, w, h, must_keep };
}

async function pixel(image: Buffer, x: number, y: number) {
  const { data } = await sharp(image).extract({ left: x, top: y, width: 1, height: 1 })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return [...data];
}

describe("crop 4:5 theo ImageRegion[] giả", () => {
  it("không có vùng phải giữ: cắt giữa, JPEG 1080×1350 trong giới hạn IG", async () => {
    const result = await cropImage4x5(await stripes(), []);
    expect(result.padded).toBe(false);
    expect(result.image.length).toBeLessThanOrEqual(8 * 1024 * 1024);
    expect(await sharp(result.image).metadata()).toMatchObject({
      format: "jpeg", width: 1080, height: 1350, space: "srgb",
    });
    expect((await pixel(result.image, 100, 675))[0]).toBeGreaterThan(150);
    expect((await pixel(result.image, 980, 675))[2]).toBeGreaterThan(150);
  });

  it("di chuyển khung để giữ vùng sát mép, bỏ qua vùng không must_keep", async () => {
    const result = await cropImage4x5(await stripes(), [
      region(0.9, 0.2, 0.09, 0.2),
      region(0, 0, 0.2, 0.2, false),
    ]);
    expect(result.padded).toBe(false);
    expect((await pixel(result.image, 970, 500))[2]).toBeGreaterThan(150);
    expect((await pixel(result.image, 50, 500))[0]).toBeGreaterThan(150);
  });

  it("nhiều vùng ở hai mép không vừa: thêm viền và giữ trọn ảnh", async () => {
    const result = await cropImage4x5(await stripes(), [
      region(0, 0.1, 0.2, 0.2),
      region(0.8, 0.6, 0.2, 0.3),
    ]);
    expect(result.padded).toBe(true);
    expect((await pixel(result.image, 540, 20)).every(v => v > 230)).toBe(true);
    expect((await pixel(result.image, 20, 675))[0]).toBeGreaterThan(150);
    expect((await pixel(result.image, 1060, 675))[2]).toBeGreaterThan(150);
  });

  it("vùng vừa đúng chiều rộng và biên tọa độ vẫn không bị cắt", async () => {
    const result = await cropImage4x5(await stripes(), [region(0.2, 0, 0.8, 1)]);
    expect(result.padded).toBe(false);
    expect((await pixel(result.image, 1060, 675))[2]).toBeGreaterThan(150);
  });

  it("từ chối vùng ngoài ảnh và file không phải ảnh", async () => {
    const source = await stripes();
    await expect(cropImage4x5(source, [region(0.9, 0.2, 0.2, 0.2)])).rejects.toThrow();
    await expect(cropImage4x5(Buffer.from("not an image"), [])).rejects.toThrow();
  });
});
