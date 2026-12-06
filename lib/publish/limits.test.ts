import { describe, expect, it } from "vitest";
import {
  MAX_FACEBOOK_IMAGES,
  MAX_INSTAGRAM_IMAGES,
  instagramAllowedForImageCount,
  maxImagesForChannel,
} from "./limits";

describe("publish limits", () => {
  it("instagramAllowedForImageCount cho phép 0..20 ảnh và chặn > 20 ảnh", () => {
    expect(instagramAllowedForImageCount(0)).toBe(true);
    expect(instagramAllowedForImageCount(1)).toBe(true);
    expect(instagramAllowedForImageCount(MAX_INSTAGRAM_IMAGES)).toBe(true);
    expect(instagramAllowedForImageCount(MAX_INSTAGRAM_IMAGES + 1)).toBe(false);
    expect(instagramAllowedForImageCount(MAX_FACEBOOK_IMAGES)).toBe(false);
    expect(instagramAllowedForImageCount(Number.NaN)).toBe(false);
    expect(instagramAllowedForImageCount(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it("maxImagesForChannel trả đúng trần cho từng kênh", () => {
    expect(maxImagesForChannel("instagram")).toBe(MAX_INSTAGRAM_IMAGES);
    expect(maxImagesForChannel("facebook")).toBe(MAX_FACEBOOK_IMAGES);
    expect(maxImagesForChannel("email")).toBe(0);
    expect(maxImagesForChannel("message")).toBe(0);
  });
});
