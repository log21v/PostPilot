import { beforeEach, expect, it, vi } from "vitest";
const { requireWorkspace, rpc } = vi.hoisted(() => ({ requireWorkspace: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ rpc }) }));
import { ForbiddenError } from "@/lib/auth/membership";
import { POST, PATCH } from "./route";

const itemId = "05988da8-b6a5-4680-b937-a4fb00d932fa";
const variantId = "7bda2666-bc99-49b8-af45-45ef63df0d8f";
const hash = "a".repeat(64);
const footer = "Bài demo của đội Busi Buggers – GIC 2026, không phải kênh chính thức của Ecomdy.";
const expectedHashes = { [variantId]: hash };
const context = { params: Promise.resolve({ workspace: "ecomdy-demo", itemId }) };
function request(payload: object, method = "POST") {
  return new Request("http://localhost/ecomdy-demo/duyet/" + itemId + "/decision", {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  requireWorkspace.mockResolvedValue({ workspace_id: "brand", user_id: "tuan" });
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

it("lưu chỉnh sửa hợp lệ và gửi đúng hash cũ lên RPC", async () => {
  const body = `Caption mới\n\n${footer}`;
  const res = await PATCH(request({ variantId, expectedHash: hash, body }, "PATCH"), context);
  expect(res.status).toBe(200);
  expect(rpc).toHaveBeenCalledWith("edit_variant_caption", {
    p_workspace_id: "brand", p_actor_id: "tuan", p_item_id: itemId,
    p_variant_id: variantId, p_expected_hash: hash, p_body: body,
  });
});

it("chặn sửa làm mất dòng chân của bài demo", async () => {
  const res = await PATCH(request({ variantId, expectedHash: hash, body: "Caption thiếu dòng chân" }, "PATCH"), context);
  expect(res.status).toBe(400);
  expect(rpc).not.toHaveBeenCalled();
});

