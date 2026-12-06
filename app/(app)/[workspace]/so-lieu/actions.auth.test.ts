import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/link", () => ({ default: () => null }));

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  myWorkspaces: vi.fn(async () => [{ id: "ws-1", slug: "ecomdy-demo", name: "Ecomdy (demo)" }]),
  refreshWorkspaceMetrics: vi.fn(async () => ({
    status: "ok",
    updated: 1,
    failed: 0,
    accountPointsSaved: 0,
    tokenProblem: [],
    notConnected: [],
    insightsDenied: [],
    otherError: null,
  })),
  loadStoredResults: vi.fn(async () => ({
    posts: [],
    snapshots: [],
    accountDaily: [],
    tiktokStatsMissing: false,
    schemaOutdated: false,
    syncInfo: { lastSyncedAt: null, lastError: null, permissionDeniedChannels: [] },
  })),
}));

vi.mock("@/lib/auth/workspaces", () => ({
  requireWorkspace: mocks.requireWorkspace,
  myWorkspaces: mocks.myWorkspaces,
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock("@/lib/metrics/refreshMetrics", () => ({
  refreshWorkspaceMetrics: mocks.refreshWorkspaceMetrics,
}));
vi.mock("@/lib/metrics/loadResults", () => ({
  loadStoredResults: mocks.loadStoredResults,
}));

import { ForbiddenError } from "@/lib/auth/membership";
import { refreshMetricsAction } from "./actions";
import ResultsPage from "./page";

afterEach(() => vi.clearAllMocks());

async function renderResultsBody(workspace: string) {
  const outer = ResultsPage({
    params: Promise.resolve({ workspace }),
    searchParams: Promise.resolve({}),
  }) as ReactElement<{ children: ReactElement<{ params: Promise<{ workspace: string }>; searchParams: Promise<Record<string, string>> }> }>;
  const child = outer.props.children;
  const BodyFn = child.type as unknown as (props: typeof child.props) => Promise<ReactElement>;
  return BodyFn(child.props);
}

describe("Phân quyền trang Kết quả (so-lieu): chỉ Admin", () => {
  it("Admin gọi refreshMetricsAction → kiểm quyền ['admin'] và chạy đồng bộ", async () => {
    mocks.requireWorkspace.mockResolvedValue({
      id: "m1",
      user_id: "u-admin",
      workspace_id: "ws-1",
      role: "admin",
      created_at: "",
    });

    const result = await refreshMetricsAction("ecomdy-demo");

    expect(result.ok).toBe(true);
    expect(mocks.requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["admin"]);
    expect(mocks.refreshWorkspaceMetrics).toHaveBeenCalledTimes(1);
  });

  it("Biên tập viên (ForbiddenError) gọi refreshMetricsAction → bị chặn, không đồng bộ", async () => {
    mocks.requireWorkspace.mockRejectedValue(
      new ForbiddenError("Vai trò của bạn không đủ quyền thực hiện thao tác này"),
    );

    const result = await refreshMetricsAction("ecomdy-demo");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("quản trị viên");
    }
    expect(mocks.requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["admin"]);
    expect(mocks.refreshWorkspaceMetrics).not.toHaveBeenCalled();
  });

  it("chưa đăng nhập gọi refreshMetricsAction → ném tiếp lỗi redirect", async () => {
    const redirectErr = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/dang-nhap;307;",
    });
    mocks.requireWorkspace.mockRejectedValue(redirectErr);

    await expect(refreshMetricsAction("ecomdy-demo")).rejects.toBe(redirectErr);
    expect(mocks.refreshWorkspaceMetrics).not.toHaveBeenCalled();
  });

  it("slug không hợp lệ → từ chối trước khi kiểm Membership", async () => {
    const result = await refreshMetricsAction("../admin");
    expect(result.ok).toBe(false);
    expect(mocks.requireWorkspace).not.toHaveBeenCalled();
    expect(mocks.refreshWorkspaceMetrics).not.toHaveBeenCalled();
  });

  it("Biên tập viên mở thẳng /[workspace]/so-lieu → bị chặn ở server, không đọc số liệu", async () => {
    mocks.requireWorkspace.mockRejectedValue(
      new ForbiddenError("Vai trò của bạn không đủ quyền thực hiện thao tác này"),
    );

    const tree = await renderResultsBody("ecomdy-demo");
    const serialized = JSON.stringify(tree);

    expect(mocks.requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["admin"]);
    expect(mocks.loadStoredResults).not.toHaveBeenCalled();
    expect(serialized).toContain("Bạn không có quyền xem trang này");
  });

  it("Admin mở /[workspace]/so-lieu → vào được và tải số liệu", async () => {
    mocks.requireWorkspace.mockResolvedValue({
      id: "m1",
      user_id: "u-admin",
      workspace_id: "ws-1",
      role: "admin",
      created_at: "",
    });

    await renderResultsBody("ecomdy-demo");

    expect(mocks.requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["admin"]);
    expect(mocks.loadStoredResults).toHaveBeenCalledWith({}, "ws-1");
  });
});
