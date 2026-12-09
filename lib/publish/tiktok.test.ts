import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  buildTikTokPhotoPostText,
  classifyTikTokRejection,
  initTikTokPhotoPublish,
  initTikTokVideoPublish,
  pollTikTokPublishStatus,
  publishTikTokPhotos,
  publishTikTokVideo,
  queryTikTokCreatorInfo,
  resolveTikTokPrivacyLevel,
  sanitizeTikTokErrorMessage,
  TIKTOK_CONTENT_INIT_URL,
  TIKTOK_CREATOR_INFO_URL,
  TIKTOK_PHOTO_DESCRIPTION_MAX_CHARS,
  TIKTOK_PHOTO_MAX_IMAGES,
  TIKTOK_PHOTO_TITLE_MAX_CHARS,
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

  it("queryTikTokCreatorInfo phân biệt rõ lỗi token hết hạn, thiếu scope và app Sandbox/Target Users kèm mã lỗi gốc và log_id", async () => {
    const expiredFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "access_token_invalid",
            message: "The access token is invalid or expired.",
            log_id: "20261206111111ABCDEF",
          },
        }),
        { status: 401 },
      ),
    ) as unknown as typeof fetch;

    await expect(queryTikTokCreatorInfo("bad_token", { fetch: expiredFetch })).rejects.toThrow(
      /Phiên kết nối TikTok đã hết hạn.*Mã lỗi TikTok: access_token_invalid.*log_id 20261206111111ABCDEF/,
    );

    const scopeFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "scope_not_authorized",
            message: "The user did not authorize the scope required for completing this request.",
            log_id: "20261206222222XYZ",
          },
        }),
        { status: 403 },
      ),
    ) as unknown as typeof fetch;

    await expect(queryTikTokCreatorInfo("no_scope", { fetch: scopeFetch })).rejects.toThrow(
      /Content Posting API và Direct Post.*video\.publish.*Mã lỗi TikTok: scope_not_authorized.*log_id 20261206222222XYZ/,
    );

    const sandboxFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ error: { code: "user_has_no_permission", message: "not target user" } }),
        { status: 403 },
      ),
    ) as unknown as typeof fetch;

    await expect(queryTikTokCreatorInfo("sandbox_token", { fetch: sandboxFetch })).rejects.toThrow(
      /Target Users.*Mã lỗi TikTok: user_has_no_permission/,
    );
  });

  it("classifyTikTokRejection phân loại rõ từng mã lỗi TikTok đã biết, mã lạ giữ mã gốc và không lộ token", () => {
    const unaudited = classifyTikTokRejection(
      "khởi tạo phiên đăng video TikTok",
      403,
      "unaudited_client_can_only_post_to_private_accounts",
      "Please review our integration guidelines",
      "log_unaudited_1",
    );
    expect(unaudited).toContain("chế độ riêng tư");
    expect(unaudited).toContain("SELF_ONLY");
    expect(unaudited).toContain("Mã lỗi TikTok: unaudited_client_can_only_post_to_private_accounts");
    expect(unaudited).toContain("log_id log_unaudited_1");

    const spam = classifyTikTokRejection(
      "khởi tạo phiên đăng video TikTok",
      429,
      "spam_risk_too_many_posts",
      "Too many posts",
      "log_spam_1",
    );
    expect(spam).toContain("giới hạn tần suất đăng bài");
    expect(spam).toContain("Mã lỗi TikTok: spam_risk_too_many_posts");

    const cap = classifyTikTokRejection(
      "khởi tạo phiên đăng video TikTok",
      403,
      "reached_active_user_cap",
      "Active user cap reached",
      "log_cap_1",
    );
    expect(cap).toContain("giới hạn số người dùng hoạt động");
    expect(cap).toContain("Mã lỗi TikTok: reached_active_user_cap");

    const urlUnverified = classifyTikTokRejection(
      "khởi tạo phiên đăng video TikTok",
      403,
      "url_ownership_unverified",
      "URL ownership not verified",
      "log_url_1",
    );
    expect(urlUnverified).toContain("xác minh");
    expect(urlUnverified).toContain("Mã lỗi TikTok: url_ownership_unverified");

    const invalidParam = classifyTikTokRejection(
      "khởi tạo phiên đăng video TikTok",
      400,
      "invalid_param",
      "Invalid video format",
      "log_param_1",
    );
    expect(invalidParam).toContain("định dạng video");
    expect(invalidParam).toContain("Mã lỗi TikTok: invalid_param");

    const unknown = classifyTikTokRejection(
      "khởi tạo phiên đăng video TikTok",
      400,
      "some_future_tiktok_code",
      "Unexpected error",
      "log_unknown_1",
    );
    expect(unknown).toContain("Mã lỗi TikTok: some_future_tiktok_code");
    expect(unknown).toContain("log_id log_unknown_1");

    // Sanitize không để lộ token nếu error.message có chứa chuỗi token
    const sanitized = sanitizeTikTokErrorMessage(
      "Invalid Bearer act.secret_token_value_12345678901234567890 access_token=tok_xyz",
    );
    expect(sanitized).not.toContain("secret_token_value");
    expect(sanitized).not.toContain("tok_xyz");
    expect(sanitized).toContain("[redacted]");
  });

  it("buildTikTokPhotoPostText cắt title <= 90 ký tự từ dòng đầu và description <= 4000 ký tự", () => {
    const longFirstLine = "A".repeat(120);
    const longBody = `${longFirstLine}\n${"B".repeat(4200)}`;
    const { title, description } = buildTikTokPhotoPostText(longBody);

    expect(Array.from(title).length).toBeLessThanOrEqual(TIKTOK_PHOTO_TITLE_MAX_CHARS);
    expect(title).toBe("A".repeat(90));
    expect(Array.from(description).length).toBeLessThanOrEqual(TIKTOK_PHOTO_DESCRIPTION_MAX_CHARS);
  });

  it("initTikTokPhotoPublish gửi đúng body PHOTO / PULL_FROM_URL và chặn quá 35 ảnh", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { publish_id: "p_pub_photo_1" },
          error: { code: "ok", message: "", log_id: "log_photo_init" },
        }),
        { status: 200 },
      ),
    );

    const res = await initTikTokPhotoPublish(
      {
        accessToken: "act.test",
        caption: "Tiêu đề ngắn gọn\nNội dung chi tiết bài ảnh\nChân bài thương hiệu",
        privacyLevel: "SELF_ONLY",
        photoUrls: [
          "https://post-pilot-azure-ten.vercel.app/api/tiktok-media/tok.sig/0",
          "https://post-pilot-azure-ten.vercel.app/api/tiktok-media/tok.sig/1",
        ],
      },
      { fetch: mockFetch },
    );

    expect(res).toEqual({ publishId: "p_pub_photo_1" });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(TIKTOK_CONTENT_INIT_URL);
    const parsedBody = JSON.parse(String(init.body));
    expect(parsedBody).toEqual({
      post_info: {
        title: "Tiêu đề ngắn gọn",
        description: "Tiêu đề ngắn gọn\nNội dung chi tiết bài ảnh\nChân bài thương hiệu",
        privacy_level: "SELF_ONLY",
        disable_comment: false,
        auto_add_music: true,
      },
      source_info: {
        source: "PULL_FROM_URL",
        photo_cover_index: 0,
        photo_images: [
          "https://post-pilot-azure-ten.vercel.app/api/tiktok-media/tok.sig/0",
          "https://post-pilot-azure-ten.vercel.app/api/tiktok-media/tok.sig/1",
        ],
      },
      post_mode: "DIRECT_POST",
      media_type: "PHOTO",
    });

    // Vượt quá 35 ảnh -> TikTokInputError trước khi gọi API
    const tooMany = Array.from(
      { length: TIKTOK_PHOTO_MAX_IMAGES + 1 },
      (_, i) => `https://post-pilot-azure-ten.vercel.app/api/tiktok-media/tok.sig/${i}`,
    );
    await expect(
      initTikTokPhotoPublish(
        {
          accessToken: "act.test",
          caption: "Quá nhiều ảnh",
          privacyLevel: "SELF_ONLY",
          photoUrls: tooMany,
        },
        { fetch: mockFetch },
      ),
    ).rejects.toThrow(TikTokInputError);
  });

  it("publishTikTokPhotos chạy đủ creator_info → content/init → status/fetch và báo rõ lỗi domain chưa xác minh", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { privacy_level_options: ["SELF_ONLY"] },
            error: { code: "ok" },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { publish_id: "p_pub_photo_2" },
            error: { code: "ok" },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { status: "PUBLISH_COMPLETE" },
            error: { code: "ok" },
          }),
          { status: 200 },
        ),
      );

    const onInit = vi.fn();
    const result = await publishTikTokPhotos(
      {
        accessToken: "act.test",
        caption: "Bài ảnh TikTok thử nghiệm",
        photoUrls: ["https://post-pilot-azure-ten.vercel.app/api/tiktok-media/tok.sig/0"],
        onPublishInitiated: onInit,
        poll: { timeoutMs: 5000, intervalMs: 10 },
      },
      { fetch: mockFetch, sleep: async () => {} },
    );

    expect(onInit).toHaveBeenCalledWith("p_pub_photo_2", "SELF_ONLY");
    expect(result).toEqual({
      outcome: "complete",
      publishId: "p_pub_photo_2",
      platformPostId: "p_pub_photo_2",
      privacyLevel: "SELF_ONLY",
      sandboxOnly: true,
      hasPublicLink: false,
    });

    // Lỗi domain chưa xác minh (url_ownership_unverified hoặc "domain not verified") -> gợi ý tiếng Việt rõ ràng
    const byCode = classifyTikTokRejection(
      "khởi tạo phiên đăng bài ảnh TikTok",
      400,
      "url_ownership_unverified",
      "The URL ownership is not verified",
      "log_dom_1",
    );
    expect(byCode).toContain("Chưa xác minh tên miền ảnh trong TikTok Developer, xem URL properties");
    expect(byCode).toContain("Mã lỗi TikTok: url_ownership_unverified");
    expect(byCode).toContain("log_id log_dom_1");

    const byMessage = classifyTikTokRejection(
      "khởi tạo phiên đăng bài ảnh TikTok",
      400,
      "invalid_param",
      "Domain not verified for PULL_FROM_URL",
      "log_dom_2",
    );
    expect(byMessage).toContain("Chưa xác minh tên miền ảnh trong TikTok Developer, xem URL properties");
    expect(byMessage).toContain("log_id log_dom_2");
  });
});
