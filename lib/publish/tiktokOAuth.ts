import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { decryptToken, encryptToken } from "@/lib/supabase/crypto";

export const TIKTOK_AUTH_URL = "https://www.tiktok.com/v2/auth/authorize/";
export const TIKTOK_TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
export const TIKTOK_USER_INFO_URL =
  "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name";
export const TIKTOK_SCOPES = "user.info.basic,video.publish,video.list";
export const TIKTOK_REQUIRED_PUBLISH_SCOPE = "video.publish";
export const TIKTOK_REQUIRED_READ_SCOPE = "video.list";
export const DEFAULT_APP_BASE_URL = "https://post-pilot-azure-ten.vercel.app";
export const TIKTOK_STATE_COOKIE = "pp_tiktok_oauth_state";

const STATE_TTL_MS = 10 * 60 * 1000;
const REFRESH_BUFFER_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 20_000;

export class TikTokOAuthError extends Error {
  constructor(
    message: string,
    readonly code: "config" | "state" | "exchange" | "refresh" | "expired" | "network" = "exchange",
    readonly apiErrorCode?: string,
  ) {
    super(message);
    this.name = "TikTokOAuthError";
  }
}

export interface TikTokOAuthStatePayload {
  workspaceId: string;
  workspaceSlug: string;
  userId: string;
  returnTo: string;
  nonce: string;
  exp: number;
}

export interface TikTokTokenResponse {
  accessToken: string;
  refreshToken: string;
  openId: string;
  expiresIn: number;
  refreshExpiresIn: number;
  scope?: string;
}

export interface TikTokOAuthFetchDeps {
  fetch?: typeof fetch;
  now?: () => number;
}

export function resolveTikTokRedirectUri(baseUrl?: string): string {
  const raw = (baseUrl ?? process.env.APP_BASE_URL ?? DEFAULT_APP_BASE_URL).trim();
  const normalized = raw.replace(/\/+$/, "");
  return `${normalized}/api/tiktok/callback`;
}

