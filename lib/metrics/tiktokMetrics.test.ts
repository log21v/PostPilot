import { describe, expect, it, vi } from "vitest";
import {
  TIKTOK_PRIVATE_SANDBOX_NOTE,
  classifyTikTokMetricsError,
  fetchTikTokMetrics,
  formatSyncNoteForDisplay,
  isValidTikTokVideoId,
  matchTikTokVideoForPost,
  normalizeTikTokPermalink,
} from "./tiktokMetrics";

const NOW = new Date("2026-12-06T12:00:00Z");
const RECENT_EPOCH = Math.floor(Date.parse("2026-12-01T10:00:00Z") / 1000);
const OLD_EPOCH = Math.floor(Date.parse("2026-06-01T10:00:00Z") / 1000);

describe("fetchTikTokMetrics", () => {
  it("ưu tiên gọi video/list (fields ở query string, phân trang cursor, lọc 90 ngày) và không gọi video/query nếu đã đủ ID", async () => {
    const calls: { url: string; headers: Record<string, string>; body: unknown }[] = [];
    const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      const parsedBody = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({
        url: u,
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: parsedBody,
      });

      if (u.includes("/v2/video/list/")) {
        if (!parsedBody?.cursor) {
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
                    create_time: RECENT_EPOCH,
                    title: "Video 1",
                    share_url: "https://www.tiktok.com/@shop/video/73001",
                  },
                ],
                cursor: 1733047200000,
                has_more: true,
              },
              error: { code: "ok" },
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            data: {
              videos: [
                {
                  id: "73002",
                  view_count: 9999,
                  like_count: 100,
                  comment_count: 10,
                  share_count: 5,
                  create_time: OLD_EPOCH, // > 90 ngày → bị lọc bỏ
                  share_url: "https://www.tiktok.com/@shop/video/73002",
                },
              ],
              cursor: 1700000000000,
              has_more: true,
            },
            error: { code: "ok" },
          }),
          { status: 200 },
        );
      }
      throw new Error(`Unexpected URL: ${u}`);
    }) as unknown as typeof fetch;

    const res = await fetchTikTokMetrics({
      accessToken: "tt_secret_tok",
      grantedScope: "user.info.basic,video.publish,video.list",
      videoIds: ["73001"],
      now: NOW,
      fetch: fn,
    });

    expect(res.tokenError).toBe(false);
    expect(res.missingVideoListScope).toBe(false);
    expect(res.missingStatsScope).toBe(true);
    expect(res.errors).toEqual([]);
    expect(res.videos.size).toBe(1);
    expect(res.videos.get("73001")).toEqual({
      videoId: "73001",
      views: 1200,
      likes: 88,
      comments: 6,
      shares: 4,
      createTime: RECENT_EPOCH,
      title: "Video 1",
      permalink: "https://www.tiktok.com/@shop/video/73001",
    });

    expect(calls).toHaveLength(2);
    const parsedUrl = new URL(calls[0].url);
    expect(parsedUrl.pathname).toBe("/v2/video/list/");
    expect(parsedUrl.searchParams.get("fields")).toContain("id,view_count,like_count,comment_count,share_count,create_time");
    expect(calls[0].headers).toMatchObject({
      Authorization: "Bearer tt_secret_tok",
      "Content-Type": "application/json",
    });
    expect(calls[0].body).toEqual({ max_count: 20 });
    expect(calls[1].body).toEqual({ max_count: 20, cursor: 1733047200000 });
  });

  it("tách batch tối đa 20 video_id khi gọi video/query; url có fields ở query string và body đúng chuẩn", async () => {
    const queryCalls: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
    const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/v2/video/list/")) {
        return new Response(JSON.stringify({ data: { videos: [], has_more: false }, error: { code: "ok" } }), {
          status: 200,
        });
      }
      if (u.includes("/v2/video/query/")) {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        queryCalls.push({
          url: u,
          headers: (init?.headers ?? {}) as Record<string, string>,
          body,
        });
        const ids = ((body.filters as { video_ids: string[] })?.video_ids ?? []) as string[];
        return new Response(
          JSON.stringify({
            data: {
              videos: ids.map((id) => ({
                id,
                view_count: 10,
                like_count: 2,
                comment_count: 1,
                share_count: 0,
                create_time: RECENT_EPOCH,
              })),
            },
            error: { code: "ok" },
          }),
          { status: 200 },
        );
      }
      throw new Error(`Unexpected URL: ${u}`);
    }) as unknown as typeof fetch;

    const ids = Array.from({ length: 45 }, (_, i) => String(7300000000 + i));
    const res = await fetchTikTokMetrics({
      accessToken: "tt_tok",
      grantedScope: "video.list",
      videoIds: ids,
      now: NOW,
      fetch: fn,
    });

    expect(res.errors).toEqual([]);
    expect(res.videos.size).toBe(45);
    expect(queryCalls).toHaveLength(3);
    expect(((queryCalls[0].body.filters as { video_ids: string[] }).video_ids)).toHaveLength(20);
    expect(((queryCalls[1].body.filters as { video_ids: string[] }).video_ids)).toHaveLength(20);
    expect(((queryCalls[2].body.filters as { video_ids: string[] }).video_ids)).toHaveLength(5);

    const parsedUrl = new URL(queryCalls[0].url);
    expect(parsedUrl.pathname).toBe("/v2/video/query/");
    expect(parsedUrl.searchParams.get("fields")).toContain("id,view_count,like_count,comment_count,share_count,create_time");
    expect(queryCalls[0].body).not.toHaveProperty("fields");
    expect(queryCalls[0].headers).toMatchObject({
      Authorization: "Bearer tt_tok",
      "Content-Type": "application/json",
    });
  });

  it("không gửi publish_id (Sandbox SELF_ONLY) vào video/query; trả ghi chú nhẹ khi video/list rỗng", async () => {
    const calledUrls: string[] = [];
    const fn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      calledUrls.push(u);
      return new Response(JSON.stringify({ data: { videos: [], has_more: false }, error: { code: "ok" } }), {
        status: 200,
      });
    }) as unknown as typeof fetch;

    const res = await fetchTikTokMetrics({
      accessToken: "tt_tok",
      grantedScope: "user.info.basic,video.publish,video.list",
      videoIds: ["v_pub_file~v2-1.7300123456789"],
      now: NOW,
      fetch: fn,
    });

    expect(calledUrls).toHaveLength(1);
    expect(calledUrls[0]).toContain("/v2/video/list/");
    expect(res.tokenError).toBe(false);
    expect(res.errors).toEqual([TIKTOK_PRIVATE_SANDBOX_NOTE]);
  });

  it("phân loại lỗi scope_not_authorized / access_token_invalid / invalid_params / rate_limit_exceeded kèm mã gốc & log_id, không in token", async () => {
    const secretToken = "act.super_secret_token_do_not_leak";
    const cases = [
      {
        code: "scope_not_authorized",
        status: 403,
        logId: "log_scope_1",
        expectedKind: "scope_not_authorized",
        expectedSnippet: "chưa có quyền đọc danh sách video",
      },
      {
        code: "access_token_invalid",
        status: 401,
        logId: "log_tok_2",
        expectedKind: "access_token_invalid",
        expectedSnippet: "phiên kết nối hết hạn",
      },
      {
        code: "invalid_params",
        status: 400,
        logId: "log_param_3",
        expectedKind: "invalid_params",
        expectedSnippet: "tham số không hợp lệ",
      },
      {
        code: "rate_limit_exceeded",
        status: 429,
        logId: "log_rate_4",
        expectedKind: "rate_limit_exceeded",
        expectedSnippet: "tạm vượt giới hạn truy cập",
      },
    ] as const;

    for (const c of cases) {
      const classified = classifyTikTokMetricsError({ status: c.status, code: c.code, logId: c.logId });
      expect(classified.kind).toBe(c.expectedKind);
      expect(classified.message).toContain("TikTok: chưa đọc được số liệu");
      expect(classified.message).toContain(c.expectedSnippet);
      expect(classified.message).toContain(`mã ${c.code}`);
      expect(classified.message).toContain(`log_id ${c.logId}`);
      expect(classified.message).not.toContain(secretToken);

      const fn = vi.fn(async () =>
        new Response(
          JSON.stringify({ error: { code: c.code, message: "err", log_id: c.logId } }),
          { status: c.status },
        ),
      ) as unknown as typeof fetch;

      const res = await fetchTikTokMetrics({
        accessToken: secretToken,
        grantedScope: "video.list",
        videoIds: ["73001"],
        now: NOW,
        fetch: fn,
      });

      expect(res.errors[0]).toContain(c.expectedSnippet);
      expect(res.errors[0]).toContain(`mã ${c.code}`);
      expect(res.errors[0]).toContain(`log_id ${c.logId}`);
      expect(res.errors.join(" ")).not.toContain(secretToken);
      if (c.code === "access_token_invalid") expect(res.tokenError).toBe(true);
      if (c.code === "scope_not_authorized") expect(res.missingVideoListScope).toBe(true);
    }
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
      return new Response(JSON.stringify({ data: { videos: [], has_more: false }, error: { code: "ok" } }), {
        status: 200,
      });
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

  it("matchTikTokVideoForPost khớp theo video_id hoặc theo create_time cho publish_id", () => {
    const v1 = {
      videoId: "73001",
      views: 50,
      likes: 5,
      comments: 1,
      shares: 0,
      createTime: RECENT_EPOCH,
      title: "Test",
      permalink: null,
    };
    const map = new Map([[v1.videoId, v1]]);
    const used = new Set<string>();

    expect(matchTikTokVideoForPost({ platformPostId: "73001" }, map, [v1], used)?.videoId).toBe("73001");
    expect(
      matchTikTokVideoForPost(
        { platformPostId: "v_pub_file~v2-1.999", publishedAt: "2026-12-01T10:02:00Z" },
        map,
        [v1],
        new Set(),
      )?.videoId,
    ).toBe("73001");
  });

  it("isValidTikTokVideoId, normalizeTikTokPermalink và formatSyncNoteForDisplay hoạt động đúng", () => {
    expect(isValidTikTokVideoId("7300123456789")).toBe(true);
    expect(isValidTikTokVideoId("v_pub_file~v2-1.730012345")).toBe(false);

    expect(normalizeTikTokPermalink("https://www.tiktok.com/@a/video/1")).toBe("https://www.tiktok.com/@a/video/1");
    expect(normalizeTikTokPermalink("https://evil.example.com/x")).toBeNull();

    expect(formatSyncNoteForDisplay("TikTok video/query: lỗi invalid_params")).toBe(TIKTOK_PRIVATE_SANDBOX_NOTE);
    expect(formatSyncNoteForDisplay("TikTok: chưa đọc được số liệu (chưa có quyền)")).toBe(
      "TikTok: chưa đọc được số liệu (chưa có quyền)",
    );
  });
});
