import { beforeEach, expect, it, vi } from "vitest";

// Mock toàn bộ phần đăng để test không gọi DB, không gọi HTTP tới Meta.
const { requireWorkspace, publishApprovedItem, PublishGateError } = vi.hoisted(() => {
  class PublishGateError extends Error {
    readonly status = 409;
    readonly overridable = false;
    constructor(message = "Bài chưa được duyệt hoặc đã thay đổi. Vui lòng tải lại trang.") {
      super(message);
      this.name = "PublishGateError";
    }
  }
  return { requireWorkspace: vi.fn(), publishApprovedItem: vi.fn(), PublishGateError };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace }));
vi.mock("@/lib/publish/publish", () => ({ publishApprovedItem, PublishGateError }));

import { ForbiddenError } from "@/lib/auth/membership";
import { POST } from "./route";

// Tên thương hiệu hư cấu (D18): chỉ dùng "Nắng Sân Trường Studio".
const workspace = "nang-san-truong-studio";
const itemId = "05988da8-b6a5-4680-b937-a4fb00d932fa";
const context = { params: Promise.resolve({ workspace, itemId }) };
const fetchSpy = vi.fn();

function request(options: { origin?: string | null; contentType?: string | null; body?: object } = {}) {
  const headers = new Headers();
  const origin = options.origin === undefined ? "http://localhost" : options.origin;
  const contentType = options.contentType === undefined ? "application/json" : options.contentType;
  if (origin !== null) headers.set("Origin", origin);
  if (contentType !== null) headers.set("Content-Type", contentType);
  return new Request(`http://localhost/${workspace}/duyet/${itemId}/publish`, {
    method: "POST", headers, body: JSON.stringify(options.body ?? {}),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", fetchSpy);
  requireWorkspace.mockResolvedValue({ workspace_id: "nst-workspace", user_id: "hanh" });
  publishApprovedItem.mockResolvedValue({
    status: "success",
    channels: [
      { channel: "facebook", status: "success", postId: "123_456" },
      { channel: "instagram", status: "success", postId: "ig_789" },
    ],
  });
});

it("trả 403 trước khi đăng nếu người gọi không phải người duyệt hoặc quản trị", async () => {
  requireWorkspace.mockRejectedValue(new ForbiddenError());
  const res = await POST(request(), context);
  expect(res.status).toBe(403);
  expect(requireWorkspace).toHaveBeenCalledWith(workspace, ["reviewer", "admin"]);
  expect(publishApprovedItem).not.toHaveBeenCalled();
  expect(fetchSpy).not.toHaveBeenCalled();
});

it("trả 400 khi yêu cầu đến từ trang khác (sai origin)", async () => {
  const res = await POST(request({ origin: "https://evil.example" }), context);
  expect(res.status).toBe(400);
  expect(publishApprovedItem).not.toHaveBeenCalled();
});

it("trả 400 khi id bài không hợp lệ", async () => {
  const res = await POST(request(), { params: Promise.resolve({ workspace, itemId: "khong-phai-uuid" }) });
  expect(res.status).toBe(400);
  expect(publishApprovedItem).not.toHaveBeenCalled();
});

it("trả 400 khi thân yêu cầu không phải JSON", async () => {
  const res = await POST(request({ contentType: "text/plain" }), context);
  expect(res.status).toBe(400);
  expect(publishApprovedItem).not.toHaveBeenCalled();
});

it("bài đã duyệt: đăng bằng workspace, người dùng và bài lấy từ phiên server", async () => {
  const res = await POST(request({
    body: { workspace_id: "workspace-khac", itemId: "bai-khac", actor_id: "ai-do" },
  }), context);
  expect(res.status).toBe(200);
  expect(publishApprovedItem).toHaveBeenCalledWith("nst-workspace", itemId, "hanh");
  // Không có lời gọi HTTP thật nào (Meta chỉ được mock ở tầng publish).
  expect(fetchSpy).not.toHaveBeenCalled();
  const body = await res.json();
  expect(body.status).toBe("success");
  expect(body.channels[0]).toEqual({ channel: "facebook", status: "success", postId: "123_456" });
  expect(res.headers.get("Cache-Control")).toBe("no-store");
});

it("trả kết quả từng kênh khi chỉ một kênh đăng được (Đăng một phần)", async () => {
  publishApprovedItem.mockResolvedValue({
    status: "partial",
    channels: [
      { channel: "facebook", status: "success", postId: "123_456" },
      { channel: "instagram", status: "failed", message: "Token đã hết hạn. Cần kết nối lại kênh." },
    ],
  });
  const res = await POST(request(), context);
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.status).toBe("partial");
  expect(body.channels[1].message).toContain("Token");
});

it("báo 409 không bỏ qua được khi cổng duyệt chặn", async () => {
  publishApprovedItem.mockRejectedValue(new PublishGateError("Bài chưa được duyệt hoặc đã thay đổi. Vui lòng tải lại trang."));
  const res = await POST(request(), context);
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({
    message: "Bài chưa được duyệt hoặc đã thay đổi. Vui lòng tải lại trang.",
    overridable: false,
  });
});
