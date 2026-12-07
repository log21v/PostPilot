import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { SupabaseClient } from "@supabase/supabase-js";
import { createWorkspace, keepsAnAdmin, MemberActionError, slugifyBrandName } from "./members";

describe("Long 07/12 (#8, #5) — thành viên và thương hiệu mới", () => {
  it("slugifyBrandName bỏ dấu tiếng Việt, gạch nối, chữ thường", () => {
    expect(slugifyBrandName("Nắng Sân Trường Studio")).toBe("nang-san-truong-studio");
    expect(slugifyBrandName("  Bánh Mì Đà Nẵng!!  ")).toBe("banh-mi-da-nang");
    expect(slugifyBrandName("###")).toBe("");
  });

  it("keepsAnAdmin: không cho hạ hoặc gỡ quản trị viên cuối cùng", () => {
    const members = [
      { membershipId: "m1", role: "admin" as const },
      { membershipId: "m2", role: "editor" as const },
    ];
    expect(keepsAnAdmin(members, "m1", "editor")).toBe(false);
    expect(keepsAnAdmin(members, "m1", null)).toBe(false);
    expect(keepsAnAdmin(members, "m2", "admin")).toBe(true);
    expect(keepsAnAdmin(members, "m2", null)).toBe(true);
  });

  it("createWorkspace: thêm số khi trùng slug, người tạo là Admin", async () => {
    const inserts: { table: string; row: Record<string, unknown> }[] = [];
    const db = {
      from(table: string) {
        const chain: Record<string, unknown> = {};
        chain.select = () => chain;
        chain.like = async () => ({ data: [{ slug: "banh-mi" }, { slug: "banh-mi-2" }], error: null });
        chain.insert = (row: Record<string, unknown>) => {
          inserts.push({ table, row });
          return table === "workspaces"
            ? { select: () => ({ single: async () => ({ data: { id: "ws-new" }, error: null }) }) }
            : Promise.resolve({ error: null });
        };
        return chain;
      },
    } as unknown as SupabaseClient;
    const slug = await createWorkspace(db, "Bánh Mì", "u-1");
    expect(slug).toBe("banh-mi-3");
    expect(inserts).toEqual([
      { table: "workspaces", row: { name: "Bánh Mì", slug: "banh-mi-3" } },
      { table: "memberships", row: { workspace_id: "ws-new", user_id: "u-1", role: "admin" } },
    ]);
    await expect(createWorkspace(db, "A", "u-1")).rejects.toBeInstanceOf(MemberActionError);
  });
});

import { loadChannelStatuses } from "./members";

describe("Kết nối nền tảng — trạng thái thật Facebook, Instagram, TikTok", () => {
  it("đủ 3 kênh; TikTok hết hạn theo refresh token; kênh chưa có là Chưa kết nối", async () => {
    const now = Date.parse("2026-12-07T00:00:00Z");
    const db = {
      from(table: string) {
        const filters: Record<string, unknown> = {};
        const chain: Record<string, unknown> = {
          select: () => chain,
          eq(col: string, val: unknown) {
            filters[col] = val;
            return chain;
          },
          in: () => chain,
          limit: () => chain,
          maybeSingle: async () => ({ data: null, error: null }),
          then(resolve: (v: unknown) => unknown) {
            if (table === "channel_connections" && filters.workspace_id === "ws") {
              return Promise.resolve({
                data: [
                  { channel: "facebook", status: "active", account_name: "Trang A", token_expires_at: null, refresh_token_expires_at: null },
                  { channel: "tiktok", status: "active", account_name: null, token_expires_at: "2026-12-06T00:00:00Z", refresh_token_expires_at: "2027-01-01T00:00:00Z" },
                ],
                error: null,
              }).then(resolve);
            }
            return Promise.resolve({ data: [], error: null }).then(resolve);
          },
        };
        return chain;
      },
    } as unknown as SupabaseClient;
    expect(await loadChannelStatuses(db, "ws", now)).toEqual([
      { channel: "facebook", connected: true, accountName: "Trang A", expired: false, shared: false, sourceWorkspaceName: null },
      { channel: "instagram", connected: false, accountName: null, expired: false, shared: false, sourceWorkspaceName: null },
      { channel: "tiktok", connected: true, accountName: null, expired: false, shared: false, sourceWorkspaceName: null },
    ]);
  });

  it("rơi về kết nối dùng chung của workspace demo và đánh dấu shared=true", async () => {
    const now = Date.parse("2026-12-07T00:00:00Z");
    const db = {
      from(table: string) {
        const filters: Record<string, unknown> = {};
        const chain: Record<string, unknown> = {
          select: () => chain,
          eq(col: string, val: unknown) {
            filters[col] = val;
            return chain;
          },
          in: () => chain,
          limit: () => chain,
          maybeSingle: async () => {
            if (table === "workspaces") {
              return { data: { id: "ws-demo", name: "Ecomdy (demo)", slug: "ecomdy-demo" }, error: null };
            }
            return { data: null, error: null };
          },
          then(resolve: (v: unknown) => unknown) {
            if (table === "channel_connections" && filters.workspace_id === "ws-demo") {
              return Promise.resolve({
                data: [
                  { channel: "facebook", status: "active", account_name: "gic2026", token_expires_at: null, refresh_token_expires_at: null },
                  { channel: "instagram", status: "active", account_name: "busibuggers", token_expires_at: null, refresh_token_expires_at: null },
                  { channel: "tiktok", status: "active", account_name: "TikTok Demo", token_expires_at: null, refresh_token_expires_at: "2027-01-01T00:00:00Z" },
                ],
                error: null,
              }).then(resolve);
            }
            return Promise.resolve({ data: [], error: null }).then(resolve);
          },
        };
        return chain;
      },
    } as unknown as SupabaseClient;
    expect(await loadChannelStatuses(db, "ws-new", now)).toEqual([
      { channel: "facebook", connected: true, accountName: "gic2026", expired: false, shared: true, sourceWorkspaceName: "Ecomdy (demo)" },
      { channel: "instagram", connected: true, accountName: "busibuggers", expired: false, shared: true, sourceWorkspaceName: "Ecomdy (demo)" },
      { channel: "tiktok", connected: true, accountName: "TikTok Demo", expired: false, shared: true, sourceWorkspaceName: "Ecomdy (demo)" },
    ]);
  });
});
