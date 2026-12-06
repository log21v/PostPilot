import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Membership, PublishDeleteStatus } from "@/lib/types/db";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({ META_GRAPH_VERSION: "v27.0" }) }));

const mocks = vi.hoisted(() => ({
  decryptToken: vi.fn((enc: string) => `dec:${enc}`),
  invalidateWorkspacePlanFeedCache: vi.fn(),
  requireMembership: vi.fn(),
  createAdminClient: vi.fn(),
}));

vi.mock("@/lib/supabase/crypto", () => ({
  decryptToken: (enc: string) => mocks.decryptToken(enc),
}));

vi.mock("@/lib/platform-feed/cache", () => ({
  invalidateWorkspacePlanFeedCache: (ws: string) => mocks.invalidateWorkspacePlanFeedCache(ws),
}));

vi.mock("@/lib/auth/membership", () => {
  class ForbiddenError extends Error {
    readonly status = 403;
    constructor(message = "forbidden") {
      super(message);
      this.name = "ForbiddenError";
    }
  }
  return {
    ForbiddenError,
    requireMembership: (...args: unknown[]) => mocks.requireMembership(...args),
  };
});

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => mocks.createAdminClient(),
}));

import { DeleteItemError } from "@/lib/approval/cleanup";
import { BULK_DELETE_PUBLISHED_MAX_ITEMS, BulkActionError, runBulkDraftAction } from "@/lib/approval/bulk";
import { deleteFacebookPost } from "./facebook";
import { confirmManualDeleteChannel, deletePublishedContentItem } from "./deletePublished";
import { publishApprovedItem, PublishGateError } from "./publish";
import { ScheduleError, scheduleItem } from "@/lib/scheduler/schedule";

const REVIEWER: Membership = {
  id: "m-rev",
  user_id: "u-rev",
  workspace_id: "ws-1",
  role: "reviewer",
  created_at: "",
};

const EDITOR: Membership = {
  id: "m-ed",
  user_id: "u-ed",
  workspace_id: "ws-1",
  role: "editor",
  created_at: "",
};

const ITEM_ID = "11111111-1111-4111-8111-111111111111";

interface FakePubRecord {
  id: string;
  variant_id: string;
  channel: "facebook" | "instagram" | "tiktok";
  status: "success" | "failed" | "publishing";
  platform_post_id: string | null;
  privacy_level?: string | null;
  delete_status?: PublishDeleteStatus | null;
  deleted_at?: string | null;
  delete_error?: string | null;
  deleted_by?: string | null;
}

