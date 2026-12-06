import { describe, expect, it, vi } from "vitest";
import {
  failureReason,
  fetchPostMetrics,
  normalizePermalink,
  readInsightValues,
} from "./graphMetrics";

type Reply = { status: number; body: unknown };

function fakeFetch(routes: Record<string, Reply>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, init });
    const key = Object.keys(routes).find((k) => u.includes(k));
    const reply = key ? routes[key] : { status: 404, body: { error: { code: 100 } } };
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

const TOKEN = "tok_secret_123";

describe("fetchPostMetrics – Facebook bài ảnh/chữ", () => {
  it("đọc cảm xúc, bình luận, chia sẻ; insights rỗng thì lượt xem null", async () => {
    const { fn, calls } = fakeFetch({
      "/insights?": { status: 200, body: { data: [] } },
      "?fields=": {
        status: 200,
        body: {
          permalink_url: "https://www.facebook.com/1/posts/2",
          reactions: { summary: { total_count: 7 } },
          comments: { summary: { total_count: 2 } },
          shares: { count: 3 },
        },
      },
    });
    const res = await fetchPostMetrics({ channel: "facebook", platformPostId: "111_222", accessToken: TOKEN, version: "v27.0", fetch: fn });
    expect(res).toEqual({
      ok: true,
      metrics: {
        views: null,
        reach: null,
        likes: 7,
        comments: 2,
        shares: 3,
        saves: null,
        permalink: "https://www.facebook.com/1/posts/2",
        insightsDenied: false,
      },
    });
    // Token chỉ ở header, không bao giờ trên URL.
    for (const c of calls) {
      expect(c.url).not.toContain(TOKEN);
      expect((c.init?.headers as Record<string, string>).authorization).toBe(`Bearer ${TOKEN}`);
    }
    expect(calls[0].url).toContain("https://graph.facebook.com/v27.0/111_222?fields=");
  });

  it("thiếu trường shares nghĩa là 0 lượt chia sẻ; có insights thì lấy lượt xem và tiếp cận", async () => {
    const { fn } = fakeFetch({
      "/insights?": {
        status: 200,
        body: {
          data: [
            { name: "post_media_view", values: [{ value: 195 }] },
            { name: "post_total_media_view_unique", values: [{ value: 37 }] },
          ],
        },
      },
      "?fields=": { status: 200, body: { reactions: { summary: { total_count: 0 } }, comments: { summary: { total_count: 0 } } } },
    });
    const res = await fetchPostMetrics({ channel: "facebook", platformPostId: "111_222", accessToken: TOKEN, version: "v27.0", fetch: fn });
    expect(res.ok && res.metrics).toMatchObject({ views: 195, reach: 37, shares: 0, likes: 0 });
  });
});

describe("fetchPostMetrics – Facebook video/Reel", () => {
  it("dùng likes cho video, permalink tương đối thành link đầy đủ, thiếu read_insights thì đánh dấu", async () => {
    const { fn, calls } = fakeFetch({
      "/video_insights": { status: 403, body: { error: { code: 200, message: "read_insights permission missing" } } },
      "?fields=": {
        status: 200,
        body: { permalink_url: "/reel/999/", likes: { summary: { total_count: 4 } }, comments: { summary: { total_count: 1 } } },
      },
    });
    const res = await fetchPostMetrics({ channel: "facebook", platformPostId: "999", accessToken: TOKEN, version: "v27.0", fetch: fn });
    expect(res).toEqual({
      ok: true,
      metrics: {
        views: null,
        reach: null,
        likes: 4,
        comments: 1,
        shares: null,
        saves: null,
        permalink: "https://www.facebook.com/reel/999/",
        insightsDenied: true,
      },
    });
    expect(calls[0].url).toContain("likes.summary(true)");
  });
});

