import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { contentHash } from "@/lib/approval/hash";
import { encryptToken } from "@/lib/supabase/crypto";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({
    META_GRAPH_VERSION: "v27.0",
    TIKTOK_CLIENT_KEY: "test-key",
    TIKTOK_CLIENT_SECRET: "test-secret",
    TOKEN_ENCRYPTION_KEY: process.env.TOKEN_ENCRYPTION_KEY ?? "",
  }),
}));

const mockPublishFacebookPhoto = vi.fn();
vi.mock("@/lib/publish/facebook", () => ({
  MetaInputError: class MetaInputError extends Error {},
  MetaRejectionError: class MetaRejectionError extends Error {
    status = 400;
  },
  publishFacebookPhoto: (...args: unknown[]) => mockPublishFacebookPhoto(...args),
  publishFacebookMultiPhoto: vi.fn(),
  publishFacebookVideo: vi.fn(),
}));

const mockSignedImageForPublish = vi.fn();
vi.mock("@/lib/publish/image", () => ({
  PublishImageError: class PublishImageError extends Error {},
  signedImageForPublish: (...args: unknown[]) => mockSignedImageForPublish(...args),
  signedMediaForPublish: vi.fn(),
  validateInstagramImage: vi.fn(),
}));

const mockCreateAdminClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => mockCreateAdminClient(),
}));

import {
  DEFAULT_SHARED_CONNECTIONS_WORKSPACE_SLUG,
  getSharedConnectionsWorkspaceSlug,
  resolveAllChannelConnections,
  resolveChannelConnection,
} from "./sharedConnections";
import { ensureValidTikTokAccessToken } from "@/lib/publish/tiktokOAuth";
import { runChannel, type PublishVariantRow } from "@/lib/publish/publish";

const TEST_ENC_KEY = randomBytes(32).toString("base64");

interface MockConnectionRow {
  id: string;
  workspace_id: string;
  channel: "facebook" | "instagram" | "tiktok";
  page_id?: string | null;
  ig_id?: string | null;
  open_id?: string | null;
  account_name?: string | null;
  token_encrypted: string;
  token_expires_at: string | null;
  refresh_token_encrypted?: string | null;
  refresh_token_expires_at?: string | null;
  granted_scope?: string | null;
  status: string;
}

interface MockWorkspaceRow {
  id: string;
  name: string;
  slug: string;
}

interface UpdateCall {
  table: string;
  payload: Record<string, unknown>;
  filters: Record<string, unknown>;
}

