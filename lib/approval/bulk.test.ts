import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Membership } from "@/lib/types/db";

vi.mock("server-only", () => ({}));

import {
  BULK_ACTION_MAX_ITEMS,
  BulkActionError,
  runBulkDraftAction,
} from "./bulk";

const ITEM_1 = "11111111-1111-4111-8111-111111111111";
const ITEM_2 = "22222222-2222-4222-8222-222222222222";
const ITEM_3 = "33333333-3333-4333-8333-333333333333";

function makeMember(role: Membership["role"]): Membership {
  return { id: "m-1", user_id: "u-1", workspace_id: "ws-1", role, created_at: "" };
}

describe("runBulkDraftAction", () => {
  it("từ chối danh sách rỗng hoặc vượt quá giới hạn 50 bài", async () => {
    const db = { rpc: vi.fn() } as unknown as SupabaseClient;

    await expect(
      runBulkDraftAction(db, makeMember("reviewer"), { action: "cancel", itemIds: [] }),
    ).rejects.toMatchObject({ status: 400 });

    const tooMany = Array.from({ length: BULK_ACTION_MAX_ITEMS + 1 }, (_, i) => `id-${i}`);
    await expect(
      runBulkDraftAction(db, makeMember("reviewer"), { action: "delete", itemIds: tooMany }),
    ).rejects.toBeInstanceOf(BulkActionError);
  });

  it("từ chối editor khi gọi xóa vĩnh viễn hàng loạt (403)", async () => {
    const rpc = vi.fn();
    const db = { rpc } as unknown as SupabaseClient;

    await expect(
      runBulkDraftAction(db, makeMember("editor"), { action: "delete", itemIds: [ITEM_1] }),
    ).rejects.toMatchObject({ status: 403 });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("hủy hàng loạt trả kết quả từng bài, giữ lý do lỗi cho bài không hợp lệ", async () => {
    const rpc = vi.fn(async (_fn: string, args: { p_item_id: string }) => {
      if (args.p_item_id === ITEM_2) {
        return { data: null, error: { code: "40001", message: "Bài đã đăng không thể hủy." } };
      }
      return { data: null, error: null };
    });
    const db = { rpc } as unknown as SupabaseClient;

    const summary = await runBulkDraftAction(db, makeMember("reviewer"), {
      action: "cancel",
      itemIds: [ITEM_1, ITEM_2, ITEM_3, ITEM_1],
      reason: "Đổi chiến dịch",
    });

    expect(summary).toEqual({
      action: "cancel",
      total: 3,
      succeeded: 2,
      failed: 1,
      results: [
        { id: ITEM_1, ok: true },
        { id: ITEM_2, ok: false, message: "Bài đã đăng không thể hủy." },
        { id: ITEM_3, ok: true },
      ],
    });
    expect(rpc).toHaveBeenCalledTimes(3);
  });

  it("xóa vĩnh viễn hàng loạt dùng lại RPC an toàn và xóa storage riêng, không dừng batch khi 1 bài lỗi", async () => {
    const remove = vi.fn(async () => ({ data: [], error: null }));
    const rpc = vi.fn(async (_fn: string, args: { p_item_id: string }) => {
      if (args.p_item_id === ITEM_2) {
        return {
          data: null,
          error: { code: "40001", message: "Bài đã từng đăng không thể xóa vĩnh viễn." },
        };
      }
      return {
        data: [{ storage_path: "ws-1/only-item-1.jpg" }],
        error: null,
      };
    });
    const db = {
      rpc,
      storage: { from: () => ({ remove }) },
    } as unknown as SupabaseClient;

    const summary = await runBulkDraftAction(db, makeMember("admin"), {
      action: "delete",
      itemIds: [ITEM_1, ITEM_2],
    });

    expect(summary).toEqual({
      action: "delete",
      total: 2,
      succeeded: 1,
      failed: 1,
      results: [
        { id: ITEM_1, ok: true },
        { id: ITEM_2, ok: false, message: "Bài đã từng đăng không thể xóa vĩnh viễn." },
      ],
    });
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(["ws-1/only-item-1.jpg"]);
  });
});
