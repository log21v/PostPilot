import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({ META_GRAPH_VERSION: "v27.0" }) }));
vi.mock("@/lib/supabase/crypto", () => ({ decryptToken: (s: string) => s }));

import type { SupabaseClient } from "@supabase/supabase-js";
import { refreshWorkspaceMetrics, runScheduledMetricsSync } from "./refreshMetrics";

type Tables = {
  lastSnapshot: { captured_at: string } | null;
  records: { id: string; variant_id: string; channel: string; platform_post_id: string }[];
  connections: {
    channel: string;
    page_id?: string | null;
    ig_id?: string | null;
    token_encrypted: string;
    token_expires_at: string | null;
    granted_scope?: string | null;
  }[];
  claimedWorkspaces?: { workspace_id: string }[];
  rpcError?: { code: string; message?: string } | null;
};

/** Supabase giả: hỗ trợ select/eq/in/not/gte/order/limit/maybeSingle/insert/upsert/rpc. */
function fakeDb(t: Tables) {
  const inserted: Record<string, unknown>[][] = [];
  const upserted: Record<string, Record<string, unknown>[]> = {};
  const filters: Record<string, unknown[]> = {};
  const rpcCalls: { fn: string; params: unknown }[] = [];

  const db = {
    rpc: vi.fn(async (fn: string, params: unknown) => {
      rpcCalls.push({ fn, params });
      if (t.rpcError) return { data: null, error: t.rpcError };
      return { data: t.claimedWorkspaces ?? [], error: null };
    }),
    from(table: string) {
      const chain: Record<string, unknown> = {};
      const passthrough = (name: string) => (...args: unknown[]) => {
        (filters[`${table}.${name}`] ??= []).push(args);
        return chain;
      };
      for (const m of ["select", "eq", "in", "not", "gte", "order", "limit"]) chain[m] = passthrough(m);
      chain.maybeSingle = async () => ({ data: table === "metric_snapshots" ? t.lastSnapshot : null, error: null });
      chain.insert = async (rows: Record<string, unknown>[]) => {
        inserted.push(rows);
        return { error: null };
      };
      chain.upsert = async (rows: Record<string, unknown> | Record<string, unknown>[]) => {
        const arr = Array.isArray(rows) ? rows : [rows];
        (upserted[table] ??= []).push(...arr);
        return { error: null };
      };
      chain.then = (resolve: (v: unknown) => void) => {
        if (table === "publish_records") resolve({ data: t.records, error: null });
        else if (table === "channel_connections") resolve({ data: t.connections, error: null });
        else resolve({ data: [], error: null });
      };
      return chain;
    },
  };
  return { db: db as unknown as SupabaseClient, inserted, upserted, filters, rpcCalls };
}

function graphFetch() {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const auth = headers.authorization ?? headers.Authorization;
    if (auth === "Bearer expired") return new Response(JSON.stringify({ error: { code: 190 } }), { status: 400 });
    if (u.includes("open.tiktokapis.com/v2/video/list")) {
      return new Response(
        JSON.stringify({
          data: {
            videos: [
              {
                id: "7300099",
                view_count: 500,
                like_count: 20,
                comment_count: 3,
                share_count: 1,
                create_time: Math.floor(Date.parse("2026-12-05T10:00:00Z") / 1000),
              },
            ],
            has_more: false,
          },
          error: { code: "ok" },
        }),
        { status: 200 },
      );
    }
    if (u.includes("open.tiktokapis.com/v2/video/query")) {
      return new Response(
        JSON.stringify({
          data: { videos: [{ id: "7300099", view_count: 500, like_count: 20, comment_count: 3, share_count: 1 }] },
          error: { code: "ok" },
        }),
        { status: 200 },
      );
    }
    if (u.includes("/insights") || u.includes("/video_insights")) {
      return new Response(JSON.stringify({ error: { code: 10 } }), { status: 400 });
    }
    if (u.includes("/v27.0/1795?")) return new Response(JSON.stringify({ like_count: 5, comments_count: 1 }), { status: 200 });
    return new Response(
      JSON.stringify({ reactions: { summary: { total_count: 2 } }, comments: { summary: { total_count: 0 } } }),
      { status: 200 },
    );
  }) as unknown as typeof fetch;
}

