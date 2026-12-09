import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { decryptToken, encryptToken } from "@/lib/supabase/crypto";
import {
  buildTikTokAuthorizeUrl,
  ensureValidTikTokAccessToken,
  exchangeTikTokCode,
  hasTikTokPublishScope,
  hasTikTokReadScope,
  parseTikTokScopes,
  refreshTikTokToken,
  resolveTikTokRedirectUri,
  signTikTokOAuthState,
  TIKTOK_SCOPES,
  TikTokOAuthError,
  verifyTikTokOAuthState,
} from "./tiktokOAuth";

const TEST_KEY_B64 = randomBytes(32).toString("base64");

describe("tiktokOAuth", () => {
  it("resolveTikTokRedirectUri dùng mặc định Vercel và hỗ trợ baseUrl tùy chỉnh", () => {
    expect(resolveTikTokRedirectUri()).toBe("https://post-pilot-azure-ten.vercel.app/api/tiktok/callback");
    expect(resolveTikTokRedirectUri("https://example.com/")).toBe("https://example.com/api/tiktok/callback");
  });

  it("buildTikTokAuthorizeUrl tạo đúng tham số OAuth Login Kit v2 và giữ nguyên dấu phẩy trong scope", () => {
    const rawUrl = buildTikTokAuthorizeUrl({
      clientKey: "ck_123",
      redirectUri: "https://post-pilot-azure-ten.vercel.app/api/tiktok/callback",
      state: "signed.state",
    });
    expect(rawUrl).toContain("scope=user.info.basic,video.publish,video.list");
    expect(rawUrl).not.toContain("scope=user.info.basic%2Cvideo.publish");

    const url = new URL(rawUrl);
    expect(url.origin + url.pathname).toBe("https://www.tiktok.com/v2/auth/authorize/");
    expect(url.searchParams.get("client_key")).toBe("ck_123");
    expect(url.searchParams.get("scope")).toBe(TIKTOK_SCOPES);
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("redirect_uri")).toBe(
      "https://post-pilot-azure-ten.vercel.app/api/tiktok/callback",
    );
    expect(url.searchParams.get("state")).toBe("signed.state");
  });

  it("parseTikTokScopes, hasTikTokPublishScope và hasTikTokReadScope tách đúng danh sách quyền TikTok cấp", () => {
    expect(parseTikTokScopes("user.info.basic,video.publish,video.list")).toEqual([
      "user.info.basic",
      "video.publish",
      "video.list",
    ]);
    expect(parseTikTokScopes("user.info.basic video.publish")).toEqual([
      "user.info.basic",
      "video.publish",
    ]);
    expect(hasTikTokPublishScope("user.info.basic,video.publish")).toBe(true);
    expect(hasTikTokPublishScope("user.info.basic")).toBe(false);
    expect(hasTikTokPublishScope(null)).toBe(false);
    expect(hasTikTokReadScope("user.info.basic,video.publish,video.list")).toBe(true);
    expect(hasTikTokReadScope("user.info.basic,video.publish")).toBe(false);
    expect(hasTikTokReadScope(null)).toBe(false);
  });

  it("signTikTokOAuthState và verifyTikTokOAuthState xác thực đúng, chặn sửa đổi và hết hạn", () => {
    const now = 1_700_000_000_000;
    const state = signTikTokOAuthState(
      {
        workspaceId: "ws-1",
        workspaceSlug: "ecomdy-demo",
        userId: "user-1",
        returnTo: "/ecomdy-demo/tao-noi-dung",
      },
      TEST_KEY_B64,
      now,
    );

    const verified = verifyTikTokOAuthState(state, TEST_KEY_B64, now + 1000);
    expect(verified.workspaceId).toBe("ws-1");
    expect(verified.workspaceSlug).toBe("ecomdy-demo");
    expect(verified.userId).toBe("user-1");
    expect(verified.returnTo).toBe("/ecomdy-demo/tao-noi-dung");

    // Chặn chữ ký bị sửa
    const tampered = `${state.slice(0, -2)}AA`;
    expect(() => verifyTikTokOAuthState(tampered, TEST_KEY_B64, now + 1000)).toThrow(TikTokOAuthError);

    // Chặn hết hạn (> 10 phút)
    expect(() => verifyTikTokOAuthState(state, TEST_KEY_B64, now + 11 * 60 * 1000)).toThrow(
      TikTokOAuthError,
    );
  });

  it("exchangeTikTokCode gửi form-urlencoded đúng chuẩn và đọc token trả về", async () => {
    const fakeFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://open.tiktokapis.com/v2/oauth/token/");
      expect(init?.method).toBe("POST");
      const headers = init?.headers as Record<string, string>;
      expect(headers["content-type"]).toBe("application/x-www-form-urlencoded");
      const params = new URLSearchParams(String(init?.body));
      expect(params.get("grant_type")).toBe("authorization_code");
      expect(params.get("client_key")).toBe("ck");
      expect(params.get("client_secret")).toBe("cs");
      expect(params.get("code")).toBe("auth_code_1");
      expect(params.get("redirect_uri")).toBe("https://post-pilot-azure-ten.vercel.app/api/tiktok/callback");
      return new Response(
        JSON.stringify({
          access_token: "act_1",
          refresh_token: "rft_1",
          open_id: "open_123",
          expires_in: 86400,
          refresh_expires_in: 31536000,
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const res = await exchangeTikTokCode(
      {
        clientKey: "ck",
        clientSecret: "cs",
        code: "auth_code_1",
        redirectUri: "https://post-pilot-azure-ten.vercel.app/api/tiktok/callback",
      },
      { fetch: fakeFetch },
    );

    expect(res.accessToken).toBe("act_1");
    expect(res.refreshToken).toBe("rft_1");
    expect(res.openId).toBe("open_123");
    expect(res.expiresIn).toBe(86400);
  });

  it("refreshTikTokToken gửi grant_type=refresh_token và trả token mới", async () => {
    const fakeFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const params = new URLSearchParams(String(init?.body));
      expect(params.get("grant_type")).toBe("refresh_token");
      expect(params.get("refresh_token")).toBe("rft_old");
      return new Response(
        JSON.stringify({
          access_token: "act_new",
          refresh_token: "rft_new",
          open_id: "open_123",
          expires_in: 86400,
          refresh_expires_in: 31536000,
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const res = await refreshTikTokToken(
      { clientKey: "ck", clientSecret: "cs", refreshToken: "rft_old" },
      { fetch: fakeFetch },
    );
    expect(res.accessToken).toBe("act_new");
    expect(res.refreshToken).toBe("rft_new");
  });

  it("ensureValidTikTokAccessToken tự làm mới token khi sắp hết hạn và mã hóa lưu lại DB", async () => {
    const now = 1_700_000_000_000;
    let updatedPayload: Record<string, unknown> | null = null;
    const fakeDb = {
      from: () => ({
        update: (payload: Record<string, unknown>) => {
          updatedPayload = payload;
          const chain = {
            eq: () => chain,
            then: (resolve: (v: unknown) => void) => resolve({ error: null }),
          };
          return chain;
        },
      }),
    } as unknown as Parameters<typeof ensureValidTikTokAccessToken>[0];

    const fakeFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          access_token: "act_refreshed",
          refresh_token: "rft_refreshed",
          open_id: "open_123",
          expires_in: 86400,
          refresh_expires_in: 31536000,
          scope: "user.info.basic,video.publish",
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;

    const result = await ensureValidTikTokAccessToken(
      fakeDb,
      "ws-1",
      {
        id: "conn-1",
        token_encrypted: encryptToken("act_expired", TEST_KEY_B64),
        token_expires_at: new Date(now - 60_000).toISOString(),
        refresh_token_encrypted: encryptToken("rft_valid", TEST_KEY_B64),
        refresh_token_expires_at: new Date(now + 86_400_000).toISOString(),
      },
      {
        fetch: fakeFetch,
        now: () => now,
        clientKey: "ck",
        clientSecret: "cs",
        encryptionKey: TEST_KEY_B64,
      },
    );

    expect(result.refreshed).toBe(true);
    expect(result.accessToken).toBe("act_refreshed");
    expect(updatedPayload).not.toBeNull();
    expect((updatedPayload as unknown as Record<string, unknown>).granted_scope).toBe(
      "user.info.basic,video.publish",
    );
    expect(decryptToken(String((updatedPayload as unknown as Record<string, unknown>).token_encrypted), TEST_KEY_B64)).toBe(
      "act_refreshed",
    );
  });
});
