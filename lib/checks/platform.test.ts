import { describe, expect, it } from "vitest";
import { checkInstagramCaption, IG_LIMITS } from "./platform";

const ids = (caption: string) => checkInstagramCaption(caption).map((f) => f.rule_id);

describe("IG_CAPTION_LENGTH", () => {
  it("2.200 ký tự → không cờ", () => {
    expect(ids("a".repeat(IG_LIMITS.captionChars))).toEqual([]);
  });

  it("2.201 ký tự → block, không bỏ qua được (FIX-04)", () => {
    const [flag] = checkInstagramCaption("a".repeat(2201));
    expect(flag).toMatchObject({ rule_id: "IG_CAPTION_LENGTH", severity: "block", overridable: false });
  });

  it("đếm chữ có dấu và emoji theo ký tự, không theo byte", () => {
    expect(ids("ệ".repeat(2200))).toEqual([]);
    expect(ids("😀".repeat(2200))).toEqual([]);
  });
});

describe("IG_HASHTAG_COUNT", () => {
  const tags = (n: number) => Array.from({ length: n }, (_, i) => `#tag${i}`).join(" ");

  it("30 hashtag → không cờ", () => {
    expect(ids(tags(30))).toEqual([]);
  });

  it("31 hashtag → block (FIX-05)", () => {
    expect(checkInstagramCaption(tags(31))[0]).toMatchObject({
      rule_id: "IG_HASHTAG_COUNT",
      severity: "block",
      overridable: false,
    });
  });

  it("đếm hashtag tiếng Việt có dấu", () => {
    expect(ids(Array.from({ length: 31 }, (_, i) => `#họcvẽ${i}`).join(" "))).toContain("IG_HASHTAG_COUNT");
  });
});

describe("IG_MENTION_COUNT", () => {
  const mentions = (n: number) => Array.from({ length: n }, (_, i) => `@user${i}`).join(" ");

  it("20 @tag → không cờ", () => {
    expect(ids(mentions(20))).toEqual([]);
  });

  it("21 @tag → block", () => {
    expect(ids(mentions(21))).toEqual(["IG_MENTION_COUNT"]);
  });

  it("không đếm @ trong email", () => {
    expect(ids(Array.from({ length: 21 }, (_, i) => `a${i}@mail.com`).join(" "))).toEqual([]);
  });
});
