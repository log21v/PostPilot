import { describe, expect, it } from "vitest";
import {
  buildResultsView,
  buildSparklinePath,
  computePercentChange,
  formatCount,
  formatVnDateTime,
  formatVnTime,
  parseChannelFilter,
  parseRangeDays,
  postLabel,
  vnDayKey,
  type AccountDailyRow,
  type PublishedPost,
  type SnapshotRow,
} from "./summary";

const NOW = new Date("2026-12-06T12:00:00Z"); // 19:00 6/12 giờ VN

function post(id: string, channel: PublishedPost["channel"], publishedAt: string, text = `Bài ${id}`, isVideo = false): PublishedPost {
  return { recordId: id, channel, publishedAt, text, assetId: null, isVideo };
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
    post("fb1", "facebook", "2026-12-06T11:26:59Z", "Bài fb1", true),
    post("ig1", "instagram", "2026-12-06T11:26:52Z"),
    post("tt1", "tiktok", "2026-12-06T11:26:17Z", "Bài tt1", true),
    post("fb2", "facebook", "2026-12-02T07:57:10Z"),
    post("old", "facebook", "2026-10-01T00:00:00Z"),
  ];
  const snapshots = [
    snap("fb1", "2026-12-06T11:30:00Z", { likes: 1, comments: 0, shares: 0 }),
    snap("fb1", "2026-12-06T11:50:00Z", { likes: 3, comments: 1, shares: 0, reach: 50, permalink: "https://www.facebook.com/reel/1/" }),
    snap("ig1", "2026-12-06T11:50:00Z", { likes: 2, comments: 0 }),
  ];

  it("lấy bản mới nhất mỗi bài, cộng các số đã biết, null khác 0", () => {
    const view = buildResultsView({ posts, snapshots, channel: "all", days: 28, now: NOW });
    expect(view.posts.map((p) => p.recordId)).toEqual(["fb1", "ig1", "tt1", "fb2"]);
    const fb1 = view.posts[0];
    expect(fb1).toMatchObject({ likes: 3, comments: 1, shares: 0, reach: 50, interactions: 4, permalink: "https://www.facebook.com/reel/1/" });
    expect(view.posts[3]).toMatchObject({ interactions: null, capturedAt: null });
    expect(view.totals).toEqual({
      posts: 4,
      videos: 2,
      measured: 2,
      views: null,
      reach: 50,
      interactions: 6,
      likes: 5,
      comments: 1,
      shares: 0,
    });
    expect(view.lastCapturedAt).toBe("2026-12-06T11:50:00Z");
    expect(view.fewPosts).toBe(true);
  });

  it("tích hợp accountDaily để dựng KPI người theo dõi, lượt xem và % thay đổi so với kỳ trước", () => {
    const accountDaily: AccountDailyRow[] = [
      { platform: "facebook", metric: "followers_total", day: "2026-12-06", value: 1200 },
      { platform: "facebook", metric: "views", day: "2026-12-05", value: 150 },
      { platform: "facebook", metric: "views", day: "2026-12-06", value: 150 },
      // Kỳ trước (7 ngày trước 2026-11-30 → 2026-11-23..2026-11-29)
      { platform: "facebook", metric: "views", day: "2026-11-25", value: 200 },
      { platform: "facebook", metric: "followers_new", day: "2026-12-06", value: 15 },
      { platform: "facebook", metric: "followers_new", day: "2026-11-26", value: 10 },
    ];
    const view = buildResultsView({ posts, snapshots, accountDaily, channel: "facebook", days: 7, now: NOW });
    const viewsKpi = view.kpis.find((k) => k.key === "views");
    const folKpi = view.kpis.find((k) => k.key === "followers");
    expect(viewsKpi).toMatchObject({ value: 300, changePct: 50 });
    expect(folKpi).toMatchObject({ value: 1200, changePct: 50 });
    expect(folKpi?.subtitle).toContain("+15 mới");
  });

  it("lọc theo kênh và khoảng ngày; chuỗi ngày đủ số ngày, đếm theo giờ VN", () => {
    const view = buildResultsView({ posts, snapshots, channel: "facebook", days: 7, now: NOW });
    expect(view.posts.map((p) => p.recordId)).toEqual(["fb1", "fb2"]);
    expect(view.daily).toHaveLength(7);
    expect(view.rangeStartKey).toBe("2026-11-30");
    expect(view.rangeEndKey).toBe("2026-12-06");
    expect(view.daily.find((d) => d.dayKey === "2026-12-06")).toMatchObject({ dayKey: "2026-12-06", posts: 1, interactions: 4 });
    expect(view.daily.find((d) => d.dayKey === "2026-12-02")?.posts).toBe(1);
  });

  it("bài đăng 23:30 giờ VN (16:30 UTC) tính vào đúng ngày VN", () => {
    expect(vnDayKey("2026-12-05T17:30:00Z")).toBe("2026-12-06");
    expect(vnDayKey("2026-12-05T16:59:00Z")).toBe("2026-12-05");
  });
});

describe("computePercentChange & buildSparklinePath", () => {
  it("tính % thay đổi chính xác và trả null khi thiếu dữ liệu hoặc kỳ trước = 0", () => {
    expect(computePercentChange(150, 100)).toBe(50);
    expect(computePercentChange(75, 100)).toBe(-25);
    expect(computePercentChange(100, 100)).toBe(0);
    expect(computePercentChange(50, 0)).toBeNull();
    expect(computePercentChange(null, 100)).toBeNull();
    expect(computePercentChange(100, null)).toBeNull();
  });

  it("dựng đường sparkline SVG từ chuỗi ngày và xử lý chuỗi rỗng/null", () => {
    expect(buildSparklinePath([null, null])).toEqual({ linePath: "", areaPath: "", hasData: false });

    const single = buildSparklinePath([10], 100, 28);
    expect(single.hasData).toBe(true);
    expect(single.linePath).toContain("M 0");

    const series = buildSparklinePath([0, 10, 5, 20], 100, 28, 4);
    expect(series.hasData).toBe(true);
    expect(series.linePath.startsWith("M 0")).toBe(true);
    expect(series.areaPath.endsWith("Z")).toBe(true);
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
    expect(formatCount(null)).toBe("—");
    expect(formatCount(1234)).toBe("1.234");
    expect(formatVnDateTime("2026-12-06T11:26:59Z")).toBe("18:26, 6/12/2026");
    expect(formatVnTime("2026-12-06T11:26:59Z")).toBe("18:26");
  });
});
