import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({ META_GRAPH_VERSION: "v27.0" }) }));
vi.mock("@/lib/supabase/crypto", () => ({ decryptToken: (s: string) => s }));

import type { SupabaseClient } from "@supabase/supabase-js";
import { refreshWorkspaceMetrics } from "./refreshMetrics";

type Tables = {
  lastSnapshot: { captured_at: string } | null;
  records: { id: string; variant_id: string; channel: string; platform_post_id: string }[];
  connections: { channel: string; token_encrypted: string; token_expires_at: string | null }[];
};

/** Supabase giả: mỗi from(table) trả chuỗi lệnh, kết thúc bằng await / maybeSingle / insert. */
function fakeDb(t: Tables) {
  const inserted: Record<string, unknown>[][] = [];
  const filters: Record<string, unknown[]> = {};
  const db = {
    from(table: string) {
      const chain: Record<string, unknown> = {};
      const passthrough = (name: string) => (...args: unknown[]) => {
        (filters[`${table}.${name}`] ??= []).push(args);
        return chain;
      };
      for (const m of ["select", "eq", "in", "not", "order", "limit"]) chain[m] = passthrough(m);
      chain.maybeSingle = async () => ({ data: table === "metric_snapshots" ? t.lastSnapshot : null, error: null });
      chain.insert = async (rows: Record<string, unknown>[]) => {
        inserted.push(rows);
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
  return { db: db as unknown as SupabaseClient, inserted, filters };
}

function graphFetch() {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    const auth = (init?.headers as Record<string, string>).authorization;
    if (auth === "Bearer expired") return new Response(JSON.stringify({ error: { code: 190 } }), { status: 400 });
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
  it("lấy số cho bài FB + IG, lưu 1 bản ghi mỗi bài, số không đọc được để null", async () => {
    const { db, inserted, filters } = fakeDb({
      lastSnapshot: null,
      records: [
        { id: "r1", variant_id: "v1", channel: "facebook", platform_post_id: "11_22" },
        { id: "r2", variant_id: "v2", channel: "instagram", platform_post_id: "1795" },
      ],
      connections: [
        { channel: "facebook", token_encrypted: "fb_tok", token_expires_at: null },
        { channel: "instagram", token_encrypted: "ig_tok", token_expires_at: null },
      ],
    });
    const summary = await refreshWorkspaceMetrics(db, "ws-1", { fetch: graphFetch(), now: () => NOW });
    expect(summary).toMatchObject({ status: "done", updated: 2, failed: 0, tokenProblem: [], notConnected: [] });
    expect(summary.insightsDenied).toEqual(["facebook", "instagram"]);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toEqual([
      expect.objectContaining({ workspace_id: "ws-1", publish_record_id: "r1", variant_id: "v1", likes: 2, comments: 0, shares: 0, views: null, saves: null, captured_at: NOW.toISOString() }),
      expect.objectContaining({ publish_record_id: "r2", likes: 5, comments: 1, shares: null, views: null }),
    ]);
    // Chỉ đọc bài thành công của đúng workspace.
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

  it("không có bài FB/IG → nothing", async () => {
    const { db } = fakeDb({ lastSnapshot: null, records: [], connections: [] });
    expect((await refreshWorkspaceMetrics(db, "ws-1", { fetch: graphFetch(), now: () => NOW })).status).toBe("nothing");
  });
});
