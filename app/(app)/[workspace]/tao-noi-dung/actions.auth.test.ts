// D33: cả 5 Server Function của màn Tạo nội dung kiểm đăng nhập + Membership TRƯỚC khi tải link hay gọi Gemini.
// Mock requireWorkspace (C05 của Ngân) và các bước pipeline — không gọi DB, không gọi Gemini thật.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({}), requireGeminiKey: () => "" }));

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  fetchSource: vi.fn(async () => ({ ok: true })),
  extractFacts: vi.fn(async () => ({ source: {}, facts: [], flags: [] })),
  assessSegments: vi.fn(async () => ({ segments: [], flags: [] })),
  generateVariants: vi.fn(async () => ({ variants: [], flags: [] })),
  reviewDraftsDetailed: vi.fn(async () => ({
    reviews: [],
    model: "gemini-4-hydrogen",
    usedFallback: false,
  })),
  aiEditDraft: vi.fn(async () => ({ mode: "full" as const, text: "x", hashtags: [] })),
}));

vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace: mocks.requireWorkspace }));
vi.mock("@/lib/sources/fetchSource", () => ({ fetchSource: mocks.fetchSource }));
vi.mock("@/lib/pipeline/extractFacts", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/extractFacts")>()),
  extractFacts: mocks.extractFacts,
}));
vi.mock("@/lib/pipeline/assessSegments", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/assessSegments")>()),
  assessSegments: mocks.assessSegments,
}));
vi.mock("@/lib/pipeline/generateVariants", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/generateVariants")>()),
  generateVariants: mocks.generateVariants,
}));
vi.mock("@/lib/checks/reviewDrafts", async (orig) => ({
  ...(await orig<typeof import("@/lib/checks/reviewDrafts")>()),
  reviewDraftsDetailed: mocks.reviewDraftsDetailed,
}));
vi.mock("@/lib/pipeline/aiEditDraft", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/aiEditDraft")>()),
  aiEditDraft: mocks.aiEditDraft,
}));

import { ForbiddenError } from "@/lib/auth/membership";
import {
  aiEditDraftAction,
  assessSegmentsAction,
  extractFactsAction,
  fetchSourceAction,
  generateVariantsAction,
  reviewDraftsAction,
} from "./actions";

const FACT = { id: "F1", statement_vi: "a", quote: "a", type: "other", qualifiers: "" };
const SOURCE = { title: "t", publisher: "p", published_date: "2024-10-07", url: "https://a.vn" };
const DRAFT = {
  channel: "facebook",
  segment_id: null,
  subject: "",
  text: "x",
  hashtags: [],
  cta: "",
  fact_ids_used: ["F1"],
  evidence: [],
};

/** Gọi cả 5 hàm với cùng workspace. */
async function callAll(workspace: string) {
  return Promise.all([
    fetchSourceAction(workspace, "https://a.vn/bai"),
    extractFactsAction({ workspace, text: "Nội dung." }),
    assessSegmentsAction({ workspace, facts: [FACT] }),
    generateVariantsAction({
      workspace,
      facts: [FACT],
      segments: [],
      channels: ["facebook"],
      source: SOURCE,
      sourceText: "x",
    }),
    reviewDraftsAction({ workspace, facts: [FACT], source: SOURCE, sourceText: "x", variants: [DRAFT], variantFlags: [] }),
    aiEditDraftAction({
      workspace,
      mode: "full",
      channel: "facebook",
      currentText: "x",
      facts: [FACT],
      source: SOURCE,
    }),
  ]);
}

function expectNothingCalled() {
  for (const fn of [
    mocks.fetchSource,
    mocks.extractFacts,
    mocks.assessSegments,
    mocks.generateVariants,
    mocks.reviewDraftsDetailed,
    mocks.aiEditDraft,
  ]) {
    expect(fn).not.toHaveBeenCalled();
  }
}

afterEach(() => vi.clearAllMocks());

describe("D33: khóa Server Function bằng đăng nhập + Membership", () => {
  it("thành viên của workspace → cả 6 hàm chạy, kiểm đúng slug", async () => {
    mocks.requireWorkspace.mockResolvedValue({ role: "editor" });
    const results = await callAll("ecomdy-demo");
    expect(results.every((r) => r.ok)).toBe(true);
    expect(mocks.requireWorkspace).toHaveBeenCalledTimes(6);
    expect(mocks.requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["admin", "editor"]);
  });

  it("không phải thành viên (ForbiddenError) → cả 5 hàm báo lỗi, không tải link, không gọi Gemini", async () => {
    mocks.requireWorkspace.mockRejectedValue(new ForbiddenError());
    const results = await callAll("nang-san-truong-studio");
    for (const r of results) {
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain("không có quyền");
    }
    expectNothingCalled();
  });

  it("chưa đăng nhập → lỗi điều hướng của requireWorkspace được ném tiếp (Next.js chuyển về /dang-nhap)", async () => {
    const redirectErr = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/dang-nhap;307;" });
    mocks.requireWorkspace.mockRejectedValue(redirectErr);
    await expect(extractFactsAction({ workspace: "ecomdy-demo", text: "x" })).rejects.toBe(redirectErr);
    await expect(fetchSourceAction("ecomdy-demo", "https://a.vn")).rejects.toBe(redirectErr);
    expectNothingCalled();
  });

  it("slug lạ hoặc thiếu (gọi POST trực tiếp) → từ chối trước khi hỏi DB", async () => {
    const results = await Promise.all([
      fetchSourceAction("../admin", "https://a.vn"),
      extractFactsAction({ workspace: "", text: "x" }),
      generateVariantsAction({}),
      reviewDraftsAction(null),
    ]);
    for (const r of results) expect(r.ok).toBe(false);
    expect(mocks.requireWorkspace).not.toHaveBeenCalled();
    expectNothingCalled();
  });
});
