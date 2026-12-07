// T13: 2 Server Function bước 3, bước 4 (mock bước 3, 4 — không gọi Gemini thật).
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThinkingLevel } from "@google/genai";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({}), requireGeminiKey: () => "" }));
// D33: giả lập người dùng đã đăng nhập và là thành viên workspace (kiểm quyền thật có test riêng).
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace: vi.fn(async () => ({ role: "editor" })) }));

const { generateVariants, reviewDraftsDetailed, aiEditDraft, saveDraftItem, submitDraftForApproval } = vi.hoisted(() => ({
  generateVariants: vi.fn(async () => ({ variants: [], flags: [] })),
  reviewDraftsDetailed: vi.fn(async () => ({
    reviews: [],
    model: "gemini-4-hydrogen",
    usedFallback: false,
  })),
  aiEditDraft: vi.fn(async () => ({
    mode: "selection" as const,
    replacement: "Đoạn mới đã sửa.",
  })),
  saveDraftItem: vi.fn(async () => ({ contentItemId: "item-1", variantIds: [] })),
  submitDraftForApproval: vi.fn(async () => ({
    contentItemId: "11111111-1111-4111-8111-111111111111",
    status: "pending_review" as const,
    alreadySubmitted: false,
    updatedVariants: 1,
    dismissedCount: 0,
  })),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock("@/lib/pipeline/persist", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/persist")>()),
  saveDraftItem,
  submitDraftForApproval,
}));

vi.mock("@/lib/pipeline/generateVariants", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/generateVariants")>()),
  generateVariants,
}));
vi.mock("@/lib/checks/reviewDrafts", async (orig) => ({
  ...(await orig<typeof import("@/lib/checks/reviewDrafts")>()),
  reviewDraftsDetailed,
}));
vi.mock("@/lib/pipeline/aiEditDraft", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/aiEditDraft")>()),
  aiEditDraft,
}));

import { aiEditDraftAction, generateVariantsAction, reviewDraftsAction, submitForApprovalAction } from "./actions";
import { GeminiError } from "@/lib/pipeline/gemini";