describe("fetchPostMetrics – Instagram", () => {
  it("đọc thích, bình luận; thiếu quyền insights (#10) thì lượt xem, lưu, chia sẻ null", async () => {
    const { fn } = fakeFetch({
      "/insights?": { status: 400, body: { error: { code: 10 } } },
      "?fields=": { status: 200, body: { permalink: "https://www.instagram.com/p/abc/", like_count: 5, comments_count: 0 } },
    });
    const res = await fetchPostMetrics({ channel: "instagram", platformPostId: "1795", accessToken: TOKEN, version: "v27.0", fetch: fn });
    expect(res).toEqual({
      ok: true,
      metrics: {
        views: null,
        reach: null,
        likes: 5,
        comments: 0,
        shares: null,
        saves: null,
        permalink: "https://www.instagram.com/p/abc/",
        insightsDenied: true,
      },
    });
  });

  it("có quyền insights thì lấy views, reach, saved, shares", async () => {
    const { fn } = fakeFetch({
      "/insights?": {
        status: 200,
        body: {
          data: [
            { name: "views", values: [{ value: 40 }] },
            { name: "reach", values: [{ value: 30 }] },
            { name: "saved", values: [{ value: 2 }] },
            { name: "shares", total_value: { value: 1 } },
          ],
        },
      },
      "?fields=": { status: 200, body: { like_count: 5, comments_count: 1 } },
    });
    const res = await fetchPostMetrics({ channel: "instagram", platformPostId: "1795", accessToken: TOKEN, version: "v27.0", fetch: fn });
    expect(res.ok && res.metrics).toMatchObject({ views: 40, reach: 30, saves: 2, shares: 1, likes: 5, comments: 1, insightsDenied: false });
  });
});

describe("fetchPostMetrics – lỗi", () => {
  it("token hết hạn (190) → token; mạng lỗi → network; id lạ → invalid, không gọi mạng", async () => {
    const expired = fakeFetch({ "?fields=": { status: 400, body: { error: { code: 190 } } } });
    expect(
      await fetchPostMetrics({ channel: "instagram", platformPostId: "1", accessToken: TOKEN, version: "v27.0", fetch: expired.fn }),
    ).toEqual({ ok: false, reason: "token" });

    const broken = vi.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(
      await fetchPostMetrics({ channel: "facebook", platformPostId: "1_2", accessToken: TOKEN, version: "v27.0", fetch: broken }),
    ).toEqual({ ok: false, reason: "network" });

    const spy = fakeFetch({});
    expect(
      await fetchPostMetrics({ channel: "facebook", platformPostId: "../me", accessToken: TOKEN, version: "v27.0", fetch: spy.fn }),
    ).toEqual({ ok: false, reason: "invalid" });
    expect(
      await fetchPostMetrics({ channel: "facebook", platformPostId: "1_2", accessToken: TOKEN, version: "27", fetch: spy.fn }),
    ).toEqual({ ok: false, reason: "invalid" });
    expect(spy.calls).toHaveLength(0);
  });

  it("failureReason phân loại mã Graph", () => {
    expect(failureReason(429, null)).toBe("rate_limit");
    expect(failureReason(400, 4)).toBe("rate_limit");
    expect(failureReason(404, null)).toBe("not_found");
    expect(failureReason(400, 100)).toBe("not_found");
    expect(failureReason(500, null)).toBe("invalid");
  });
});

describe("helper", () => {
  it("normalizePermalink chỉ nhận https facebook.com / instagram.com", () => {
    expect(normalizePermalink("/reel/1/")).toBe("https://www.facebook.com/reel/1/");
    expect(normalizePermalink("https://www.instagram.com/reel/x/")).toBe("https://www.instagram.com/reel/x/");
    expect(normalizePermalink("https://evil.example.com/x")).toBeNull();
    expect(normalizePermalink("javascript:alert(1)")).toBeNull();
    expect(normalizePermalink("http://www.facebook.com/x")).toBeNull();
    expect(normalizePermalink(undefined)).toBeNull();
  });

  it("readInsightValues bỏ qua giá trị không phải số", () => {
    const values = readInsightValues({
      data: [
        { name: "a", values: [{ value: 1 }, { value: 5 }] },
        { name: "b", values: [{ value: { like: 2 } }] },
        { name: "c", total_value: { value: 9 } },
      ],
    });
    expect([...values]).toEqual([
      ["a", 5],
      ["c", 9],
    ]);
  });
});
