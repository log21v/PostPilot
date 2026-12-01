// T3/T4: bước 1 lưu Source + Fact theo Membership; lỗi lưu DB không làm hỏng bước 1. Không gọi DB, Gemini thật.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({}), requireGeminiKey: () => "" }));

const MEMBER = { id: "m1", user_id: "u-mai", workspace_id: "ws-ecomdy", role: "editor", created_at: "" };

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  saveSourceAndFacts: vi.fn(),
  extractFacts: vi.fn(async () => ({
    source: { title: "Auto Budget", publisher: "AdNova", published_date: "2026-11-15", url: "https://gemini-doan.vn" },
    facts: [{ id: "F1", statement_vi: "a", quote: "a", type: "product", qualifiers: "" }],
    flags: [],
  })),
}));

vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace: mocks.requireWorkspace }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ fake: "db" }) }));
vi.mock("@/lib/pipeline/persist", () => ({ saveSourceAndFacts: mocks.saveSourceAndFacts }));
vi.mock("@/lib/pipeline/extractFacts", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/extractFacts")>()),
  extractFacts: mocks.extractFacts,
}));

import { ForbiddenError } from "@/lib/auth/membership";
import { extractFactsAction } from "./actions";

afterEach(() => vi.clearAllMocks());

describe("T3/T4: bước 1 lưu Source + Fact", () => {
  it("lưu với Membership của workspace, URL lấy từ người dùng (không lấy URL Gemini trả); trả sourceId", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.saveSourceAndFacts.mockResolvedValue("src-1");
    const r = await extractFactsAction({ workspace: "ecomdy-demo", text: "Nội dung.", url: "https://a.vn/bai" });
    expect(r).toMatchObject({ ok: true, sourceId: "src-1" });
    expect(r.ok && r.saveWarning).toBeFalsy();
    expect(mocks.saveSourceAndFacts).toHaveBeenCalledWith(
      { fake: "db" },
      MEMBER,
      { text: "Nội dung.", url: "https://a.vn/bai", title: "Auto Budget", publisher: "AdNova", published_date: "2026-11-15" },
      expect.arrayContaining([expect.objectContaining({ id: "F1" })]),
      [],
    );
  });

  it("lưu DB lỗi → vẫn trả dữ kiện, sourceId null, kèm cảnh báo không lộ chi tiết kỹ thuật", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.saveSourceAndFacts.mockRejectedValue(new Error("duplicate key value violates…"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await extractFactsAction({ workspace: "ecomdy-demo", text: "Nội dung." });
    spy.mockRestore();
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.facts).toHaveLength(1);
    expect(r.sourceId).toBeNull();
    expect(r.saveWarning).toMatch(/Chưa lưu được/);
    expect(r.saveWarning).not.toMatch(/duplicate/);
  });

  it("không phải thành viên → không gọi Gemini, không lưu", async () => {
    mocks.requireWorkspace.mockRejectedValue(new ForbiddenError());
    const r = await extractFactsAction({ workspace: "nang-san-truong-studio", text: "Nội dung." });
    expect(r.ok).toBe(false);
    expect(mocks.extractFacts).not.toHaveBeenCalled();
    expect(mocks.saveSourceAndFacts).not.toHaveBeenCalled();
  });

  it("Gemini lỗi → không lưu gì", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.extractFacts.mockRejectedValueOnce(new Error("x"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await extractFactsAction({ workspace: "ecomdy-demo", text: "Nội dung." });
    spy.mockRestore();
    expect(r.ok).toBe(false);
    expect(mocks.saveSourceAndFacts).not.toHaveBeenCalled();
  });
});
