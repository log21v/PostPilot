// Test connector Meta bằng fetch giả: không có yêu cầu mạng thật nào tới Facebook/Instagram.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({ META_GRAPH_VERSION: "v27.0" }) }));

import {
  MetaInputError,
  MetaRejectionError,
  MetaUnknownError,
  publishFacebookMultiPhoto,
  publishFacebookPhoto,
  publishFacebookVideo,
} from "./facebook";
import {
  getInstagramContainerStatus,
  publishInstagramCarousel,
  publishInstagramPhoto,
  publishInstagramReel,
  waitForContainerFinished,
} from "./instagram";

const PAGE_ID = "101010101010101";
const IG_ID = "17841000000000000";
const IMAGE_URL = "https://media.example.test/signed/anh-4x5.jpg?token=chu-ky";
const TOKEN = "EAAG-token-gia-lap-khong-that";
const CAPTION = "Mở cửa đón nắng (8:00 – 17:00)\n#NangSanTruongStudio 🎒";

type MockFetch = ReturnType<typeof vi.fn<typeof fetch>>;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Hàng đợi phản hồi theo thứ tự gọi; phần tử là Error thì fetch giả ném lỗi mạng. */
function fakeFetch(...responses: Array<Response | Error>): MockFetch {
  const fn = vi.fn<typeof fetch>();
  for (const response of responses) {
    if (response instanceof Error) fn.mockRejectedValueOnce(response);
    else fn.mockResolvedValueOnce(response);
  }
  return fn;
}

function callUrl(fn: MockFetch, index = 0): string {
  return String(fn.mock.calls[index]?.[0]);
}

function callInit(fn: MockFetch, index = 0): RequestInit {
  return (fn.mock.calls[index]?.[1] ?? {}) as RequestInit;
}

function callBody(fn: MockFetch, index = 0): URLSearchParams {
  return new URLSearchParams(callInit(fn, index).body as string);
}