const FACT = { id: "F1", statement_vi: "Smart+ ra mắt.", quote: "Smart+", type: "product", qualifiers: "" };
const SOURCE = { title: "Smart+", publisher: "TikTok Newsroom", published_date: "2024-10-07", url: "https://a.vn" };
const seg = (segment_id: string, status: string) => ({ segment_id, status, reason: "r", fact_ids: ["F1"], conditions: [], open_questions: [] });
const WRITE = {
  workspace: "ecomdy-demo",
  facts: [FACT],
  segments: [seg("S1", "applies"), seg("S5", "unclear")],
  channels: ["facebook", "instagram"],
  source: SOURCE,
  sourceText: "Smart+",
};
const DRAFT = {
  channel: "facebook",
  segment_id: null,
  subject: "",
  text: "Smart+ ra mắt. Nguồn: TikTok Newsroom, 07/10/2024.",
  hashtags: [],
  cta: "",
  fact_ids_used: ["F1"],
  evidence: [{ claim: "c", fact_id: "F1", chunk_id: null }],
};

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("generateVariantsAction (bước 3)", () => {
  it("D25: dựng ma trận ở server từ bảng tệp đã xác nhận; S5 Chưa rõ không có bản; không chọn Email thì bỏ slot email", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const r = await generateVariantsAction(WRITE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.matrix.slots.map((s) => `${s.channel}:${s.segment_id ?? "public"}`)).toEqual([
      "facebook:public",
      "instagram:public",
      "message:S1",
    ]);
    expect(r.model).toBe("gemini-3.8-flash");
    expect(r.knowledgeSource).toBe("demo");
    expect(Array.isArray(r.knowledgeUsed)).toBe(true);
    expect(r.knowledgeUsed.length).toBeGreaterThan(0);
    expect(generateVariants).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "update",
        brand: expect.objectContaining({ name: "Ecomdy" }),
        matrix: expect.objectContaining({
          slots: expect.not.arrayContaining([expect.objectContaining({ channel: "email" })]),
        }),
      }),
      { thinkingLevel: ThinkingLevel.LOW },
      expect.anything(),
    );
  });

  it("chỉ sinh nháp email khi người dùng chọn kênh Email", async () => {
    const r = await generateVariantsAction({ ...WRITE, channels: ["facebook", "instagram", "email"] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.matrix.slots.map((s) => `${s.channel}:${s.segment_id ?? "public"}`)).toEqual([
      "facebook:public",
      "instagram:public",
      "email:S1",
      "message:S1",
    ]);
  });

  it("hồ sơ thương hiệu và kho tri thức lấy ở server theo workspace", async () => {
    await generateVariantsAction({ ...WRITE, workspace: "nang-san-truong-studio" });
    const call = (generateVariants.mock.calls as unknown as [{ brand: { name: string }; knowledge: { chunks: { chunk_id: string }[] } }][])[0][0];
    expect(call.brand.name).toBe("Nắng Sân Trường Studio");
    expect(call.knowledge.chunks.every((c) => c.chunk_id.startsWith("nst-"))).toBe(true);
  });

  it("workspace lạ, dữ liệu sai, không chọn kênh nào → báo lỗi, không gọi Gemini", async () => {
    expect((await generateVariantsAction({ ...WRITE, workspace: "khong-co" })).ok).toBe(false);
    expect((await generateVariantsAction({ ...WRITE, facts: "x" })).ok).toBe(false);
    expect((await generateVariantsAction({ ...WRITE, channels: [], segments: [] })).ok).toBe(false);
    expect(generateVariants).not.toHaveBeenCalled();
  });

  it("E10: Gemini quá tải → thông báo + cho soạn tay", async () => {
    generateVariants.mockRejectedValueOnce(new GeminiError("x", "rate_limited", 503));
    const r = await generateVariantsAction(WRITE);
    expect(r).toMatchObject({ ok: false, retryable: true });
    if (!r.ok) expect(r.error).toContain("tự soạn tay");
  });

  it("MT-P1: làm sạch và truyền topic xuống generateVariants; topic rỗng thì undefined", async () => {
    await generateVariantsAction({ ...WRITE, topic: "  Nhấn mạnh\n\u0007điều kiện phát LIVE  " });
    expect(generateVariants).toHaveBeenLastCalledWith(
      expect.objectContaining({ topic: "Nhấn mạnh điều kiện phát LIVE" }),
      expect.anything(),
      expect.anything(),
    );

    await generateVariantsAction({ ...WRITE, topic: "   \n  " });
    expect(generateVariants).toHaveBeenLastCalledWith(
      expect.objectContaining({ topic: undefined }),
      expect.anything(),
      expect.anything(),
    );
  });

  it("cắt imageDescription quá dài xuống 600 ký tự và truyền imageContext/imageUnrelated xuống generateVariants", async () => {
    const r = await generateVariantsAction({
      ...WRITE,
      imageDescription: `  ${"m".repeat(750)}  `,
      imageContext: ["Ánh nắng sân trường"],
    });
    expect(r.ok).toBe(true);
    expect(generateVariants).toHaveBeenLastCalledWith(
      expect.objectContaining({
        imageDescription: "m".repeat(600),
        imageContext: ["Ánh nắng sân trường"],
      }),
      expect.anything(),
      expect.anything(),
    );

    const rUnrelated = await generateVariantsAction({
      ...WRITE,
      imageDescription: "Ảnh phòng khách trống.",
      imageContext: ["Ghế sofa"],
      imageUnrelated: true,
    });
    expect(rUnrelated.ok).toBe(true);
    expect(generateVariants).toHaveBeenLastCalledWith(
      expect.objectContaining({
        imageDescription: "Ảnh phòng khách trống.",
        imageUnrelated: true,
      }),
      expect.anything(),
      expect.anything(),
    );
  });
});

