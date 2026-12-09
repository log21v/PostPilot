// T3/T4, T6, T7: các bước lưu Source + Fact, ContentItem + Variant, Check theo Membership; lỗi lưu DB không làm hỏng bước nào. Không gọi DB, Gemini thật.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({}), requireGeminiKey: () => "" }));

const MEMBER = { id: "m1", user_id: "u-mai", workspace_id: "ws-ecomdy", role: "editor", created_at: "" };

const mocks = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  revalidatePath: vi.fn(),
  saveSourceAndFacts: vi.fn(),
  saveDraftItem: vi.fn(),
  saveChecks: vi.fn(),
  submitDraftForApproval: vi.fn(),
  generateVariants: vi.fn(),
  reviewDraftsDetailed: vi.fn(),
  extractFacts: vi.fn(async () => ({
    source: { title: "Auto Budget", publisher: "AdNova", published_date: "2026-11-15", url: "https://gemini-doan.vn" },
    facts: [{ id: "F1", statement_vi: "a", quote: "a", type: "product", qualifiers: "" }],
    flags: [],
  })),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace: mocks.requireWorkspace }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ fake: "db" }) }));
vi.mock("@/lib/pipeline/persist", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/persist")>()),
  saveSourceAndFacts: mocks.saveSourceAndFacts,
  saveDraftItem: mocks.saveDraftItem,
  saveChecks: mocks.saveChecks,
  submitDraftForApproval: mocks.submitDraftForApproval,
}));
vi.mock("@/lib/pipeline/generateVariants", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/generateVariants")>()),
  generateVariants: mocks.generateVariants,
}));
vi.mock("@/lib/checks/reviewDrafts", async (orig) => ({
  ...(await orig<typeof import("@/lib/checks/reviewDrafts")>()),
  reviewDraftsDetailed: mocks.reviewDraftsDetailed,
}));
vi.mock("@/lib/pipeline/extractFacts", async (orig) => ({
  ...(await orig<typeof import("@/lib/pipeline/extractFacts")>()),
  extractFacts: mocks.extractFacts,
}));

import { ForbiddenError } from "@/lib/auth/membership";
import { SubmitValidationError } from "@/lib/pipeline/persist";
import {
  extractFactsAction,
  generateVariantsAction,
  reviewDraftsAction,
  submitForApprovalAction,
} from "./actions";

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

const FACT = { id: "F1", statement_vi: "a", quote: "a", type: "product", qualifiers: "" };
const SRC = { title: "Auto Budget", publisher: "AdNova", published_date: "2026-11-15", url: "" };
const SRC_ID = "11111111-1111-4111-8111-111111111111";
const V1 = "22222222-2222-4222-8222-222222222222";
const V2 = "33333333-3333-4333-8333-333333333333";
const draft = (channel: string, segment_id: string | null) => ({
  channel,
  segment_id,
  subject: "",
  text: `Bài ${channel}`,
  hashtags: [],
  cta: "",
  fact_ids_used: ["F1"],
  evidence: [],
});
const FB = draft("facebook", null);
const IG = draft("instagram", null);
const WRITE = {
  workspace: "ecomdy-demo",
  facts: [FACT],
  segments: [],
  channels: ["facebook", "instagram"],
  source: SRC,
  sourceText: "x",
  sourceId: SRC_ID,
};
const FLAG = { rule_id: "R", category: "grounding", severity: "block", evidence: "e", explanation: "x", suggestion: "s", overridable: false };

describe("T6: bước 3 lưu ContentItem + Variant", () => {
  it("lưu theo Membership, gắn sourceId; trả variantIds", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.generateVariants.mockResolvedValue({ variants: [FB, IG], flags: [] });
    mocks.saveDraftItem.mockResolvedValue({ contentItemId: "item-1", variantIds: [V1, V2] });
    const r = await generateVariantsAction(WRITE);
    expect(r).toMatchObject({ ok: true, contentItemId: "item-1", variantIds: [V1, V2] });
    expect(mocks.saveDraftItem).toHaveBeenCalledWith({ fake: "db" }, MEMBER, { sourceId: SRC_ID, title: "Auto Budget" }, [FB, IG]);
  });

  it("sourceId không phải uuid → dữ liệu không hợp lệ, không gọi Gemini", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    const r = await generateVariantsAction({ ...WRITE, sourceId: "../x" });
    expect(r.ok).toBe(false);
    expect(mocks.generateVariants).not.toHaveBeenCalled();
  });

  it("lưu lỗi → vẫn trả bản nháp, variantIds null, có cảnh báo", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.generateVariants.mockResolvedValue({ variants: [FB, IG], flags: [] });
    mocks.saveDraftItem.mockRejectedValue(new Error("db"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await generateVariantsAction(WRITE);
    spy.mockRestore();
    expect(r).toMatchObject({ ok: true, variantIds: null, contentItemId: null, saveWarning: expect.stringMatching(/Chưa lưu/) });
    if (r.ok) expect(r.variants).toHaveLength(2);
  });
});