export function sanitizeTikTokReturnTo(
  raw: string | null | undefined,
  workspaceSlug: string,
): string {
  const fallback = `/${encodeURIComponent(workspaceSlug)}/tao-noi-dung`;
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

function resolveHmacSecret(secretOverride?: string): Buffer {
  const raw = secretOverride ?? serverEnv().TOKEN_ENCRYPTION_KEY;
  return createHmac("sha256", Buffer.from(raw, "base64"))
    .update("postpilot:tiktok:oauth:state:v1", "utf8")
    .digest();
}

export function signTikTokOAuthState(
  input: Omit<TikTokOAuthStatePayload, "nonce" | "exp"> & {
    nonce?: string;
    exp?: number;
  },
  secretOverride?: string,
  nowMs: number = Date.now(),
): string {
  const payload: TikTokOAuthStatePayload = {
    workspaceId: input.workspaceId,
    workspaceSlug: input.workspaceSlug,
    userId: input.userId,
    returnTo: sanitizeTikTokReturnTo(input.returnTo, input.workspaceSlug),
    nonce: input.nonce ?? randomBytes(16).toString("base64url"),
    exp: input.exp ?? nowMs + STATE_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", resolveHmacSecret(secretOverride))
    .update(encoded, "utf8")
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyTikTokOAuthState(
  state: string,
  secretOverride?: string,
  nowMs: number = Date.now(),
): TikTokOAuthStatePayload {
  if (!state || typeof state !== "string") {
    throw new TikTokOAuthError("Thiếu mã xác thực kết nối TikTok.", "state");
  }
  const parts = state.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new TikTokOAuthError("Mã xác thực kết nối TikTok không hợp lệ.", "state");
  }
  const [encoded, providedSig] = parts;
  const expectedSig = createHmac("sha256", resolveHmacSecret(secretOverride))
    .update(encoded, "utf8")
    .digest();
  let providedBuf: Buffer;
  try {
    providedBuf = Buffer.from(providedSig, "base64url");
  } catch {
    throw new TikTokOAuthError("Mã xác thực kết nối TikTok không hợp lệ.", "state");
  }
  if (providedBuf.length !== expectedSig.length || !timingSafeEqual(providedBuf, expectedSig)) {
    throw new TikTokOAuthError("Mã xác thực kết nối TikTok không khớp.", "state");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    throw new TikTokOAuthError("Không đọc được mã xác thực kết nối TikTok.", "state");
  }

  if (typeof parsed !== "object" || parsed === null) {
    throw new TikTokOAuthError("Mã xác thực kết nối TikTok không hợp lệ.", "state");
  }
  const record = parsed as Record<string, unknown>;
  if (
    typeof record.workspaceId !== "string" ||
    !record.workspaceId ||
    typeof record.workspaceSlug !== "string" ||
    !record.workspaceSlug ||
    typeof record.userId !== "string" ||
    !record.userId ||
    typeof record.returnTo !== "string" ||
    typeof record.nonce !== "string" ||
    typeof record.exp !== "number"
  ) {
    throw new TikTokOAuthError("Mã xác thực kết nối TikTok thiếu thông tin.", "state");
  }

  if (record.exp <= nowMs) {
    throw new TikTokOAuthError("Phiên kết nối TikTok đã hết hạn. Vui lòng thử lại.", "state");
  }

  return {
    workspaceId: record.workspaceId,
    workspaceSlug: record.workspaceSlug,
    userId: record.userId,
    returnTo: sanitizeTikTokReturnTo(record.returnTo, record.workspaceSlug),
    nonce: record.nonce,
    exp: record.exp,
  };
}

export function parseTikTokScopes(rawScope?: string | null): string[] {
  if (!rawScope || typeof rawScope !== "string") return [];
  return [
    ...new Set(
      rawScope
        .split(/[,\s]+/)
        .map((scope) => scope.trim())
        .filter(Boolean),
    ),
  ];
}

export function hasTikTokPublishScope(rawScope?: string | null): boolean {
  return parseTikTokScopes(rawScope).includes(TIKTOK_REQUIRED_PUBLISH_SCOPE);
}

export function hasTikTokReadScope(rawScope?: string | null): boolean {
  return parseTikTokScopes(rawScope).includes(TIKTOK_REQUIRED_READ_SCOPE);
}

export function buildTikTokAuthorizeUrl(params: {
  clientKey: string;
  redirectUri: string;
  state: string;
  scope?: string;
}): string {
  const scopes = parseTikTokScopes(params.scope ?? TIKTOK_SCOPES);
  const normalizedScope = scopes.length > 0 ? scopes.join(",") : TIKTOK_SCOPES;
  const query = [
    `client_key=${encodeURIComponent(params.clientKey)}`,
    // Giữ nguyên dấu phẩy (,) giữa các scope theo chuẩn TikTok OAuth v2, không mã hóa thành %2C.
    `scope=${normalizedScope
      .split(",")
      .map((item) => encodeURIComponent(item))
      .join(",")}`,
    `response_type=code`,
    `redirect_uri=${encodeURIComponent(params.redirectUri)}`,
    `state=${encodeURIComponent(params.state)}`,
  ].join("&");
  return `${TIKTOK_AUTH_URL}?${query}`;
}

function requireTikTokClientCredentials(): { clientKey: string; clientSecret: string } {
  const env = serverEnv();
  const clientKey = env.TIKTOK_CLIENT_KEY?.trim() ?? "";
  const clientSecret = env.TIKTOK_CLIENT_SECRET?.trim() ?? "";
  if (!clientKey || !clientSecret) {
    throw new TikTokOAuthError(
      "Chưa cấu hình khóa kết nối TikTok (TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET).",
      "config",
    );
  }
  return { clientKey, clientSecret };
}

function parseTokenPayload(
  raw: unknown,
  code: "exchange" | "refresh",
): TikTokTokenResponse {
  if (typeof raw !== "object" || raw === null) {
    throw new TikTokOAuthError("TikTok trả phản hồi không đọc được.", code);
  }
  const obj = raw as Record<string, unknown>;
  const data =
    typeof obj.data === "object" && obj.data !== null
      ? (obj.data as Record<string, unknown>)
      : obj;

  if (typeof obj.error === "string" && obj.error && obj.error !== "ok") {
    const apiCode = obj.error.trim();
    const logId = typeof obj.log_id === "string" ? obj.log_id : undefined;
    console.warn("[tiktok][oauth] token_endpoint_error", { action: code, apiCode, logId });
    throw new TikTokOAuthError(
      code === "refresh"
        ? "Kết nối TikTok đã hết hạn và không tự làm mới được. Hãy bấm Kết nối TikTok để kết nối lại."
        : "TikTok từ chối cấp quyền kết nối. Vui lòng thử lại.",
      code,
      apiCode,
    );
  }

  const accessToken = typeof data.access_token === "string" ? data.access_token.trim() : "";
  const refreshToken = typeof data.refresh_token === "string" ? data.refresh_token.trim() : "";
  const openId = typeof data.open_id === "string" ? data.open_id.trim() : "";
  const expiresIn =
    typeof data.expires_in === "number" && Number.isFinite(data.expires_in) && data.expires_in > 0
      ? data.expires_in
      : 86_400;
  const refreshExpiresIn =
    typeof data.refresh_expires_in === "number" &&
    Number.isFinite(data.refresh_expires_in) &&
    data.refresh_expires_in > 0
      ? data.refresh_expires_in
      : 365 * 86_400;

  if (!accessToken || !openId) {
    console.warn("[tiktok][oauth] token_payload_incomplete", {
      action: code,
      hasAccessToken: Boolean(accessToken),
      hasOpenId: Boolean(openId),
    });
    throw new TikTokOAuthError(
      code === "refresh"
        ? "Kết nối TikTok đã hết hạn và không tự làm mới được. Hãy bấm Kết nối TikTok để kết nối lại."
        : "TikTok không trả đủ thông tin tài khoản. Vui lòng thử lại.",
      code,
    );
  }

  return {
    accessToken,
    refreshToken,
    openId,
    expiresIn,
    refreshExpiresIn,
    scope: typeof data.scope === "string" ? data.scope : undefined,
  };
}

export async function exchangeTikTokCode(
  input: {
    clientKey?: string;
    clientSecret?: string;
    code: string;
    redirectUri: string;
  },
  deps: TikTokOAuthFetchDeps = {},
): Promise<TikTokTokenResponse> {
  const creds =
    input.clientKey && input.clientSecret
      ? { clientKey: input.clientKey, clientSecret: input.clientSecret }
      : requireTikTokClientCredentials();
  const body = new URLSearchParams({
    client_key: creds.clientKey,
    client_secret: creds.clientSecret,
    code: input.code,
    grant_type: "authorization_code",
    redirect_uri: input.redirectUri,
  });

  const doFetch = deps.fetch ?? globalThis.fetch.bind(globalThis);
  let response: Response;
  try {
    response = await doFetch(TIKTOK_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new TikTokOAuthError("Không kết nối được tới máy chủ TikTok. Vui lòng thử lại.", "exchange");
  }

  if (!response.ok) {
    throw new TikTokOAuthError("TikTok từ chối đổi mã xác thực. Vui lòng kết nối lại.", "exchange");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(await response.text());
  } catch {
    throw new TikTokOAuthError("Không đọc được phản hồi từ TikTok.", "exchange");
  }

  return parseTokenPayload(parsed, "exchange");
}

export async function refreshTikTokToken(
  input: {
    clientKey?: string;
    clientSecret?: string;
    refreshToken: string;
  },
  deps: TikTokOAuthFetchDeps = {},
): Promise<TikTokTokenResponse> {
  const creds =
    input.clientKey && input.clientSecret
      ? { clientKey: input.clientKey, clientSecret: input.clientSecret }
      : requireTikTokClientCredentials();
  const body = new URLSearchParams({
    client_key: creds.clientKey,
    client_secret: creds.clientSecret,
    grant_type: "refresh_token",
    refresh_token: input.refreshToken,
  });

  const doFetch = deps.fetch ?? globalThis.fetch.bind(globalThis);
  let response: Response;
  try {
    response = await doFetch(TIKTOK_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    console.warn("[tiktok][oauth] refresh_network_error");
    throw new TikTokOAuthError(
      "Không kết nối được tới máy chủ TikTok để làm mới phiên đăng nhập. Vui lòng thử lại sau.",
      "network",
    );
  }

  if (!response.ok) {
    console.warn("[tiktok][oauth] refresh_http_error", { status: response.status });
    throw new TikTokOAuthError(
      "Kết nối TikTok đã hết hạn và không tự làm mới được. Hãy bấm Kết nối TikTok để kết nối lại.",
      "refresh",
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(await response.text());
  } catch {
    console.warn("[tiktok][oauth] refresh_parse_error");
    throw new TikTokOAuthError(
      "Không đọc được phản hồi làm mới kết nối từ TikTok. Hãy bấm Kết nối TikTok để kết nối lại.",
      "refresh",
    );
  }

  return parseTokenPayload(parsed, "refresh");
}

export async function fetchTikTokDisplayName(
  accessToken: string,
  deps: TikTokOAuthFetchDeps = {},
): Promise<string | null> {
  const doFetch = deps.fetch ?? globalThis.fetch.bind(globalThis);
  try {
    const response = await doFetch(TIKTOK_USER_INFO_URL, {
      method: "GET",
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      data?: { user?: { display_name?: string } };
    };
    const name = payload?.data?.user?.display_name?.trim();
    return name || null;
  } catch {
    return null;
  }
}

export interface StoredTikTokConnection {
  id?: string;
  /** ID workspace sở hữu dòng channel_connections gốc (khi dùng kết nối chung, luôn ghi refresh về dòng này). */
  workspace_id?: string | null;
  open_id?: string | null;
  account_name?: string | null;
  token_encrypted: string;
  token_expires_at: string | null;
  refresh_token_encrypted?: string | null;
  refresh_token_expires_at?: string | null;
  granted_scope?: string | null;
}

/**
 * Trả về access token TikTok còn hiệu lực. Nếu token đã hết hạn hoặc sắp hết hạn (<= 5 phút),
 * tự động gọi `refresh_token` và cập nhật lại `channel_connections`.
 */
export async function ensureValidTikTokAccessToken(
  db: SupabaseClient,
  workspaceId: string,
  connection: StoredTikTokConnection,
  deps: TikTokOAuthFetchDeps & {
    clientKey?: string;
    clientSecret?: string;
    encryptionKey?: string;
  } = {},
): Promise<{ accessToken: string; refreshed: boolean }> {
  const now = deps.now ?? (() => Date.now());
  const nowMs = now();
  const expiresAtMs = connection.token_expires_at ? Date.parse(connection.token_expires_at) : Number.NaN;
  const needsRefresh = !Number.isFinite(expiresAtMs) || expiresAtMs <= nowMs + REFRESH_BUFFER_MS;

  if (!needsRefresh) {
    try {
      return {
        accessToken: decryptToken(connection.token_encrypted, deps.encryptionKey),
        refreshed: false,
      };
    } catch {
      console.warn("[tiktok][oauth] decrypt_access_failed", { workspaceId });
      throw new TikTokOAuthError(
        "Kết nối TikTok đã hết hạn hoặc không đọc được. Hãy bấm Kết nối TikTok để kết nối lại.",
        "expired",
      );
    }
  }

  if (!connection.refresh_token_encrypted) {
    console.warn("[tiktok][oauth] missing_refresh_token", { workspaceId });
    throw new TikTokOAuthError(
      "Kết nối TikTok đã hết hạn và không tự làm mới được. Hãy bấm Kết nối TikTok để kết nối lại.",
      "expired",
    );
  }

  if (connection.refresh_token_expires_at) {
    const refreshExp = Date.parse(connection.refresh_token_expires_at);
    if (Number.isFinite(refreshExp) && refreshExp <= nowMs) {
      console.warn("[tiktok][oauth] refresh_token_expired", { workspaceId });
      throw new TikTokOAuthError(
        "Kết nối TikTok đã hết hạn và không tự làm mới được. Hãy bấm Kết nối TikTok để kết nối lại.",
        "expired",
      );
    }
  }

  let refreshTokenPlain: string;
  try {
    refreshTokenPlain = decryptToken(connection.refresh_token_encrypted, deps.encryptionKey);
  } catch {
    console.warn("[tiktok][oauth] decrypt_refresh_failed", { workspaceId });
    throw new TikTokOAuthError(
      "Kết nối TikTok đã hết hạn và không tự làm mới được. Hãy bấm Kết nối TikTok để kết nối lại.",
      "expired",
    );
  }

  const refreshed = await refreshTikTokToken(
    {
      clientKey: deps.clientKey,
      clientSecret: deps.clientSecret,
      refreshToken: refreshTokenPlain,
    },
    deps,
  );

  const nextTokenEncrypted = encryptToken(refreshed.accessToken, deps.encryptionKey);
  const nextRefreshEncrypted = refreshed.refreshToken
    ? encryptToken(refreshed.refreshToken, deps.encryptionKey)
    : connection.refresh_token_encrypted;
  const nextExpiresAt = new Date(nowMs + refreshed.expiresIn * 1000).toISOString();
  const nextRefreshExpiresAt = refreshed.refreshToken
    ? new Date(nowMs + refreshed.refreshExpiresIn * 1000).toISOString()
    : connection.refresh_token_expires_at ?? null;

  const baseUpdatePayload = {
    token_encrypted: nextTokenEncrypted,
    token_expires_at: nextExpiresAt,
    refresh_token_encrypted: nextRefreshEncrypted,
    refresh_token_expires_at: nextRefreshExpiresAt,
    updated_at: new Date(nowMs).toISOString(),
  };
  const updatePayload =
    refreshed.scope !== undefined
      ? {
          ...baseUpdatePayload,
          granted_scope: parseTikTokScopes(refreshed.scope).join(","),
        }
      : baseUpdatePayload;

  const targetWorkspaceId =
    typeof connection.workspace_id === "string" && connection.workspace_id.trim()
      ? connection.workspace_id
      : workspaceId;

  const runUpdate = async (payload: Record<string, unknown>) => {
    const query = db
      .from("channel_connections")
      .update(payload)
      .eq("workspace_id", targetWorkspaceId)
      .eq("channel", "tiktok");
    return connection.id ? await query.eq("id", connection.id) : await query;
  };

  const updateRes = await runUpdate(updatePayload);
  const updateError = (updateRes as { error?: { code?: string; message?: string } | null } | null)?.error;
  if (
    updateError &&
    refreshed.scope !== undefined &&
    (updateError.code === "42703" || updateError.message?.includes("granted_scope"))
  ) {
    console.warn("[tiktok][oauth] granted_scope_column_missing", { workspaceId });
    await runUpdate(baseUpdatePayload);
  }

  return { accessToken: refreshed.accessToken, refreshed: true };
}
