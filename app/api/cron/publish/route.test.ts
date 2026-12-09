import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRunDueScheduleJobs, mockRunCleanup, mockRunMetricsSync } = vi.hoisted(() => ({
  mockRunDueScheduleJobs: vi.fn(),
  mockRunCleanup: vi.fn(),
  mockRunMetricsSync: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({ CRON_SECRET: "test-cron-secret-value-123456" }),
}));
vi.mock("@/lib/scheduler/runner", () => ({
  MAX_JOBS_PER_RUN: 3,
  runDueScheduleJobs: (...args: unknown[]) => mockRunDueScheduleJobs(...args),
}));
vi.mock("@/lib/approval/cleanup", () => ({
  runExpiredCancelledCleanup: (...args: unknown[]) => mockRunCleanup(...args),
}));
vi.mock("@/lib/metrics/refreshMetrics", () => ({
  runScheduledMetricsSync: (...args: unknown[]) => mockRunMetricsSync(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({}),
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
    mockRunCleanup.mockResolvedValue({ skipped: true, deletedItems: 0, deletedFiles: 0 });
    mockRunMetricsSync.mockResolvedValue({ claimed: 0, synced: 0, failed: 0 });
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
    expect(mockRunMetricsSync).toHaveBeenCalledTimes(1);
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

  it("vẫn trả 200 và kết quả đăng bài bình thường khi đồng bộ số liệu ném lỗi", async () => {
    mockRunMetricsSync.mockRejectedValueOnce(new Error("Meta API down"));
    const res = await POST(
      new Request("http://localhost/api/cron/publish", {
        method: "POST",
        headers: { Authorization: "Bearer test-cron-secret-value-123456" },
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      processed: 2,
      published: 1,
      retrying: 1,
      failed: 0,
      needsReview: 0,
    });
  });

  it("trả thêm thông tin metricsSync khi có workspace được claim", async () => {
    mockRunMetricsSync.mockResolvedValueOnce({ claimed: 2, synced: 2, failed: 0 });
    const res = await POST(
      new Request("http://localhost/api/cron/publish", {
        method: "POST",
        headers: { Authorization: "Bearer test-cron-secret-value-123456" },
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      processed: 2,
      published: 1,
      retrying: 1,
      failed: 0,
      needsReview: 0,
      metricsSyncClaimed: 2,
      metricsSyncSynced: 2,
      metricsSyncFailed: 0,
    });
  });
});
