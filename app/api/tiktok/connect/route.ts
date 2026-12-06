import { NextResponse, type NextRequest } from "next/server";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
import { serverEnv } from "@/lib/env";
import {
  buildTikTokAuthorizeUrl,
  resolveTikTokRedirectUri,
  sanitizeTikTokReturnTo,
  signTikTokOAuthState,
  TIKTOK_STATE_COOKIE,
} from "@/lib/publish/tiktokOAuth";

export async function GET(request: NextRequest) {
  const workspaceSlug = request.nextUrl.searchParams.get("workspace")?.trim() ?? "";
  if (!workspaceSlug) {
    return NextResponse.json({ message: "Thiếu mã thương hiệu." }, { status: 400 });
  }

  let member;
  try {
    member = await requireWorkspace(workspaceSlug, ["admin", "reviewer"]);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return NextResponse.json(
        { message: "Chỉ quản trị hoặc người duyệt mới có quyền kết nối kênh TikTok." },
        { status: 403 },
      );
    }
    throw error;
  }

  const returnTo = sanitizeTikTokReturnTo(
    request.nextUrl.searchParams.get("returnTo"),
    workspaceSlug,
  );

  const clientKey = serverEnv().TIKTOK_CLIENT_KEY?.trim() ?? "";
  if (!clientKey) {
    const errUrl = new URL(returnTo, request.nextUrl.origin);
    errUrl.searchParams.set("tiktok", "error");
    errUrl.searchParams.set("reason", "missing_config");
    return NextResponse.redirect(errUrl);
  }

  const state = signTikTokOAuthState({
    workspaceId: member.workspace_id,
    workspaceSlug,
    userId: member.user_id,
    returnTo,
  });

  const redirectUri = resolveTikTokRedirectUri();
  const authorizeUrl = buildTikTokAuthorizeUrl({
    clientKey,
    redirectUri,
    state,
  });

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(TIKTOK_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/tiktok/callback",
    maxAge: 600,
  });
  return response;
}
