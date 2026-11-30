import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockMaybeSingle = vi.fn();
const mockAdminClient = {
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: mockMaybeSingle,
        })),
      })),
    })),
  })),
};

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => mockAdminClient,
}));

import { ForbiddenError, requireMembership } from "./membership";

describe("requireMembership", () => {
  beforeEach(() => {
    mockMaybeSingle.mockReset();
  });

  it("trả về membership khi người dùng thuộc workspace và đủ vai trò", async () => {
    const row = {
      id: "m-1",
      user_id: "u-1",
      workspace_id: "w-1",
      role: "reviewer",
      created_at: "2026-11-30T00:00:00Z",
    };
    mockMaybeSingle.mockResolvedValue({ data: row, error: null });

    await expect(requireMembership("u-1", "w-1", "reviewer")).resolves.toEqual(row);
    await expect(requireMembership("u-1", "w-1", ["editor", "reviewer"])).resolves.toEqual(row);
  });

  it("ném ForbiddenError 403 khi không phải thành viên workspace", async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(requireMembership("u-1", "w-other")).rejects.toMatchObject({
      name: "ForbiddenError",
      status: 403,
    });
  });

  it("ném ForbiddenError 403 khi vai trò không đủ quyền", async () => {
    mockMaybeSingle.mockResolvedValue({
      data: {
        id: "m-2",
        user_id: "u-2",
        workspace_id: "w-1",
        role: "editor",
        created_at: "2026-11-30T00:00:00Z",
      },
      error: null,
    });

    await expect(requireMembership("u-2", "w-1", "reviewer")).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("ném ForbiddenError 403 khi thiếu userId hoặc workspaceId", async () => {
    await expect(requireMembership("", "w-1")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(requireMembership("u-1", "")).rejects.toBeInstanceOf(ForbiddenError);
  });
});
