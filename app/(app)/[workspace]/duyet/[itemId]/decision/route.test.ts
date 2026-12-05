import { beforeEach, expect, it, vi } from "vitest";
const { requireWorkspace, rpc, maybeSingle } = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  rpc: vi.fn(),
  maybeSingle: vi.fn(),
}));
const variantQuery = {
  select: vi.fn(() => variantQuery),
  eq: vi.fn(() => variantQuery),
  maybeSingle,
};
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({ rpc, from: () => variantQuery }),
}));
import { ForbiddenError } from "@/lib/auth/membership";
import { IG_LIMITS } from "@/lib/checks/platform";
import { POST, PATCH } from "./route";

const itemId = "05988da8-b6a5-4680-b937-a4fb00d932fa";
const variantId = "7bda2666-bc99-49b8-af45-45ef63df0d8f";
const hash = "a".repeat(64);
const expectedHashes = { [variantId]: hash };
const context = { params: Promise.resolve({ workspace: "ecomdy-demo", itemId }) };
function request(payload: object, method = "POST") {
  return new Request("http://localhost/ecomdy-demo/duyet/" + itemId + "/decision", {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  variantQuery.select.mockImplementation(() => variantQuery);
  variantQuery.eq.mockImplementation(() => variantQuery);
  requireWorkspace.mockResolvedValue({ workspace_id: "brand", user_id: "tuan" });
  maybeSingle.mockResolvedValue({ data: { channel: "facebook" }, error: null });
  rpc.mockResolvedValue({ error: null });
});

it("trả 403 trước khi ghi DB nếu người viết gọi trực tiếp", async () => {
  requireWorkspace.mockRejectedValue(new ForbiddenError());
  const res = await POST(request({ expectedHashes }), context);
  expect(res.status).toBe(403);
  expect(requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["reviewer", "admin"]);
  expect(rpc).not.toHaveBeenCalled();
});

it("dùng actor và workspace từ phiên, gửi đúng hash người duyệt đã xem", async () => {
  const res = await POST(request({ expectedHashes, actor_id: "someone-else" }), context);
  expect(res.status).toBe(200);
  expect(rpc).toHaveBeenCalledWith("approve_content_item", {
    p_workspace_id: "brand", p_actor_id: "tuan", p_item_id: itemId, p_expected_hashes: expectedHashes,
  });
});

it("báo 409 nếu nội dung đã thay đổi", async () => {
  rpc.mockResolvedValue({ error: { code: "40001" } });
  expect((await POST(request({ expectedHashes }), context)).status).toBe(409);
});

it("trả 403 trước khi ghi DB nếu người duyệt gọi sửa nội dung", async () => {
  requireWorkspace.mockRejectedValue(new ForbiddenError());
  const res = await PATCH(request({ variantId, expectedHash: hash, body: "x" }, "PATCH"), context);
  expect(res.status).toBe(403);
  expect(requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["editor", "admin"]);
  expect(rpc).not.toHaveBeenCalled();
});

it("lưu chỉnh sửa bài thật không cần dòng chân demo và gửi đúng hash cũ lên RPC", async () => {
  const body = "Chú thích bài thật cho chiến dịch tháng 12, không có dòng ghi chú demo.";
  const res = await PATCH(request({ variantId, expectedHash: hash, body }, "PATCH"), context);
  expect(res.status).toBe(200);
  expect(rpc).toHaveBeenCalledWith("edit_variant_caption", {
    p_workspace_id: "brand", p_actor_id: "tuan", p_item_id: itemId,
    p_variant_id: variantId, p_expected_hash: hash, p_body: body,
  });
});

it("từ chối nội dung Instagram vượt quá giới hạn ký tự của kênh", async () => {
  maybeSingle.mockResolvedValue({ data: { channel: "instagram" }, error: null });
  const body = "a".repeat(IG_LIMITS.captionChars + 1);
  const res = await PATCH(request({ variantId, expectedHash: hash, body }, "PATCH"), context);
  expect(res.status).toBe(400);
  expect(rpc).not.toHaveBeenCalled();
});

it("cho phép nội dung Instagram đúng ngưỡng 2200 ký tự không có dòng demo", async () => {
  maybeSingle.mockResolvedValue({ data: { channel: "instagram" }, error: null });
  const body = "a".repeat(IG_LIMITS.captionChars);
  const res = await PATCH(request({ variantId, expectedHash: hash, body }, "PATCH"), context);
  expect(res.status).toBe(200);
  expect(rpc).toHaveBeenCalledWith("edit_variant_caption", {
    p_workspace_id: "brand", p_actor_id: "tuan", p_item_id: itemId,
    p_variant_id: variantId, p_expected_hash: hash, p_body: body,
  });
});

it("từ chối nội dung quá dài trên kênh khác", async () => {
  maybeSingle.mockResolvedValue({ data: { channel: "facebook" }, error: null });
  const body = "a".repeat(63_207);
  const res = await PATCH(request({ variantId, expectedHash: hash, body }, "PATCH"), context);
  expect(res.status).toBe(400);
  expect(rpc).not.toHaveBeenCalled();
});

it("từ chối nội dung trống khi sửa chú thích", async () => {
  const res = await PATCH(request({ variantId, expectedHash: hash, body: "   " }, "PATCH"), context);
  expect(res.status).toBe(400);
  expect(rpc).not.toHaveBeenCalled();
});

