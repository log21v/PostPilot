import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Membership } from "@/lib/types/db";

vi.mock("server-only", () => ({}));

import {
  DeleteItemError,
  permanentlyDeleteContentItem,
  runExpiredCancelledCleanup,
} from "./cleanup";

const WS = "ws-1";
const ITEM_ID = "11111111-1111-4111-8111-111111111111";

function makeMember(role: Membership["role"]): Membership {
  return { id: "m1", user_id: "u-1", workspace_id: WS, role, created_at: "" };
}

describe("permanentlyDeleteContentItem", () => {
  it("từ chối editor xóa vĩnh viễn (403)", async () => {
    const rpc = vi.fn();
    const db = { rpc } as unknown as SupabaseClient;

    await expect(
      permanentlyDeleteContentItem(db, makeMember("editor"), ITEM_ID),
    ).rejects.toMatchObject({ status: 403 });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("từ chối bài đã từng đăng khi RPC báo lỗi 40001 (409)", async () => {
    const remove = vi.fn();
    const db = {
      rpc: vi.fn(async () => ({
        data: null,
        error: { code: "40001", message: "Bài đã từng đăng không thể xóa vĩnh viễn." },
      })),
      storage: { from: () => ({ remove }) },
    } as unknown as SupabaseClient;

    await expect(
      permanentlyDeleteContentItem(db, makeMember("reviewer"), ITEM_ID),
    ).rejects.toBeInstanceOf(DeleteItemError);
    expect(remove).not.toHaveBeenCalled();
  });

  it("chỉ xóa các tệp storage riêng của bài được RPC trả về, KHÔNG xóa asset dùng chung", async () => {
    const remove = vi.fn(async () => ({ data: [], error: null }));
    const db = {
      rpc: vi.fn(async () => ({
        data: [
          { storage_path: "ws-1/private-only.jpg" },
          { storage_path: "ws-1/private-only.jpg" },
        ],
        error: null,
      })),
      storage: { from: () => ({ remove }) },
    } as unknown as SupabaseClient;

    const res = await permanentlyDeleteContentItem(db, makeMember("admin"), ITEM_ID);
    expect(res.deletedPaths).toEqual(["ws-1/private-only.jpg"]);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(["ws-1/private-only.jpg"]);
  });

  it("không gọi storage.remove khi bài chỉ dùng asset chung với bài khác (RPC trả mảng rỗng)", async () => {
    const remove = vi.fn();
    const db = {
      rpc: vi.fn(async () => ({ data: [], error: null })),
      storage: { from: () => ({ remove }) },
    } as unknown as SupabaseClient;

    const res = await permanentlyDeleteContentItem(db, makeMember("reviewer"), ITEM_ID);
    expect(res.deletedPaths).toEqual([]);
    expect(remove).not.toHaveBeenCalled();
  });
});

describe("runExpiredCancelledCleanup (dọn tự động 20 ngày, giới hạn 1 lần/giờ)", () => {
  it("bỏ qua khi chưa đủ 60 phút từ lần dọn trước", async () => {
    const rpc = vi.fn(async (fn: string) => {
      if (fn === "try_acquire_cleanup_slot") return { data: false, error: null };
      throw new Error("Không được gọi cleanup khi slot=false");
    });
    const db = { rpc } as unknown as SupabaseClient;

    const res = await runExpiredCancelledCleanup({
      createDb: () => db as unknown as ReturnType<typeof import("@/lib/supabase/server").createAdminClient>,
    });

    expect(res).toEqual({ skipped: true, deletedItems: 0, deletedFiles: 0 });
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("chạy dọn bài quá 20 ngày và xóa tệp media mồ côi khi slot mở", async () => {
    const remove = vi.fn(async () => ({ data: [], error: null }));
    const rpc = vi.fn(async (fn: string) => {
      if (fn === "try_acquire_cleanup_slot") return { data: true, error: null };
      if (fn === "cleanup_expired_cancelled_items") {
        return {
          data: [
            { deleted_item_id: "item-old-1", storage_path: "ws-1/old-1.jpg" },
            { deleted_item_id: "item-old-2", storage_path: null },
          ],
          error: null,
        };
      }
      return { data: null, error: null };
    });
    const db = {
      rpc,
      storage: { from: () => ({ remove }) },
    } as unknown as SupabaseClient;

    const res = await runExpiredCancelledCleanup({
      createDb: () => db as unknown as ReturnType<typeof import("@/lib/supabase/server").createAdminClient>,
    });

    expect(res).toEqual({ skipped: false, deletedItems: 2, deletedFiles: 1 });
    expect(rpc).toHaveBeenCalledWith("cleanup_expired_cancelled_items", {
      p_retention_days: 20,
      p_limit: 20,
    });
    expect(remove).toHaveBeenCalledWith(["ws-1/old-1.jpg"]);
  });
});
