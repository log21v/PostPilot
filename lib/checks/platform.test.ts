import { describe, expect, it } from "vitest";
import { ECOMDY_DEMO_BRAND, resolveChannelHashtagRange } from "@/lib/pipeline/brand";
import {
  checkChannelHashtags,
  checkChannelImageCount,
  checkHardCaptionLengthError,
  checkInstagramCaption,
  checkTikTokCaption,
  HARD_PLATFORM_SPEC_RULE_IDS,
  IG_LIMITS,
  isHardPlatformSpecFlag,
  isHardPlatformSpecRuleId,
} from "./platform";

const ids = (caption: string) => checkInstagramCaption(caption).map((f) => f.rule_id);

describe("IG_CAPTION_LENGTH", () => {
  it("2.200 ký tự → không cờ", () => {
    expect(ids("a".repeat(IG_LIMITS.captionChars))).toEqual([]);
  });

  it("2.201 ký tự → block, không bỏ qua được (FIX-04, D53)", () => {
    const [flag] = checkInstagramCaption("a".repeat(2201));
    expect(flag).toMatchObject({ rule_id: "IG_CAPTION_LENGTH", severity: "block", overridable: false });
    expect(isHardPlatformSpecFlag(flag)).toBe(true);
  });

  it("đếm chữ có dấu và emoji theo ký tự, không theo byte", () => {
    expect(ids("ệ".repeat(2200))).toEqual([]);
    expect(ids("😀".repeat(2200))).toEqual([]);
  });
});

describe("IG_HASHTAG_COUNT", () => {
  const tags = (n: number) => Array.from({ length: n }, (_, i) => `#tag${i}`).join(" ");

  it("5 hashtag → không cờ", () => {
    expect(ids(tags(5))).toEqual([]);
  });

  it("6 hashtag → review, bỏ qua được, không còn nằm trong HARD list (03/12/2026)", () => {
    const [flag] = checkInstagramCaption(tags(6));
    expect(flag).toMatchObject({
      rule_id: "IG_HASHTAG_COUNT",
      severity: "review",
      overridable: true,
      explanation:
        "Instagram chỉ tính tối đa 5 hashtag mỗi bài. Hashtag từ thứ 6 vẫn đăng được nhưng không có tác dụng, chỉ hiện như chữ thường.",
      suggestion: "Giữ 5 hashtag quan trọng nhất.",
    });
    expect(isHardPlatformSpecRuleId("IG_HASHTAG_COUNT")).toBe(false);
    expect(isHardPlatformSpecFlag(flag)).toBe(false);
  });

  it("đếm hashtag tiếng Việt có dấu", () => {
    expect(ids(Array.from({ length: 6 }, (_, i) => `#họcvẽ${i}`).join(" "))).toContain("IG_HASHTAG_COUNT");
  });
});

