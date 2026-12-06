import { NextResponse, type NextRequest } from "next/server";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
import { createAdminClient } from "@/lib/supabase/server";
import { ensureValidTikTokAccessToken, TikTokOAuthError } from "@/lib/publish/tiktokOAuth";
import {
  queryTikTokCreatorInfo,
  resolveTikTokPrivacyLevel,
  TikTokRejectionError,
} from "@/lib/publish/tiktok";

export async function GET(request: NextRequest) {
  const workspaceSlug = request.nextUrl.searchParams.get("workspace")?.trim() ?? "";
  if (!workspaceSlug) {
    return NextResponse.json({ message: "Thiếu mã thương hiệu." }, { status: 400 });
  }

  let member;
  try {
    member = await requireWorkspace(workspaceSlug);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ message: "Bạn không có quyền xem thương hiệu này." }, { status: 403 });
    }
    throw error;
  }

  const canConnect = member.role === "admin" || member.role === "reviewer";
  const includeCreatorInfo = request.nextUrl.searchParams.get("creatorInfo") === "1";
  const db = createAdminClient();
  const { data: conn, error } = await db
    .from("channel_connections")
    .select(
      "id,open_id,account_name,token_encrypted,token_expires_at,refresh_token_encrypted,refresh_token_expires_at,status",
    )
    .eq("workspace_id", member.workspace_id)
    .eq("channel", "tiktok")
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (error || !conn) {
    return NextResponse.json(
      {
        connected: false,
        accountName: null,
        privacyOptions: ["SELF_ONLY"],
        sandboxOnly: true,
        needsReconnect: false,
        canConnect,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const accountName = typeof conn.account_name === "string" && conn.account_name.trim()
    ? conn.account_name.trim()
    : "Tài khoản TikTok";

  if (!includeCreatorInfo) {
    return NextResponse.json(
      {
        connected: true,
        accountName,
        privacyOptions: ["SELF_ONLY"],
        sandboxOnly: true,
        needsReconnect: false,
        canConnect,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const { accessToken } = await ensureValidTikTokAccessToken(db, member.workspace_id, conn);
    const creator = await queryTikTokCreatorInfo(accessToken);
    const resolved = resolveTikTokPrivacyLevel(creator.privacyLevelOptions);
    return NextResponse.json(
      {
        connected: true,
        accountName: creator.creatorNickname || creator.creatorUsername || accountName,
        privacyOptions: creator.privacyLevelOptions,
        defaultPrivacyLevel: resolved.privacyLevel,
        sandboxOnly: resolved.sandboxOnly,
        maxVideoDurationSec: creator.maxVideoPostDurationSec,
        needsReconnect: false,
        canConnect,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const isAuthError =
      (err instanceof TikTokOAuthError && (err.code === "expired" || err.code === "refresh")) ||
      (err instanceof TikTokRejectionError &&
        (err.status === 401 ||
          err.status === 403 ||
          err.apiErrorCode === "access_token_invalid" ||
          err.apiErrorCode === "scope_not_authorized"));
    console.warn("[tiktok][status] creator_info_failed", {
      workspaceId: member.workspace_id,
      errorName: err instanceof Error ? err.name : "unknown",
      code: err instanceof TikTokOAuthError ? err.code : err instanceof TikTokRejectionError ? err.apiErrorCode ?? err.status : undefined,
      needsReconnect: isAuthError,
    });
    return NextResponse.json(
      {
        connected: true,
        accountName,
        privacyOptions: ["SELF_ONLY"],
        defaultPrivacyLevel: "SELF_ONLY",
        sandboxOnly: true,
        needsReconnect: isAuthError,
        canConnect,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