const NOW = new Date("2026-12-06T12:00:00Z");

describe("refreshWorkspaceMetrics", () => {
  it("lấy số cho bài FB + IG + TikTok, lưu 1 bản ghi mỗi bài, lưu trạng thái workspace_metrics_sync", async () => {
    const { db, inserted, upserted, filters } = fakeDb({
      lastSnapshot: null,
      records: [
        { id: "r1", variant_id: "v1", channel: "facebook", platform_post_id: "11_22" },
        { id: "r2", variant_id: "v2", channel: "instagram", platform_post_id: "1795" },
        { id: "r3", variant_id: "v3", channel: "tiktok", platform_post_id: "7300099" },
      ],
      connections: [
        { channel: "facebook", token_encrypted: "fb_tok", token_expires_at: null },
        { channel: "instagram", token_encrypted: "ig_tok", token_expires_at: null },
        { channel: "tiktok", token_encrypted: "tt_tok", token_expires_at: null, granted_scope: "user.info.basic,video.list" },
      ],
    });
    const summary = await refreshWorkspaceMetrics(db, "ws-1", { fetch: graphFetch(), now: () => NOW });
    expect(summary).toMatchObject({ status: "done", updated: 3, failed: 0, tokenProblem: [], notConnected: [] });
    expect(summary.insightsDenied).toEqual(["facebook", "instagram"]);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toEqual([
      expect.objectContaining({ workspace_id: "ws-1", publish_record_id: "r1", variant_id: "v1", likes: 2, comments: 0, shares: 0, views: null, saves: null, captured_at: NOW.toISOString() }),
      expect.objectContaining({ publish_record_id: "r2", likes: 5, comments: 1, shares: null, views: null }),
      expect.objectContaining({ publish_record_id: "r3", views: 500, likes: 20, comments: 3, shares: 1 }),
    ]);
    expect(upserted["workspace_metrics_sync"]).toEqual([
      expect.objectContaining({
        workspace_id: "ws-1",
        last_synced_at: NOW.toISOString(),
        locked_until: null,
        permission_denied_channels: ["facebook", "instagram"],
      }),
    ]);
    expect(filters["publish_records.eq"]).toEqual([["workspace_id", "ws-1"], ["status", "success"]]);
  });

  it("lần trước chưa tới 60 giây thì không gọi Meta", async () => {
    const fetch = graphFetch();
    const { db, inserted } = fakeDb({
      lastSnapshot: { captured_at: "2026-12-06T11:59:30Z" },
      records: [{ id: "r1", variant_id: "v1", channel: "facebook", platform_post_id: "11_22" }],
      connections: [{ channel: "facebook", token_encrypted: "fb_tok", token_expires_at: null }],
    });
    const summary = await refreshWorkspaceMetrics(db, "ws-1", { fetch, now: () => NOW });
    expect(summary.status).toBe("too_soon");
    expect(fetch).not.toHaveBeenCalled();
    expect(inserted).toHaveLength(0);
  });

  it("token hết hạn theo ngày hoặc Meta báo 190 → báo kênh cần kết nối lại; kênh chưa kết nối → notConnected", async () => {
    const { db, inserted } = fakeDb({
      lastSnapshot: null,
      records: [
        { id: "r1", variant_id: "v1", channel: "facebook", platform_post_id: "11_22" },
        { id: "r2", variant_id: "v2", channel: "instagram", platform_post_id: "1795" },
      ],
      connections: [{ channel: "facebook", token_encrypted: "expired", token_expires_at: null }],
    });
    const summary = await refreshWorkspaceMetrics(db, "ws-1", { fetch: graphFetch(), now: () => NOW });
    expect(summary).toMatchObject({ status: "done", updated: 0, failed: 1, tokenProblem: ["facebook"], notConnected: ["instagram"] });
    expect(inserted).toHaveLength(0);

    const dated = fakeDb({
      lastSnapshot: null,
      records: [{ id: "r1", variant_id: "v1", channel: "facebook", platform_post_id: "11_22" }],
      connections: [{ channel: "facebook", token_encrypted: "fb_tok", token_expires_at: "2026-12-01T00:00:00Z" }],
    });
    const fetch = graphFetch();
    const s2 = await refreshWorkspaceMetrics(dated.db, "ws-1", { fetch, now: () => NOW });
    expect(s2.tokenProblem).toEqual(["facebook"]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("không có bài và không có kênh kết nối → nothing", async () => {
    const { db } = fakeDb({ lastSnapshot: null, records: [], connections: [] });
    expect((await refreshWorkspaceMetrics(db, "ws-1", { fetch: graphFetch(), now: () => NOW })).status).toBe("nothing");
  });

  it("lỗi TikTok (scope_not_authorized) không làm fail đồng bộ Facebook/Instagram và lưu ghi chú tiếng Việt", async () => {
    const { db, inserted, upserted } = fakeDb({
      lastSnapshot: null,
      records: [
        { id: "r1", variant_id: "v1", channel: "facebook", platform_post_id: "11_22" },
        { id: "r2", variant_id: "v2", channel: "instagram", platform_post_id: "1795" },
        { id: "r3", variant_id: "v3", channel: "tiktok", platform_post_id: "v_pub_file~v2-1.7300" },
      ],
      connections: [
        { channel: "facebook", token_encrypted: "fb_tok", token_expires_at: null },
        { channel: "instagram", token_encrypted: "ig_tok", token_expires_at: null },
        { channel: "tiktok", token_encrypted: "tt_tok", token_expires_at: null, granted_scope: "user.info.basic,video.list" },
      ],
    });
    const fetchWithTikTokError = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("open.tiktokapis.com")) {
        return new Response(
          JSON.stringify({ error: { code: "scope_not_authorized", log_id: "log_abc" } }),
          { status: 403 },
        );
      }
      if (u.includes("/insights") || u.includes("/video_insights")) {
        return new Response(JSON.stringify({ data: [] }), { status: 200 });
      }
      if (u.includes("/v27.0/1795?")) return new Response(JSON.stringify({ like_count: 5, comments_count: 1 }), { status: 200 });
      return new Response(
        JSON.stringify({ reactions: { summary: { total_count: 2 } }, comments: { summary: { total_count: 0 } } }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const summary = await refreshWorkspaceMetrics(db, "ws-1", { fetch: fetchWithTikTokError, now: () => NOW });
    expect(summary.status).toBe("done");
    expect(summary.updated).toBe(2);
    expect(summary.failed).toBe(0);
    expect(summary.otherError).toContain("TikTok: chưa đọc được số liệu");
    expect(summary.otherError).toContain("mã scope_not_authorized");
    expect(summary.otherError).toContain("log_id log_abc");
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toHaveLength(2);
    expect(upserted["workspace_metrics_sync"][0].last_error).toContain("TikTok: chưa đọc được số liệu");
  });
});

describe("runScheduledMetricsSync", () => {
  it("gọi RPC claim_workspaces_for_metrics_sync và đồng bộ các workspace được claim", async () => {
    const { db, rpcCalls } = fakeDb({
      lastSnapshot: null,
      records: [{ id: "r1", variant_id: "v1", channel: "facebook", platform_post_id: "11_22" }],
      connections: [{ channel: "facebook", token_encrypted: "fb_tok", token_expires_at: null }],
      claimedWorkspaces: [{ workspace_id: "ws-a" }, { workspace_id: "ws-b" }],
    });

    const res = await runScheduledMetricsSync(db, {
      intervalMinutes: 10,
      limit: 2,
      deps: { fetch: graphFetch(), now: () => NOW },
    });

    expect(rpcCalls).toEqual([
      { fn: "claim_workspaces_for_metrics_sync", params: { p_interval_minutes: 10, p_limit: 2 } },
    ]);
    expect(res).toEqual({ claimed: 2, synced: 2, failed: 0 });
  });

  it("bỏ qua êm nếu migration 0018 chưa chạy (lỗi 42883)", async () => {
    const { db } = fakeDb({
      lastSnapshot: null,
      records: [],
      connections: [],
      rpcError: { code: "42883", message: "function does not exist" },
    });
    const res = await runScheduledMetricsSync(db);
    expect(res).toEqual({ claimed: 0, synced: 0, failed: 0, skippedDueToSchema: true });
  });
});
