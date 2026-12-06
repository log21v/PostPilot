import { describe, expect, it } from "vitest";
import { checkEngagementBait } from "./engagementBait";
import { checkChannelPolicies, checkEngagementBait as fromPolicyChecks } from "./policyChecks";

const evidenceOf = (channel: Parameters<typeof checkEngagementBait>[0], text: string) =>
  checkEngagementBait(channel, text).map((f) => f.evidence);

describe("Giấy 2.20 T2 — câu kéo tương tác", () => {
  it.each([
    ["Tag 3 người bạn để cùng nhận quà nhé!"],
    ["Gắn thẻ 2 người bạn thân vào bài này."],
    ["Comment QUÀ để nhận voucher."],
    ["Bình luận 'có' để được tặng ảnh."],
    ["Share bài viết này để có cơ hội nhận quà."],
    ["Chia sẻ về trang cá nhân để nhận ưu đãi."],
    ["Like nếu bạn cũng mê phong cách này."],
    ["Thả tim nếu bạn đồng ý."],
    ["Bấm theo dõi để nhận ưu đãi sớm."],
    ["Like và share để lan tỏa nhé."],
  ])("bắt: %s", (text) => {
    const flags = checkEngagementBait("facebook", text);
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({ rule_id: "POL_ENGAGEMENT_BAIT", severity: "review", overridable: true });
  });

  it.each([
    ["Để lại câu hỏi nếu bạn cần đội ngũ tư vấn thêm."],
    ["Chia sẻ trải nghiệm của bạn với chúng tôi ở phần bình luận."],
    ["Nhắn tin cho studio để nhận tư vấn gói chụp."],
    ["Chúng tôi rất thích cách các bạn chuẩn bị cho buổi chụp."],
  ])("không bắt lời mời tự nhiên: %s", (text) => {
    expect(checkEngagementBait("facebook", text)).toEqual([]);
  });

  it("áp cho cả TikTok (mới), không áp cho email, tin nhắn", () => {
    expect(evidenceOf("tiktok", "Tag 3 người bạn để cùng xem!")).toEqual(['"Tag 3 người bạn"']);
    expect(checkEngagementBait("tiktok", "Tag 3 người bạn")[0].explanation).toContain("TikTok");
    expect(checkEngagementBait("email", "Tag 5 người bạn")).toEqual([]);
    expect(checkEngagementBait("message", "Comment NHẬN để nhận quà")).toEqual([]);
  });

  it("checkChannelPolicies gọi luật cho TikTok; export cũ từ policyChecks vẫn dùng được, không gắn cờ 2 lần", () => {
    const tiktok = checkChannelPolicies({ channel: "tiktok", text: "Like nếu bạn thích video này." });
    expect(tiktok.filter((f) => f.rule_id === "POL_ENGAGEMENT_BAIT")).toHaveLength(1);
    const fb = checkChannelPolicies({ channel: "facebook", text: "Like nếu bạn thích bài này." });
    expect(fb.filter((f) => f.rule_id === "POL_ENGAGEMENT_BAIT")).toHaveLength(1);
    expect(fromPolicyChecks).toBe(checkEngagementBait);
  });
});
