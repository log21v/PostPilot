// D31, D33: hai action truyền mức LOW và không còn chặn khi NODE_ENV=production. Không gọi Gemini thật.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThinkingLevel } from "@google/genai";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({}), requireGeminiKey: () => "" }));
// D33: giả lập người dùng đã đăng nhập và là thành viên workspace (kiểm quyền thật có test riêng).
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace: vi.fn(async () => ({ role: "editor" })) }));

const { extractFacts, assessSegments } = vi.hoisted(() => ({
  extractFacts: vi.fn(async () => ({
    source: { title: "", publisher: "", published_date: "", url: "" },
    facts: [],
    flags: [],
  })),
  assessSegments: vi.fn(async () => ({ segments: [], flags: [] })),
}));

vi.mock("@/lib/pipeline/extractFacts", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/extractFacts")>()),
  extractFacts,
}));
vi.mock("@/lib/pipeline/assessSegments", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/assessSegments")>()),
  assessSegments,
}));

import { assessSegmentsAction, extractFactsAction } from "./actions";
import { STEP1_THINKING_LEVEL, STEP2_THINKING_LEVEL } from "@/lib/pipeline/thinking";

const FACT = { id: "F1", statement_vi: "a", quote: "a", type: "other", qualifiers: "" };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("D31: mức suy nghĩ", () => {
  it("hằng số bước 1, bước 2 là LOW", () => {
    expect(STEP1_THINKING_LEVEL).toBe(ThinkingLevel.LOW);
    expect(STEP2_THINKING_LEVEL).toBe(ThinkingLevel.LOW);
  });
});

describe("D33: chạy được trên bản deploy (NODE_ENV=production)", () => {
  it("extractFactsAction gọi bước 1 với LOW và chuyển tiếp suggestedMode/modeReason/topicOptions của AI", async () => {
    vi.stubEnv("NODE_ENV", "production");
    extractFacts.mockResolvedValueOnce({
      source: { title: "", publisher: "", published_date: "", url: "" },
      facts: [],
      flags: [],
      suggestedMode: "campaign",
      modeReason: "Bài có ưu đãi giảm giá rõ ràng.",
      topicOptions: [
        { title: "Nhấn ưu đãi giảm giá", hint: "Tập trung vào mức ưu đãi trong nguồn.", mode: "campaign" },
        { title: "Hướng dẫn đăng ký", hint: "Nêu rõ cách đăng ký từ bài gốc." },
      ],
    } as never);
    const r = await extractFactsAction({ workspace: "ecomdy-demo", text: "Nội dung nguồn." });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.suggestedMode).toBe("campaign");
      expect(r.modeReason).toBe("Bài có ưu đãi giảm giá rõ ràng.");
      expect(r.topicOptions).toEqual([
        { title: "Nhấn ưu đãi giảm giá", hint: "Tập trung vào mức ưu đãi trong nguồn.", mode: "campaign" },
        { title: "Hướng dẫn đăng ký", hint: "Nêu rõ cách đăng ký từ bài gốc.", mode: "update" },
      ]);
    }
    expect(extractFacts).toHaveBeenCalledWith(
      "Nội dung nguồn.",
      expect.objectContaining({ thinkingLevel: ThinkingLevel.LOW }),
      expect.anything(),
    );
  });

  it("extractFactsAction thiếu topicOptions ở kết quả mock → trả mảng rỗng", async () => {
    const r = await extractFactsAction({ workspace: "ecomdy-demo", text: "Nội dung nguồn." });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.topicOptions).toEqual([]);
  });

  it("assessSegmentsAction gọi bước 2 với LOW", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const r = await assessSegmentsAction({ workspace: "ecomdy-demo", facts: [FACT] });
    expect(r.ok).toBe(true);
    expect(assessSegments).toHaveBeenCalledWith(
      [FACT],
      expect.any(Array),
      expect.objectContaining({ thinkingLevel: ThinkingLevel.LOW }),
      expect.anything(),
    );
  });

  it("vẫn giữ giới hạn độ dài nguồn", async () => {
    const r = await extractFactsAction({ workspace: "ecomdy-demo", text: "a".repeat(30_001) });
    expect(r.ok).toBe(false);
    expect(extractFacts).not.toHaveBeenCalled();
  });

  it("extractFactsAction cắt imageDescription quá dài xuống 600 ký tự và trả imageRelevance/imageRelevanceReason/imageContext", async () => {
    extractFacts.mockResolvedValueOnce({
      source: { title: "", publisher: "", published_date: "", url: "" },
      facts: [],
      flags: [],
      inputMode: "idea",
      imageRelevance: "unrelated",
      imageRelevanceReason: "Ảnh phòng khách không liên quan tới quảng cáo TikTok.",
      imageContext: [],
    } as never);
    const longDesc = `  ${"x".repeat(800)}  `;
    const r = await extractFactsAction({
      workspace: "ecomdy-demo",
      text: "Viết bài về quảng cáo TikTok.",
      imageDescription: longDesc,
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.imageRelevance).toBe("unrelated");
      expect(r.imageRelevanceReason).toBe("Ảnh phòng khách không liên quan tới quảng cáo TikTok.");
      expect(r.imageContext).toEqual([]);
    }
    expect(extractFacts).toHaveBeenCalledWith(
      "Viết bài về quảng cáo TikTok.",
      expect.objectContaining({ imageDescription: "x".repeat(600) }),
      expect.anything(),
    );
  });
});
