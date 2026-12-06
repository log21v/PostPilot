import { NextResponse, type NextRequest } from "next/server";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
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

  const canConnect = member.role === "admin" || member.role === "reviewer";
  const includeCreatorInfo = request.nextUrl.searchParams.get("creatorInfo") === "1";
  const db = createAdminClient();
  const baseSelect =
    "id,open_id,account_name,token_encrypted,token_expires_at,refresh_token_encrypted,refresh_token_expires_at,status";
  type TikTokStatusConnRow = {
    id: string;
    open_id: string | null;
    account_name: string | null;
    token_encrypted: string;
    token_expires_at: string | null;
    refresh_token_encrypted: string | null;
    refresh_token_expires_at: string | null;
    status: string;
    granted_scope?: string | null;
  };
  let conn: TikTokStatusConnRow | null = null;
  let error: { code?: string; message?: string } | null = null;

  const firstQuery = await db
    .from("channel_connections")
    .select(`${baseSelect},granted_scope`)
    .eq("workspace_id", member.workspace_id)
    .eq("channel", "tiktok")
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (
    firstQuery.error &&
    (firstQuery.error.code === "42703" || firstQuery.error.message?.includes("granted_scope"))
  ) {
    const fallbackQuery = await db
      .from("channel_connections")
      .select(baseSelect)
      .eq("workspace_id", member.workspace_id)
      .eq("channel", "tiktok")
      .eq("status", "active")
      .limit(1)
      .maybeSingle();
    conn = (fallbackQuery.data as TikTokStatusConnRow | null) ?? null;
    error = fallbackQuery.error;
  } else {
    conn = (firstQuery.data as TikTokStatusConnRow | null) ?? null;
    error = firstQuery.error;
  }

  if (error || !conn) {
    return NextResponse.json(
      {
        connected: false,
        accountName: null,
        privacyOptions: ["SELF_ONLY"],
        sandboxOnly: true,
        needsReconnect: false,
        grantedScopes: [],
        missingPublishScope: false,
        missingReadScope: false,
        canConnect,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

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
      errorName: err instanceof Error ? err.name : "unknown",
      code: err instanceof TikTokOAuthError ? err.code : err instanceof TikTokRejectionError ? err.apiErrorCode ?? err.status : undefined,
      logId: err instanceof TikTokRejectionError ? err.logId ?? null : null,
      needsReconnect: isAuthError,
      missingPublishScope: missingPublishScopeFromStored || isScopeError,
    });
    return NextResponse.json(
      {
        connected: true,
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
