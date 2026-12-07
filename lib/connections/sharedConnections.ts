import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChannelType } from "@/lib/types/db";

/** Slug mặc định của thương hiệu giữ 3 kết nối nền tảng dùng chung (Facebook, Instagram, TikTok). */
export const DEFAULT_SHARED_CONNECTIONS_WORKSPACE_SLUG = "ecomdy-demo";

export const ALL_SOCIAL_CHANNELS: readonly ChannelType[] = ["facebook", "instagram", "tiktok"];

const BASE_CONNECTION_SELECT =
  "id,workspace_id,channel,page_id,ig_id,open_id,account_name,token_encrypted,token_expires_at,refresh_token_encrypted,refresh_token_expires_at,status";

export interface ChannelConnectionRecord {
  id: string;
  workspace_id: string;
  channel: ChannelType;
  page_id: string | null;
  ig_id: string | null;
  open_id: string | null;
  account_name: string | null;
  token_encrypted: string;
  token_expires_at: string | null;
  refresh_token_encrypted: string | null;
  refresh_token_expires_at: string | null;
  granted_scope: string | null;
  status: string;
}

export interface ResolvedChannelConnection {
  connection: ChannelConnectionRecord;
  /** True nếu đang dùng kết nối từ workspace nguồn dùng chung thay vì kết nối riêng của workspace. */
  shared: boolean;
  /** ID workspace sở hữu dòng channel_connections gốc (luôn dùng ID này khi ghi/làm mới token). */
  sourceWorkspaceId: string;
  /** Tên hiển thị của workspace sở hữu (chỉ có khi shared=true). */
  sourceWorkspaceName: string | null;
  /** Slug của workspace sở hữu (chỉ có khi shared=true). */
  sourceWorkspaceSlug: string | null;
}

export interface SharedSourceWorkspace {
  id: string;
  name: string;
  slug: string;
}

export interface ResolveConnectionOptions {
  /** Ghi đè slug workspace nguồn dùng chung (chủ yếu cho test). */
  sharedWorkspaceSlug?: string;
}

function isSocialChannel(value: unknown): value is ChannelType {
  return value === "facebook" || value === "instagram" || value === "tiktok";
}

function isMissingGrantedScopeError(err: { code?: string; message?: string } | null | undefined): boolean {
  return Boolean(err && (err.code === "42703" || err.message?.includes("granted_scope")));
}

function normalizeConnectionRow(
  raw: Record<string, unknown>,
  fallbackWorkspaceId: string,
  fallbackChannel?: ChannelType,
): ChannelConnectionRecord | null {
  const channel = isSocialChannel(raw.channel) ? raw.channel : fallbackChannel;
  if (!channel) return null;
  const tokenEncrypted = typeof raw.token_encrypted === "string" ? raw.token_encrypted : "";
  return {
    id: typeof raw.id === "string" ? raw.id : "",
    workspace_id:
      typeof raw.workspace_id === "string" && raw.workspace_id.trim()
        ? raw.workspace_id
        : fallbackWorkspaceId,
    channel,
    page_id: typeof raw.page_id === "string" ? raw.page_id : null,
    ig_id: typeof raw.ig_id === "string" ? raw.ig_id : null,
    open_id: typeof raw.open_id === "string" ? raw.open_id : null,
    account_name: typeof raw.account_name === "string" ? raw.account_name : null,
    token_encrypted: tokenEncrypted,
    token_expires_at: typeof raw.token_expires_at === "string" ? raw.token_expires_at : null,
    refresh_token_encrypted:
      typeof raw.refresh_token_encrypted === "string" ? raw.refresh_token_encrypted : null,
    refresh_token_expires_at:
      typeof raw.refresh_token_expires_at === "string" ? raw.refresh_token_expires_at : null,
    granted_scope: typeof raw.granted_scope === "string" ? raw.granted_scope : null,
    status: typeof raw.status === "string" ? raw.status : "active",
  };
}

/** Đọc slug workspace nguồn dùng chung từ env `SHARED_CONNECTIONS_WORKSPACE_SLUG` (mặc định `ecomdy-demo`). */
export function getSharedConnectionsWorkspaceSlug(overrideSlug?: string): string {
  const raw = overrideSlug ?? process.env.SHARED_CONNECTIONS_WORKSPACE_SLUG;
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  return trimmed || DEFAULT_SHARED_CONNECTIONS_WORKSPACE_SLUG;
}

/** Tra cứu workspace nguồn dùng chung theo slug. Không ném lỗi nếu DB chưa có bản ghi khớp. */
export async function findSharedSourceWorkspace(
  db: SupabaseClient,
  overrideSlug?: string,
): Promise<SharedSourceWorkspace | null> {
  const slug = getSharedConnectionsWorkspaceSlug(overrideSlug);
  try {
    const { data, error } = await db
      .from("workspaces")
      .select("id,name,slug")
      .eq("slug", slug)
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as { id?: unknown; name?: unknown; slug?: unknown };
    if (typeof row.id !== "string" || !row.id) return null;
    return {
      id: row.id,
      name: typeof row.name === "string" && row.name.trim() ? row.name.trim() : slug,
      slug: typeof row.slug === "string" && row.slug.trim() ? row.slug.trim() : slug,
    };
  } catch {
    return null;
  }
}

