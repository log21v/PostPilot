import { describe, expect, it } from "vitest";
import {
  checkTikTokCaption,
  HARD_PLATFORM_SPEC_RULE_IDS,
  isHardPlatformSpecRuleId,
  TIKTOK_LIMITS,
} from "./platform";
import { checkOffplatformRedirect, checkOtherPlatformMentions } from "./policyChecks";

describe("TikTok checks", () => {
  it("chặn cứng (overridable=false) khi chú thích TikTok vượt quá 2200 ký tự", () => {
    expect(checkTikTokCaption("a".repeat(TIKTOK_LIMITS.captionChars))).toEqual([]);

    const flags = checkTikTokCaption("a".repeat(TIKTOK_LIMITS.captionChars + 1));
    expect(flags).toHaveLength(1);
    expect(flags[0].rule_id).toBe("TIKTOK_CAPTION_LENGTH");
    expect(flags[0].severity).toBe("block");
    expect(flags[0].overridable).toBe(false);
    expect(HARD_PLATFORM_SPEC_RULE_IDS.has("TIKTOK_CAPTION_LENGTH")).toBe(true);
    expect(isHardPlatformSpecRuleId("TIKTOK_CAPTION_LENGTH")).toBe(true);
  });

  it("trên bài TikTok: nhắc chính TikTok KHÔNG bị coi là nhắc nền tảng khác, nhưng nhắc Facebook/Shopee thì có", () => {
    const selfMention = "Mẹo quay video TikTok cực nhanh.\nĐăng lên TikTok mỗi ngày để giữ nhịp.";
    expect(checkOtherPlatformMentions("tiktok", selfMention)).toEqual([]);
    expect(checkOffplatformRedirect("tiktok", "Theo dõi kênh TikTok của tụi mình nhé.")).toEqual([]);

    const otherMention = "Mẹo quay video ngắn.\nBạn có thể xem thêm trên Facebook và mua hàng Shopee.";
    const mentionFlags = checkOtherPlatformMentions("tiktok", otherMention);
    expect(mentionFlags.length).toBeGreaterThan(0);
    expect(mentionFlags[0].rule_id).toBe("POL_OTHER_PLATFORM_MENTION");

    const redirectFlags = checkOffplatformRedirect("tiktok", "Xem thêm video trên YouTube nhé.");
    expect(redirectFlags.length).toBeGreaterThan(0);
    expect(redirectFlags[0].rule_id).toBe("POL_OFFPLATFORM_REDIRECT");
  });
});