describe("T7: bước 4 lưu Check", () => {
  const REVIEW = { workspace: "ecomdy-demo", facts: [FACT], source: SRC, sourceText: "x", variants: [FB, IG], variantFlags: [] };

  it("có variantIds → lưu cờ đúng bản theo ref", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.reviewDraftsDetailed.mockResolvedValue({
      reviews: [
        { ref: "instagram:public", flags: [FLAG], blocking: true, needs_review: false },
        { ref: "facebook:public", flags: [], blocking: false, needs_review: false },
      ],
      model: "gemini-4-hydrogen",
      usedFallback: false,
    });
    mocks.saveChecks.mockResolvedValue(1);
    const r = await reviewDraftsAction({ ...REVIEW, variantIds: [V1, V2] });
    expect(r.ok && r.saveWarning).toBeFalsy();
    expect(mocks.saveChecks).toHaveBeenCalledWith({ fake: "db" }, MEMBER, [
      { variantId: V1, flags: [] },
      { variantId: V2, flags: [FLAG] },
    ]);
  });

  it("không có variantIds (bước 3 lưu lỗi) hoặc lệch số lượng → chỉ kiểm, không lưu", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.reviewDraftsDetailed.mockResolvedValue({
      reviews: [],
      model: "gemini-4-hydrogen",
      usedFallback: false,
    });
    await reviewDraftsAction(REVIEW);
    await reviewDraftsAction({ ...REVIEW, variantIds: [V1] });
    expect(mocks.saveChecks).not.toHaveBeenCalled();
  });

  it("lưu cờ lỗi → vẫn trả kết quả kiểm, có cảnh báo", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.reviewDraftsDetailed.mockResolvedValue({
      reviews: [{ ref: "facebook:public", flags: [FLAG], blocking: true, needs_review: false }],
      model: "gemini-4-hydrogen",
      usedFallback: false,
    });
    mocks.saveChecks.mockRejectedValue(new Error("Bản nháp không thuộc thương hiệu này."));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await reviewDraftsAction({ ...REVIEW, variantIds: [V1, V2] });
    spy.mockRestore();
    expect(r).toMatchObject({ ok: true, saveWarning: expect.stringMatching(/Chưa lưu/) });
    if (r.ok) expect(r.reviews).toHaveLength(1);
  });
});