function createFakeDb(opts: {
  workspaces?: MockWorkspaceRow[];
  connections?: MockConnectionRow[];
  assets?: Array<{ id: string; workspace_id: string; storage_path: string; kind?: string; mime_type?: string }>;
  missingGrantedScope?: boolean;
}) {
  const workspaces = opts.workspaces ?? [];
  const connections = opts.connections ?? [];
  const assets = opts.assets ?? [];
  const updates: UpdateCall[] = [];

  function makeQuery(table: string, mode: "select" | "update", payload?: Record<string, unknown>) {
    const filters: Record<string, unknown> = {};
    let inFilter: { col: string; vals: unknown[] } | null = null;
    let selectedCols = "";

    const execute = async () => {
      if (mode === "update") {
        updates.push({ table, payload: payload ?? {}, filters: { ...filters } });
        if (table === "publish_records") {
          return { data: { id: "rec-1" }, error: null };
        }
        return { data: null, error: null };
      }

      if (table === "workspaces") {
        const match = workspaces.find((w) =>
          Object.entries(filters).every(([k, v]) => (w as unknown as Record<string, unknown>)[k] === v),
        );
        return { data: match ?? null, error: null };
      }

      if (table === "channel_connections") {
        if (opts.missingGrantedScope && selectedCols.includes("granted_scope")) {
          return { data: null, error: { code: "42703", message: "column granted_scope does not exist" } };
        }
        const matched = connections.filter((c) => {
          const eqOk = Object.entries(filters).every(
            ([k, v]) => (c as unknown as Record<string, unknown>)[k] === v,
          );
          const inOk = !inFilter || inFilter.vals.includes((c as unknown as Record<string, unknown>)[inFilter.col]);
          return eqOk && inOk;
        });
        return { data: matched, error: null };
      }

      if (table === "assets") {
        const matched = assets.filter((a) => {
          const eqOk = Object.entries(filters).every(
            ([k, v]) => (a as unknown as Record<string, unknown>)[k] === v,
          );
          const inOk = !inFilter || inFilter.vals.includes((a as unknown as Record<string, unknown>)[inFilter.col]);
          return eqOk && inOk;
        });
        return { data: matched, error: null };
      }

      return { data: [], error: null };
    };

    const builder: Record<string, unknown> = {
      select(cols: string) {
        selectedCols = cols;
        return builder;
      },
      eq(col: string, val: unknown) {
        filters[col] = val;
        return builder;
      },
      in(col: string, vals: unknown[]) {
        inFilter = { col, vals };
        return builder;
      },
      limit() {
        return builder;
      },
      async maybeSingle() {
        const res = await execute();
        if (res.error) return res;
        if (Array.isArray(res.data)) {
          return { data: res.data[0] ?? null, error: null };
        }
        return res;
      },
      async single() {
        const res = await execute();
        if (res.error) return res;
        if (Array.isArray(res.data)) {
          return { data: res.data[0] ?? null, error: null };
        }
        return res;
      },
      then(resolve: (val: unknown) => unknown, reject?: (err: unknown) => unknown) {
        return execute().then(resolve, reject);
      },
    };

    return builder;
  }

  const db = {
    from(table: string) {
      return {
        select(cols: string) {
          const q = makeQuery(table, "select");
          (q.select as (c: string) => unknown)(cols);
          return q;
        },
        update(payload: Record<string, unknown>) {
          return makeQuery(table, "update", payload);
        },
      };
    },
    rpc: vi.fn().mockResolvedValue({
      data: [{ claim: "claimed", record_id: "rec-1", previous_post_id: null }],
      error: null,
    }),
  } as unknown as SupabaseClient;

  return { db, updates };
}

