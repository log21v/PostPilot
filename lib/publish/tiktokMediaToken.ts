import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { DEFAULT_APP_BASE_URL } from "./tiktokOAuth";

export const TIKTOK_MEDIA_TOKEN_TTL_MS = 30 * 60 * 1000;

export interface TikTokMediaTokenPayload {
  workspaceId: string;
  publishRecordId: string;
  exp: number;
}

function resolveMediaHmacSecret(secretOverride?: string): Buffer {
  const raw = secretOverride ?? serverEnv().TOKEN_ENCRYPTION_KEY;
  return createHmac("sha256", Buffer.from(raw, "base64"))
    .update("postpilot:tiktok:media-proxy:v1", "utf8")
    .digest();
}

export function signTikTokMediaToken(
  input: {
    workspaceId: string;
    publishRecordId: string;
    exp?: number;
  },
  secretOverride?: string,
  nowMs: number = Date.now(),
): string {
  const workspaceId = input.workspaceId.trim();
  const publishRecordId = input.publishRecordId.trim();
  if (!workspaceId || !publishRecordId) {
    throw new Error("Thiếu thông tin để ký mã ảnh tạm cho TikTok.");
  }
  const payload: TikTokMediaTokenPayload = {
    workspaceId,
    publishRecordId,
    exp: input.exp ?? nowMs + TIKTOK_MEDIA_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", resolveMediaHmacSecret(secretOverride))
    .update(encoded, "utf8")
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyTikTokMediaToken(
  token: string,
  secretOverride?: string,
  nowMs: number = Date.now(),
): TikTokMediaTokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [encoded, providedSig] = parts;

  let expectedSig: Buffer;
  try {
    expectedSig = createHmac("sha256", resolveMediaHmacSecret(secretOverride))
      .update(encoded, "utf8")
      .digest();
  } catch {
    return null;
  }

  let providedBuf: Buffer;
  try {
    providedBuf = Buffer.from(providedSig, "base64url");
  } catch {
    return null;
  }

  if (providedBuf.length !== expectedSig.length || !timingSafeEqual(providedBuf, expectedSig)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (
    typeof record.workspaceId !== "string" ||
    !record.workspaceId.trim() ||
    typeof record.publishRecordId !== "string" ||
    !record.publishRecordId.trim() ||
    typeof record.exp !== "number" ||
    !Number.isFinite(record.exp)
  ) {
    return null;
  }

  if (record.exp <= nowMs) {
    return null;
  }

  return {
    workspaceId: record.workspaceId.trim(),
    publishRecordId: record.publishRecordId.trim(),
    exp: record.exp,
  };
}

export function resolveTikTokMediaBaseUrl(baseUrl?: string): string {
  const raw = (baseUrl ?? process.env.APP_BASE_URL ?? DEFAULT_APP_BASE_URL).trim();
  return raw.replace(/\/+$/, "");
}

export function buildTikTokMediaProxyUrl(
  token: string,
  index: number,
  baseUrl?: string,
): string {
  if (!Number.isInteger(index) || index < 0) {
    throw new Error("Chỉ số ảnh proxy TikTok không hợp lệ.");
  }
  const origin = resolveTikTokMediaBaseUrl(baseUrl);
  return `${origin}/api/tiktok-media/${encodeURIComponent(token)}/${index}`;
}