describe("reviewDraftsAction (bước 4)", () => {
  it("chuyển bản nháp thành bản cần kiểm (ref theo kênh:tệp), gọi reviewDraftsDetailed và trả model + usedFallback", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const r = await reviewDraftsAction({ ...WRITE, variants: [DRAFT], variantFlags: [] });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.model).toBe("gemini-4-hydrogen");
      expect(r.usedFallback).toBe(false);
    }
    expect(reviewDraftsDetailed).toHaveBeenCalledWith(
      expect.objectContaining({ drafts: [expect.objectContaining({ ref: "facebook:public" })], mode: "update" }),
      expect.anything(),
      expect.anything(),
    );
  });

  it("MT-P2: khi bước 4 dùng model dự phòng → trả model dự phòng và usedFallback = true", async () => {
    reviewDraftsDetailed.mockResolvedValueOnce({
      reviews: [],
      model: "gemini-3.8-flash",
      usedFallback: true,
    });
    const r = await reviewDraftsAction({ ...WRITE, variants: [DRAFT], variantFlags: [] });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.model).toBe("gemini-3.8-flash");
      expect(r.usedFallback).toBe(true);
    }
  });

  it("không có bản nào hoặc dữ liệu sai → báo lỗi, không gọi Gemini", async () => {
    expect((await reviewDraftsAction({ ...WRITE, variants: [], variantFlags: [] })).ok).toBe(false);
    expect((await reviewDraftsAction({ ...WRITE, variants: [{ ...DRAFT, channel: "youtube" }], variantFlags: [] })).ok).toBe(false);
    expect(reviewDraftsDetailed).not.toHaveBeenCalled();
  });

  it("Đợt B1: truyền userEdited=true xuống reviewDraftsDetailed khi kiểm lại bản đã sửa", async () => {
    const r = await reviewDraftsAction({ ...WRITE, variants: [DRAFT], variantFlags: [], userEdited: true });
    expect(r.ok).toBe(true);
    expect(reviewDraftsDetailed).toHaveBeenCalledWith(
      expect.objectContaining({ userEdited: true }),
      expect.anything(),
      expect.anything(),
    );
  });

  it("cắt imageDescription quá dài xuống 600 ký tự trước khi truyền xuống reviewDraftsDetailed", async () => {
    const r = await reviewDraftsAction({
      ...WRITE,
      variants: [DRAFT],
      variantFlags: [],
      imageDescription: `  ${"r".repeat(720)}  `,
    });
    expect(r.ok).toBe(true);
    expect(reviewDraftsDetailed).toHaveBeenCalledWith(
      expect.objectContaining({ imageDescription: "r".repeat(600) }),
      expect.anything(),
      expect.anything(),
    );
  });

  it("truyền publishText đầy đủ (gồm chân bài) xuống reviewDraftsDetailed cho luật quy cách nền tảng", async () => {
    const igDraft = { ...DRAFT, channel: "instagram", text: "Bài IG có chân bài.\n\nHotline 0905123456" };
    const r = await reviewDraftsAction({
      ...WRITE,
      variants: [igDraft],
      variantFlags: [],
    });
    expect(r.ok).toBe(true);
    expect(reviewDraftsDetailed).toHaveBeenCalledWith(
      expect.objectContaining({
        drafts: [
          expect.objectContaining({
            channel: "instagram",
            publishText: igDraft.text,
          }),
        ],
      }),
      expect.anything(),
      expect.anything(),
    );
  });
});

describe("aiEditDraftAction (Đợt B1)", () => {
  const EDIT_BASE = {
    workspace: "ecomdy-demo",
    mode: "selection" as const,
    channel: "facebook" as const,
    currentText: DRAFT.text,
    currentHashtags: ["#Ecomdy"],
    selection: "Smart+ ra mắt.",
    instruction: "ngắn hơn",
    facts: [FACT],
    source: SOURCE,
  };

  it("chế độ selection gọi aiEditDraft 1 lần và trả replacement + timings", async () => {
    const r = await aiEditDraftAction(EDIT_BASE);
    expect(r.ok).toBe(true);
    if (r.ok && r.mode === "selection") {
      expect(r.replacement).toBe("Đoạn mới đã sửa.");
      expect(r.model).toBe("gemini-3.8-flash");
      expect(Array.isArray(r.timings)).toBe(true);
    }
    expect(aiEditDraft).toHaveBeenCalledTimes(1);
    expect(aiEditDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "selection",
        channel: "facebook",
        selection: "Smart+ ra mắt.",
        instruction: "ngắn hơn",
      }),
      { thinkingLevel: ThinkingLevel.LOW },
      expect.anything(),
    );
  });

  it("chế độ selection thiếu đoạn chọn hoặc instruction quá 300 ký tự → từ chối không gọi Gemini", async () => {
    expect((await aiEditDraftAction({ ...EDIT_BASE, selection: "   " })).ok).toBe(false);
    expect((await aiEditDraftAction({ ...EDIT_BASE, instruction: "a".repeat(301) })).ok).toBe(false);
    expect(aiEditDraft).not.toHaveBeenCalled();
  });
});

