import { describe, expect, it } from "vitest";
import {
  buildResultsView,
  formatCount,
  formatVnDateTime,
  parseChannelFilter,
  parseRangeDays,
  postLabel,
  vnDayKey,
  type PublishedPost,
  type SnapshotRow,
} from "./summary";

const NOW = new Date("2026-12-06T12:00:00Z"); // 19:00 6/12 giờ VN

function post(id: string, channel: PublishedPost["channel"], publishedAt: string, text = `Bài ${id}`): PublishedPost {
  return { recordId: id, channel, publishedAt, text, assetId: null };
}

function snap(id: string, capturedAt: string, v: Partial<SnapshotRow> = {}): SnapshotRow {
  return {
    recordId: id,
    capturedAt,
    views: null,
    reach: null,
    likes: null,
    comments: null,
    shares: null,
    saves: null,
    permalink: null,
    ...v,
  };
}

describe("buildResultsView", () => {
  const posts = [
    post("fb1", "facebook", "2026-12-06T11:26:59Z"),
    post("ig1", "instagram", "2026-12-06T11:26:52Z"),
    post("tt1", "tiktok", "2026-12-06T11:26:17Z"),
    post("fb2", "facebook", "2026-12-02T07:57:10Z"),
    post("old", "facebook", "2026-10-01T00:00:00Z"),
  ];
  const snapshots = [
    snap("fb1", "2026-12-06T11:30:00Z", { likes: 1, comments: 0, shares: 0 }),
    snap("fb1", "2026-12-06T11:50:00Z", { likes: 3, comments: 1, shares: 0, permalink: "https://www.facebook.com/reel/1/" }),
    snap("ig1", "2026-12-06T11:50:00Z", { likes: 2, comments: 0 }),
  ];

  it("lấy bản mới nhất mỗi bài, cộng các số đã biết, null khác 0", () => {
    const view = buildResultsView({ posts, snapshots, channel: "all", days: 28, now: NOW });
    expect(view.posts.map((p) => p.recordId)).toEqual(["fb1", "ig1", "tt1", "fb2"]);
    const fb1 = view.posts[0];
    expect(fb1).toMatchObject({ likes: 3, comments: 1, shares: 0, interactions: 4, permalink: "https://www.facebook.com/reel/1/" });
    expect(view.posts[3]).toMatchObject({ interactions: null, capturedAt: null });
    expect(view.totals).toEqual({ posts: 4, measured: 2, views: null, interactions: 6, likes: 5, comments: 1, shares: 0 });
    expect(view.lastCapturedAt).toBe("2026-12-06T11:50:00Z");
    expect(view.fewPosts).toBe(true);
  });

  it("chia theo kênh, đánh dấu kênh không đọc được lượt xem (TikTok luôn chưa có)", () => {
    const view = buildResultsView({ posts, snapshots, channel: "all", days: 28, now: NOW });
    expect(view.byChannel.map((c) => [c.channel, c.posts, c.interactions])).toEqual([
      ["facebook", 2, 4],
      ["instagram", 1, 2],
      ["tiktok", 1, null],
    ]);
    expect(view.viewsUnavailable).toEqual(["facebook", "instagram", "tiktok"]);
  });

  it("có lượt xem thì không báo thiếu", () => {
    const view = buildResultsView({
      posts: [post("ig1", "instagram", "2026-12-06T11:26:52Z")],
      snapshots: [snap("ig1", "2026-12-06T11:50:00Z", { views: 12, likes: 1 })],
      channel: "all",
      days: 7,
      now: NOW,
    });
    expect(view.viewsUnavailable).toEqual([]);
    expect(view.totals.views).toBe(12);
  });

  it("lọc theo kênh và khoảng ngày; chuỗi ngày đủ số ngày, đếm theo giờ VN", () => {
    const view = buildResultsView({ posts, snapshots, channel: "facebook", days: 7, now: NOW });
    expect(view.posts.map((p) => p.recordId)).toEqual(["fb1", "fb2"]);
    expect(view.daily).toHaveLength(7);
    expect(view.rangeStartKey).toBe("2026-11-30");
    expect(view.rangeEndKey).toBe("2026-12-06");
    expect(view.daily.find((d) => d.dayKey === "2026-12-06")).toEqual({ dayKey: "2026-12-06", posts: 1, interactions: 4 });
    expect(view.daily.find((d) => d.dayKey === "2026-12-02")?.posts).toBe(1);
  });

  it("bài đăng 23:30 giờ VN (16:30 UTC) tính vào đúng ngày VN", () => {
    expect(vnDayKey("2026-12-05T17:30:00Z")).toBe("2026-12-06");
    expect(vnDayKey("2026-12-05T16:59:00Z")).toBe("2026-12-05");
  });
});

describe("helper", () => {
  it("parse bộ lọc từ URL, giá trị lạ về mặc định", () => {
    expect(parseChannelFilter("instagram")).toBe("instagram");
    expect(parseChannelFilter("x")).toBe("all");
    expect(parseChannelFilter(["facebook"])).toBe("all");
    expect(parseRangeDays("7")).toBe(7);
    expect(parseRangeDays("30")).toBe(28);
    expect(parseRangeDays(undefined)).toBe(28);
  });

  it("postLabel lấy dòng đầu có chữ và cắt gọn", () => {
    expect(postLabel("\n\n  Khoảnh khắc bình yên  \nDòng 2")).toBe("Khoảnh khắc bình yên");
    expect(postLabel("")).toBe("(Bài không có chữ)");
    expect(postLabel("a".repeat(100), 10)).toBe(`${"a".repeat(9)}…`);
  });

  it("định dạng số và giờ kiểu Việt Nam", () => {
    expect(formatCount(null)).toBe("–");
    expect(formatCount(1234)).toBe("1.234");
    expect(formatVnDateTime("2026-12-06T11:26:59Z")).toBe("18:26, 6/12/2026");
  });
});
