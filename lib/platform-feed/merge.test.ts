import { describe, expect, it } from "vitest";
import {
  filterPlanItems,
  mergeAndDeduplicatePlanItems,
  summarizePlanItems,
} from "./merge";
import type { PlanItem, PlatformFeedItem } from "./types";

function makePostPilotItem(overrides: Partial<PlanItem> = {}): PlanItem {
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
    title: "Bài đăng từ PostPilot",
    captionExcerpt: "Nội dung từ PostPilot",
    fullCaption: "Nội dung từ PostPilot",
    thumbnailUrl: null,
    permalink: null,
    externalId: "987654321",
    contentItemId: "item-1",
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

describe("lib/platform-feed/merge — gộp, khử trùng và lọc bài Kế hoạch", () => {
  it("khử trùng bài PostPilot với bài Facebook có dạng {pageId}_{postId} và bổ sung permalink/thumbnail", () => {
    const ppItem = makePostPilotItem({
      platform: "facebook",
      externalId: "987654321",
      thumbnailUrl: null,
      permalink: null,
    });
    const extItems: PlatformFeedItem[] = [
      {
        platform: "facebook",
        externalId: "111222333_987654321",
        postedAt: "2026-12-06T02:00:00.000Z",
        status: "published",
        kind: "image",
        thumbnailUrl: "https://cdn.example.com/fb-thumb.jpg",
        caption: "Nội dung từ PostPilot",
        permalink: "https://facebook.com/page/posts/987654321",
        source: "external",
      },
      {
        platform: "facebook",
        externalId: "111222333_555555555",
        postedAt: "2026-12-06T04:30:00.000Z",
        status: "published",
        kind: "carousel",
        thumbnailUrl: "https://cdn.example.com/external.jpg",
        caption: "Bài đăng tay ngoài công cụ",
        permalink: "https://facebook.com/page/posts/555555555",
        source: "external",
      },
    ];

    const merged = mergeAndDeduplicatePlanItems([ppItem], extItems);
    expect(merged).toHaveLength(2);

    const first = merged[0];
    expect(first.source).toBe("postpilot");
    expect(first.permalink).toBe("https://facebook.com/page/posts/987654321");
    expect(first.thumbnailUrl).toBe("https://cdn.example.com/fb-thumb.jpg");

    const second = merged[1];
    expect(second.source).toBe("external");
    expect(second.externalId).toBe("111222333_555555555");
    expect(second.timeLabel).toBe("11:30");
    expect(second.kind).toBe("carousel");
  });

  it("lọc đúng theo nền tảng và loại nội dung (Ảnh gồm image + carousel, Video chỉ video)", () => {
    const items: PlanItem[] = [
      makePostPilotItem({ id: "1", platform: "facebook", kind: "image" }),
      makePostPilotItem({ id: "2", platform: "instagram", kind: "carousel" }),
      makePostPilotItem({ id: "3", platform: "tiktok", kind: "video" }),
      makePostPilotItem({ id: "4", platform: "instagram", kind: "video" }),
    ];

    expect(filterPlanItems(items, { platform: "all", contentType: "all" })).toHaveLength(4);
    expect(
      filterPlanItems(items, { platform: "instagram", contentType: "all" }).map((i) => i.id),
    ).toEqual(["2", "4"]);
    expect(
      filterPlanItems(items, { platform: "all", contentType: "image" }).map((i) => i.id),
    ).toEqual(["1", "2"]);
    expect(
      filterPlanItems(items, { platform: "all", contentType: "video" }).map((i) => i.id),
    ).toEqual(["3", "4"]);
    expect(
      filterPlanItems(items, { platform: "tiktok", contentType: "image" }),
    ).toHaveLength(0);
  });

  it("summarizePlanItems đếm đúng bài đã lên lịch, đã đăng, lỗi và theo từng nền tảng", () => {
    const items: PlanItem[] = [
      makePostPilotItem({ id: "1", platform: "facebook", status: "published" }),
      makePostPilotItem({ id: "2", platform: "instagram", status: "scheduled" }),
      makePostPilotItem({ id: "3", platform: "tiktok", status: "running" }),
      makePostPilotItem({ id: "4", platform: "facebook", status: "failed" }),
    ];

    const summary = summarizePlanItems(items);
    expect(summary).toEqual({
      total: 4,
      scheduled: 2,
      published: 1,
      failed: 1,
      byPlatform: {
        facebook: 2,
        instagram: 1,
        tiktok: 1,
      },
    });
  });

  it("suy ra permalink Facebook khi bài PostPilot đã đăng không có trong feed nền tảng và khớp TikTok qua publishId", () => {
    const fbPost = makePostPilotItem({
      id: "pp:fb:1",
      platform: "facebook",
      kind: "image",
      status: "published",
      externalId: "111_222",
      permalink: null,
    });
    const fbVideo = makePostPilotItem({
      id: "pp:fb:2",
      platform: "facebook",
      kind: "video",
      status: "published",
      externalId: "999888777",
      permalink: null,
    });
    const ttPost = makePostPilotItem({
      id: "pp:tt:1",
      platform: "tiktok",
      kind: "video",
      status: "published",
      externalId: "pub-other",
      publishId: "tt_vid_123",
      permalink: null,
    });
    const externalItems: PlatformFeedItem[] = [
      {
        platform: "tiktok",
        externalId: "tt_vid_123",
        postedAt: "2026-12-06T02:00:00.000Z",
        status: "published",
        kind: "video",
        thumbnailUrl: null,
        caption: "Video TikTok",
        permalink: "https://www.tiktok.com/@shop/video/123",
        source: "external",
      },
      {
        platform: "facebook",
        externalId: "555_666",
        postedAt: "2026-12-06T03:00:00.000Z",
        status: "published",
        kind: "image",
        thumbnailUrl: null,
        caption: "Link độc hại",
        permalink: "javascript:alert(1)",
        source: "external",
      },
    ];

    const merged = mergeAndDeduplicatePlanItems([fbPost, fbVideo, ttPost], externalItems);
    expect(merged.find((i) => i.id === "pp:fb:1")?.permalink).toBe(
      "https://www.facebook.com/111_222",
    );
    expect(merged.find((i) => i.id === "pp:fb:2")?.permalink).toBe(
      "https://www.facebook.com/watch/?v=999888777",
    );
    expect(merged.find((i) => i.id === "pp:tt:1")?.permalink).toBe(
      "https://www.tiktok.com/@shop/video/123",
    );
    // Bài external FB có link javascript: bị loại bỏ và thay bằng fallback hợp lệ
    expect(merged.find((i) => i.id === "ext:facebook:555_666")?.permalink).toBe(
      "https://www.facebook.com/555_666",
    );
  });
});
