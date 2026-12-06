import { describe, expect, it } from "vitest";
import {
  appendPostFooter,
  channelHasPostFooter,
  hasPostFooter,
  normalizePostFooter,
  stripPostFooter,
  withPostFooter,
} from "./postFooter";

const FOOTER = "Địa chỉ: 12 đường A, Đà Nẵng\nHotline: 0905 111 222  \n\n\nWebsite: vidu.vn";

describe("chân bài", () => {
  it("chuẩn hóa: bỏ khoảng trắng cuối dòng, gộp dòng trống thừa, tối đa 6 dòng", () => {
    expect(normalizePostFooter(FOOTER)).toBe("Địa chỉ: 12 đường A, Đà Nẵng\nHotline: 0905 111 222\n\nWebsite: vidu.vn");
    expect(normalizePostFooter("  ")).toBe("");
    expect(normalizePostFooter(Array.from({ length: 9 }, (_, i) => `dòng ${i}`).join("\n")).split("\n")).toHaveLength(6);
  });

  it("gắn vào cuối bài cách 1 dòng trống, không gắn 2 lần", () => {
    const once = appendPostFooter("Thân bài.\n\nNhắn tin cho tụi mình nhé.", FOOTER);
    expect(once.endsWith("Website: vidu.vn")).toBe(true);
    expect(once).toContain("nhé.\n\nĐịa chỉ:");
    expect(appendPostFooter(once, FOOTER)).toBe(once);
    expect(hasPostFooter(once, FOOTER)).toBe(true);
  });

  it("gỡ chân bài trước khi kiểm, trả lại đúng thân bài", () => {
    const body = "Thân bài.\n\nNhắn tin cho tụi mình nhé.";
    expect(stripPostFooter(appendPostFooter(body, FOOTER), FOOTER)).toBe(body);
  });

  it("người dùng đã sửa chân bài thì giữ nguyên bài (không gỡ nhầm)", () => {
    const edited = "Thân bài.\n\nHotline: số khác";
    expect(stripPostFooter(edited, FOOTER)).toBe(edited);
  });

  it("chỉ gắn cho Facebook, Instagram, TikTok; không gắn email, tin nhắn; không có chân bài thì giữ nguyên", () => {
    expect(["facebook", "instagram", "tiktok"].every(channelHasPostFooter)).toBe(true);
    expect(channelHasPostFooter("email") || channelHasPostFooter("message")).toBe(false);
    const drafts = [
      { channel: "facebook", text: "A" },
      { channel: "email", text: "B" },
    ];
    const out = withPostFooter(drafts, FOOTER);
    expect(out[0].text).toContain("Hotline");
    expect(out[1].text).toBe("B");
    expect(withPostFooter(drafts, "")).toEqual(drafts);
  });
});
