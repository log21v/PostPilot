import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireWorkspace, revalidatePath, runBulkDraftAction } = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  revalidatePath: vi.fn(),
  runBulkDraftAction: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/approval/bulk", async () => {
  const actual = await vi.importActual<typeof import("@/lib/approval/bulk")>("@/lib/approval/bulk");
  return {
    BULK_ACTION_MAX_ITEMS: actual.BULK_ACTION_MAX_ITEMS,
    BulkActionError: actual.BulkActionError,
    runBulkDraftAction,
  };
});

import { ForbiddenError } from "@/lib/auth/membership";
import { POST } from "./route";

const ITEM_1 = "11111111-1111-4111-8111-111111111111";
const ITEM_2 = "22222222-2222-4222-8222-222222222222";
const CONTEXT = { params: Promise.resolve({ workspace: "brand-a" }) };

function makeReq(body: unknown) {
  return new Request("http://localhost/brand-a/duyet/bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  requireWorkspace.mockResolvedValue({
    id: "m-1",
    user_id: "u-1",
    workspace_id: "ws-1",
    role: "reviewer",
    created_at: "",
  });
});

describe("POST /[workspace]/duyet/bulk", () => {
  it("trả 400 khi danh sách rỗng hoặc chứa UUID sai", async () => {
    const res1 = await POST(makeReq({ action: "delete", itemIds: [] }), CONTEXT);
    expect(res1.status).toBe(400);

    const res2 = await POST(makeReq({ action: "cancel", itemIds: ["not-a-uuid"] }), CONTEXT);
    expect(res2.status).toBe(400);
    expect(requireWorkspace).not.toHaveBeenCalled();
  });

  it("trả 403 khi editor gọi xóa vĩnh viễn hàng loạt", async () => {
    requireWorkspace.mockRejectedValue(new ForbiddenError());
    const res = await POST(makeReq({ action: "delete", itemIds: [ITEM_1] }), CONTEXT);
    expect(res.status).toBe(403);
    expect(requireWorkspace).toHaveBeenCalledWith("brand-a", ["reviewer", "admin"]);
    expect(runBulkDraftAction).not.toHaveBeenCalled();
  });

  it("trả 200 với kết quả từng bài và revalidate đường dẫn khi có bài thành công", async () => {
    runBulkDraftAction.mockResolvedValue({
      action: "delete",
      total: 2,
      succeeded: 1,
      failed: 1,
      results: [
        { id: ITEM_1, ok: true },
        { id: ITEM_2, ok: false, message: "Không xóa được" },
      ],
    });

    const res = await POST(makeReq({ action: "delete", itemIds: [ITEM_1, ITEM_2] }), CONTEXT);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ succeeded: 1, failed: 1, total: 2 });
    expect(revalidatePath).toHaveBeenCalledWith("/brand-a/duyet");
    expect(revalidatePath).toHaveBeenCalledWith("/brand-a/lich");
  });
});
