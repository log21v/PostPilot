import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { fetchFacebookPageFeed } from "./facebook";
import { fetchInstagramMediaFeed, fetchInstagramMediaPermalink } from "./instagram";
import { fetchTikTokVideoFeed } from "./tiktok";

const RANGE_START = "2026-12-01T00:00:00.000Z";
const RANGE_END = "2027-01-01T00:00:00.000Z";

describe("lib/platform-feed — chuẩn hóa dữ liệu 3 nền tảng, lỗi thiếu quyền và timeout", () => {
  it("Facebook: đọc published_posts + scheduled_posts, gửi token qua Bearer header (không trên URL)", async () => {
    const calls: Array<{ url: string; auth: string | null }> = [];
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      calls.push({ url, auth: headers.get("authorization") });

      if (url.includes("/published_posts")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "12345_1",
                created_time: "2026-12-06T03:00:00+0000",
                message: "Bài viết Facebook đã đăng",
                full_picture: "https://cdn.fb.test/img1.jpg",
                permalink_url: "https://facebook.com/12345/posts/1",
                attachments: { data: [{ media_type: "album" }] },
              },
              {
                // Ngoài khoảng thời gian -> bị lọc bỏ
                id: "12345_old",
                created_time: "2026-10-01T03:00:00+0000",
                message: "Bài cũ",
              },
            ],
          }),
          { status: 200 },
        );
      }

      return new Response(
        JSON.stringify({
          data: [
            {
              id: "12345_2",
              scheduled_publish_time: Math.floor(Date.parse("2026-12-10T09:00:00.000Z") / 1000),
              message: "Bài hẹn giờ trực tiếp trên Meta",
              full_picture: "https://cdn.fb.test/vid2.jpg",
              attachments: { data: [{ media_type: "video_inline" }] },
            },
          ],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const result = await fetchFacebookPageFeed(
      {
        pageId: "12345",
        accessToken: "fb_secret_token",
        startUtcIso: RANGE_START,
        endUtcIso: RANGE_END,
        version: "v25.0",
      },
      { fetch: fakeFetch },
    );

    expect(result.issue).toBeNull();
    expect(result.items).toHaveLength(2);
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.url).not.toContain("fb_secret_token");
      expect(call.auth).toBe("Bearer fb_secret_token");
    }

    const published = result.items.find((i) => i.externalId === "12345_1");
    expect(published?.status).toBe("published");
    expect(published?.kind).toBe("carousel");
    expect(published?.source).toBe("external");

    const scheduled = result.items.find((i) => i.externalId === "12345_2");
    expect(scheduled?.status).toBe("scheduled");
    expect(scheduled?.kind).toBe("video");
  });

  it("Facebook: lỗi thiếu quyền pages_read_engagement → trả issue missing_scope, không crash", async () => {
    const fakeFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            message: "(#200) Requires pages_read_engagement permission",
            type: "OAuthException",
            code: 200,
          },
        }),
        { status: 403 },
      ),
    ) as unknown as typeof fetch;

    const result = await fetchFacebookPageFeed(
      {
        pageId: "12345",
        accessToken: "fb_token",
        startUtcIso: RANGE_START,
        endUtcIso: RANGE_END,
        version: "v25.0",
      },
      { fetch: fakeFetch },
    );

    expect(result.items).toEqual([]);
    expect(result.issue?.platform).toBe("facebook");
    expect(result.issue?.reason).toBe("missing_scope");
    expect(result.issue?.message).toContain("Facebook");
  });

  it("Instagram: chuẩn hóa IMAGE, CAROUSEL_ALBUM, VIDEO và gửi token trong Bearer header", async () => {
    let seenUrl = "";
    let seenAuth: string | null = null;
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      seenUrl = String(input);
      seenAuth = new Headers(init?.headers).get("authorization");
      return new Response(
        JSON.stringify({
          data: [
            {
              id: "ig_1",
              caption: "Ảnh IG đẹp",
              media_type: "IMAGE",
              media_url: "https://cdn.ig.test/1.jpg",
              permalink: "https://instagram.com/p/1",
              timestamp: "2026-12-08T05:00:00+0000",
            },
            {
              id: "ig_2",
              caption: "Reels IG",
              media_type: "VIDEO",
              media_url: "https://cdn.ig.test/2.mp4",
              thumbnail_url: "https://cdn.ig.test/2-thumb.jpg",
              permalink: "https://instagram.com/reel/2",
              timestamp: "2026-12-09T05:00:00+0000",
            },
            {
              id: "ig_3",
              caption: "Carousel IG",
              media_type: "CAROUSEL_ALBUM",
              media_url: "https://cdn.ig.test/3.jpg",
              permalink: "https://instagram.com/p/3",
              timestamp: "2026-12-10T05:00:00+0000",
            },
          ],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const result = await fetchInstagramMediaFeed(
      {
        igId: "999888",
        accessToken: "ig_secret_token",
        startUtcIso: RANGE_START,
        endUtcIso: RANGE_END,
        version: "v25.0",
      },
      { fetch: fakeFetch },
    );

    expect(seenUrl).not.toContain("ig_secret_token");
    expect(seenAuth).toBe("Bearer ig_secret_token");
    expect(result.issue).toBeNull();
    expect(result.items).toHaveLength(3);
    expect(result.items[0].kind).toBe("image");
    expect(result.items[1].kind).toBe("video");
    expect(result.items[1].thumbnailUrl).toBe("https://cdn.ig.test/2-thumb.jpg");
    expect(result.items[2].kind).toBe("carousel");
  });

  it("TikTok: chuẩn hóa /v2/video/list/, phân trang cursor và báo thiếu quyền video.list", async () => {
    // 1. Thiếu video.list trong grantedScope → báo banner ngay mà không gọi API
    const noopFetch = vi.fn() as unknown as typeof fetch;
    const missingScopeRes = await fetchTikTokVideoFeed(
      {
        accessToken: "tt_token",
        grantedScope: "user.info.basic,video.publish",
        startUtcIso: RANGE_START,
        endUtcIso: RANGE_END,
      },
      { fetch: noopFetch },
    );
    expect(noopFetch).not.toHaveBeenCalled();
    expect(missingScopeRes.issue?.reason).toBe("missing_scope");
    expect(missingScopeRes.issue?.canReconnectViaOAuth).toBe(true);

    // 2. Có đủ video.list → đọc qua 2 trang cursor
    let pageCalls = 0;
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      pageCalls += 1;
      expect(String(input)).toContain("/v2/video/list/");
      expect(String(input)).not.toContain("tt_secret_token");
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer tt_secret_token");

      if (pageCalls === 1) {
        return new Response(
          JSON.stringify({
            data: {
              videos: [
                {
                  id: "tt_v1",
                  cover_image_url: "https://cdn.tt.test/v1.jpg",
                  create_time: Math.floor(Date.parse("2026-12-12T10:00:00.000Z") / 1000),
                  share_url: "https://www.tiktok.com/@shop/video/1",
                  video_description: "Video TikTok 1",
                },
              ],
              has_more: true,
              cursor: 1700000001,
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
                id: "tt_v2",
                cover_image_url: "https://cdn.tt.test/v2.jpg",
                create_time: Math.floor(Date.parse("2026-12-05T10:00:00.000Z") / 1000),
                share_url: "https://www.tiktok.com/@shop/video/2",
                video_description: "Video TikTok 2",
              },
            ],
            has_more: false,
          },
          error: { code: "ok" },
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const okRes = await fetchTikTokVideoFeed(
      {
        accessToken: "tt_secret_token",
        grantedScope: "user.info.basic,video.publish,video.list",
        startUtcIso: RANGE_START,
        endUtcIso: RANGE_END,
      },
      { fetch: fakeFetch },
    );
    expect(pageCalls).toBe(2);
    expect(okRes.issue).toBeNull();
    expect(okRes.items).toHaveLength(2);
    expect(okRes.items[0].kind).toBe("video");
    expect(okRes.items[0].permalink).toBe("https://www.tiktok.com/@shop/video/1");
  });

  it("timeout không phá trang ở cả 3 nền tảng", async () => {
    const timeoutError = new Error("The operation was aborted due to timeout");
    timeoutError.name = "TimeoutError";
    const failingFetch = vi.fn(async () => {
      throw timeoutError;
    }) as unknown as typeof fetch;

    const [fb, ig, tt] = await Promise.all([
      fetchFacebookPageFeed(
        {
          pageId: "12345",
          accessToken: "t",
          startUtcIso: RANGE_START,
          endUtcIso: RANGE_END,
          version: "v25.0",
        },
        { fetch: failingFetch, timeoutMs: 50 },
      ),
      fetchInstagramMediaFeed(
        {
          igId: "12345",
          accessToken: "t",
          startUtcIso: RANGE_START,
          endUtcIso: RANGE_END,
          version: "v25.0",
        },
        { fetch: failingFetch, timeoutMs: 50 },
      ),
      fetchTikTokVideoFeed(
        {
          accessToken: "t",
          grantedScope: "user.info.basic,video.publish,video.list",
          startUtcIso: RANGE_START,
          endUtcIso: RANGE_END,
        },
        { fetch: failingFetch, timeoutMs: 50 },
      ),
    ]);

    expect(fb.items).toEqual([]);
    expect(fb.issue?.reason).toBe("timeout");
    expect(ig.items).toEqual([]);
    expect(ig.issue?.reason).toBe("timeout");
    expect(tt.items).toEqual([]);
    expect(tt.issue?.reason).toBe("timeout");
  });

  it("Instagram: lấy permalink theo mediaId qua Bearer header và nuốt lỗi khi thất bại", async () => {
    let seenUrl = "";
    let seenAuth: string | null = null;
    const okFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      seenUrl = String(input);
      seenAuth = new Headers(init?.headers).get("authorization");
      return new Response(
        JSON.stringify({
          id: "179000111222",
          permalink: "https://www.instagram.com/p/ABC123xyz/",
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const permalink = await fetchInstagramMediaPermalink(
      {
        mediaId: "179000111222",
        accessToken: "ig_secret_token",
        version: "v25.0",
      },
      { fetch: okFetch },
    );

    expect(permalink).toBe("https://www.instagram.com/p/ABC123xyz/");
    expect(seenUrl).toBe("https://graph.facebook.com/v25.0/179000111222?fields=permalink");
    expect(seenUrl).not.toContain("ig_secret_token");
    expect(seenAuth).toBe("Bearer ig_secret_token");

    // HTTP 403 / timeout / link javascript: đều bị nuốt và trả null, không ném lỗi
    const errFetch = vi.fn(async () => new Response("Forbidden", { status: 403 })) as unknown as typeof fetch;
    await expect(
      fetchInstagramMediaPermalink(
        { mediaId: "179000111222", accessToken: "t", version: "v25.0" },
        { fetch: errFetch },
      ),
    ).resolves.toBeNull();

    const throwFetch = vi.fn(async () => {
      throw new Error("TimeoutError");
    }) as unknown as typeof fetch;
    await expect(
      fetchInstagramMediaPermalink(
        { mediaId: "179000111222", accessToken: "t", version: "v25.0" },
        { fetch: throwFetch, timeoutMs: 50 },
      ),
    ).resolves.toBeNull();

    const unsafeFetch = vi.fn(async () =>
      new Response(JSON.stringify({ permalink: "javascript:alert(1)" }), { status: 200 }),
    ) as unknown as typeof fetch;
    await expect(
      fetchInstagramMediaPermalink(
        { mediaId: "179000111222", accessToken: "t", version: "v25.0" },
        { fetch: unsafeFetch },
      ),
    ).resolves.toBeNull();
  });
});