describe("HARD_PLATFORM_SPEC_RULE_IDS (D53, cập nhật 03/12/2026)", () => {
  it("giữ nguyên các mã Instagram có nguồn Graph API là cứng", () => {
    for (const ruleId of [
      "IG_CAPTION_LENGTH",
      "IG_MENTION_COUNT",
      "IG_IMAGE_FORMAT",
      "IG_IMAGE_ASPECT",
      "IG_IMAGE_SIZE",
      "IG_IMAGE_DIMENSIONS",
    ]) {
      expect(HARD_PLATFORM_SPEC_RULE_IDS.has(ruleId)).toBe(true);
      expect(isHardPlatformSpecRuleId(ruleId)).toBe(true);
    }
  });

  it("IG_HASHTAG_COUNT và các mã FB_* không còn nằm trong nhóm cứng", () => {
    for (const ruleId of [
      "IG_HASHTAG_COUNT",
      "FB_CAPTION_LENGTH",
      "FB_IMAGE_FORMAT",
      "FB_IMAGE_SIZE",
      "FB_IMAGE_DIMENSIONS",
    ]) {
      expect(HARD_PLATFORM_SPEC_RULE_IDS.has(ruleId)).toBe(false);
      expect(isHardPlatformSpecRuleId(ruleId)).toBe(false);
    }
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

describe("checkChannelHashtags (03/12/2026: số hashtag theo kênh, mức info, không chặn cứng)", () => {
  const tags = (n: number) => Array.from({ length: n }, (_, i) => `#tag${i + 1}`).join(" ");

  it("Instagram < 5 hashtag → cảnh báo info IG_HASHTAG_MIN, bỏ qua được, không vào nhóm chặn cứng", () => {
    const flags = checkChannelHashtags("instagram", `Nội dung bài\n${tags(3)}`, ECOMDY_DEMO_BRAND.hashtags);
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({
      rule_id: "IG_HASHTAG_MIN",
      severity: "info",
      overridable: true,
      evidence: "3 hashtag",
      explanation: "Instagram nên có đủ 5 hashtag đúng chủ đề.",
    });
    expect(isHardPlatformSpecRuleId("IG_HASHTAG_MIN")).toBe(false);
    expect(isHardPlatformSpecFlag(flags[0])).toBe(false);
  });

  it("Instagram đúng 5 hashtag → không cờ; > 5 hashtag giữ IG_HASHTAG_COUNT ở checkInstagramCaption", () => {
    expect(checkChannelHashtags("instagram", tags(5), ECOMDY_DEMO_BRAND.hashtags)).toEqual([]);
    expect(checkInstagramCaption(tags(5))).toEqual([]);

    expect(checkChannelHashtags("instagram", tags(6), ECOMDY_DEMO_BRAND.hashtags)).toEqual([]);
    expect(checkInstagramCaption(tags(6))).toEqual([
      expect.objectContaining({ rule_id: "IG_HASHTAG_COUNT", severity: "review", overridable: true }),
    ]);
  });

  it("Long 07/12: Facebook 1–3 hashtag → không cờ; 0 hoặc > 3 → info FB_HASHTAG_COUNT, không chặn cứng", () => {
    expect(checkChannelHashtags("facebook", tags(1), ECOMDY_DEMO_BRAND.hashtags)).toEqual([]);
    expect(checkChannelHashtags("facebook", tags(3), ECOMDY_DEMO_BRAND.hashtags)).toEqual([]);

    const tooFew = checkChannelHashtags("facebook", tags(4), ECOMDY_DEMO_BRAND.hashtags);
    expect(tooFew).toHaveLength(1);
    expect(tooFew[0]).toMatchObject({
      rule_id: "FB_HASHTAG_COUNT",
      severity: "info",
      overridable: true,
      evidence: "4 hashtag",
    });
    expect(isHardPlatformSpecRuleId("FB_HASHTAG_COUNT")).toBe(false);
    expect(isHardPlatformSpecFlag(tooFew[0])).toBe(false);

    const tooMany = checkChannelHashtags("facebook", tags(8), ECOMDY_DEMO_BRAND.hashtags);
    expect(tooMany).toHaveLength(1);
    expect(tooMany[0]).toMatchObject({
      rule_id: "FB_HASHTAG_COUNT",
      severity: "info",
      overridable: true,
      evidence: "8 hashtag",
    });
  });

  it("tương thích ngược hồ sơ cũ chỉ có min/max chung và fallback mặc định khi thiếu", () => {
    const legacy = { min: 2, max: 4, suggested: ["#Demo"] };
    expect(resolveChannelHashtagRange(legacy, "instagram")).toEqual({ min: 2, max: 4 });
    expect(resolveChannelHashtagRange(legacy, "facebook")).toEqual({ min: 2, max: 4 });
    expect(checkChannelHashtags("facebook", tags(2), legacy)).toEqual([]);
    expect(checkChannelHashtags("facebook", tags(5), legacy)).toEqual([
      expect.objectContaining({ rule_id: "FB_HASHTAG_COUNT", severity: "info" }),
    ]);

    expect(resolveChannelHashtagRange(undefined, "instagram")).toEqual({ min: 5, max: 5 });
    expect(resolveChannelHashtagRange(undefined, "facebook")).toEqual({ min: 1, max: 3 });
  });
});

describe("checkChannelImageCount (nhiều ảnh theo kênh)", () => {
  it("Instagram <= 20 ảnh → không cờ; > 20 ảnh → IG_IMAGE_COUNT block, không bỏ qua được (HARD)", () => {
    expect(checkChannelImageCount("instagram", 1)).toEqual([]);
    expect(checkChannelImageCount("instagram", 20)).toEqual([]);

    const flags = checkChannelImageCount("instagram", 21);
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({
      rule_id: "IG_IMAGE_COUNT",
      severity: "block",
      overridable: false,
      evidence: "21 ảnh",
    });
    expect(HARD_PLATFORM_SPEC_RULE_IDS.has("IG_IMAGE_COUNT")).toBe(true);
    expect(isHardPlatformSpecRuleId("IG_IMAGE_COUNT")).toBe(true);
    expect(isHardPlatformSpecFlag(flags[0])).toBe(true);
  });

  it("Facebook <= 30 ảnh → không cờ; > 30 ảnh → FB_IMAGE_COUNT review, bỏ qua được (không vào HARD)", () => {
    expect(checkChannelImageCount("facebook", 1)).toEqual([]);
    expect(checkChannelImageCount("facebook", 30)).toEqual([]);

    const flags = checkChannelImageCount("facebook", 31);
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({
      rule_id: "FB_IMAGE_COUNT",
      severity: "review",
      overridable: true,
      evidence: "31 ảnh",
    });
    expect(HARD_PLATFORM_SPEC_RULE_IDS.has("FB_IMAGE_COUNT")).toBe(false);
    expect(isHardPlatformSpecRuleId("FB_IMAGE_COUNT")).toBe(false);
    expect(isHardPlatformSpecFlag(flags[0])).toBe(false);
  });

  it("TikTok <= 35 ảnh → không cờ; > 35 ảnh → TIKTOK_IMAGE_COUNT block, không bỏ qua được (HARD)", () => {
    expect(checkChannelImageCount("tiktok", 1)).toEqual([]);
    expect(checkChannelImageCount("tiktok", 35)).toEqual([]);

    const flags = checkChannelImageCount("tiktok", 36);
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({
      rule_id: "TIKTOK_IMAGE_COUNT",
      severity: "block",
      overridable: false,
      evidence: "36 ảnh",
    });
    expect(HARD_PLATFORM_SPEC_RULE_IDS.has("TIKTOK_IMAGE_COUNT")).toBe(true);
    expect(isHardPlatformSpecRuleId("TIKTOK_IMAGE_COUNT")).toBe(true);
    expect(isHardPlatformSpecFlag(flags[0])).toBe(true);
  });

  it("checkHardCaptionLengthError: chặn IG và TikTok vượt 2.200 ký tự, cho qua <= 2.200 và Facebook", () => {
    expect(checkHardCaptionLengthError("instagram", "a".repeat(2200), [])).toBeNull();
    expect(checkHardCaptionLengthError("instagram", "a".repeat(2201), [])).toBe(
      "Bài + chân bài dài 2.201/2.200 ký tự trên Instagram: hãy rút gọn bài hoặc chân bài",
    );
    expect(checkHardCaptionLengthError("tiktok", "b".repeat(2200), [])).toBeNull();
    expect(checkHardCaptionLengthError("tiktok", "b".repeat(2250), [])).toBe(
      "Bài + chân bài dài 2.250/2.200 ký tự trên TikTok: hãy rút gọn bài hoặc chân bài",
    );
    expect(checkHardCaptionLengthError("facebook", "c".repeat(3000), [])).toBeNull();
    expect(checkHardCaptionLengthError("email", "d".repeat(5000), [])).toBeNull();
    expect(checkTikTokCaption("e".repeat(2201)).map((f) => f.rule_id)).toEqual(["TIKTOK_CAPTION_LENGTH"]);
  });
});
