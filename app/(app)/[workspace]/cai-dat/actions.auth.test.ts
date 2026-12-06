import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/link", () => ({ default: () => null }));

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  myWorkspaces: vi.fn(async () => [{ id: "ws-1", slug: "ecomdy-demo", name: "Ecomdy (demo)" }]),
  loadChannelStatuses: vi.fn(async () => []),
  loadMembers: vi.fn(async () => []),
  addMember: vi.fn(async () => undefined),
  changeMemberRole: vi.fn(async () => undefined),
  removeMember: vi.fn(async () => undefined),
  createWorkspace: vi.fn(async () => "brand-moi"),
  saveBusinessInput: vi.fn(async () => ({})),
  loadStoredBusinessProfile: vi.fn(async () => ({
    input: null,
    ai: null,
    status: "none" as const,
    model: null,
    generatedAt: null,
    confirmedAt: null,
  })),
}));

vi.mock("@/lib/auth/workspaces", () => ({
  requireWorkspace: mocks.requireWorkspace,
  myWorkspaces: mocks.myWorkspaces,
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock("@/lib/pipeline/workspaceBrand", () => ({
  loadStoredBusinessProfile: mocks.loadStoredBusinessProfile,
}));
vi.mock("@/lib/pipeline/businessProfileServer", () => ({
  saveBusinessInput: mocks.saveBusinessInput,
  generateAndSaveBusinessProfile: vi.fn(),
  confirmBusinessProfile: vi.fn(),
}));
vi.mock("./members", async (orig) => ({
  ...(await orig<typeof import("./members")>()),
  loadChannelStatuses: mocks.loadChannelStatuses,
  loadMembers: mocks.loadMembers,
  addMember: mocks.addMember,
  changeMemberRole: mocks.changeMemberRole,
  removeMember: mocks.removeMember,
  createWorkspace: mocks.createWorkspace,
}));

import { ForbiddenError } from "@/lib/auth/membership";
import {
  addMemberAction,
  changeMemberRoleAction,
  createWorkspaceAction,
  removeMemberAction,
  saveBusinessInputAction,
} from "./actions";
import SettingsPage from "./page";

afterEach(() => vi.clearAllMocks());

async function renderSettingsBody(workspace: string) {
  const outer = SettingsPage({
    params: Promise.resolve({ workspace }),
    searchParams: Promise.resolve({}),
  }) as ReactElement<{ children: ReactElement<{ params: Promise<{ workspace: string }> }> }>;
  const child = outer.props.children;
  const BodyFn = child.type as unknown as (props: typeof child.props) => Promise<ReactElement>;
  return BodyFn(child.props);
}

describe("Phân quyền trang Cài đặt (cai-dat): chỉ Admin", () => {
  it("Biên tập viên mở thẳng /[workspace]/cai-dat → bị chặn ở server, không đọc thành viên/kênh", async () => {
    mocks.requireWorkspace.mockRejectedValue(
      new ForbiddenError("Vai trò của bạn không đủ quyền thực hiện thao tác này"),
    );

    const tree = await renderSettingsBody("ecomdy-demo");
    const serialized = JSON.stringify(tree);

    expect(mocks.requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["admin"]);
    expect(mocks.loadMembers).not.toHaveBeenCalled();
    expect(mocks.loadChannelStatuses).not.toHaveBeenCalled();
    expect(serialized).toContain("Bạn không có quyền xem trang này");
  });

  it("Admin mở /[workspace]/cai-dat → vào được và tải dữ liệu cài đặt", async () => {
    mocks.requireWorkspace.mockResolvedValue({
      id: "m1",
      user_id: "u-admin",
      workspace_id: "ws-1",
      role: "admin",
      created_at: "",
    });

    await renderSettingsBody("ecomdy-demo");

    expect(mocks.requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["admin"]);
    expect(mocks.loadChannelStatuses).toHaveBeenCalledTimes(1);
    expect(mocks.loadMembers).toHaveBeenCalledTimes(1);
  });

  it("Biên tập viên gọi các Server Action ở Cài đặt → đều bị chặn", async () => {
    mocks.requireWorkspace.mockRejectedValue(new ForbiddenError());
    const validUuid = "11111111-1111-4111-8111-111111111111";

    const results = await Promise.all([
      saveBusinessInputAction("ecomdy-demo", {}),
      addMemberAction("ecomdy-demo", "new@example.com", "editor"),
      changeMemberRoleAction("ecomdy-demo", validUuid, "admin"),
      removeMemberAction("ecomdy-demo", validUuid),
      createWorkspaceAction("ecomdy-demo", "Brand Mới"),
    ]);

    for (const r of results) {
      expect(r.ok).toBe(false);
    }
    expect(mocks.saveBusinessInput).not.toHaveBeenCalled();
    expect(mocks.addMember).not.toHaveBeenCalled();
    expect(mocks.changeMemberRole).not.toHaveBeenCalled();
    expect(mocks.removeMember).not.toHaveBeenCalled();
    expect(mocks.createWorkspace).not.toHaveBeenCalled();
  });

  it("Admin gọi addMemberAction và createWorkspaceAction → chạy thành công với quyền ['admin']", async () => {
    mocks.requireWorkspace.mockResolvedValue({
      id: "m1",
      user_id: "u-admin",
      workspace_id: "ws-1",
      role: "admin",
      created_at: "",
    });

    const added = await addMemberAction("ecomdy-demo", "editor@example.com", "editor");
    const created = await createWorkspaceAction("ecomdy-demo", "Brand Mới");

    expect(added).toEqual({ ok: true });
    expect(created).toEqual({ ok: true, slug: "brand-moi" });
    expect(mocks.requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["admin"]);
  });
});
