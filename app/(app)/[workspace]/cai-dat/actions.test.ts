import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const { requireWorkspace, createAdminClient } = vi.hoisted(() => ({
  requireWorkspace: vi.fn(), createAdminClient: vi.fn(),
}));
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient }));

import { addKnowledge, saveProfile } from "./actions";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("C06 server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireWorkspace.mockResolvedValue({ workspace_id: "workspace-A" });
  });

  it("chặn trước khi dùng service role nếu người dùng không đủ quyền", async () => {
    requireWorkspace.mockRejectedValue(new Error("Forbidden"));
    await expect(saveProfile("workspace-A", form({
      tone: "Giọng mẫu", forbidden: "", times: "09:00",
    }))).rejects.toThrow("Forbidden");
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it("không cho nhập khung giờ sai và không ghi DB", async () => {
    await expect(saveProfile("workspace-A", form({
      tone: "Giọng mẫu", forbidden: "", times: "25:99",
    }))).rejects.toThrow("HH:mm");
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it("không tạo tài liệu khi chưa xác nhận quyền sử dụng", async () => {
    await expect(addKnowledge("workspace-A", form({
      type: "sample_post", title: "Bài mẫu", text: "Nội dung bài mẫu",
      effectiveUntil: "", rightsConfirmed: "", reach: "", likes: "5",
      comments: "0", shares: "1", saves: "", sentiment: "",
    }))).rejects.toThrow();
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it("lưu nguyên chỉ số chưa biết và điểm tổng để xếp bài mẫu", async () => {
    let saved: Record<string, unknown> = {};
    const db = {
      from: vi.fn((table: string) => ({
        insert: vi.fn((value: Record<string, unknown>) => {
          if (table === "knowledge_documents") saved = value;
          return table === "knowledge_documents"
            ? { select: () => ({ single: async () => ({ data: { id: "doc-A" }, error: null }) }) }
            : Promise.resolve({ error: null });
        }),
      })),
    };
    createAdminClient.mockReturnValue(db);
    await addKnowledge("brand-A", form({
      type: "sample_post", title: "Bài mẫu", text: "Nội dung bài mẫu",
      effectiveUntil: "", rightsConfirmed: "yes", reach: "", likes: "5",
      comments: "0", shares: "1", saves: "", sentiment: "Tích cực (do người dùng nhập)",
    }));
    expect(saved).toMatchObject({
      workspace_id: "workspace-A", reach: null, saves: null,
      likes: 5, comments: 0, shares: 1, engagement_score: 6,
      sentiment: "Tích cực (do người dùng nhập)",
    });
    expect(requireWorkspace).toHaveBeenCalledWith("brand-A", ["admin", "reviewer"]);
  });
});