function makeFakeDeleteDb(opts: {
  itemStatus?: string;
  publishRecords: FakePubRecord[];
  connections?: Partial<Record<"facebook" | "instagram" | "tiktok", { token_encrypted: string; token_expires_at: string | null }>>;
  storagePaths?: string[];
}) {
  const records = opts.publishRecords.map((r) => ({ ...r }));
  const events: Array<Record<string, unknown>> = [];
  const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const removedPaths: string[] = [];

  const db = {
    from(table: string) {
      return {
        select() {
          const filters: Record<string, unknown> = {};
          const chain = {
            eq(col: string, val: unknown) {
              filters[col] = val;
              return chain;
            },
            in(col: string, val: unknown) {
              filters[col] = val;
              return chain;
            },
            limit() {
              return chain;
            },
            maybeSingle: async () => {
              if (table === "content_items") {
                return { data: { id: ITEM_ID, status: opts.itemStatus ?? "published" }, error: null };
              }
              if (table === "channel_connections") {
                const ch = filters.channel as "facebook" | "instagram" | "tiktok";
                const conn = opts.connections?.[ch];
                if (!conn) return { data: null, error: null };
                return { data: { channel: ch, status: "active", ...conn }, error: null };
              }
              return { data: null, error: null };
            },
            then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => {
              let out: { data: unknown; error: null } = { data: [], error: null };
              if (table === "schedule_jobs") {
                out = { data: [], error: null };
              } else if (table === "variants") {
                const ids = [...new Set(records.map((r) => r.variant_id))];
                out = { data: ids.map((id) => ({ id })), error: null };
              } else if (table === "publish_records") {
                const filtered = filters.status
                  ? records.filter((r) => r.status === filters.status)
                  : records;
                out = { data: filtered.map((r) => ({ ...r })), error: null };
              }
              return Promise.resolve(out).then(res, rej);
            },
          };
          return chain;
        },
        update(patch: Record<string, unknown>) {
          const filters: Record<string, unknown> = {};
          const chain = {
            eq(col: string, val: unknown) {
              filters[col] = val;
              return chain;
            },
            then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => {
              if (table === "publish_records") {
                const target = records.find((r) => r.id === filters.id);
                if (target) Object.assign(target, patch);
              }
              return Promise.resolve({ data: null, error: null }).then(res, rej);
            },
          };
          return chain;
        },
        insert: async (row: Record<string, unknown>) => {
          if (table === "approval_events") events.push(row);
          return { data: null, error: null };
        },
      };
    },
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      rpcCalls.push({ fn, args });
      if (fn === "permanently_delete_content_item") {
        return {
          data: (opts.storagePaths ?? []).map((p) => ({ storage_path: p })),
          error: null,
        };
      }
      return { data: null, error: null };
    }),
    storage: {
      from: () => ({
        remove: vi.fn(async (paths: string[]) => {
          removedPaths.push(...paths);
          return { data: null, error: null };
        }),
      }),
    },
  };

  return { db: db as unknown as SupabaseClient, records, events, rpcCalls, removedPaths };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("deleteFacebookPost (mock HTTP, không gọi Meta thật)", () => {
  it("gửi DELETE /{version}/{postId} với header Authorization Bearer (không gắn token lên URL) và trả deleted khi success:true", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://graph.facebook.com/v27.0/1010_2020");
      expect(String(url)).not.toContain("secret-page-token");
      expect(init?.method).toBe("DELETE");
      expect((init?.headers as Record<string, string>)?.authorization).toBe("Bearer secret-page-token");
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    });

    const res = await deleteFacebookPost(
      { postId: "1010_2020", accessToken: "secret-page-token", version: "v27.0" },
      { fetch: fetchMock as unknown as typeof fetch },
    );
    expect(res).toEqual({ outcome: "deleted" });
  });

  it("hỗ trợ xóa video Facebook theo numeric video-id", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      expect(String(url)).toBe("https://graph.facebook.com/v27.0/9876543210");
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    });

    const res = await deleteFacebookPost(
      { postId: "9876543210", accessToken: "tok", version: "v27.0" },
      { fetch: fetchMock as unknown as typeof fetch },
    );
    expect(res).toEqual({ outcome: "deleted" });
  });

  it("coi lỗi không tồn tại (404 hoặc code 100 subcode 33 / code 803) là already_deleted", async () => {
    const fetch404 = vi.fn(async () => new Response(JSON.stringify({ error: { message: "Not found" } }), { status: 404 }));
    expect(
      await deleteFacebookPost(
        { postId: "1010_2020", accessToken: "tok", version: "v27.0" },
        { fetch: fetch404 as unknown as typeof fetch },
      ),
    ).toEqual({ outcome: "already_deleted" });

    const fetchSub33 = vi.fn(async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 100,
            error_subcode: 33,
            message: "Unsupported delete request. Object with ID '1010_2020' does not exist",
          },
        }),
        { status: 400 },
      ),
    );
    expect(
      await deleteFacebookPost(
        { postId: "1010_2020", accessToken: "tok", version: "v27.0" },
        { fetch: fetchSub33 as unknown as typeof fetch },
      ),
    ).toEqual({ outcome: "already_deleted" });
  });

  it("trả failed với thông báo ngắn gọn khi token hết hạn/thiếu quyền và không lộ token", async () => {
    const fetch401 = vi.fn(async () =>
      new Response(
        JSON.stringify({ error: { code: 190, message: "Error validating access token" } }),
        { status: 401 },
      ),
    );
    const res = await deleteFacebookPost(
      { postId: "1010_2020", accessToken: "super-secret-token-xyz", version: "v27.0" },
      { fetch: fetch401 as unknown as typeof fetch },
    );
    expect(res.outcome).toBe("failed");
    if (res.outcome === "failed") {
      expect(res.message).toContain("Token Facebook");
      expect(res.message).not.toContain("super-secret-token-xyz");
    }
  });
});