describe("nhiều ảnh — schema generateVariantsAction và submitForApprovalAction", () => {
  const uuid = (n: number) => `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;

  it("generateVariantsAction nhận socialAssetIds/fbAssetIds, bỏ trùng giữ thứ tự đầu tiên, chặn > 30 ảnh", async () => {
    const u1 = uuid(1);
    const u2 = uuid(2);
    const u3 = uuid(3);
    const r = await generateVariantsAction({
      ...WRITE,
      socialAssetIds: [u2, u1, u2, u3],
      fbAssetIds: [u3, u3, u1],
    });
    expect(r.ok).toBe(true);
    expect(saveDraftItem).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        socialAssetIds: [u2, u1, u3],
        fbAssetIds: [u3, u1],
      }),
      expect.anything(),
    );

    // Tương thích ngược: chỉ truyền socialAssetId đơn
    const rLegacy = await generateVariantsAction({ ...WRITE, socialAssetId: u1, fbAssetId: u2 });
    expect(rLegacy.ok).toBe(true);
    expect(saveDraftItem).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        socialAssetId: u1,
        fbAssetId: u2,
      }),
      expect.anything(),
    );

    // Quá 35 ảnh (MAX_SOCIAL_IMAGES_HARD) → từ chối ở schema, không gọi Gemini
    const tooMany = Array.from({ length: 36 }, (_, i) => uuid(i + 1));
    const rTooMany = await generateVariantsAction({ ...WRITE, socialAssetIds: tooMany });
    expect(rTooMany.ok).toBe(false);
  });

  it("submitForApprovalAction nhận assetIds nhiều ảnh (<= 35), bỏ trùng giữ thứ tự đầu tiên, chặn > 35", async () => {
    const u1 = uuid(1);
    const u2 = uuid(2);
    const u3 = uuid(3);
    const baseSubmit = {
      workspace: "ecomdy-demo",
      contentItemId: uuid(100),
      dismissedFlags: [],
      variants: [
        {
          variantId: uuid(200),
          body: "Nội dung bài nhiều ảnh",
          hashtags: ["#Ecomdy"],
          assetIds: [u3, u1, u3, u2],
        },
      ],
    };

    const ok = await submitForApprovalAction(baseSubmit);
    expect(ok.ok).toBe(true);
    expect(submitDraftForApproval).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        variants: [expect.objectContaining({ assetIds: [u3, u1, u2] })],
      }),
    );

    const tooMany = Array.from({ length: 36 }, (_, i) => uuid(i + 1));
    const bad = await submitForApprovalAction({
      ...baseSubmit,
      variants: [{ ...baseSubmit.variants[0], assetIds: tooMany }],
    });
    expect(bad.ok).toBe(false);

    // Gửi đồng thời Facebook (bản gốc) và Instagram (bản cắt) với mảng 3 ảnh theo đúng thứ tự
    const fb1 = uuid(11);
    const fb2 = uuid(12);
    const fb3 = uuid(13);
    const ig1 = uuid(21);
    const ig2 = uuid(22);
    const ig3 = uuid(23);
    const multiChannel = await submitForApprovalAction({
      workspace: "ecomdy-demo",
      contentItemId: uuid(101),
      dismissedFlags: [],
      variants: [
        {
          variantId: uuid(201),
          body: "Bài Facebook nhiều ảnh",
          hashtags: ["#FB"],
          assetIds: [fb1, fb2, fb3],
        },
        {
          variantId: uuid(202),
          body: "Bài Instagram carousel",
          hashtags: ["#IG"],
          assetIds: [ig1, ig2, ig3],
        },
      ],
    });
    expect(multiChannel.ok).toBe(true);
    expect(submitDraftForApproval).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        variants: [
          expect.objectContaining({ variantId: uuid(201), assetIds: [fb1, fb2, fb3] }),
          expect.objectContaining({ variantId: uuid(202), assetIds: [ig1, ig2, ig3] }),
        ],
      }),
    );
  });
});
