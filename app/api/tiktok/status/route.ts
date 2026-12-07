import { NextResponse, type NextRequest } from "next/server";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
import { resolveChannelConnection } from "@/lib/connections/sharedConnections";
import { createAdminClient } from "@/lib/supabase/server";
import {
  ensureValidTikTokAccessToken,
  hasTikTokPublishScope,
  hasTikTokReadScope,
  parseTikTokScopes,
  TikTokOAuthError,
} from "@/lib/publish/tiktokOAuth";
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

  const isAdmin = member.role === "admin";
  const includeCreatorInfo = request.nextUrl.searchParams.get("creatorInfo") === "1";
  const db = createAdminClient();
  const resolved = await resolveChannelConnection(db, member.workspace_id, "tiktok");
  const conn = resolved?.connection ?? null;

  if (!resolved || !conn) {
    return NextResponse.json(
      {
        connected: false,
        shared: false,
        sharedSourceWorkspaceName: null,
        accountName: null,
        privacyOptions: ["SELF_ONLY"],
        sandboxOnly: true,
        needsReconnect: false,
        grantedScopes: [],
        missingPublishScope: false,
        missingReadScope: false,
        canConnect: isAdmin,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  // Workspace dùng kết nối chung không được tự kết nối lại/ghi đè kênh của hệ thống.
  const canConnect = isAdmin && !resolved.shared;

  const accountName = typeof conn.account_name === "string" && conn.account_name.trim()
    ? conn.account_name.trim()
    : "Tài khoản TikTok";
  const hasRecordedScope = typeof conn.granted_scope === "string";
  const grantedScopes = hasRecordedScope ? parseTikTokScopes(conn.granted_scope) : [];
  const missingPublishScopeFromStored =
    hasRecordedScope && !hasTikTokPublishScope(conn.granted_scope);
  const missingReadScopeFromStored =
    hasRecordedScope && !hasTikTokReadScope(conn.granted_scope);

  if (!includeCreatorInfo) {
    return NextResponse.json(
      {
        connected: true,
        shared: resolved.shared,
        sharedSourceWorkspaceName: resolved.sourceWorkspaceName,
        accountName,
        privacyOptions: ["SELF_ONLY"],
        sandboxOnly: true,
        needsReconnect: false,
        grantedScopes,
        missingPublishScope: missingPublishScopeFromStored,
        missingReadScope: missingReadScopeFromStored,
        canConnect,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const { accessToken } = await ensureValidTikTokAccessToken(db, resolved.sourceWorkspaceId, conn);
    const creator = await queryTikTokCreatorInfo(accessToken);
    const resolvedPrivacy = resolveTikTokPrivacyLevel(creator.privacyLevelOptions);
    return NextResponse.json(
      {
        connected: true,
        shared: resolved.shared,
        sharedSourceWorkspaceName: resolved.sourceWorkspaceName,
        accountName: creator.creatorNickname || creator.creatorUsername || accountName,
        privacyOptions: creator.privacyLevelOptions,
        defaultPrivacyLevel: resolvedPrivacy.privacyLevel,
        sandboxOnly: resolvedPrivacy.sandboxOnly,
        maxVideoDurationSec: creator.maxVideoPostDurationSec,
        needsReconnect: false,
        grantedScopes,
        missingPublishScope: missingPublishScopeFromStored,
        missingReadScope: missingReadScopeFromStored,
        canConnect,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const isScopeError =
      err instanceof TikTokRejectionError &&
      err.apiErrorCode?.trim().toLowerCase() === "scope_not_authorized";
    const isAuthError =
      isScopeError ||
      (err instanceof TikTokOAuthError && (err.code === "expired" || err.code === "refresh")) ||
      (err instanceof TikTokRejectionError &&
        (err.status === 401 ||
          err.status === 403 ||
          err.apiErrorCode === "access_token_invalid"));
    console.warn("[tiktok][status] creator_info_failed", {
      workspaceId: member.workspace_id,
      shared: resolved.shared,
      errorName: err instanceof Error ? err.name : "unknown",
      code: err instanceof TikTokOAuthError ? err.code : err instanceof TikTokRejectionError ? err.apiErrorCode ?? err.status : undefined,
      logId: err instanceof TikTokRejectionError ? err.logId ?? null : null,
      needsReconnect: isAuthError,
      missingPublishScope: missingPublishScopeFromStored || isScopeError,
    });
    return NextResponse.json(
      {
        connected: true,
        shared: resolved.shared,
        sharedSourceWorkspaceName: resolved.sourceWorkspaceName,
        accountName,
        privacyOptions: ["SELF_ONLY"],
        defaultPrivacyLevel: "SELF_ONLY",
        sandboxOnly: true,
        needsReconnect: isAuthError,
        grantedScopes,
        missingPublishScope: missingPublishScopeFromStored || isScopeError,
        missingReadScope: missingReadScopeFromStored,
        canConnect,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