describe("deletePublishedContentItem & confirmManualDeleteChannel", () => {
  it("chặn editor xóa bài đã đăng (403)", async () => {
    const { db } = makeFakeDeleteDb({ publishRecords: [] });
    await expect(deletePublishedContentItem(db, EDITOR, ITEM_ID)).rejects.toMatchObject({
      status: 403,
    });
  });

  it("bài chỉ đăng Facebook: xóa thành công trên FB → xóa hẳn DB bằng RPC và dọn storage", async () => {
    const { db, records, rpcCalls, removedPaths } = makeFakeDeleteDb({
      publishRecords: [
        { id: "pr-fb", variant_id: "v-fb", channel: "facebook", status: "success", platform_post_id: "1010_2020" },
      ],
      connections: { facebook: { token_encrypted: "fb-enc", token_expires_at: null } },
      storagePaths: ["ws-1/img1.jpg"],
    });

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }));
    const res = await deletePublishedContentItem(db, REVIEWER, ITEM_ID, {
      fetch: fetchMock as unknown as typeof fetch,
      graphVersion: "v27.0",
    });

    expect(res.fullyDeleted).toBe(true);
    expect(res.channels).toEqual([{ channel: "facebook", status: "deleted" }]);
    expect(records[0].delete_status).toBe("deleted");
    expect(rpcCalls.map((c) => c.fn)).toEqual(["permanently_delete_content_item"]);
    expect(removedPaths).toEqual(["ws-1/img1.jpg"]);
    expect(mocks.invalidateWorkspacePlanFeedCache).toHaveBeenCalledWith("ws-1");
  });

  it("bài Facebook lỗi xóa (403) → giữ bài lại, ghi delete_status='failed', không xóa DB", async () => {
    const { db, records, rpcCalls, events } = makeFakeDeleteDb({
      publishRecords: [
        { id: "pr-fb", variant_id: "v-fb", channel: "facebook", status: "success", platform_post_id: "1010_2020" },
      ],
      connections: { facebook: { token_encrypted: "fb-enc", token_expires_at: null } },
    });

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: { code: 200 } }), { status: 403 }));
    const res = await deletePublishedContentItem(db, REVIEWER, ITEM_ID, {
      fetch: fetchMock as unknown as typeof fetch,
      graphVersion: "v27.0",
    });

    expect(res.fullyDeleted).toBe(false);
    expect(res.channels[0].status).toBe("failed");
    expect(records[0].delete_status).toBe("failed");
    expect(rpcCalls).toHaveLength(0);
    expect(events[0]?.action).toBe("deleted_remote");
  });

  it("bài FB + IG: FB xóa tự động, IG trả manual_required + permalink và giữ bài; sau khi xác nhận xóa tay IG → xóa hẳn DB + storage", async () => {
    const { db, records, rpcCalls, removedPaths } = makeFakeDeleteDb({
      publishRecords: [
        { id: "pr-fb", variant_id: "v-fb", channel: "facebook", status: "success", platform_post_id: "1010_2020" },
        { id: "pr-ig", variant_id: "v-ig", channel: "instagram", status: "success", platform_post_id: "17890001" },
      ],
      connections: {
        facebook: { token_encrypted: "fb-enc", token_expires_at: null },
        instagram: { token_encrypted: "ig-enc", token_expires_at: null },
      },
      storagePaths: ["ws-1/shared.jpg"],
    });

    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const s = String(url);
      if (init?.method === "DELETE" && s.includes("/1010_2020")) {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }
      if (init?.method === "GET" && s.includes("/17890001?fields=permalink")) {
        return new Response(JSON.stringify({ permalink: "https://www.instagram.com/p/ABC123/" }), {
          status: 200,
        });
      }
      return new Response("unexpected", { status: 500 });
    });

    const step1 = await deletePublishedContentItem(db, REVIEWER, ITEM_ID, {
      fetch: fetchMock as unknown as typeof fetch,
      graphVersion: "v27.0",
    });

    expect(step1.fullyDeleted).toBe(false);
    expect(step1.channels).toEqual([
      { channel: "facebook", status: "deleted" },
      expect.objectContaining({
        channel: "instagram",
        status: "manual_required",
        permalink: "https://www.instagram.com/p/ABC123/",
      }),
    ]);
    expect(records.find((r) => r.channel === "facebook")?.delete_status).toBe("deleted");
    expect(records.find((r) => r.channel === "instagram")?.delete_status).toBe("manual_required");
    expect(rpcCalls).toHaveLength(0);

    // Người dùng bấm "Tôi đã xóa tay" cho Instagram
    const step2 = await confirmManualDeleteChannel(db, REVIEWER, ITEM_ID, "instagram");
    expect(step2.fullyDeleted).toBe(true);
    expect(records.find((r) => r.channel === "instagram")?.delete_status).toBe("deleted");
    expect(rpcCalls.map((c) => c.fn)).toEqual(["permanently_delete_content_item"]);
    expect(removedPaths).toEqual(["ws-1/shared.jpg"]);
  });

  it("bài TikTok trả manual_required kèm hướng dẫn xóa trong ứng dụng TikTok", async () => {
    const { db, records, rpcCalls } = makeFakeDeleteDb({
      publishRecords: [
        {
          id: "pr-tt",
          variant_id: "v-tt",
          channel: "tiktok",
          status: "success",
          platform_post_id: "7399123456789",
          privacy_level: "PUBLIC_TO_EVERYONE",
        },
      ],
    });

    const res = await deletePublishedContentItem(db, REVIEWER, ITEM_ID, { graphVersion: "v27.0" });
    expect(res.fullyDeleted).toBe(false);
    expect(res.channels).toEqual([
      expect.objectContaining({
        channel: "tiktok",
        status: "manual_required",
        permalink: "https://www.tiktok.com/@/video/7399123456789",
      }),
    ]);
    expect(records[0].delete_status).toBe("manual_required");
    expect(rpcCalls).toHaveLength(0);
  });

  it("chặn xóa hàng loạt bài đã đăng vượt quá 20 bài hoặc khi role là editor", async () => {
    const { db } = makeFakeDeleteDb({ publishRecords: [] });
    const ids21 = Array.from({ length: BULK_DELETE_PUBLISHED_MAX_ITEMS + 1 }, (_, i) => `id-${i}`);

    await expect(
      runBulkDraftAction(db, REVIEWER, { action: "delete_published", itemIds: ids21 }),
    ).rejects.toBeInstanceOf(BulkActionError);

    await expect(
      runBulkDraftAction(db, EDITOR, { action: "delete_published", itemIds: [ITEM_ID] }),
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe("Chặn thao tác publish / schedule trên bài đã đăng", () => {
  it("publishApprovedItem chặn bài đã có status='published'", async () => {
    mocks.requireMembership.mockResolvedValue(REVIEWER);
    const { db } = makeFakeDeleteDb({ itemStatus: "published", publishRecords: [] });
    mocks.createAdminClient.mockReturnValue(db);

    await expect(publishApprovedItem("ws-1", ITEM_ID, "u-rev")).rejects.toThrow(PublishGateError);
    await expect(publishApprovedItem("ws-1", ITEM_ID, "u-rev")).rejects.toThrow(/đã được đăng/);
  });

  it("scheduleItem chặn bài đã có publish_records.status='success' dù status='approved'", async () => {
    mocks.requireMembership.mockResolvedValue(REVIEWER);
    const { db } = makeFakeDeleteDb({
      itemStatus: "approved",
      publishRecords: [
        { id: "pr-fb", variant_id: "v-fb", channel: "facebook", status: "success", platform_post_id: "1010_2020" },
      ],
    });
    mocks.createAdminClient.mockReturnValue(db);

    const futureIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    await expect(
      scheduleItem("ws-1", ITEM_ID, "u-rev", { scheduledAt: futureIso }),
    ).rejects.toBeInstanceOf(ScheduleError);
    await expect(
      scheduleItem("ws-1", ITEM_ID, "u-rev", { scheduledAt: futureIso }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("DeleteItemError giữ đúng mã HTTP", () => {
    const err = new DeleteItemError("lỗi", 403);
    expect(err.status).toBe(403);
  });
});
