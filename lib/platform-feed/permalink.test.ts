import { describe, expect, it } from "vitest";
import {
  collectPlatformLinksForDetail,
  deriveFacebookPermalink,
  isAllowedPlatformHost,
  isTikTokPrivateWithoutLink,
  sanitizePlatformPermalink,
} from "./permalink";
import type { PlanItem } from "./types";

function makePlanItem(overrides: Partial<PlanItem> = {}): PlanItem {
  return {
    id: "pp:job:1",
    source: "postpilot",
    platform: "facebook",
    status: "published",
    timestampIso: "2026-12-06T02:00:00.000Z",
    dateKey: "2026-12-06",
    timeLabel: "09:00",
    dateTimeLabel: "09:00, 06/12/2026",
    vnInputValue: "2026-12-06T09:00",
    kind: "image",
    title: "Bài đăng",
    captionExcerpt: "Nội dung bài đăng",
    fullCaption: "Nội dung bài đăng",
    thumbnailUrl: null,
    permalink: null,
    externalId: null,
    contentItemId: "content-1",
    variantId: "var-1",
    actorName: "Ngân",
    lastError: null,
    canModifySchedule: false,
    tiktokPrivacyLevel: null,
    siblingChannelCount: 1,
    preview: null,
    ...overrides,
  };
}

describe("lib/platform-feed/permalink — kiểm tra host, chống javascript:, suy ra FB & TikTok riêng tư", () => {
  it("chấp nhận các host nền tảng hợp lệ và domain con với HTTPS", () => {
    const validUrls = [
      "https://facebook.com/12345_67890",
      "https://www.facebook.com/page/posts/123",
      "https://m.facebook.com/watch/?v=999",
      "https://fb.com/12345",
      "https://www.fb.com/story.php?story_fbid=1&id=2",
      "https://instagram.com/p/ABC123/",
      "https://www.instagram.com/reel/XYZ789/",
      "https://tiktok.com/@shop/video/123456",
      "https://www.tiktok.com/@shop/video/123456",
      "https://vt.tiktok.com/ZS123456/",
      "https://vm.tiktok.com/ZM123456/",
    ];

    for (const url of validUrls) {
      expect(sanitizePlatformPermalink(url)).toBe(url);
    }
    expect(isAllowedPlatformHost("m.facebook.com")).toBe(true);
    expect(isAllowedPlatformHost("vt.tiktok.com")).toBe(true);
  });

  it("chặn javascript:, http:, data:, domain giả mạo và URL có thông tin đăng nhập", () => {
    const blockedUrls = [
      "javascript:alert(1)",
      "JAVASCRIPT:alert(document.cookie)",
      "  javascript:void(0)  ",
      "data:text/html,<script>alert(1)</script>",
      "http://www.facebook.com/12345",
      "http://www.instagram.com/p/ABC/",
      "https://evil.com/facebook.com",
      "https://facebook.com.evil.com/12345",
      "https://evilfacebook.com/12345",
      "https://instagram.com.attacker.net/p/1",
      "https://user:pass@www.facebook.com/12345",
      "https://www.facebook.com./12345",
      "",
      "   ",
      "not-a-url",
    ];

    for (const url of blockedUrls) {
      expect(sanitizePlatformPermalink(url)).toBeNull();
    }
  });

  it("suy ra liên kết Facebook cho post_id thường, pageId_postId và video ID", () => {
    expect(deriveFacebookPermalink("111222_333444", "image")).toBe(
      "https://www.facebook.com/111222_333444",
    );
    expect(deriveFacebookPermalink("987654321", "image")).toBe(
      "https://www.facebook.com/987654321",
    );
    expect(deriveFacebookPermalink("987654321", "carousel")).toBe(
      "https://www.facebook.com/987654321",
    );
    expect(deriveFacebookPermalink("555666777", "video")).toBe(
      "https://www.facebook.com/watch/?v=555666777",
    );
    expect(deriveFacebookPermalink("111222_555666777", "video")).toBe(
      "https://www.facebook.com/111222_555666777",
    );
    expect(deriveFacebookPermalink("123/../evil", "image")).toBeNull();
    expect(deriveFacebookPermalink("abc?x=1", "video")).toBeNull();
    expect(deriveFacebookPermalink("", "image")).toBeNull();
  });

  it("TikTok riêng tư (SELF_ONLY) không có liên kết công khai → hiển thị thông báo riêng tư thay vì nút", () => {
    const privateTikTok = makePlanItem({
      id: "pp:job:tt",
      platform: "tiktok",
      kind: "video",
      status: "published",
      permalink: null,
      tiktokPrivacyLevel: "SELF_ONLY",
    });

    expect(isTikTokPrivateWithoutLink(privateTikTok)).toBe(true);
    expect(collectPlatformLinksForDetail(privateTikTok, [privateTikTok])).toEqual([
      {
        platform: "tiktok",
        permalink: null,
        isTikTokPrivate: true,
      },
    ]);

    // Bài TikTok công khai nhưng chưa lấy được share_url -> ẩn nút, không hiện thông báo riêng tư
    const publicPendingLink = makePlanItem({
      id: "pp:job:tt2",
      platform: "tiktok",
      kind: "video",
      status: "published",
      permalink: null,
      tiktokPrivacyLevel: "PUBLIC_TO_EVERYONE",
    });
    expect(isTikTokPrivateWithoutLink(publicPendingLink)).toBe(false);
    expect(collectPlatformLinksForDetail(publicPendingLink, [publicPendingLink])).toEqual([]);
  });

  it("bài chung nhiều nền tảng trả về liên kết riêng cho từng nền tảng và lọc bỏ URL không hợp lệ", () => {
    const fbItem = makePlanItem({
      id: "pp:job:fb",
      platform: "facebook",
      contentItemId: "multi-1",
      permalink: "https://www.facebook.com/123_456",
    });
    const igItem = makePlanItem({
      id: "pp:job:ig",
      platform: "instagram",
      contentItemId: "multi-1",
      permalink: "https://www.instagram.com/p/CODE123/",
    });
    const ttPrivateItem = makePlanItem({
      id: "pp:job:tt",
      platform: "tiktok",
      kind: "video",
      contentItemId: "multi-1",
      permalink: "javascript:alert(1)",
      tiktokPrivacyLevel: "SELF_ONLY",
    });

    const entries = collectPlatformLinksForDetail(igItem, [fbItem, igItem, ttPrivateItem]);
    expect(entries).toEqual([
      {
        platform: "instagram",
        permalink: "https://www.instagram.com/p/CODE123/",
        isTikTokPrivate: false,
      },
      {
        platform: "facebook",
        permalink: "https://www.facebook.com/123_456",
        isTikTokPrivate: false,
      },
      {
        platform: "tiktok",
        permalink: null,
        isTikTokPrivate: true,
      },
    ]);
  });
});