async function queryActiveConnectionSingle(
  db: SupabaseClient,
  workspaceId: string,
  platform: ChannelType,
): Promise<ChannelConnectionRecord | null> {
  const first = await db
    .from("channel_connections")
    .select(`${BASE_CONNECTION_SELECT},granted_scope`)
    .eq("workspace_id", workspaceId)
    .eq("channel", platform)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (isMissingGrantedScopeError(first.error)) {
    const fallback = await db
      .from("channel_connections")
      .select(BASE_CONNECTION_SELECT)
      .eq("workspace_id", workspaceId)
      .eq("channel", platform)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();
    if (fallback.error || !fallback.data) return null;
    return normalizeConnectionRow(fallback.data as Record<string, unknown>, workspaceId, platform);
  }

  if (first.error || !first.data) return null;
  return normalizeConnectionRow(first.data as Record<string, unknown>, workspaceId, platform);
}

async function queryActiveConnectionsMany(
  db: SupabaseClient,
  workspaceId: string,
  channels: readonly ChannelType[],
): Promise<ChannelConnectionRecord[]> {
  if (channels.length === 0) return [];
  const first = await db
    .from("channel_connections")
    .select(`${BASE_CONNECTION_SELECT},granted_scope`)
    .eq("workspace_id", workspaceId)
    .eq("status", "active")
    .in("channel", [...channels]);

  let rawRows: Record<string, unknown>[] = [];
  if (isMissingGrantedScopeError(first.error)) {
    const fallback = await db
      .from("channel_connections")
      .select(BASE_CONNECTION_SELECT)
      .eq("workspace_id", workspaceId)
      .eq("status", "active")
      .in("channel", [...channels]);
    if (fallback.error) {
      throw new Error("Không đọc được kết nối kênh.");
    }
    rawRows = (fallback.data ?? []) as Record<string, unknown>[];
  } else {
    if (first.error) {
      throw new Error("Không đọc được kết nối kênh.");
    }
    rawRows = (first.data ?? []) as Record<string, unknown>[];
  }

  const out: ChannelConnectionRecord[] = [];
  for (const raw of rawRows) {
    const normalized = normalizeConnectionRow(raw, workspaceId);
    if (normalized) out.push(normalized);
  }
  return out;
}

/**
 * Phân giải kết nối kênh cho một workspace:
 * 1) Ưu tiên kết nối active của chính workspace.
 * 2) Nếu chưa có, rơi về kết nối active của workspace nguồn dùng chung (`SHARED_CONNECTIONS_WORKSPACE_SLUG`, mặc định `ecomdy-demo`).
 * 3) Luôn gắn `shared` và `sourceWorkspaceId` để nơi gọi biết dòng gốc khi làm mới token hoặc ẩn nút ngắt/kết nối lại.
 */
export async function resolveChannelConnection(
  db: SupabaseClient,
  workspaceId: string,
  platform: ChannelType,
  options: ResolveConnectionOptions = {},
): Promise<ResolvedChannelConnection | null> {
  const own = await queryActiveConnectionSingle(db, workspaceId, platform);
  if (own) {
    return {
      connection: own,
      shared: false,
      sourceWorkspaceId: own.workspace_id || workspaceId,
      sourceWorkspaceName: null,
      sourceWorkspaceSlug: null,
    };
  }

  const source = await findSharedSourceWorkspace(db, options.sharedWorkspaceSlug);
  if (!source || source.id === workspaceId) {
    return null;
  }

  const sharedConn = await queryActiveConnectionSingle(db, source.id, platform);
  if (!sharedConn) {
    return null;
  }

  return {
    connection: sharedConn,
    shared: true,
    sourceWorkspaceId: source.id,
    sourceWorkspaceName: source.name,
    sourceWorkspaceSlug: source.slug,
  };
}

/**
 * Phân giải hàng loạt các kết nối kênh cho một workspace (mặc định cả 3 kênh: FB, IG, TikTok).
 * Mỗi kênh độc lập: workspace có thể có kênh riêng cho 1 nền tảng và dùng chung cho nền tảng còn lại.
 */
export async function resolveAllChannelConnections(
  db: SupabaseClient,
  workspaceId: string,
  options: ResolveConnectionOptions & { channels?: readonly ChannelType[] } = {},
): Promise<Map<ChannelType, ResolvedChannelConnection>> {
  const channels = options.channels ?? ALL_SOCIAL_CHANNELS;
  const result = new Map<ChannelType, ResolvedChannelConnection>();
  if (channels.length === 0) return result;

  const ownRows = await queryActiveConnectionsMany(db, workspaceId, channels);
  for (const row of ownRows) {
    if (!result.has(row.channel)) {
      result.set(row.channel, {
        connection: row,
        shared: false,
        sourceWorkspaceId: row.workspace_id || workspaceId,
        sourceWorkspaceName: null,
        sourceWorkspaceSlug: null,
      });
    }
  }

  const missing = channels.filter((ch) => !result.has(ch));
  if (missing.length === 0) return result;

  const source = await findSharedSourceWorkspace(db, options.sharedWorkspaceSlug);
  if (!source || source.id === workspaceId) {
    return result;
  }

  const sharedRows = await queryActiveConnectionsMany(db, source.id, missing);
  for (const row of sharedRows) {
    if (!result.has(row.channel)) {
      result.set(row.channel, {
        connection: row,
        shared: true,
        sourceWorkspaceId: source.id,
        sourceWorkspaceName: source.name,
        sourceWorkspaceSlug: source.slug,
      });
    }
  }

  return result;
}
