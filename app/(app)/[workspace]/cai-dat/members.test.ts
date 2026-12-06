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
