import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireWorkspace, scheduleItem, cancelItemSchedule, ScheduleError } = vi.hoisted(() => {
  class ScheduleError extends Error {
    constructor(
      readonly status: number,
      message: string,
    ) {
      super(message);
      this.name = "ScheduleError";
    }
  }
  return {
    requireWorkspace: vi.fn(),
    scheduleItem: vi.fn(),
    cancelItemSchedule: vi.fn(),
    ScheduleError,
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace }));
vi.mock("@/lib/scheduler/schedule", () => ({
  scheduleItem,
  cancelItemSchedule,
  ScheduleError,
}));

import { ForbiddenError } from "@/lib/auth/membership";
import { DELETE, POST } from "./route";

const workspace = "nang-san-truong-studio";
const itemId = "05988da8-b6a5-4680-b937-a4fb00d932fa";
const context = { params: Promise.resolve({ workspace, itemId }) };

function makeRequest(
  method: "POST" | "DELETE",
  options: { origin?: string | null; contentType?: string | null; body?: object } = {},
) {
  const headers = new Headers();
  const origin = options.origin === undefined ? "http://localhost" : options.origin;
  if (origin !== null) headers.set("Origin", origin);
  if (method === "POST") {
    const contentType = options.contentType === undefined ? "application/json" : options.contentType;
    if (contentType !== null) headers.set("Content-Type", contentType);
  }
  return new Request(`http://localhost/${workspace}/duyet/${itemId}/schedule`, {
    method,
    headers,
    ...(method === "POST" ? { body: JSON.stringify(options.body ?? {}) } : {}),
  });
}

describe("API hẹn/hủy giờ đăng /[workspace]/duyet/[itemId]/schedule", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    requireWorkspace.mockResolvedValue({ workspace_id: "ws-nst", user_id: "hanh" });
    scheduleItem.mockResolvedValue({
      scheduledAt: "2026-12-07T02:00:00.000Z",
      scheduledAtLabel: "09:00, 07/12/2026",
      vnInputValue: "2026-12-07T09:00",
      count: 2,
      jobs: [],
    });
    cancelItemSchedule.mockResolvedValue({ cancelledCount: 2 });
  });

  it("POST trả 403 nếu không có quyền reviewer/admin", async () => {
    requireWorkspace.mockRejectedValue(new ForbiddenError());
    const res = await POST(makeRequest("POST", { body: { scheduledAt: "2026-12-07T09:00" } }), context);
    expect(res.status).toBe(403);
    expect(requireWorkspace).toHaveBeenCalledWith(workspace, ["reviewer", "admin"]);
    expect(scheduleItem).not.toHaveBeenCalled();
  });

  it("POST trả 400 nếu sai origin hoặc sai UUID hoặc thiếu scheduledAt", async () => {
    const badOrigin = await POST(
      makeRequest("POST", { origin: "https://evil.example", body: { scheduledAt: "2026-12-07T09:00" } }),
      context,
    );
    expect(badOrigin.status).toBe(400);

    const badId = await POST(
      makeRequest("POST", { body: { scheduledAt: "2026-12-07T09:00" } }),
      { params: Promise.resolve({ workspace, itemId: "khong-hop-le" }) },
    );
    expect(badId.status).toBe(400);

    const emptyBody = await POST(makeRequest("POST", { body: {} }), context);
    expect(emptyBody.status).toBe(400);
    expect(scheduleItem).not.toHaveBeenCalled();
  });

  it("POST lưu lịch thành công và truyền tiktokPrivacyLevel", async () => {
    const res = await POST(
      makeRequest("POST", {
        body: { scheduledAt: "2026-12-07T09:00", tiktokPrivacyLevel: "SELF_ONLY" },
      }),
      context,
    );
    expect(res.status).toBe(200);
    expect(scheduleItem).toHaveBeenCalledWith("ws-nst", itemId, "hanh", {
      scheduledAt: "2026-12-07T09:00",
      tiktokPrivacyLevel: "SELF_ONLY",
    });
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.scheduledAtLabel).toBe("09:00, 07/12/2026");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("POST trả 400 tiếng Việt rõ khi scheduleItem từ chối giờ quá khứ", async () => {
    scheduleItem.mockRejectedValue(new ScheduleError(400, "Không thể hẹn giờ đăng trong quá khứ."));
    const res = await POST(makeRequest("POST", { body: { scheduledAt: "2020-01-01T09:00" } }), context);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "Không thể hẹn giờ đăng trong quá khứ." });
  });

  it("DELETE trả 403 nếu không có quyền và 200 khi hủy thành công", async () => {
    requireWorkspace.mockRejectedValueOnce(new ForbiddenError());
    const forbidden = await DELETE(makeRequest("DELETE"), context);
    expect(forbidden.status).toBe(403);
    expect(cancelItemSchedule).not.toHaveBeenCalled();

    const ok = await DELETE(makeRequest("DELETE"), context);
    expect(ok.status).toBe(200);
    expect(cancelItemSchedule).toHaveBeenCalledWith("ws-nst", itemId, "hanh");
    expect(await ok.json()).toEqual({ ok: true, cancelledCount: 2 });
  });
});
