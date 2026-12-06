import { NextResponse, type NextRequest } from "next/server";
import { requireMembership } from "@/lib/auth/membership";
import { createAuthClient } from "@/lib/supabase/auth";
import { encryptToken } from "@/lib/supabase/crypto";
import { createAdminClient } from "@/lib/supabase/server";
import {
  exchangeTikTokCode,
  fetchTikTokDisplayName,
  resolveTikTokRedirectUri,
  TIKTOK_STATE_COOKIE,
  verifyTikTokOAuthState,
} from "@/lib/publish/tiktokOAuth";

function buildRedirectWithStatus(
  origin: string,
  returnTo: string,
  status: "connected" | "error",
  reason?: string,
): NextResponse {
  const url = new URL(returnTo, origin);
  url.searchParams.set("tiktok", status);
  if (reason) url.searchParams.set("reason", reason);
  const response = NextResponse.redirect(url);
  response.cookies.delete({ name: TIKTOK_STATE_COOKIE, path: "/api/tiktok/callback" });
  return response;
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const stateParam = request.nextUrl.searchParams.get("state") ?? "";
  const codeParam = request.nextUrl.searchParams.get("code")?.trim() ?? "";
  const errorParam = request.nextUrl.searchParams.get("error")?.trim() ?? "";

  let verifiedState;
  try {
    verifiedState = verifyTikTokOAuthState(stateParam);
  } catch {
    return buildRedirectWithStatus(origin, "/", "error", "invalid_state");
  }

  const cookieState = request.cookies.get(TIKTOK_STATE_COOKIE)?.value ?? "";
  if (cookieState && cookieState !== stateParam) {
    return buildRedirectWithStatus(origin, verifiedState.returnTo, "error", "state_mismatch");
  }

  if (errorParam) {
    return buildRedirectWithStatus(origin, verifiedState.returnTo, "error", "denied");
  }

  if (!codeParam) {
    return buildRedirectWithStatus(origin, verifiedState.returnTo, "error", "missing_code");
  }

  const auth = await createAuthClient();
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user || user.id !== verifiedState.userId) {
    return buildRedirectWithStatus(origin, verifiedState.returnTo, "error", "unauthorized");
  }

  try {
    await requireMembership(user.id, verifiedState.workspaceId, ["admin", "reviewer", "editor"]);
  } catch {
    return buildRedirectWithStatus(origin, verifiedState.returnTo, "error", "forbidden");
  }

  try {
    const redirectUri = resolveTikTokRedirectUri();
    const tokens = await exchangeTikTokCode({ code: codeParam, redirectUri });
    const displayName = (await fetchTikTokDisplayName(tokens.accessToken)) ?? "Tài khoản TikTok";

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const tokenExpiresAt = new Date(nowMs + tokens.expiresIn * 1000).toISOString();
    const refreshTokenExpiresAt = tokens.refreshToken
      ? new Date(nowMs + tokens.refreshExpiresIn * 1000).toISOString()
      : null;

    const db = createAdminClient();
    const { data: existing } = await db
      .from("channel_connections")
      .select("id")
      .eq("workspace_id", verifiedState.workspaceId)
      .eq("channel", "tiktok")
      .limit(1)
      .maybeSingle();

    const rowData = {
      open_id: tokens.openId,
      account_name: displayName,
      token_encrypted: encryptToken(tokens.accessToken),
      token_expires_at: tokenExpiresAt,
      refresh_token_encrypted: tokens.refreshToken ? encryptToken(tokens.refreshToken) : null,
      refresh_token_expires_at: refreshTokenExpiresAt,
      status: "active",
      updated_at: nowIso,
    };

    if (existing?.id) {
      const { error } = await db
        .from("channel_connections")
        .update(rowData)
        .eq("id", existing.id)
        .eq("workspace_id", verifiedState.workspaceId);
      if (error) {
        return buildRedirectWithStatus(origin, verifiedState.returnTo, "error", "save_failed");
      }
    } else {
      const { error } = await db.from("channel_connections").insert({
        workspace_id: verifiedState.workspaceId,
        channel: "tiktok",
        ...rowData,
      });
      if (error) {
        return buildRedirectWithStatus(origin, verifiedState.returnTo, "error", "save_failed");
      }
    }

    return buildRedirectWithStatus(origin, verifiedState.returnTo, "connected");
  } catch {
    return buildRedirectWithStatus(origin, verifiedState.returnTo, "error", "exchange_failed");
  }
}
