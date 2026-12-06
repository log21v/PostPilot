import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  initTikTokVideoPublish,
  pollTikTokPublishStatus,
  publishTikTokVideo,
  queryTikTokCreatorInfo,
  resolveTikTokPrivacyLevel,
  TIKTOK_CREATOR_INFO_URL,
  TIKTOK_STATUS_FETCH_URL,
  TIKTOK_VIDEO_INIT_URL,
  TikTokInputError,
  TikTokRejectionError,
  uploadTikTokVideoChunk,
} from "./tiktok";

describe("tiktok publish connector", () => {
  it("resolveTikTokPrivacyLevel nhận diện Sandbox (chỉ SELF_ONLY) và mặc định SELF_ONLY cho an toàn", () => {
    expect(resolveTikTokPrivacyLevel(["SELF_ONLY"])).toEqual({
      privacyLevel: "SELF_ONLY",
      sandboxOnly: true,
    });
    expect(resolveTikTokPrivacyLevel(["SELF_ONLY", "PUBLIC_TO_EVERYONE"])).toEqual({
      privacyLevel: "SELF_ONLY",
      sandboxOnly: false,
    });
    expect(resolveTikTokPrivacyLevel(["SELF_ONLY", "PUBLIC_TO_EVERYONE"], "PUBLIC_TO_EVERYONE")).toEqual({
      privacyLevel: "PUBLIC_TO_EVERYONE",
      sandboxOnly: false,
    });
  });

  it("initTikTokVideoPublish gửi đúng payload post_info + source_info 1 chunk và chặn caption > 2200 ký tự", async () => {
    await expect(
      initTikTokVideoPublish({
        accessToken: "act",
        caption: "a".repeat(2201),
        privacyLevel: "SELF_ONLY",
        videoSize: 1024,
      }),
    ).rejects.toThrow(TikTokInputError);

    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(TIKTOK_VIDEO_INIT_URL);
      const body = JSON.parse(String(init?.body));
      expect(body).toEqual({
        post_info: {
          title: "Video demo #postpilot",
          privacy_level: "SELF_ONLY",
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
        },
        source_info: {
          source: "FILE_UPLOAD",
          video_size: 2048,
          chunk_size: 2048,
          total_chunk_count: 1,
        },
      });
      return new Response(
        JSON.stringify({
          data: { publish_id: "pub_123", upload_url: "https://open-upload.tiktokapis.com/upload/1" },
          error: { code: "ok" },
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const init = await initTikTokVideoPublish(
      {
        accessToken: "act",
        caption: "Video demo #postpilot",
        privacyLevel: "SELF_ONLY",
        videoSize: 2048,
      },
      { fetch: fakeFetch },
    );

    expect(init.publishId).toBe("pub_123");
    expect(init.uploadUrl).toBe("https://open-upload.tiktokapis.com/upload/1");
  });

  it("uploadTikTokVideoChunk gửi PUT với Content-Type video/mp4 và Content-Range bytes 0-(n-1)/n", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://open-upload.tiktokapis.com/upload/1");
      expect(init?.method).toBe("PUT");
      const headers = init?.headers as Record<string, string>;
      expect(headers["content-type"]).toBe("video/mp4");
      expect(headers["content-range"]).toBe("bytes 0-4/5");
      expect(headers["content-length"]).toBe("5");
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;

    await uploadTikTokVideoChunk("https://open-upload.tiktokapis.com/upload/1", bytes, {
      fetch: fakeFetch,
    });
    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });

  it("pollTikTokPublishStatus thăm dò tới PUBLISH_COMPLETE, ném lỗi khi FAILED, và trả processing khi hết hạn", async () => {
    let calls = 0;
    const okFetch = vi.fn(async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          data:
            calls === 1
              ? { status: "PROCESSING_UPLOAD" }
              : { status: "PUBLISH_COMPLETE", publicaly_available_post_id: ["74123456789"] },
          error: { code: "ok" },
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const complete = await pollTikTokPublishStatus(
      { accessToken: "act", publishId: "pub_1", timeoutMs: 10_000, intervalMs: 1 },
      { fetch: okFetch, sleep: async () => {} },
    );
    expect(complete).toEqual({ outcome: "complete", publiclyAvailablePostId: "74123456789" });

    // FAILED -> TikTokRejectionError
    const failFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: { status: "FAILED", fail_reason: "file_format_check_failed" },
          error: { code: "ok" },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    await expect(
      pollTikTokPublishStatus(
        { accessToken: "act", publishId: "pub_2", timeoutMs: 5_000, intervalMs: 1 },
        { fetch: failFetch, sleep: async () => {} },
      ),
    ).rejects.toThrow(TikTokRejectionError);

    // Timeout while still processing -> outcome: "processing" (không báo lỗi)
    let clock = 0;
    const slowFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: { status: "PROCESSING_UPLOAD" },
          error: { code: "ok" },
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const timedOut = await pollTikTokPublishStatus(
      { accessToken: "act", publishId: "pub_3", timeoutMs: 100, intervalMs: 60 },
      {
        fetch: slowFetch,
        now: () => clock,
        sleep: async (ms) => {
          clock += ms;
        },
      },
    );
    expect(timedOut).toEqual({ outcome: "processing" });
  });

  it("publishTikTokVideo chạy đủ 4 bước creator_info -> download -> init -> PUT -> status/fetch", async () => {
    const calls: string[] = [];
    const videoBytes = new Uint8Array([10, 20, 30, 40]);

    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url === TIKTOK_CREATOR_INFO_URL) {
        return new Response(
          JSON.stringify({
            data: {
              privacy_level_options: ["SELF_ONLY"],
              max_video_post_duration_sec: 180,
              creator_nickname: "Studio Demo",
            },
            error: { code: "ok" },
          }),
          { status: 200 },
        );
      }
      if (url === "https://storage.supabase.co/signed/video.mp4") {
        return new Response(videoBytes, { status: 200 });
      }
      if (url === TIKTOK_VIDEO_INIT_URL) {
        return new Response(
          JSON.stringify({
            data: {
              publish_id: "pub_full_1",
              upload_url: "https://open-upload.tiktokapis.com/upload/full",
            },
            error: { code: "ok" },
          }),
          { status: 200 },
        );
      }
      if (url === "https://open-upload.tiktokapis.com/upload/full") {
        return new Response(null, { status: 201 });
      }
      if (url === TIKTOK_STATUS_FETCH_URL) {
        return new Response(
          JSON.stringify({
            data: { status: "PUBLISH_COMPLETE" },
            error: { code: "ok" },
          }),
          { status: 200 },
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    }) as unknown as typeof fetch;

    const initiated = vi.fn();
    const result = await publishTikTokVideo(
      {
        accessToken: "act_ok",
        videoUrl: "https://storage.supabase.co/signed/video.mp4",
        caption: "Xin chào TikTok",
        durationSeconds: 15,
        onPublishInitiated: initiated,
        poll: { timeoutMs: 5_000, intervalMs: 1 },
      },
      { fetch: fakeFetch, sleep: async () => {} },
    );

    expect(initiated).toHaveBeenCalledWith("pub_full_1", "SELF_ONLY");
    expect(result).toEqual({
      outcome: "complete",
      publishId: "pub_full_1",
      platformPostId: "pub_full_1",
      privacyLevel: "SELF_ONLY",
      sandboxOnly: true,
      hasPublicLink: false,
    });
    expect(calls).toEqual([
      `POST ${TIKTOK_CREATOR_INFO_URL}`,
      "GET https://storage.supabase.co/signed/video.mp4",
      `POST ${TIKTOK_VIDEO_INIT_URL}`,
      "PUT https://open-upload.tiktokapis.com/upload/full",
      `POST ${TIKTOK_STATUS_FETCH_URL}`,
    ]);
  });

  it("queryTikTokCreatorInfo phân biệt rõ lỗi token hết hạn, thiếu scope và app Sandbox/Target Users", async () => {
    const expiredFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ error: { code: "access_token_invalid", message: "invalid" } }),
        { status: 401 },
      ),
    ) as unknown as typeof fetch;

    await expect(queryTikTokCreatorInfo("bad_token", { fetch: expiredFetch })).rejects.toThrow(
      /Kết nối TikTok đã hết hạn hoặc thiếu quyền/,
    );

    const scopeFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ error: { code: "scope_not_authorized", message: "missing scope" } }),
        { status: 403 },
      ),
    ) as unknown as typeof fetch;

    await expect(queryTikTokCreatorInfo("no_scope", { fetch: scopeFetch })).rejects.toThrow(
      /thiếu quyền đăng video/,
    );

    const sandboxFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ error: { code: "user_has_no_permission", message: "not target user" } }),
        { status: 403 },
      ),
    ) as unknown as typeof fetch;

    await expect(queryTikTokCreatorInfo("sandbox_token", { fetch: sandboxFetch })).rejects.toThrow(
      /Target Users/,
    );
  });
});