describe("sharedConnections resolver", () => {
  const originalSlugEnv = process.env.SHARED_CONNECTIONS_WORKSPACE_SLUG;
  const originalEncKey = process.env.TOKEN_ENCRYPTION_KEY;

  beforeEach(() => {
    delete process.env.SHARED_CONNECTIONS_WORKSPACE_SLUG;
    process.env.TOKEN_ENCRYPTION_KEY = TEST_ENC_KEY;
    mockPublishFacebookPhoto.mockReset();
    mockSignedImageForPublish.mockReset();
    mockCreateAdminClient.mockReset();
  });

  afterEach(() => {
    if (originalSlugEnv === undefined) delete process.env.SHARED_CONNECTIONS_WORKSPACE_SLUG;
    else process.env.SHARED_CONNECTIONS_WORKSPACE_SLUG = originalSlugEnv;
    if (originalEncKey === undefined) delete process.env.TOKEN_ENCRYPTION_KEY;
    else process.env.TOKEN_ENCRYPTION_KEY = originalEncKey;
  });

  it("reads default slug ecomdy-demo and respects SHARED_CONNECTIONS_WORKSPACE_SLUG env", () => {
    expect(getSharedConnectionsWorkspaceSlug()).toBe(DEFAULT_SHARED_CONNECTIONS_WORKSPACE_SLUG);
    process.env.SHARED_CONNECTIONS_WORKSPACE_SLUG = "  custom-hub  ";
    expect(getSharedConnectionsWorkspaceSlug()).toBe("custom-hub");
  });

  it("returns own connection with shared=false when workspace has its own active connection", async () => {
    const { db } = createFakeDb({
      workspaces: [{ id: "ws-demo", name: "Ecomdy (demo)", slug: "ecomdy-demo" }],
      connections: [
        {
          id: "conn-own-fb",
          workspace_id: "ws-brand",
          channel: "facebook",
          page_id: "111",
          account_name: "Own Page",
          token_encrypted: "enc-own",
          token_expires_at: null,
          status: "active",
        },
        {
          id: "conn-demo-fb",
          workspace_id: "ws-demo",
          channel: "facebook",
          page_id: "843275368871953",
          account_name: "gic2026",
          token_encrypted: "enc-demo",
          token_expires_at: null,
          status: "active",
        },
      ],
    });

    const res = await resolveChannelConnection(db, "ws-brand", "facebook");
    expect(res).not.toBeNull();
    expect(res!.shared).toBe(false);
    expect(res!.sourceWorkspaceId).toBe("ws-brand");
    expect(res!.sourceWorkspaceName).toBeNull();
    expect(res!.connection.id).toBe("conn-own-fb");
    expect(res!.connection.page_id).toBe("111");
  });

  it("falls back to shared workspace connection with shared=true and source metadata", async () => {
    const { db } = createFakeDb({
      workspaces: [{ id: "ws-demo", name: "Ecomdy (demo)", slug: "ecomdy-demo" }],
      connections: [
        {
          id: "conn-demo-fb",
          workspace_id: "ws-demo",
          channel: "facebook",
          page_id: "843275368871953",
          account_name: "gic2026",
          token_encrypted: "enc-demo",
          token_expires_at: null,
          status: "active",
        },
      ],
    });

    const res = await resolveChannelConnection(db, "ws-guest", "facebook");
    expect(res).not.toBeNull();
    expect(res!.shared).toBe(true);
    expect(res!.sourceWorkspaceId).toBe("ws-demo");
    expect(res!.sourceWorkspaceName).toBe("Ecomdy (demo)");
    expect(res!.sourceWorkspaceSlug).toBe("ecomdy-demo");
    expect(res!.connection.id).toBe("conn-demo-fb");
    expect(res!.connection.workspace_id).toBe("ws-demo");
  });

  it("returns null when neither workspace nor shared source has an active connection", async () => {
    const { db } = createFakeDb({
      workspaces: [{ id: "ws-demo", name: "Ecomdy (demo)", slug: "ecomdy-demo" }],
      connections: [],
    });

    const res = await resolveChannelConnection(db, "ws-guest", "instagram");
    expect(res).toBeNull();
  });

  it("resolves mixed own and shared connections in batch via resolveAllChannelConnections", async () => {
    const { db } = createFakeDb({
      workspaces: [{ id: "ws-demo", name: "Ecomdy (demo)", slug: "ecomdy-demo" }],
      connections: [
        {
          id: "conn-own-fb",
          workspace_id: "ws-brand",
          channel: "facebook",
          page_id: "111",
          account_name: "Brand FB",
          token_encrypted: "enc-own-fb",
          token_expires_at: null,
          status: "active",
        },
        {
          id: "conn-demo-ig",
          workspace_id: "ws-demo",
          channel: "instagram",
          ig_id: "17841463680937270",
          account_name: "busibuggers",
          token_encrypted: "enc-demo-ig",
          token_expires_at: null,
          status: "active",
        },
        {
          id: "conn-demo-tt",
          workspace_id: "ws-demo",
          channel: "tiktok",
          open_id: "open-123",
          account_name: "Demo TikTok",
          token_encrypted: "enc-demo-tt",
          token_expires_at: null,
          status: "active",
        },
      ],
    });

    const map = await resolveAllChannelConnections(db, "ws-brand");
    expect(map.get("facebook")?.shared).toBe(false);
    expect(map.get("facebook")?.sourceWorkspaceId).toBe("ws-brand");
    expect(map.get("instagram")?.shared).toBe(true);
    expect(map.get("instagram")?.sourceWorkspaceId).toBe("ws-demo");
    expect(map.get("tiktok")?.shared).toBe(true);
    expect(map.get("tiktok")?.sourceWorkspaceId).toBe("ws-demo");
  });

  it("writes refreshed TikTok token back to the original owning workspace row, not guest workspace", async () => {
    const nowMs = Date.parse("2026-12-07T12:00:00.000Z");
    const expiredAt = new Date(nowMs - 60_000).toISOString();
    const refreshValidUntil = new Date(nowMs + 30 * 86_400_000).toISOString();

    const { db, updates } = createFakeDb({
      workspaces: [{ id: "ws-demo", name: "Ecomdy (demo)", slug: "ecomdy-demo" }],
      connections: [
        {
          id: "conn-demo-tt",
          workspace_id: "ws-demo",
          channel: "tiktok",
          open_id: "open-demo",
          account_name: "Demo TikTok",
          token_encrypted: encryptToken("old-access-token", TEST_ENC_KEY),
          token_expires_at: expiredAt,
          refresh_token_encrypted: encryptToken("valid-refresh-token", TEST_ENC_KEY),
          refresh_token_expires_at: refreshValidUntil,
          granted_scope: "user.info.basic,video.publish,video.list",
          status: "active",
        },
      ],
    });

    const resolved = await resolveChannelConnection(db, "ws-guest", "tiktok");
    expect(resolved?.shared).toBe(true);

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: "brand-new-access-token",
          refresh_token: "brand-new-refresh-token",
          open_id: "open-demo",
          expires_in: 86_400,
          refresh_expires_in: 365 * 86_400,
          scope: "user.info.basic,video.publish,video.list",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    // Even if a caller accidentally passes guestWorkspaceId, ensureValidTikTokAccessToken must update connection.workspace_id (ws-demo)
    const ensured = await ensureValidTikTokAccessToken(db, "ws-guest", resolved!.connection, {
      fetch: mockFetch as unknown as typeof fetch,
      now: () => nowMs,
      clientKey: "test-key",
      clientSecret: "test-secret",
      encryptionKey: TEST_ENC_KEY,
    });

    expect(ensured.refreshed).toBe(true);
    expect(ensured.accessToken).toBe("brand-new-access-token");

    const connUpdates = updates.filter((u) => u.table === "channel_connections");
    expect(connUpdates).toHaveLength(1);
    expect(connUpdates[0].filters.workspace_id).toBe("ws-demo");
    expect(connUpdates[0].filters.id).toBe("conn-demo-tt");
    expect(connUpdates[0].filters.channel).toBe("tiktok");
  });

  it("publishes a Facebook post for a guest workspace using the shared demo connection", async () => {
    const fbToken = "fb-page-token-from-demo";
    const { db } = createFakeDb({
      workspaces: [{ id: "ws-demo", name: "Ecomdy (demo)", slug: "ecomdy-demo" }],
      connections: [
        {
          id: "conn-demo-fb",
          workspace_id: "ws-demo",
          channel: "facebook",
          page_id: "843275368871953",
          account_name: "gic2026",
          token_encrypted: encryptToken(fbToken, TEST_ENC_KEY),
          token_expires_at: null,
          status: "active",
        },
      ],
      assets: [
        {
          id: "asset-1",
          workspace_id: "ws-guest",
          storage_path: "ws-guest/photo.jpg",
          kind: "original",
          mime_type: "image/jpeg",
        },
      ],
    });

    mockCreateAdminClient.mockReturnValue(db);
    mockSignedImageForPublish.mockResolvedValue("https://signed.example/photo.jpg");
    mockPublishFacebookPhoto.mockResolvedValue({ platformPostId: "843275368871953_999" });

    const body = "Bài đăng từ thương hiệu mới dùng kênh chung.";
    const assetIds = ["asset-1"];
    const hashtags = ["#PostPilot"];
    const variant: PublishVariantRow = {
      id: "var-1",
      workspace_id: "ws-guest",
      content_item_id: "item-1",
      channel: "facebook",
      status: "approved",
      content_hash: contentHash(body, assetIds, hashtags),
      body,
      asset_ids: assetIds,
      hashtags,
    };

    const result = await runChannel(variant, "user-admin-guest");
    expect(result.status).toBe("success");
    expect(result.postId).toBe("843275368871953_999");
    expect(mockPublishFacebookPhoto).toHaveBeenCalledWith(
      expect.objectContaining({
        pageId: "843275368871953",
        accessToken: fbToken,
        imageUrl: "https://signed.example/photo.jpg",
        caption: body,
      }),
    );
  });
});
