import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRunDueScheduleJobs } = vi.hoisted(() => ({
  mockRunDueScheduleJobs: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({ CRON_SECRET: "test-cron-secret-value-123456" }),
}));
vi.mock("@/lib/scheduler/runner", () => ({
  MAX_JOBS_PER_RUN: 3,
  runDueScheduleJobs: (...args: unknown[]) => mockRunDueScheduleJobs(...args),
}));

import { maxDuration, POST } from "./route";

describe("POST /api/cron/publish", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockRunDueScheduleJobs.mockResolvedValue({
      processed: 2,
      published: 1,
      retrying: 1,
      failed: 0,
      needsReview: 0,
    });
  });

  it("đặt maxDuration = 120", () => {
    expect(maxDuration).toBe(120);
  });

  it("trả 401 khi thiếu hoặc sai Authorization Bearer", async () => {
    const noAuth = await POST(new Request("http://localhost/api/cron/publish", { method: "POST" }));
    expect(noAuth.status).toBe(401);

    const wrongAuth = await POST(
      new Request("http://localhost/api/cron/publish", {
        method: "POST",
        headers: { Authorization: "Bearer wrong-secret" },
      }),
    );
    expect(wrongAuth.status).toBe(401);
    expect(mockRunDueScheduleJobs).not.toHaveBeenCalled();
  });

  it("chấp nhận đúng CRON_SECRET, gọi runner với limit=3 và trả số job đã xử lý", async () => {
    const res = await POST(
      new Request("http://localhost/api/cron/publish", {
        method: "POST",
        headers: { Authorization: "Bearer test-cron-secret-value-123456" },
      }),
    );
    expect(res.status).toBe(200);
    expect(mockRunDueScheduleJobs).toHaveBeenCalledWith({ limit: 3 });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      ok: true,
      processed: 2,
      published: 1,
      retrying: 1,
      failed: 0,
      needsReview: 0,
    });
  });
});
