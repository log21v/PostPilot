import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: vi.fn().mockResolvedValue(undefined) }));
const { getUser, eq, order, requireMembership } = vi.hoisted(() => ({
  getUser: vi.fn(), eq: vi.fn(), order: vi.fn(), requireMembership: vi.fn(),
}));
vi.mock("@/lib/supabase/auth", () => ({ createAuthClient: () => ({ auth: { getUser } }) }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({ from: () => ({ select: () => ({ eq }) }) }),
}));
vi.mock("./membership", async importOriginal => ({
  ...await importOriginal<typeof import("./membership")>(), requireMembership,
}));
import { requireWorkspace, resolveUserDisplayName } from "./workspaces";

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "mai" } } });
  eq.mockReturnValue({ order });
  order.mockResolvedValue({ data: [{ slug: "ecomdy-demo", name: "Ecomdy (demo)", id: "e" }], error: null });
});

it("từ chối workspace ngoài danh sách thành viên", async () => {
  await expect(requireWorkspace("nang-san-truong-studio")).rejects.toMatchObject({ status: 403 });
  expect(eq).toHaveBeenCalledWith("memberships.user_id", "mai");
  expect(requireMembership).not.toHaveBeenCalled();
});

it("kiểm quyền bằng ID từ phiên và vai trò yêu cầu", async () => {
  await requireWorkspace("ecomdy-demo", ["reviewer", "admin"]);
  expect(requireMembership).toHaveBeenCalledWith("mai", "e", ["reviewer", "admin"]);
});

it("khách chưa đăng nhập được chuyển về màn đăng nhập trước khi đọc DB", async () => {
  getUser.mockResolvedValue({ data: { user: null } });
  await expect(requireWorkspace("ecomdy-demo")).rejects.toThrow("NEXT_REDIRECT");
  expect(eq).not.toHaveBeenCalled();
});

it("dùng luôn membership trả về cùng query workspaces và vẫn kiểm vai trò nghiêm ngặt", async () => {
  order.mockResolvedValue({
    data: [
      {
        slug: "ecomdy-demo",
        name: "Ecomdy (demo)",
        id: "e",
        memberships: [
          { id: "m1", user_id: "mai", workspace_id: "e", role: "editor", created_at: "" },
        ],
      },
    ],
    error: null,
  });

  const membership = await requireWorkspace("ecomdy-demo", ["editor", "admin"]);
  expect(membership).toMatchObject({ id: "m1", user_id: "mai", workspace_id: "e", role: "editor" });
  expect(requireMembership).not.toHaveBeenCalled();

  await expect(requireWorkspace("ecomdy-demo", ["reviewer", "admin"])).rejects.toMatchObject({
    status: 403,
  });
});

it("resolveUserDisplayName ưu tiên full_name/name, fallback phần trước @ của email", () => {
  expect(
    resolveUserDisplayName({
      email: "thuy.nguyen@example.com",
      user_metadata: { full_name: "Nguyễn Thùy" },
    }),
  ).toBe("Nguyễn Thùy");

  expect(
    resolveUserDisplayName({
      email: "long.tran@example.com",
      user_metadata: { full_name: "   ", name: "Trần Long" },
    }),
  ).toBe("Trần Long");

  expect(
    resolveUserDisplayName({
      email: "editor.demo@ecomdy.vn",
      user_metadata: {},
    }),
  ).toBe("editor.demo");

  expect(resolveUserDisplayName({ email: null, user_metadata: null })).toBe("Tài khoản");
});