describe("C13 bổ sung: submitForApprovalAction", () => {
  const ITEM_ID = "44444444-4444-4444-8444-444444444444";
  const VALID_SUBMIT = {
    workspace: "ecomdy-demo",
    contentItemId: ITEM_ID,
    variants: [{ variantId: V1, ref: "facebook:public", body: "Bài Facebook đã sửa", hashtags: ["#Ecomdy"] }],
    dismissedFlags: [
      { variantId: V1, rule_id: "VOICE_TONE", evidence: "mở đầu", explanation: "Hơi cứng" },
    ],
  };

  it("yêu cầu quyền editor/admin; từ chối reviewer hoặc ngoài workspace trước khi ghi DB", async () => {
    mocks.requireWorkspace.mockRejectedValue(new ForbiddenError());
    const r = await submitForApprovalAction(VALID_SUBMIT);
    expect(r.ok).toBe(false);
    expect(mocks.requireWorkspace).toHaveBeenCalledWith("ecomdy-demo", ["editor", "admin"]);
    expect(mocks.submitDraftForApproval).not.toHaveBeenCalled();
  });

  it("validate zod: từ chối body rỗng hoặc UUID sai", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    const badBody = await submitForApprovalAction({
      ...VALID_SUBMIT,
      variants: [{ variantId: V1, body: "   ", hashtags: [] }],
    });
    const badUuid = await submitForApprovalAction({ ...VALID_SUBMIT, contentItemId: "khong-phai-uuid" });
    expect(badBody.ok).toBe(false);
    expect(badUuid.ok).toBe(false);
    expect(mocks.submitDraftForApproval).not.toHaveBeenCalled();
  });

  it("gửi duyệt thành công: gọi submitDraftForApproval và revalidatePath trang /duyet", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.submitDraftForApproval.mockResolvedValue({
      contentItemId: ITEM_ID,
      status: "pending_review",
      alreadySubmitted: false,
      updatedVariants: 1,
      dismissedCount: 1,
    });
    const r = await submitForApprovalAction(VALID_SUBMIT);
    expect(r).toEqual({
      ok: true,
      contentItemId: ITEM_ID,
      status: "pending_review",
      updatedVariants: 1,
      dismissedCount: 1,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/ecomdy-demo/duyet");
  });

  it("trả thẳng thông báo thân thiện với SubmitValidationError và che chi tiết DB với lỗi hệ thống", async () => {
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.submitDraftForApproval.mockRejectedValueOnce(
      new SubmitValidationError("Vẫn còn cảnh báo chặn chưa được xử lý."),
    );
    const r1 = await submitForApprovalAction(VALID_SUBMIT);
    expect(r1).toEqual({ ok: false, error: "Vẫn còn cảnh báo chặn chưa được xử lý." });

    mocks.submitDraftForApproval.mockRejectedValueOnce(new Error("relation checks violates constraint"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r2 = await submitForApprovalAction(VALID_SUBMIT);
    spy.mockRestore();
    expect(r2.ok).toBe(false);
    if (!r2.ok) {
      expect(r2.error).toMatch(/Chưa gửi duyệt được/);
      expect(r2.error).not.toMatch(/constraint/);
    }
  });

  it("MT-P3: truyền socialAssetId ở bước 3, imageFlags ở bước 4 và assetIds khi gửi duyệt", async () => {
    const ASSET_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    mocks.requireWorkspace.mockResolvedValue(MEMBER);
    mocks.generateVariants.mockResolvedValue({
      variants: [draft("facebook", null), draft("instagram", null)],
      flags: [],
    });
    mocks.saveDraftItem.mockResolvedValue({ contentItemId: ITEM_ID, variantIds: [V1, V2] });

    const w = await generateVariantsAction({
      workspace: "ecomdy-demo",
      facts: [FACT],
      segments: [{ segment_id: "S1", status: "applies", reason: "ok", fact_ids: ["F1"], conditions: [], open_questions: [] }],
      channels: ["facebook", "instagram"],
      source: SRC,
      sourceText: "Nội dung.",
      sourceId: SRC_ID,
      socialAssetId: ASSET_ID,
    });
    expect(w.ok).toBe(true);
    expect(mocks.saveDraftItem).toHaveBeenCalledWith(
      { fake: "db" },
      MEMBER,
      { sourceId: SRC_ID, title: SRC.title, socialAssetId: ASSET_ID },
      expect.any(Array),
    );

    const imgFlag = {
      rule_id: "IMG-MINOR-FACE",
      category: "image" as const,
      severity: "review" as const,
      overridable: true,
      evidence: "",
      explanation: "Ảnh có học sinh nhìn rõ mặt.",
      suggestion: "Kiểm tra đồng ý.",
      detected_by: "image" as const,
    };
    mocks.reviewDraftsDetailed.mockResolvedValue({
      reviews: [
        { ref: "facebook:public", flags: [imgFlag], blocking: false, needs_review: true },
        { ref: "instagram:public", flags: [imgFlag], blocking: false, needs_review: true },
      ],
      model: "gemini-4-hydrogen",
      usedFallback: false,
    });
    mocks.saveChecks.mockResolvedValue(2);

    const rev = await reviewDraftsAction({
      workspace: "ecomdy-demo",
      facts: [FACT],
      source: SRC,
      sourceText: "Nội dung.",
      variants: [draft("facebook", null), draft("instagram", null)],
      variantFlags: [],
      variantIds: [V1, V2],
      imageFlags: {
        "facebook:public": [imgFlag],
        "instagram:public": [imgFlag],
      },
    });
    expect(rev.ok).toBe(true);
    expect(mocks.reviewDraftsDetailed).toHaveBeenCalledWith(
      expect.objectContaining({
        imageFlags: {
          "facebook:public": [imgFlag],
          "instagram:public": [imgFlag],
        },
      }),
      expect.anything(),
      expect.anything(),
    );

    mocks.submitDraftForApproval.mockResolvedValue({
      contentItemId: ITEM_ID,
      status: "pending_review",
      alreadySubmitted: false,
      updatedVariants: 1,
      dismissedCount: 0,
    });
    const sub = await submitForApprovalAction({
      ...VALID_SUBMIT,
      variants: [
        {
          variantId: V1,
          ref: "facebook:public",
          body: "Bài Facebook đã sửa",
          hashtags: ["#Ecomdy"],
          assetIds: [ASSET_ID],
        },
      ],
    });
    expect(sub.ok).toBe(true);
    expect(mocks.submitDraftForApproval).toHaveBeenCalledWith(
      { fake: "db" },
      MEMBER,
      expect.objectContaining({
        variants: [
          expect.objectContaining({
            variantId: V1,
            assetIds: [ASSET_ID],
          }),
        ],
      }),
    );
  });
});
