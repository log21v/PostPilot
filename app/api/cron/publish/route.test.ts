// Người giữ: Ngân (từ C04). Thùy tạo trước ở C03: test mẫu cho route cron.
import { describe, expect, it, vi } from "vitest";

const TEST_SECRET = "test-cron-secret";

// Không đọc env thật: chỉ cần CRON_SECRET cho route này.
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({ CRON_SECRET: TEST_SECRET }),
}));

import { POST } from "./route";

function callCron(authorization?: string) {
  const headers = new Headers();
  if (authorization !== undefined) headers.set("authorization", authorization);
  return POST(new Request("http://localhost/api/cron/publish", { method: "POST", headers }));
}

describe("POST /api/cron/publish", () => {
  it("thiếu khóa → 401", async () => {
    const res = await callCron();
    expect(res.status).toBe(401);
  });

  it("sai khóa → 401", async () => {
    const res = await callCron("Bearer sai-khoa");
    expect(res.status).toBe(401);
  });

  it("đúng khóa nhưng không có tiền tố Bearer → 401", async () => {
    const res = await callCron(TEST_SECRET);
    expect(res.status).toBe(401);
  });

  it("đúng khóa → 200", async () => {
    const res = await callCron(`Bearer ${TEST_SECRET}`);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ ok: true });
  });
});
