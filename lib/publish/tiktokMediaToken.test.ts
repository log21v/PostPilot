import { describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";

vi.mock("server-only", () => ({}));

import {
  buildTikTokMediaProxyUrl,
  signTikTokMediaToken,
  TIKTOK_MEDIA_TOKEN_TTL_MS,
  verifyTikTokMediaToken,
} from "./tiktokMediaToken";

const SECRET_A = randomBytes(32).toString("base64");
const SECRET_B = randomBytes(32).toString("base64");

describe("tiktokMediaToken", () => {
  it("ký và kiểm chữ ký thành công khi token còn hạn", () => {
    const now = 1_700_000_000_000;
    const token = signTikTokMediaToken(
      { workspaceId: "ws-1", publishRecordId: "rec-1" },
      SECRET_A,
      now,
    );

    const payload = verifyTikTokMediaToken(token, SECRET_A, now + 60_000);
    expect(payload).toEqual({
      workspaceId: "ws-1",
      publishRecordId: "rec-1",
      exp: now + TIKTOK_MEDIA_TOKEN_TTL_MS,
    });
  });

  it("từ chối token bị sửa chữ ký, bị sửa payload hoặc ký bằng khóa khác", () => {
    const now = 1_700_000_000_000;
    const token = signTikTokMediaToken(
      { workspaceId: "ws-1", publishRecordId: "rec-1" },
      SECRET_A,
      now,
    );
    const [encoded, sig] = token.split(".");
    const tamperedSig = `${encoded}.${sig.startsWith("A") ? "B" : "A"}${sig.slice(1)}`;
    const tamperedPayload = `${Buffer.from(
      JSON.stringify({ workspaceId: "ws-2", publishRecordId: "rec-1", exp: now + 60_000 }),
      "utf8",
    ).toString("base64url")}.${sig}`;

    expect(verifyTikTokMediaToken(tamperedSig, SECRET_A, now + 1000)).toBeNull();
    expect(verifyTikTokMediaToken(tamperedPayload, SECRET_A, now + 1000)).toBeNull();
    expect(verifyTikTokMediaToken(token, SECRET_B, now + 1000)).toBeNull();
    expect(verifyTikTokMediaToken("not-a-valid-token", SECRET_A, now + 1000)).toBeNull();
    expect(verifyTikTokMediaToken("", SECRET_A, now + 1000)).toBeNull();
  });

  it("từ chối token đã hết hạn", () => {
    const now = 1_700_000_000_000;
    const token = signTikTokMediaToken(
      { workspaceId: "ws-1", publishRecordId: "rec-1" },
      SECRET_A,
      now,
    );

    expect(
      verifyTikTokMediaToken(token, SECRET_A, now + TIKTOK_MEDIA_TOKEN_TTL_MS),
    ).toBeNull();
    expect(
      verifyTikTokMediaToken(token, SECRET_A, now + TIKTOK_MEDIA_TOKEN_TTL_MS + 1),
    ).toBeNull();
  });

  it("dựng URL proxy chuẩn từ base URL đã cấu hình", () => {
    const url = buildTikTokMediaProxyUrl(
      "abc.def",
      2,
      "https://post-pilot-azure-ten.vercel.app/",
    );
    expect(url).toBe("https://post-pilot-azure-ten.vercel.app/api/tiktok-media/abc.def/2");
  });
});