async function captureError(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (err) {
    if (err instanceof Error) return err;
    throw new Error("Lỗi ném ra không phải Error");
  }
  throw new Error("Không có lỗi nào được ném ra");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("publishFacebookPhoto (TC-PUB-02)", () => {
  it("gọi đúng /photos, gửi caption và token trong body, đọc ID bài", async () => {
    const doFetch = fakeFetch(jsonResponse({ id: "9001", post_id: `${PAGE_ID}_777` }));

    const result = await publishFacebookPhoto(
      { pageId: PAGE_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
      { fetch: doFetch },
    );

    expect(result).toEqual({ platformPostId: `${PAGE_ID}_777`, photoId: "9001" });
    expect(doFetch).toHaveBeenCalledTimes(1);
    expect(callUrl(doFetch)).toBe(`https://graph.facebook.com/v27.0/${PAGE_ID}/photos`);
    expect(callInit(doFetch).method).toBe("POST");
    expect(new Headers(callInit(doFetch).headers).get("content-type")).toBe(
      "application/x-www-form-urlencoded",
    );

    const body = callBody(doFetch);
    // Facebook /photos nhận URL ảnh remote ở tham số `url` (khác `image_url` của Instagram).
    expect(body.get("url")).toBe(IMAGE_URL);
    expect(body.get("image_url")).toBeNull();
    expect(body.get("message")).toBe(CAPTION);
    expect(body.get("access_token")).toBe(TOKEN);

    // Caption và token không nằm trên URL.
    const url = callUrl(doFetch);
    expect(url).not.toContain("caption");
    expect(url).not.toContain(encodeURIComponent(CAPTION));
    expect(url).not.toContain(TOKEN);
  });

  it("không truyền version thì lấy META_GRAPH_VERSION từ serverEnv", async () => {
    const doFetch = fakeFetch(jsonResponse({ id: "9002" }));

    const result = await publishFacebookPhoto(
      { pageId: PAGE_ID, imageUrl: IMAGE_URL, caption: "Bài có ảnh", accessToken: TOKEN },
      { fetch: doFetch },
    );

    expect(callUrl(doFetch)).toBe(`https://graph.facebook.com/v27.0/${PAGE_ID}/photos`);
    expect(result).toEqual({ platformPostId: "9002", photoId: "9002" });
  });

  it.each(["27.0", "v27", "v27.0/../me", "v27.0?x=1", "V27.0"])(
    "từ chối phiên bản Graph không hợp lệ: %s",
    async (version) => {
      const doFetch = fakeFetch(jsonResponse({ id: "1" }));

      await expect(
        publishFacebookPhoto(
          { pageId: PAGE_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version },
          { fetch: doFetch },
        ),
      ).rejects.toBeInstanceOf(MetaInputError);
      expect(doFetch).not.toHaveBeenCalled();
    },
  );

  it.each(["123/feed", "123?access_token=abc", "../me", "", "123 456"])(
    "chặn ID Page bị ghép đường dẫn hoặc tham số: %s",
    async (pageId) => {
      const doFetch = fakeFetch(jsonResponse({ id: "1" }));

      await expect(
        publishFacebookPhoto(
          { pageId, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
          { fetch: doFetch },
        ),
      ).rejects.toBeInstanceOf(MetaInputError);
      expect(doFetch).not.toHaveBeenCalled();
    },
  );

  it("từ chối trước khi gọi Meta khi thiếu token hoặc URL ảnh sai", async () => {
    const doFetch = fakeFetch(jsonResponse({ id: "1" }));

    await expect(
      publishFacebookPhoto(
        { pageId: PAGE_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: "  ", version: "v27.0" },
        { fetch: doFetch },
      ),
    ).rejects.toBeInstanceOf(MetaInputError);

    await expect(
      publishFacebookPhoto(
        {
          pageId: PAGE_ID,
          imageUrl: "javascript:alert(1)",
          caption: CAPTION,
          accessToken: TOKEN,
          version: "v27.0",
        },
        { fetch: doFetch },
      ),
    ).rejects.toBeInstanceOf(MetaInputError);

    expect(doFetch).not.toHaveBeenCalled();
  });

  it("Meta trả non-2xx là từ chối đã biết, câu lỗi không lộ token hay phản hồi thô", async () => {
    const raw =
      `{"error":{"message":"Invalid OAuth access token ${TOKEN}","type":"OAuthException","code":190}}`;
    const doFetch = fakeFetch(
      new Response(raw, { status: 400, headers: { "content-type": "application/json" } }),
    );

    const error = await captureError(() =>
      publishFacebookPhoto(
        { pageId: PAGE_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    );

    expect(error).toBeInstanceOf(MetaRejectionError);
    const rejection = error as MetaRejectionError;
    expect(rejection.status).toBe(400);
    expect(rejection.channel).toBe("facebook");
    expect(rejection.safeToRetry).toBe(true);
    expect(rejection.message).toContain("Facebook");
    expect(rejection.message).not.toContain(TOKEN);
    expect(rejection.message).not.toContain("OAuthException");
    expect(rejection.message).not.toContain("Invalid OAuth");
    expect(rejection.message).not.toContain("190");
    expect(doFetch).toHaveBeenCalledTimes(1);
  });

  it("token hỏng (403) là từ chối đã biết: sửa token rồi thử lại an toàn", async () => {
    const doFetch = fakeFetch(
      new Response('{"error":{"message":"Permissions error","code":200}}', {
        status: 403,
        headers: { "content-type": "application/json" },
      }),
    );

    const error = await captureError(() =>
      publishFacebookPhoto(
        { pageId: PAGE_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    );

    expect(error).toBeInstanceOf(MetaRejectionError);
    const rejection = error as MetaRejectionError;
    expect(rejection.status).toBe(403);
    expect(rejection.safeToRetry).toBe(true);
    expect(rejection.message).toContain("token");
    expect(rejection.message).not.toContain(TOKEN);
    expect(rejection.message).not.toContain("Permissions error");
  });

  it("lỗi mạng là lỗi chưa rõ kết quả để người gọi không thử lại mù", async () => {
    const doFetch = fakeFetch(new TypeError(`fetch failed ${TOKEN}`));

    const error = await captureError(() =>
      publishFacebookPhoto(
        { pageId: PAGE_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    );

    expect(error).toBeInstanceOf(MetaUnknownError);
    expect(error).not.toBeInstanceOf(MetaRejectionError);
    expect((error as MetaUnknownError).safeToRetry).toBe(false);
    expect(error.message).toContain("tránh đăng trùng");
    expect(error.message).not.toContain(TOKEN);
    expect((error as MetaUnknownError).channel).toBe("facebook");
  });

  it("Meta trả 2xx nhưng không đọc được id thì coi là chưa rõ kết quả", async () => {
    const doFetch = fakeFetch(new Response("<html>ok</html>", { status: 200 }));

    await expect(
      publishFacebookPhoto(
        { pageId: PAGE_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    ).rejects.toBeInstanceOf(MetaUnknownError);
  });

  it("dùng fetch toàn cục khi không truyền fetch, và không đụng fetch toàn cục khi đã truyền fetch giả", async () => {
    const globalFetch = vi.fn().mockResolvedValue(jsonResponse({ id: "9100" }));
    vi.stubGlobal("fetch", globalFetch);

    await publishFacebookPhoto({
      pageId: PAGE_ID,
      imageUrl: IMAGE_URL,
      caption: CAPTION,
      accessToken: TOKEN,
      version: "v27.0",
    });
    expect(globalFetch).toHaveBeenCalledTimes(1);

    const untouched = vi.fn();
    vi.stubGlobal("fetch", untouched);
    await publishFacebookPhoto(
      { pageId: PAGE_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
      { fetch: fakeFetch(jsonResponse({ id: "9101" })) },
    );
    expect(untouched).not.toHaveBeenCalled();
  });
});

describe("publishInstagramPhoto (TC-PUB-02)", () => {
  it("tạo container /media rồi đăng /media_publish, caption và token đi trong body", async () => {
    const doFetch = fakeFetch(
      jsonResponse({ id: "17900000000000001" }),
      jsonResponse({ id: "18000000000000002" }),
    );

    const result = await publishInstagramPhoto(
      { igId: IG_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
      { fetch: doFetch },
    );

    expect(result).toEqual({ platformPostId: "18000000000000002", containerId: "17900000000000001" });
    expect(doFetch).toHaveBeenCalledTimes(2);

    // Bước 1: tạo container.
    expect(callUrl(doFetch, 0)).toBe(`https://graph.facebook.com/v27.0/${IG_ID}/media`);
    expect(callInit(doFetch, 0).method).toBe("POST");
    expect(new Headers(callInit(doFetch, 0).headers).get("content-type")).toBe(
      "application/x-www-form-urlencoded",
    );
    const containerBody = callBody(doFetch, 0);
    expect(containerBody.get("image_url")).toBe(IMAGE_URL);
    expect(containerBody.get("caption")).toBe(CAPTION);
    expect(containerBody.get("access_token")).toBe(TOKEN);

    // Bước 2: đăng container vừa tạo.
    expect(callUrl(doFetch, 1)).toBe(`https://graph.facebook.com/v27.0/${IG_ID}/media_publish`);
    expect(callInit(doFetch, 1).method).toBe("POST");
    const publishBody = callBody(doFetch, 1);
    expect(publishBody.get("creation_id")).toBe("17900000000000001");
    expect(publishBody.get("access_token")).toBe(TOKEN);
    expect(publishBody.get("caption")).toBeNull();

    // Caption và token không nằm trên URL ở cả hai bước.
    for (const index of [0, 1]) {
      const url = callUrl(doFetch, index);
      expect(url).not.toContain("caption");
      expect(url).not.toContain(encodeURIComponent(CAPTION));
      expect(url).not.toContain(TOKEN);
    }
  });

  it("container bị từ chối thì dừng, không gọi media_publish", async () => {
    const doFetch = fakeFetch(
      new Response('{"error":{"message":"Invalid image_url","type":"OAuthException"}}', {
        status: 400,
        headers: { "content-type": "application/json" },
      }),
    );

    const error = await captureError(() =>
      publishInstagramPhoto(
        { igId: IG_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    );

    expect(error).toBeInstanceOf(MetaRejectionError);
    expect((error as MetaRejectionError).channel).toBe("instagram");
    expect((error as MetaRejectionError).status).toBe(400);
    expect((error as MetaRejectionError).safeToRetry).toBe(true);
    expect(doFetch).toHaveBeenCalledTimes(1);
    expect(callUrl(doFetch, 0)).toContain("/media");
    expect(callUrl(doFetch, 0)).not.toContain("/media_publish");
  });

  it("media_publish bị từ chối là lỗi đã biết, sau khi container đã tạo", async () => {
    const doFetch = fakeFetch(
      jsonResponse({ id: "17900000000000003" }),
      new Response('{"error":{"message":"Rate limit","code":4}}', {
        status: 429,
        headers: { "content-type": "application/json" },
      }),
    );

    const error = await captureError(() =>
      publishInstagramPhoto(
        { igId: IG_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    );

    expect(error).toBeInstanceOf(MetaRejectionError);
    expect((error as MetaRejectionError).status).toBe(429);
    expect(error.message).toContain("Instagram");
    expect(error.message).not.toContain(TOKEN);
    expect(doFetch).toHaveBeenCalledTimes(2);
    expect(callUrl(doFetch, 1)).toBe(
      `https://graph.facebook.com/v27.0/${IG_ID}/media_publish`,
    );
  });

  it("đứt mạng ở bước media_publish là lỗi chưa rõ kết quả (có thể đã đăng)", async () => {
    const doFetch = fakeFetch(jsonResponse({ id: "17900000000000004" }), new TypeError("fetch failed"));

    const error = await captureError(() =>
      publishInstagramPhoto(
        { igId: IG_ID, imageUrl: IMAGE_URL, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    );

    expect(error).toBeInstanceOf(MetaUnknownError);
    expect(error).not.toBeInstanceOf(MetaRejectionError);
    expect((error as MetaUnknownError).safeToRetry).toBe(false);
    expect((error as MetaUnknownError).channel).toBe("instagram");
    expect(error.message).toContain("tránh đăng trùng");
    expect(error.message).not.toContain(TOKEN);
  });

  it("chặn ID Instagram bị ghép đường dẫn trước khi gọi Meta", async () => {
    const doFetch = fakeFetch(jsonResponse({ id: "17900000000000005" }));

    await expect(
      publishInstagramPhoto(
        {
          igId: "17841000000000000/media_publish",
          imageUrl: IMAGE_URL,
          caption: CAPTION,
          accessToken: TOKEN,
          version: "v27.0",
        },
        { fetch: doFetch },
      ),
    ).rejects.toBeInstanceOf(MetaInputError);
    expect(doFetch).not.toHaveBeenCalled();
  });
});

describe("publishFacebookMultiPhoto (nhiều ảnh Facebook)", () => {
  const URLS = [
    "https://media.example.test/signed/1.jpg",
    "https://media.example.test/signed/2.jpg",
    "https://media.example.test/signed/3.jpg",
  ];

  it("gọi n lần /photos published=false rồi 1 lần /feed với attached_media đúng thứ tự và gọi onFinalPublishStart đúng thời điểm", async () => {
    const events: string[] = [];
    // Giả lập ảnh 1 trả về chậm hơn ảnh 2, 3 để chứng minh kết quả photoIds vẫn giữ đúng thứ tự đầu vào.
    const doFetch = vi.fn<typeof fetch>(async (url, init) => {
      const urlStr = String(url);
      const body = new URLSearchParams(init?.body as string);
      if (urlStr.endsWith("/photos")) {
        const imgUrl = body.get("url") ?? "";
        const idx = URLS.indexOf(imgUrl);
        events.push(`upload:${idx + 1}`);
        if (idx === 0) {
          await new Promise((r) => setTimeout(r, 15));
        }
        return jsonResponse({ id: `photo_${idx + 1}` });
      }
      events.push("feed");
      return jsonResponse({ id: `${PAGE_ID}_multi_999` });
    });

    const result = await publishFacebookMultiPhoto(
      {
        pageId: PAGE_ID,
        imageUrls: URLS,
        caption: CAPTION,
        accessToken: TOKEN,
        version: "v27.0",
        onFinalPublishStart: () => events.push("final_start"),
      },
      { fetch: doFetch },
    );

    expect(result).toEqual({
      platformPostId: `${PAGE_ID}_multi_999`,
      photoIds: ["photo_1", "photo_2", "photo_3"],
    });
    expect(doFetch).toHaveBeenCalledTimes(4);

    // 3 lần gọi đầu là /photos với published=false, không gửi caption
    for (let i = 0; i < 3; i += 1) {
      expect(callUrl(doFetch, i)).toBe(`https://graph.facebook.com/v27.0/${PAGE_ID}/photos`);
      const b = callBody(doFetch, i);
      expect(b.get("published")).toBe("false");
      expect(b.get("message")).toBeNull();
      expect(b.get("access_token")).toBe(TOKEN);
      expect(callUrl(doFetch, i)).not.toContain(TOKEN);
    }

    // Lần gọi cuối là /feed với attached_media[0..2] đúng thứ tự photo_1, photo_2, photo_3
    expect(callUrl(doFetch, 3)).toBe(`https://graph.facebook.com/v27.0/${PAGE_ID}/feed`);
    const feedBody = callBody(doFetch, 3);
    expect(feedBody.get("message")).toBe(CAPTION);
    expect(feedBody.get("attached_media[0]")).toBe(JSON.stringify({ media_fbid: "photo_1" }));
    expect(feedBody.get("attached_media[1]")).toBe(JSON.stringify({ media_fbid: "photo_2" }));
    expect(feedBody.get("attached_media[2]")).toBe(JSON.stringify({ media_fbid: "photo_3" }));
    expect(feedBody.get("access_token")).toBe(TOKEN);

    // onFinalPublishStart phải chạy NGAY TRƯỚC /feed (sau mọi lần /photos)
    expect(events.indexOf("final_start")).toBe(3);
    expect(events.indexOf("feed")).toBe(4);
  });

  it("chặn < 2 ảnh hoặc > 30 ảnh trước khi gọi Meta", async () => {
    const doFetch = fakeFetch();
    await expect(
      publishFacebookMultiPhoto(
        { pageId: PAGE_ID, imageUrls: [URLS[0]], caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    ).rejects.toBeInstanceOf(MetaInputError);

    const tooMany = Array.from({ length: 31 }, (_, i) => `https://media.example.test/${i}.jpg`);
    await expect(
      publishFacebookMultiPhoto(
        { pageId: PAGE_ID, imageUrls: tooMany, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    ).rejects.toBeInstanceOf(MetaInputError);
    expect(doFetch).not.toHaveBeenCalled();
  });
});

describe("getInstagramContainerStatus + waitForContainerFinished + publishInstagramCarousel", () => {
  const URLS = [
    "https://media.example.test/signed/ig-1.jpg",
    "https://media.example.test/signed/ig-2.jpg",
    "https://media.example.test/signed/ig-3.jpg",
  ];

  it("getInstagramContainerStatus gửi GET với header Authorization: Bearer, KHÔNG đặt token trên URL", async () => {
    const doFetch = fakeFetch(jsonResponse({ status_code: "FINISHED" }));
    const status = await getInstagramContainerStatus(
      { containerId: "17900001", accessToken: TOKEN, version: "v27.0" },
      { fetch: doFetch },
    );

    expect(status).toBe("FINISHED");
    expect(callUrl(doFetch, 0)).toBe(
      "https://graph.facebook.com/v27.0/17900001?fields=status_code",
    );
    expect(callUrl(doFetch, 0)).not.toContain(TOKEN);
    expect(callInit(doFetch, 0).method).toBe("GET");
    expect(new Headers(callInit(doFetch, 0).headers).get("authorization")).toBe(`Bearer ${TOKEN}`);
  });

  it("waitForContainerFinished poll có backoff cho tới FINISHED; ERROR/EXPIRED ném MetaRejectionError tiếng Việt", async () => {
    let clock = 0;
    const sleeps: number[] = [];
    const doFetch = fakeFetch(
      jsonResponse({ status_code: "IN_PROGRESS" }),
      jsonResponse({ status_code: "IN_PROGRESS" }),
      jsonResponse({ status_code: "FINISHED" }),
    );

    const status = await waitForContainerFinished(
      { containerId: "17900002", accessToken: TOKEN, version: "v27.0", intervalMs: 1000, maxIntervalMs: 3000, timeoutMs: 10_000 },
      {
        fetch: doFetch,
        now: () => clock,
        sleep: async (ms) => {
          sleeps.push(ms);
          clock += ms;
        },
      },
    );

    expect(status).toBe("FINISHED");
    expect(sleeps).toEqual([1000, 1500]);

    const errFetch = fakeFetch(jsonResponse({ status_code: "ERROR" }));
    await expect(
      waitForContainerFinished(
        { containerId: "17900003", accessToken: TOKEN, version: "v27.0", label: "ảnh 2" },
        { fetch: errFetch, sleep: async () => {} },
      ),
    ).rejects.toThrow(/Instagram báo lỗi khi xử lý ảnh 2/);

    const expFetch = fakeFetch(jsonResponse({ status_code: "EXPIRED" }));
    await expect(
      waitForContainerFinished(
        { containerId: "17900004", accessToken: TOKEN, version: "v27.0", label: "ảnh 3" },
        { fetch: expFetch, sleep: async () => {} },
      ),
    ).rejects.toThrow(/hết hạn/);
  });

  it("publishInstagramCarousel tạo n child is_carousel_item, poll FINISHED, tạo parent CAROUSEL đúng thứ tự, poll parent, gọi onFinalPublishStart rồi media_publish", async () => {
    const events: string[] = [];
    const doFetch = vi.fn<typeof fetch>(async (url, init) => {
      const urlStr = String(url);
      if (init?.method === "GET") {
        const match = urlStr.match(/\/(\d+)\?fields=status_code$/);
        events.push(`poll:${match?.[1] ?? "?"}`);
        return jsonResponse({ status_code: "FINISHED" });
      }
      const body = new URLSearchParams(init?.body as string);
      if (urlStr.endsWith("/media")) {
        if (body.get("is_carousel_item") === "true") {
          const idx = URLS.indexOf(body.get("image_url") ?? "");
          expect(body.get("caption")).toBeNull();
          if (idx === 0) await new Promise((r) => setTimeout(r, 10));
          const childId = `1790000${idx + 1}`;
          events.push(`child:${childId}`);
          return jsonResponse({ id: childId });
        }
        expect(body.get("media_type")).toBe("CAROUSEL");
        expect(body.get("children")).toBe("17900001,17900002,17900003");
        expect(body.get("caption")).toBe(CAPTION);
        events.push("parent:17999999");
        return jsonResponse({ id: "17999999" });
      }
      if (urlStr.endsWith("/media_publish")) {
        expect(body.get("creation_id")).toBe("17999999");
        events.push("publish:18000099");
        return jsonResponse({ id: "18000099" });
      }
      throw new Error(`Unexpected fetch: ${urlStr}`);
    });

    const result = await publishInstagramCarousel(
      {
        igId: IG_ID,
        imageUrls: URLS,
        caption: CAPTION,
        accessToken: TOKEN,
        version: "v27.0",
        onFinalPublishStart: () => events.push("final_start"),
      },
      { fetch: doFetch, sleep: async () => {} },
    );

    expect(result).toEqual({
      platformPostId: "18000099",
      containerId: "17999999",
      childContainerIds: ["17900001", "17900002", "17900003"],
    });
    // onFinalPublishStart phải nằm ngay trước bước publish cuối
    expect(events.slice(-2)).toEqual(["final_start", "publish:18000099"]);
    expect(events.indexOf("parent:17999999")).toBeLessThan(events.indexOf("poll:17999999"));
    expect(events.indexOf("poll:17999999")).toBeLessThan(events.indexOf("final_start"));
  });

  it("chặn < 2 ảnh hoặc > 20 ảnh cho Instagram carousel trước khi gọi Meta", async () => {
    const doFetch = fakeFetch();
    await expect(
      publishInstagramCarousel(
        { igId: IG_ID, imageUrls: [URLS[0]], caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    ).rejects.toBeInstanceOf(MetaInputError);

    const tooMany = Array.from({ length: 21 }, (_, i) => `https://media.example.test/${i}.jpg`);
    await expect(
      publishInstagramCarousel(
        { igId: IG_ID, imageUrls: tooMany, caption: CAPTION, accessToken: TOKEN, version: "v27.0" },
        { fetch: doFetch },
      ),
    ).rejects.toThrow(/tối đa 20 ảnh/);
    expect(doFetch).not.toHaveBeenCalled();
  });
});

describe("publishFacebookVideo — đăng video lên Page", () => {
  it("gọi POST /{page_id}/videos với file_url, description và access_token trong body", async () => {
    let capturedUrl = "";
    let capturedBody = "";
    const doFetch = vi.fn<typeof fetch>(async (url, init) => {
      capturedUrl = String(url);
      capturedBody = String(init?.body ?? "");
      return jsonResponse({ id: "99001122" });
    });

    const result = await publishFacebookVideo(
      {
        pageId: PAGE_ID,
        videoUrl: "https://media.example.test/reel.mp4?sig=1",
        caption: CAPTION,
        accessToken: TOKEN,
        version: "v27.0",
      },
      { fetch: doFetch },
    );

    expect(result).toEqual({ platformPostId: "99001122", videoId: "99001122" });
    expect(capturedUrl).toBe(`https://graph.facebook.com/v27.0/${PAGE_ID}/videos`);
    const params = new URLSearchParams(capturedBody);
    expect(params.get("file_url")).toBe("https://media.example.test/reel.mp4?sig=1");
    expect(params.get("description")).toBe(CAPTION);
    expect(params.get("access_token")).toBe(TOKEN);
  });
});

describe("publishInstagramReel — đăng video Reels", () => {
  it("tạo container REELS với share_to_feed=true, chờ status_code FINISHED rồi gọi media_publish", async () => {
    const events: string[] = [];
    let pollCount = 0;
    const doFetch = vi.fn<typeof fetch>(async (url, init) => {
      const urlStr = String(url);
      if (init?.method === "GET") {
        pollCount += 1;
        events.push(`poll:${pollCount}`);
        return jsonResponse({ status_code: pollCount === 1 ? "IN_PROGRESS" : "FINISHED" });
      }
      const params = new URLSearchParams(String(init?.body ?? ""));
      if (urlStr.endsWith("/media")) {
        expect(params.get("media_type")).toBe("REELS");
        expect(params.get("video_url")).toBe("https://media.example.test/reel.mp4?sig=2");
        expect(params.get("caption")).toBe(CAPTION);
        expect(params.get("share_to_feed")).toBe("true");
        events.push("create:17988888");
        return jsonResponse({ id: "17988888" });
      }
      if (urlStr.endsWith("/media_publish")) {
        expect(params.get("creation_id")).toBe("17988888");
        events.push("publish:18088888");
        return jsonResponse({ id: "18088888" });
      }
      throw new Error(`Unexpected fetch: ${urlStr}`);
    });

    const result = await publishInstagramReel(
      {
        igId: IG_ID,
        videoUrl: "https://media.example.test/reel.mp4?sig=2",
        caption: CAPTION,
        accessToken: TOKEN,
        version: "v27.0",
        onFinalPublishStart: () => events.push("final_start"),
      },
      { fetch: doFetch, sleep: async () => {} },
    );

    expect(result).toEqual({ platformPostId: "18088888", containerId: "17988888" });
    expect(events).toEqual([
      "create:17988888",
      "poll:1",
      "poll:2",
      "final_start",
      "publish:18088888",
    ]);
  });
});
