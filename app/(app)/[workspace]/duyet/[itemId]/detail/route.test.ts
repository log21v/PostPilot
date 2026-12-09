import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireWorkspace, readReview } = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  readReview: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace }));
vi.mock("@/lib/approval/read", async () => {
  const actual = await vi.importActual<typeof import("@/lib/approval/read")>("@/lib/approval/read");
  return {
    ReadReviewError: actual.ReadReviewError,
    readReview,
  };
});

import { ReadReviewError } from "@/lib/approval/read";
import { ForbiddenError } from "@/lib/auth/membership";
import { GET } from "./route";

const ITEM_ID = "11111111-1111-4111-8111-111111111111";

function makeContext(itemId = ITEM_ID) {
  return { params: Promise.resolve({ workspace: "brand-a", itemId }) };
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

describe("GET /[workspace]/duyet/[itemId]/detail", () => {
  it("trả 403 khi không có quyền thương hiệu", async () => {
    requireWorkspace.mockRejectedValue(new ForbiddenError());
    const res = await GET(new Request("http://localhost/brand-a/duyet/detail"), makeContext());
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "DETAIL_FORBIDDEN" });
  });

  it("trả 400 khi itemId không phải UUID hợp lệ", async () => {
    const res = await GET(new Request("http://localhost/brand-a/duyet/detail"), makeContext("bad-id"));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "DETAIL_INVALID_ID" });
  });

  it("trả 404 khi không tìm thấy bài viết", async () => {
    readReview.mockResolvedValue(null);
    const res = await GET(new Request("http://localhost/brand-a/duyet/detail"), makeContext());
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ code: "DETAIL_NOT_FOUND" });
  });

  it("trả 200 với dữ liệu review và Cache-Control no-store", async () => {
    readReview.mockResolvedValue({ id: ITEM_ID, title: "Bài mẫu", variants: [] });
    const res = await GET(new Request("http://localhost/brand-a/duyet/detail"), makeContext());
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ id: ITEM_ID, title: "Bài mẫu" });
  });

  it("ghi log server có mã lỗi và trả lý do ngắn khi readReview ném ReadReviewError", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    readReview.mockRejectedValue(
      new ReadReviewError(
        "DETAIL_LIST_QUERY_FAILED",
        "Không tải được danh sách bài cần duyệt.",
        "db timeout",
      ),
    );

    const res = await GET(new Request("http://localhost/brand-a/duyet/detail"), makeContext());
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      code: "DETAIL_LIST_QUERY_FAILED",
      message: "Không tải được danh sách bài cần duyệt.",
    });
    expect(errSpy).toHaveBeenCalledWith(
      "[duyet/detail]",
      expect.objectContaining({
        code: "DETAIL_LIST_QUERY_FAILED",
        workspace: "brand-a",
        itemId: ITEM_ID,
      }),
    );
    errSpy.mockRestore();
  });
});
