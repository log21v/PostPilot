import { describe, expect, it, vi } from "vitest";
import { fetchTikTokMetrics, normalizeTikTokPermalink } from "./tiktokMetrics";

const NOW = new Date("2026-12-06T12:00:00Z");

describe("fetchTikTokMetrics", () => {
  it("đọc view_count, like_count, comment_count, share_count khi có scope video.list; thiếu user.info.stats thì báo cờ", async () => {
    const calls: string[] = [];
    const fn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      calls.push(u);
      return new Response(
        JSON.stringify({
          data: {
            videos: [
              {
                id: "73001",
                view_count: 1200,
                like_count: 88,
                comment_count: 6,
                share_count: 4,
                share_url: "https://www.tiktok.com/@shop/video/73001",
              },
            ],
          },
          error: { code: "ok" },
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const res = await fetchTikTokMetrics({
      accessToken: "tt_tok",
      grantedScope: "user.info.basic,video.publish,video.list",
      videoIds: ["73001"],
      now: NOW,
      fetch: fn,
    });

    expect(res.tokenError).toBe(false);
    expect(res.missingVideoListScope).toBe(false);
    expect(res.missingStatsScope).toBe(true);
    expect(res.videos.get("73001")).toEqual({
      videoId: "73001",
      views: 1200,
      likes: 88,
      comments: 6,
      shares: 4,
      permalink: "https://www.tiktok.com/@shop/video/73001",
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("/v2/video/query/");
  });

  it("có scope user.info.stats thì lấy follower_count", async () => {
    const fn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("/v2/user/info/")) {
        return new Response(
          JSON.stringify({ data: { user: { open_id: "o1", follower_count: 540 } }, error: { code: "ok" } }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: { videos: [] }, error: { code: "ok" } }), { status: 200 });
    }) as unknown as typeof fetch;

    const res = await fetchTikTokMetrics({
      accessToken: "tt_tok",
      grantedScope: "user.info.basic,user.info.stats,video.list",
      videoIds: [],
      now: NOW,
      fetch: fn,
    });

    expect(res.missingStatsScope).toBe(false);
    expect(res.accountPoints).toEqual([
      { platform: "tiktok", metric: "followers_total", day: "2026-12-06", value: 540 },
    ]);
  });

  it("normalizeTikTokPermalink chỉ nhận https tiktok.com", () => {
    expect(normalizeTikTokPermalink("https://www.tiktok.com/@a/video/1")).toBe("https://www.tiktok.com/@a/video/1");
    expect(normalizeTikTokPermalink("https://evil.example.com/x")).toBeNull();
  });
});
