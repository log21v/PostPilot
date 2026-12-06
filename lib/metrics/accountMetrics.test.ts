import { describe, expect, it, vi } from "vitest";
import { fetchFacebookPageMetrics, fetchInstagramAccountMetrics } from "./accountMetrics";

const NOW = new Date("2026-12-06T12:00:00Z");

describe("fetchFacebookPageMetrics", () => {
  it("gọi từng metric riêng, bỏ qua metric #100 và vẫn giữ các metric khác + followers_total", async () => {
    const calls: string[] = [];
    const fn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      calls.push(u);
      if (u.includes("?fields=followers_count,fan_count")) {
        return new Response(JSON.stringify({ followers_count: 1500, fan_count: 1480 }), { status: 200 });
      }
      if (u.includes("metric=page_media_view&")) {
        return new Response(
          JSON.stringify({
            data: [{ name: "page_media_view", values: [{ value: 300, end_time: "2026-12-05T08:00:00+0000" }] }],
          }),
          { status: 200 },
        );
      }
      if (u.includes("metric=page_total_media_view_unique&")) {
        return new Response(JSON.stringify({ error: { code: 100 } }), { status: 400 });
      }
      if (u.includes("metric=page_daily_follows_unique&")) {
        return new Response(
          JSON.stringify({
            data: [{ name: "page_daily_follows_unique", values: [{ value: 12, end_time: "2026-12-06T08:00:00+0000" }] }],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    }) as unknown as typeof fetch;

    const res = await fetchFacebookPageMetrics({
      pageId: "12345",
      accessToken: "fb_tok",
      version: "v27.0",
      days: 7,
      now: NOW,
      fetch: fn,
    });

    expect(res.insightsDenied).toBe(false);
    expect(res.tokenError).toBe(false);
    expect(res.points).toContainEqual({ platform: "facebook", metric: "followers_total", day: "2026-12-06", value: 1500 });
    expect(res.points).toContainEqual({ platform: "facebook", metric: "views", day: "2026-12-05", value: 300 });
    expect(res.points).toContainEqual({ platform: "facebook", metric: "followers_new", day: "2026-12-06", value: 12 });
    expect(calls.length).toBe(5);
  });

  it("bật insightsDenied khi Page insights trả lỗi quyền 200", async () => {
    const fn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("?fields=")) return new Response(JSON.stringify({ followers_count: 100 }), { status: 200 });
      return new Response(JSON.stringify({ error: { code: 200 } }), { status: 403 });
    }) as unknown as typeof fetch;

    const res = await fetchFacebookPageMetrics({
      pageId: "12345",
      accessToken: "fb_tok",
      version: "v27.0",
      days: 7,
      now: NOW,
      fetch: fn,
    });
    expect(res.insightsDenied).toBe(true);
  });
});

describe("fetchInstagramAccountMetrics", () => {
  it("lấy followers_count, fallback total_value khi time_series báo #100, giới hạn follower_count <= 30 ngày", async () => {
    const calls: string[] = [];
    const fn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      calls.push(u);
      if (u.includes("?fields=followers_count,media_count")) {
        return new Response(JSON.stringify({ followers_count: 820, media_count: 45 }), { status: 200 });
      }
      if (u.includes("metric=views") && u.includes("metric_type=time_series")) {
        return new Response(JSON.stringify({ error: { code: 100 } }), { status: 400 });
      }
      if (u.includes("metric=views") && u.includes("metric_type=total_value")) {
        return new Response(JSON.stringify({ data: [{ name: "views", total_value: { value: 450 } }] }), { status: 200 });
      }
      if (u.includes("metric=follower_count")) {
        return new Response(
          JSON.stringify({
            data: [{ name: "follower_count", values: [{ value: 5, end_time: "2026-12-06T08:00:00+0000" }] }],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    }) as unknown as typeof fetch;

    const res = await fetchInstagramAccountMetrics({
      igUserId: "998877",
      accessToken: "ig_tok",
      version: "v27.0",
      days: 90,
      now: NOW,
      fetch: fn,
    });

    expect(res.insightsDenied).toBe(false);
    expect(res.points).toContainEqual({ platform: "instagram", metric: "followers_total", day: "2026-12-06", value: 820 });
    expect(res.points).toContainEqual({ platform: "instagram", metric: "views", day: "2026-12-06", value: 450 });
    expect(res.points).toContainEqual({ platform: "instagram", metric: "followers_new", day: "2026-12-06", value: 5 });
    // follower_count chỉ gọi đúng 1 cửa sổ 30 ngày dù days=90
    const followerCalls = calls.filter((c) => c.includes("metric=follower_count"));
    expect(followerCalls).toHaveLength(1);
  });
});
