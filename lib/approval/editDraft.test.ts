import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Membership } from "@/lib/types/db";

vi.mock("server-only", () => ({}));

import { updateAndResubmitItem } from "./editDraft";
import { variantContentHash } from "@/lib/pipeline/persist";

const WS = "ws-1";
const ITEM_ID = "11111111-1111-4111-8111-111111111111";
const VAR_FB = "22222222-2222-4222-8222-222222222222";
const ASSET_1 = "33333333-3333-4333-8333-333333333333";

function makeMember(role: Membership["role"], userId = "u-1"): Membership {
  return { id: "m1", user_id: userId, workspace_id: WS, role, created_at: "" };
}

function makeFakeDb(opts: {
  item: { id: string; title: string; status: string; created_by: string | null };
  variants?: Array<{
    id: string;
    channel: string;
    body: string;
    hashtags: string[];
    subject: string;
    cta: string;
    asset_ids: string[];
    content_hash: string;
    status: string;
    version: number;
  }>;
  publishRecords?: Array<{ id: string; status: string }>;
  runningJobs?: Array<{ id: string }>;
  pendingJobsToCancel?: Array<{ id: string }>;
}) {
  const updates: Array<{ table: string; payload: Record<string, unknown> }> = [];
  const inserts: Array<{ table: string; payload: unknown }> = [];
  const deletes: Array<{ table: string }> = [];

  const from = (table: string) => {
    const makeChain = (mode: "select" | "update" | "delete", payload?: Record<string, unknown>) => {
      const filters: Record<string, unknown> = {};
      const resolve = () => {
        if (mode === "update") {
          updates.push({ table, payload: payload ?? {} });
          if (table === "schedule_jobs") {
            return { data: opts.pendingJobsToCancel ?? [], error: null };
          }
          return { data: null, error: null };
        }
        if (mode === "delete") {
          deletes.push({ table });
          return { data: null, error: null };
        }
        if (table === "variants") return { data: opts.variants ?? [], error: null };
        if (table === "publish_records") return { data: opts.publishRecords ?? [], error: null };
        if (table === "schedule_jobs") return { data: opts.runningJobs ?? [], error: null };
        if (table === "assets") {
          return {
            data: [{ id: ASSET_1, kind: "original", mime_type: "image/jpeg" }],
            error: null,
          };
        }
        if (table === "checks") return { data: [], error: null };
        return { data: [], error: null };
      };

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
        select() {
          return chain;
        },
        maybeSingle: async () => {
          if (table === "content_items") return { data: opts.item, error: null };
          return { data: null, error: null };
        },
        then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
          Promise.resolve(resolve()).then(res, rej),
      };
      return chain;
    };

    return {
      select: () => makeChain("select"),
      update: (payload: Record<string, unknown>) => makeChain("update", payload),
      delete: () => makeChain("delete"),
      insert: async (payload: unknown) => {
        inserts.push({ table, payload });
        return { data: null, error: null };
      },
    };
  };

  return {
    db: { from } as unknown as SupabaseClient,
    updates,
    inserts,
    deletes,
  };
}

describe("updateAndResubmitItem (sửa bài và gửi duyệt lại)", () => {
  it("sửa bài đang scheduled → hủy lịch hẹn pending, tính lại content_hash, về pending_review, ghi approval_events 'edited'", async () => {
    const fake = makeFakeDb({
      item: { id: ITEM_ID, title: "Bài cũ", status: "scheduled", created_by: "u-editor" },
      variants: [
        {
          id: VAR_FB,
          channel: "facebook",
          body: "Nội dung cũ",
          hashtags: ["#cu"],
          subject: "",
          cta: "",
          asset_ids: [ASSET_1],
          content_hash: "oldhash",
          status: "scheduled",
          version: 1,
        },
      ],
      pendingJobsToCancel: [{ id: "job-1" }],
    });

    const result = await updateAndResubmitItem(fake.db, makeMember("reviewer", "u-rev"), {
      contentItemId: ITEM_ID,
      title: "Bài đã sửa",
      variants: [
        {
          variantId: VAR_FB,
          channel: "facebook",
          body: "Nội dung mới đã chỉnh sửa",
          hashtags: ["#moi"],
          assetIds: [ASSET_1],
        },
      ],
      dismissedFlags: [],
    });

    expect(result.contentItemId).toBe(ITEM_ID);
    expect(result.status).toBe("pending_review");
    expect(result.cancelledScheduleCount).toBe(1);

    // Hủy schedule_jobs pending
    const schedUpd = fake.updates.find((u) => u.table === "schedule_jobs");
    expect(schedUpd?.payload.status).toBe("cancelled");

    // Cập nhật variant tại chỗ với content_hash mới + status pending_review
    const varUpd = fake.updates.find((u) => u.table === "variants");
    expect(varUpd?.payload.status).toBe("pending_review");
    expect(varUpd?.payload.content_hash).toBe(
      variantContentHash("Nội dung mới đã chỉnh sửa", [ASSET_1], ["#moi"]),
    );
    expect(varUpd?.payload.version).toBe(2);

    // Cập nhật content_items về pending_review (không tạo bài mới)
    const itemUpd = fake.updates.find((u) => u.table === "content_items");
    expect(itemUpd?.payload.status).toBe("pending_review");
    expect(itemUpd?.payload.title).toBe("Bài đã sửa");

    // Ghi approval_events action = 'edited'
    const evIns = fake.inserts.find((i) => i.table === "approval_events");
    expect((evIns?.payload as { action?: string })?.action).toBe("edited");
  });

  it("từ chối sửa bài đã đăng (published)", async () => {
    const fake = makeFakeDb({
      item: { id: ITEM_ID, title: "Bài đã đăng", status: "published", created_by: "u-editor" },
    });

    await expect(
      updateAndResubmitItem(fake.db, makeMember("admin"), {
        contentItemId: ITEM_ID,
        variants: [
          { variantId: VAR_FB, channel: "facebook", body: "Sửa", hashtags: [], assetIds: [ASSET_1] },
        ],
        dismissedFlags: [],
      }),
    ).rejects.toThrow("Bài đã đăng không thể chỉnh sửa");
  });

  it("editor không được sửa bài của người khác hoặc bài đã duyệt", async () => {
    const otherPost = makeFakeDb({
      item: { id: ITEM_ID, title: "Bài của người khác", status: "pending_review", created_by: "u-other" },
    });
    await expect(
      updateAndResubmitItem(otherPost.db, makeMember("editor", "u-editor"), {
        contentItemId: ITEM_ID,
        variants: [
          { variantId: VAR_FB, channel: "facebook", body: "Sửa", hashtags: [], assetIds: [ASSET_1] },
        ],
        dismissedFlags: [],
      }),
    ).rejects.toThrow("Bạn không có quyền sửa bài viết này");

    const approvedPost = makeFakeDb({
      item: { id: ITEM_ID, title: "Bài đã duyệt", status: "approved", created_by: "u-editor" },
    });
    await expect(
      updateAndResubmitItem(approvedPost.db, makeMember("editor", "u-editor"), {
        contentItemId: ITEM_ID,
        variants: [
          { variantId: VAR_FB, channel: "facebook", body: "Sửa", hashtags: [], assetIds: [ASSET_1] },
        ],
        dismissedFlags: [],
      }),
    ).rejects.toThrow("Bạn không có quyền sửa bài viết này");
  });
});
