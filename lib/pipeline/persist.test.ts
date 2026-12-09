// T3/T4, T6, T7: lưu Source, Fact, ContentItem, Variant, Check bằng DB giả lập (không gọi Supabase thật).
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CheckFlag } from "@/lib/checks/types";
import type { Membership } from "@/lib/types/db";
import type { Fact } from "./extractFacts";
import type { VariantDraft } from "./generateVariants";
import {
  CIRCUMVENTION_DISMISS_REASON,
  SENSITIVE_DISMISS_REASON,
  requiresSelfResponsibility,
} from "@/lib/checks/circumvention";
import {
  DEFAULT_DISMISS_REASON,
  MISSING_SOCIAL_IMAGE_ERROR,
  SubmitValidationError,
  saveChecks,
  saveDraftItem,
  saveSourceAndFacts,
  submitDraftForApproval,
  toCheckRows,
  toDateOrNull,
  toFactRows,
  toSourceRow,
  toVariantRows,
  validateSocialAssetKinds,
  variantContentHash,
  type SourceInput,
} from "./persist";

const MEMBER = { id: "m1", user_id: "u-mai", workspace_id: "ws-ecomdy", role: "editor", created_at: "" } as Membership;

const SOURCE: SourceInput = {
  text: "Ngày 15/11/2026, AdNova công bố Auto Budget.",
  url: "",
  title: " Auto Budget ",
  publisher: "AdNova",
  published_date: "2026-11-15",
};

const FACTS: Fact[] = [
  { id: "F1", statement_vi: "AdNova công bố Auto Budget.", quote: "AdNova công bố Auto Budget", type: "product", qualifiers: "15/11/2026" },
  { id: "F2", statement_vi: "Giảm 18%.", quote: "không có trong nguồn", type: "metric", qualifiers: "thử nghiệm nội bộ" },
];

/** DB giả: ghi lại mọi lời gọi; `failFacts` làm lệnh ghi facts lỗi. */
function fakeDb(opts: { failSource?: boolean; failFacts?: boolean } = {}) {
  const calls: { table: string; op: string; payload?: unknown; filters?: [string, unknown][] }[] = [];
  const from = (table: string) => ({
    insert(payload: unknown) {
      calls.push({ table, op: "insert", payload });
      if (table === "sources") {
        return {
          select: () => ({
            single: async () =>
              opts.failSource ? { data: null, error: { message: "boom" } } : { data: { id: "src-1" }, error: null },
          }),
        };
      }
      return Promise.resolve({ error: opts.failFacts ? { message: "facts lỗi" } : null });
    },
    delete() {
      const call = { table, op: "delete", filters: [] as [string, unknown][] };
      calls.push(call);
      const chain = {
        eq(col: string, val: unknown) {
          call.filters.push([col, val]);
          return chain;
        },
      };
      return chain;
    },
  });
  return { db: { from } as unknown as SupabaseClient, calls };
}

describe("toDateOrNull", () => {
  it("chỉ nhận YYYY-MM-DD là ngày có thật", () => {
    expect(toDateOrNull("2026-11-15")).toBe("2026-11-15");
    expect(toDateOrNull("")).toBeNull();
    expect(toDateOrNull("15/11/2026")).toBeNull();
    expect(toDateOrNull("2026-02-30")).toBeNull();
  });
});

describe("toSourceRow (T3)", () => {
  it("workspace_id và created_by lấy từ Membership; có title, publisher, published_date", () => {
    expect(toSourceRow(MEMBER, SOURCE)).toEqual({
      workspace_id: "ws-ecomdy",
      type: "text",
      url: null,
      raw_text: SOURCE.text,
      cleaned_text: SOURCE.text,
      title: "Auto Budget",
      publisher: "AdNova",
      published_date: "2026-11-15",
      created_by: "u-mai",
    });
  });

  it("có link thì type = url; ngày sai dạng thì null", () => {
    const row = toSourceRow(MEMBER, { ...SOURCE, url: "https://a.vn/bai", published_date: "không rõ" });
    expect(row.type).toBe("url");
    expect(row.url).toBe("https://a.vn/bai");
    expect(row.published_date).toBeNull();
  });
});

describe("toFactRows (T4, Q-AG-5)", () => {
  it("giữ fact_code, type, qualifiers; dữ kiện bị cờ lưu confidence low", () => {
    const rows = toFactRows(MEMBER, "src-1", FACTS, [{ fact_id: "F2", code: "quote_not_in_source", message: "x" }]);
    expect(rows).toEqual([
      expect.objectContaining({ workspace_id: "ws-ecomdy", source_id: "src-1", fact_code: "F1", claim: FACTS[0].statement_vi, type: "product", qualifiers: "15/11/2026", confidence: "high" }),
      expect.objectContaining({ fact_code: "F2", type: "metric", qualifiers: "thử nghiệm nội bộ", confidence: "low" }),
    ]);
  });
});

describe("saveSourceAndFacts", () => {
  it("ghi 1 nguồn rồi các dữ kiện, trả id nguồn", async () => {
    const { db, calls } = fakeDb();
    await expect(saveSourceAndFacts(db, MEMBER, SOURCE, FACTS, [])).resolves.toBe("src-1");
    expect(calls.map((c) => `${c.op}:${c.table}`)).toEqual(["insert:sources", "insert:facts"]);
    expect((calls[1].payload as unknown[]).length).toBe(2);
  });

  it("không có dữ kiện → chỉ ghi nguồn", async () => {
    const { db, calls } = fakeDb();
    await saveSourceAndFacts(db, MEMBER, SOURCE, [], []);
    expect(calls.map((c) => c.table)).toEqual(["sources"]);
  });

  it("ghi nguồn lỗi → ném lỗi, không ghi dữ kiện", async () => {
    const { db, calls } = fakeDb({ failSource: true });
    await expect(saveSourceAndFacts(db, MEMBER, SOURCE, FACTS, [])).rejects.toThrow(/nguồn/);
    expect(calls.map((c) => c.table)).toEqual(["sources"]);
  });

  it("ghi dữ kiện lỗi → xóa nguồn vừa tạo (đúng id + workspace) rồi ném lỗi", async () => {
    const { db, calls } = fakeDb({ failFacts: true });
    await expect(saveSourceAndFacts(db, MEMBER, SOURCE, FACTS, [])).rejects.toThrow(/dữ kiện/);
    expect(calls[2]).toEqual({ table: "sources", op: "delete", filters: [["id", "src-1"], ["workspace_id", "ws-ecomdy"]] });
  });
});

// ---------------------------------------------------------------------------------------------------------------
// T6 (lưu Variant) + T7 (lưu Check).

const DRAFTS: VariantDraft[] = [
  { channel: "facebook", segment_id: null, subject: "", text: "Bài FB", hashtags: ["#Ecomdy"], cta: "Liên hệ", fact_ids_used: ["F1"], evidence: [{ claim: "c", fact_id: "F1", chunk_id: null }] },
  { channel: "email", segment_id: "S1", subject: "Tiêu đề", text: "Chào [Tên khách]", hashtags: [], cta: "", fact_ids_used: ["F1", "F4"], evidence: [] },
];

const FLAG: CheckFlag = {
  rule_id: "AI_UNSUPPORTED_CLAIM",
  category: "grounding",
  severity: "block",
  evidence: "như TikTok Shop",
  explanation: "Nguồn không nói",
  suggestion: "Bỏ cụm",
  overridable: false,
  detected_by: "gemini",
};

/** DB giả cho bước 3/4: mỗi bảng trả theo `responses`, ghi lại mọi lời gọi. */
function fakeDb2(responses: Record<string, unknown> = {}) {
  const calls: { table: string; op: string; payload?: unknown; filters: [string, string, unknown][] }[] = [];
  const from = (table: string) => {
    const call = { table, op: "", payload: undefined as unknown, filters: [] as [string, string, unknown][] };
    calls.push(call);
    const result = () => responses[`${call.op}:${table}`] ?? { data: null, error: null };
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: (c: string, v: unknown) => (call.filters.push(["eq", c, v]), chain),
      in: (c: string, v: unknown) => (call.filters.push(["in", c, v]), chain),
      single: async () => result(),
      maybeSingle: async () => result(),
      then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(result()).then(res, rej),
    };
    return {
      select: (...a: unknown[]) => ((call.op = "select"), (chain.select as (...x: unknown[]) => unknown)(...a)),
      insert: (payload: unknown) => ((call.op = "insert"), (call.payload = payload), chain),
      delete: () => ((call.op = "delete"), chain),
    };
  };
  return { db: { from } as unknown as SupabaseClient, calls };
}

describe("variantContentHash", () => {
  it("cùng công thức với contentHash của C13 và approval_hash (0005): sha256 JSON [body, asset_ids, hashtags]", () => {
    const expected = createHash("sha256").update(JSON.stringify(["Bài FB", [], ["#Ecomdy"]]), "utf8").digest("hex");
    expect(variantContentHash("Bài FB", [], ["#Ecomdy"])).toBe(expected);
    expect(variantContentHash("Bài FB", [], [])).not.toBe(expected);
  });
});

describe("toVariantRows (T6)", () => {
  it("giữ subject, cta, fact_ids_used, evidence; S1 tra theo mã; trạng thái draft; hash đúng", () => {
    const rows = toVariantRows(MEMBER, "item-1", DRAFTS, new Map([["S1", "uuid-s1"]]));
    expect(rows[0]).toMatchObject({ workspace_id: "ws-ecomdy", content_item_id: "item-1", channel: "facebook", segment_id: null, body: "Bài FB", cta: "Liên hệ", status: "draft", evidence: [{ claim: "c", fact_id: "F1" }] });
    expect(rows[0].evidence[0]).not.toHaveProperty("chunk_id");
    expect(rows[0].content_hash).toBe(variantContentHash("Bài FB", [], ["#Ecomdy"]));
    expect(rows[1]).toMatchObject({ channel: "email", segment_id: "uuid-s1", subject: "Tiêu đề", fact_ids_used: ["F1", "F4"] });
  });

  it("chưa có nhóm khách trong DB (trước C06) → segment_id null", () => {
    expect(toVariantRows(MEMBER, "item-1", DRAFTS, new Map())[1].segment_id).toBeNull();
  });
});

describe("saveDraftItem (T6)", () => {
  it("tạo ContentItem draft gắn Source của đúng workspace, rồi các Variant; trả id theo thứ tự", async () => {
    const { db, calls } = fakeDb2({
      "select:sources": { data: { id: "src-1" }, error: null },
      "select:audience_segments": { data: [{ id: "uuid-s1", code: "S1" }], error: null },
      "insert:content_items": { data: { id: "item-1" }, error: null },
      "insert:variants": { data: [{ id: "v1" }, { id: "v2" }], error: null },
    });
    await expect(saveDraftItem(db, MEMBER, { sourceId: "src-1", title: "Auto Budget" }, DRAFTS)).resolves.toEqual({ contentItemId: "item-1", variantIds: ["v1", "v2"] });
    expect(calls[0].filters).toEqual([["eq", "id", "src-1"], ["eq", "workspace_id", "ws-ecomdy"]]);
    expect(calls[2].payload).toMatchObject({ workspace_id: "ws-ecomdy", source_id: "src-1", status: "draft", created_by: "u-mai", title: "Auto Budget" });
    expect((calls[3].payload as { segment_id: string | null }[])[1].segment_id).toBe("uuid-s1");
  });

  it("Source không thuộc workspace → bài không gắn nguồn (source_id null)", async () => {
    const { db, calls } = fakeDb2({
      "insert:content_items": { data: { id: "item-1" }, error: null },
      "insert:variants": { data: [{ id: "v1" }, { id: "v2" }], error: null },
    });
    await saveDraftItem(db, MEMBER, { sourceId: "src-cua-nguoi-khac", title: "t" }, DRAFTS);
    const insert = calls.find((c) => c.op === "insert" && c.table === "content_items");
    expect(insert?.payload).toMatchObject({ source_id: null });
  });

  it("ghi Variant lỗi → xóa ContentItem vừa tạo rồi ném lỗi", async () => {
    const { db, calls } = fakeDb2({
      "insert:content_items": { data: { id: "item-1" }, error: null },
      "insert:variants": { data: null, error: { message: "lỗi" } },
    });
    await expect(saveDraftItem(db, MEMBER, { sourceId: null, title: "t" }, DRAFTS)).rejects.toThrow(/bản nháp/);
    expect(calls.at(-1)).toMatchObject({ table: "content_items", op: "delete", filters: [["eq", "id", "item-1"], ["eq", "workspace_id", "ws-ecomdy"]] });
  });
});

describe("toCheckRows + saveChecks (T7, Q-AG-3)", () => {
  it("giữ đủ trường CheckFlag; thiếu detected_by thì là code", () => {
    const [row] = toCheckRows(MEMBER, "v1", [FLAG]);
    expect(row).toEqual({ workspace_id: "ws-ecomdy", variant_id: "v1", rule_id: "AI_UNSUPPORTED_CLAIM", category: "grounding", detected_by: "gemini", severity: "block", evidence: "như TikTok Shop", explanation: "Nguồn không nói", suggestion: "Bỏ cụm", overridable: false });
    expect(toCheckRows(MEMBER, "v1", [{ ...FLAG, detected_by: undefined }])[0].detected_by).toBe("code");
  });

  it("kiểm Variant thuộc workspace, xóa cờ cũ, ghi cờ mới; trả số cờ", async () => {
    const { db, calls } = fakeDb2({ "select:variants": { data: [{ id: "v1" }, { id: "v2" }], error: null } });
    await expect(saveChecks(db, MEMBER, [{ variantId: "v1", flags: [FLAG] }, { variantId: "v2", flags: [] }])).resolves.toBe(1);
    expect(calls.map((c) => `${c.op}:${c.table}`)).toEqual(["select:variants", "delete:checks", "insert:checks"]);
    expect(calls[1].filters).toEqual([["eq", "workspace_id", "ws-ecomdy"], ["in", "variant_id", ["v1", "v2"]]]);
  });

  it("có Variant không thuộc workspace → từ chối, không xóa không ghi", async () => {
    const { db, calls } = fakeDb2({ "select:variants": { data: [{ id: "v1" }], error: null } });
    await expect(saveChecks(db, MEMBER, [{ variantId: "v1", flags: [FLAG] }, { variantId: "v-la", flags: [] }])).rejects.toThrow(/không thuộc/);
    expect(calls).toHaveLength(1);
  });
});

describe("submitDraftForApproval (C13 bổ sung)", () => {
  interface SubmitCall {
    table: string;
    op: string;
    payload?: unknown;
    filters: [string, string, unknown][];
  }

  function fakeSubmitDb(opts: {
    item: { id: string; status: string } | null;
    variants: {
      id: string;
      channel?: string;
      body: string;
      hashtags: string[];
      subject: string;
      cta: string;
      asset_ids: string[];
      content_hash: string;
      status: string;
      version: number;
    }[];
    checks: {
      id: string;
      variant_id: string;
      rule_id: string;
      severity: "block" | "review" | "info";
      evidence: string;
      explanation: string;
      overridable: boolean;
      overridden_at: string | null;
    }[];
    assets?: { id: string }[];
  }) {
    const calls: SubmitCall[] = [];
    const from = (table: string) => ({
      select() {
        const call: SubmitCall = { table, op: "select", filters: [] };
        calls.push(call);
        const resultFor = () => {
          if (table === "content_items") return { data: opts.item, error: null };
          if (table === "variants") return { data: opts.variants, error: null };
          if (table === "checks") return { data: opts.checks, error: null };
          if (table === "assets") return { data: opts.assets ?? [], error: null };
          return { data: [], error: null };
        };
        const chain = {
          eq(c: string, v: unknown) {
            call.filters.push(["eq", c, v]);
            return chain;
          },
          in(c: string, v: unknown) {
            call.filters.push(["in", c, v]);
            return chain;
          },
          maybeSingle: async () => resultFor(),
          then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
            Promise.resolve(resultFor()).then(res, rej),
        };
        return chain;
      },
      update(payload: unknown) {
        const call: SubmitCall = { table, op: "update", payload, filters: [] };
        calls.push(call);
        const chain = {
          eq(c: string, v: unknown) {
            call.filters.push(["eq", c, v]);
            return chain;
          },
          in(c: string, v: unknown) {
            call.filters.push(["in", c, v]);
            return chain;
          },
          then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
            Promise.resolve({ error: null }).then(res, rej),
        };
        return chain;
      },
      insert(payload: unknown) {
        calls.push({ table, op: "insert", payload, filters: [] });
        return Promise.resolve({ error: null });
      },
    });
    return { db: { from } as unknown as SupabaseClient, calls };
  }

  const ITEM_ID = "11111111-1111-4111-8111-111111111111";
  const VAR_ID = "22222222-2222-4222-8222-222222222222";
  const baseVariant = {
    id: VAR_ID,
    body: "Nội dung gốc",
    hashtags: ["#Ecomdy"],
    subject: "",
    cta: "",
    asset_ids: [],
    content_hash: variantContentHash("Nội dung gốc", [], ["#Ecomdy"]),
    status: "draft",
    version: 1,
  };

  it("cập nhật body/hashtags/content_hash, tăng version khi đổi, ghi cờ bỏ qua và approval_events", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [
        {
          id: "chk-1",
          variant_id: VAR_ID,
          rule_id: "VOICE_TONE",
          severity: "review",
          evidence: "câu mở đầu",
          explanation: "Giọng hơi cứng",
          overridable: true,
          overridden_at: null,
        },
      ],
    });

    const res = await submitDraftForApproval(db, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: "Nội dung đã sửa", hashtags: ["#Ecomdy", "#Moi"] }],
      dismissedFlags: [
        { variantId: VAR_ID, rule_id: "VOICE_TONE", evidence: "câu mở đầu", explanation: "Giọng hơi cứng" },
      ],
    });

    expect(res).toEqual({
      contentItemId: ITEM_ID,
      status: "pending_review",
      alreadySubmitted: false,
      updatedVariants: 1,
      dismissedCount: 1,
    });

    const variantUpd = calls.find((c) => c.op === "update" && c.table === "variants");
    expect(variantUpd?.payload).toMatchObject({
      body: "Nội dung đã sửa",
      hashtags: ["#Ecomdy", "#Moi"],
      content_hash: variantContentHash("Nội dung đã sửa", [], ["#Ecomdy", "#Moi"]),
      status: "pending_review",
      version: 2,
    });

    const checkUpd = calls.find((c) => c.op === "update" && c.table === "checks");
    expect(checkUpd?.payload).toMatchObject({
      overridden_by: "u-mai",
      override_reason: DEFAULT_DISMISS_REASON,
    });

    const itemUpd = calls.find((c) => c.op === "update" && c.table === "content_items");
    expect(itemUpd?.payload).toMatchObject({ status: "pending_review" });

    const evIns = calls.find((c) => c.op === "insert" && c.table === "approval_events");
    expect(evIns?.payload).toEqual([
      expect.objectContaining({
        workspace_id: "ws-ecomdy",
        content_item_id: ITEM_ID,
        actor_id: "u-mai",
        action: "submit",
        comment: "Người viết đã bỏ qua 1 cảnh báo.",
      }),
      expect.objectContaining({
        workspace_id: "ws-ecomdy",
        content_item_id: ITEM_ID,
        variant_id: VAR_ID,
        actor_id: "u-mai",
        action: "override_check",
        comment: DEFAULT_DISMISS_REASON,
      }),
    ]);
  });

  it("cho phép bỏ qua cờ block có overridable=true và ghi nhận override trên checks + approval_events", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [
        {
          id: "chk-block",
          variant_id: VAR_ID,
          rule_id: "AI_UNSUPPORTED_CLAIM",
          severity: "block",
          evidence: "cam kết 100%",
          explanation: "Nguồn không nói",
          overridable: true,
          overridden_at: null,
        },
      ],
    });

    const res = await submitDraftForApproval(db, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
      dismissedFlags: [
        { variantId: VAR_ID, rule_id: "AI_UNSUPPORTED_CLAIM", evidence: "cam kết 100%", explanation: "Nguồn không nói" },
      ],
    });

    expect(res).toEqual({
      contentItemId: ITEM_ID,
      status: "pending_review",
      alreadySubmitted: false,
      updatedVariants: 1,
      dismissedCount: 1,
    });

    const checkUpd = calls.find((c) => c.op === "update" && c.table === "checks");
    expect(checkUpd?.payload).toMatchObject({
      overridden_by: "u-mai",
      override_reason: DEFAULT_DISMISS_REASON,
    });

    const evIns = calls.find((c) => c.op === "insert" && c.table === "approval_events");
    expect(evIns?.payload).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          variant_id: VAR_ID,
          actor_id: "u-mai",
          action: "override_check",
          comment: DEFAULT_DISMISS_REASON,
        }),
      ]),
    );
  });

  it("từ chối bỏ qua mọi cờ overridable=false trên server (như CNT-SELF-HARM) và không ghi DB", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [
        {
          id: "chk-self-harm",
          variant_id: VAR_ID,
          rule_id: "CNT-SELF-HARM",
          severity: "block",
          evidence: '"tự tử"',
          explanation: "Bài có nội dung về tự tử hoặc tự hại. Không được đăng nội dung này.",
          overridable: false,
          overridden_at: null,
        },
      ],
    });

    await expect(
      submitDraftForApproval(db, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
        dismissedFlags: [
          {
            variantId: VAR_ID,
            rule_id: "CNT-SELF-HARM",
            evidence: '"tự tử"',
            explanation: "Bài có nội dung về tự tử hoặc tự hại. Không được đăng nội dung này.",
          },
        ],
      }),
    ).rejects.toThrow(SubmitValidationError);

    expect(calls.filter((c) => c.op === "update" || c.op === "insert")).toHaveLength(0);
  });

  it("D53: từ chối bỏ qua lỗi quy cách API nền tảng (IG_CAPTION_LENGTH) và không ghi DB", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [
        {
          id: "chk-ig-len",
          variant_id: VAR_ID,
          rule_id: "IG_CAPTION_LENGTH",
          severity: "block",
          evidence: "2350 ký tự",
          explanation: "Caption Instagram tối đa 2200 ký tự.",
          overridable: false,
          overridden_at: null,
        },
      ],
    });

    await expect(
      submitDraftForApproval(db, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
        dismissedFlags: [
          {
            variantId: VAR_ID,
            rule_id: "IG_CAPTION_LENGTH",
            evidence: "2350 ký tự",
            explanation: "Caption Instagram tối đa 2200 ký tự.",
          },
        ],
      }),
    ).rejects.toThrow(/quy cách nền tảng.*không thể bỏ qua/);

    expect(calls.some((c) => c.op === "update" || c.op === "insert")).toBe(false);
  });

  it("D53 + C: cờ nội dung nhạy cảm (AI_SENSITIVE_TOPIC) yêu cầu xác nhận tự chịu trách nhiệm ở server và ghi lý do riêng", async () => {
    const sensitiveCheck = {
      id: "chk-sensitive",
      variant_id: VAR_ID,
      rule_id: "AI_SENSITIVE_TOPIC",
      severity: "block" as const,
      evidence: "nội dung nhạy cảm",
      explanation: "Cần cân nhắc ngữ cảnh.",
      overridable: true,
      overridden_at: null,
    };

    // Chưa tích xác nhận -> server từ chối
    const { db: dbReject, calls: rejectCalls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [sensitiveCheck],
    });
    await expect(
      submitDraftForApproval(dbReject, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
        dismissedFlags: [
          {
            variantId: VAR_ID,
            rule_id: "AI_SENSITIVE_TOPIC",
            evidence: "nội dung nhạy cảm",
            explanation: "Cần cân nhắc ngữ cảnh.",
          },
        ],
      }),
    ).rejects.toThrow(/tự chịu trách nhiệm/);
    expect(rejectCalls.some((c) => c.op === "update" || c.op === "insert")).toBe(false);

    // Đã tích xác nhận -> server chấp nhận và ghi SENSITIVE_DISMISS_REASON
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [sensitiveCheck],
    });
    const res = await submitDraftForApproval(db, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
      dismissedFlags: [
        {
          variantId: VAR_ID,
          rule_id: "AI_SENSITIVE_TOPIC",
          evidence: "nội dung nhạy cảm",
          explanation: "Cần cân nhắc ngữ cảnh.",
          selfResponsibilityAcknowledged: true,
        },
      ],
    });

    expect(res).toEqual({
      contentItemId: ITEM_ID,
      status: "pending_review",
      alreadySubmitted: false,
      updatedVariants: 1,
      dismissedCount: 1,
    });
    expect(calls.find((c) => c.op === "update" && c.table === "checks")?.payload).toMatchObject({
      overridden_by: "u-mai",
      override_reason: SENSITIVE_DISMISS_REASON,
    });
    expect(calls.find((c) => c.op === "insert" && c.table === "approval_events")?.payload).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          variant_id: VAR_ID,
          action: "override_check",
          comment: SENSITIVE_DISMISS_REASON,
        }),
      ]),
    );
  });

  it("C: server kiểm requiresSelfResponsibility cho CNT-01, POL_PERSONAL_ATTRIBUTE và cờ khác có chứa từ nhạy cảm trong evidence (B)", async () => {
    const hostWithSensitiveCheck = {
      id: "chk-host-sensitive",
      variant_id: VAR_ID,
      rule_id: "AI_UNSUPPORTED_CLAIM",
      severity: "block" as const,
      evidence: "nợ nần hoặc bị lừa đảo cho vay lãi suất cao",
      explanation: "Không có trong nguồn. Đoạn này còn có từ dễ bị nền tảng hạn chế: lừa đảo.",
      overridable: true,
      overridden_at: null,
    };

    expect(requiresSelfResponsibility(hostWithSensitiveCheck)).toBe(true);
    expect(requiresSelfResponsibility({ rule_id: "CNT-01", evidence: '"tự tử"' })).toBe(true);
    expect(requiresSelfResponsibility({ rule_id: "CNT-08", evidence: '"vay nóng"' })).toBe(true);
    expect(requiresSelfResponsibility({ rule_id: "REACH_SENSITIVE_WORDING", evidence: '"lừa đảo"' })).toBe(true);
    expect(requiresSelfResponsibility({ rule_id: "POL_PERSONAL_ATTRIBUTE", evidence: '"bạn đang bị béo phì"' })).toBe(true);
    expect(requiresSelfResponsibility({ rule_id: "IMG-SENSITIVE", evidence: "" })).toBe(true);
    expect(requiresSelfResponsibility({ rule_id: "AI_UNSUPPORTED_CLAIM", evidence: "tăng 52% ROAS" })).toBe(false);

    // Chưa xác nhận -> từ chối
    const { db: dbReject } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [hostWithSensitiveCheck],
    });
    await expect(
      submitDraftForApproval(dbReject, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
        dismissedFlags: [
          {
            variantId: VAR_ID,
            rule_id: hostWithSensitiveCheck.rule_id,
            evidence: hostWithSensitiveCheck.evidence,
            explanation: hostWithSensitiveCheck.explanation,
          },
        ],
      }),
    ).rejects.toThrow(/tự chịu trách nhiệm/);

    // Có xác nhận -> cho qua và lưu SENSITIVE_DISMISS_REASON
    const { db: dbOk, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [hostWithSensitiveCheck],
    });
    const res = await submitDraftForApproval(dbOk, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
      dismissedFlags: [
        {
          variantId: VAR_ID,
          rule_id: hostWithSensitiveCheck.rule_id,
          evidence: hostWithSensitiveCheck.evidence,
          explanation: hostWithSensitiveCheck.explanation,
          selfResponsibilityAcknowledged: true,
        },
      ],
    });
    expect(res.dismissedCount).toBe(1);
    expect(calls.find((c) => c.op === "update" && c.table === "checks")?.payload).toMatchObject({
      override_reason: SENSITIVE_DISMISS_REASON,
    });
  });

  it("03/12/2026: cho phép bỏ qua cờ IG_HASHTAG_COUNT (>5 hashtag, mức review) và ghi override", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [
        {
          id: "chk-ig-tag",
          variant_id: VAR_ID,
          rule_id: "IG_HASHTAG_COUNT",
          severity: "review",
          evidence: "6 hashtag",
          explanation:
            "Instagram chỉ tính tối đa 5 hashtag mỗi bài. Hashtag từ thứ 6 vẫn đăng được nhưng không có tác dụng, chỉ hiện như chữ thường.",
          overridable: true,
          overridden_at: null,
        },
      ],
    });

    const res = await submitDraftForApproval(db, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
      dismissedFlags: [
        {
          variantId: VAR_ID,
          rule_id: "IG_HASHTAG_COUNT",
          evidence: "6 hashtag",
          explanation:
            "Instagram chỉ tính tối đa 5 hashtag mỗi bài. Hashtag từ thứ 6 vẫn đăng được nhưng không có tác dụng, chỉ hiện như chữ thường.",
        },
      ],
    });

    expect(res).toMatchObject({
      contentItemId: ITEM_ID,
      status: "pending_review",
      dismissedCount: 1,
    });
    expect(calls.find((c) => c.op === "update" && c.table === "checks")?.payload).toMatchObject({
      overridden_by: "u-mai",
      override_reason: DEFAULT_DISMISS_REASON,
    });
  });

  it("từ chối khi còn cờ severity=block chưa được xử lý", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [
        {
          id: "chk-block",
          variant_id: VAR_ID,
          rule_id: "CNT-01",
          severity: "block",
          evidence: "từ cấm",
          explanation: "Vi phạm",
          overridable: true,
          overridden_at: null,
        },
      ],
    });

    await expect(
      submitDraftForApproval(db, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(/cảnh báo chặn/);

    expect(calls.some((c) => c.op === "update" || c.op === "insert")).toBe(false);
  });

  it("từ chối khi bài hoặc phiên bản không thuộc workspace", async () => {
    const { db } = fakeSubmitDb({ item: null, variants: [], checks: [] });
    await expect(
      submitDraftForApproval(db, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: "x", hashtags: [] }],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(/Không tìm thấy bài viết/);
  });

  it("idempotent khi bấm gửi duyệt lần 2 với cùng nội dung và cùng cờ đã bỏ qua", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "pending_review" },
      variants: [{ ...baseVariant, status: "pending_review" }],
      checks: [
        {
          id: "chk-1",
          variant_id: VAR_ID,
          rule_id: "VOICE_TONE",
          severity: "review",
          evidence: "mở đầu",
          explanation: "Hơi cứng",
          overridable: true,
          overridden_at: "2026-12-03T05:00:00.000Z",
        },
      ],
    });

    const res = await submitDraftForApproval(db, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
      dismissedFlags: [
        { variantId: VAR_ID, rule_id: "VOICE_TONE", evidence: "mở đầu", explanation: "Hơi cứng" },
      ],
    });

    expect(res).toEqual({
      contentItemId: ITEM_ID,
      status: "pending_review",
      alreadySubmitted: true,
      updatedVariants: 0,
      dismissedCount: 1,
    });
    expect(calls.some((c) => c.op === "update" || c.op === "insert")).toBe(false);
  });

  it("POL_CIRCUMVENTION: server từ chối bằng SubmitValidationError khi thiếu cờ xác nhận tự chịu trách nhiệm", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [
        {
          id: "chk-circ",
          variant_id: VAR_ID,
          rule_id: "POL_CIRCUMVENTION",
          severity: "review",
          evidence: '"g.i.ả.m c.â.n"',
          explanation: "Kiểu viết lách hệ thống.",
          overridable: true,
          overridden_at: null,
        },
      ],
    });

    await expect(
      submitDraftForApproval(db, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
        dismissedFlags: [
          {
            variantId: VAR_ID,
            rule_id: "POL_CIRCUMVENTION",
            evidence: '"g.i.ả.m c.â.n"',
            explanation: "Kiểu viết lách hệ thống.",
          },
        ],
      }),
    ).rejects.toThrow(SubmitValidationError);

    expect(calls.some((c) => c.op === "update" || c.op === "insert")).toBe(false);
  });

  it("POL_CIRCUMVENTION: server chấp nhận khi có circumventionAcknowledged=true và ghi lý do tự chịu trách nhiệm", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [baseVariant],
      checks: [
        {
          id: "chk-circ",
          variant_id: VAR_ID,
          rule_id: "POL_CIRCUMVENTION",
          severity: "review",
          evidence: '"g.i.ả.m c.â.n"',
          explanation: "Kiểu viết lách hệ thống.",
          overridable: true,
          overridden_at: null,
        },
      ],
    });

    const res = await submitDraftForApproval(db, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags }],
      dismissedFlags: [
        {
          variantId: VAR_ID,
          rule_id: "POL_CIRCUMVENTION",
          evidence: '"g.i.ả.m c.â.n"',
          explanation: "Kiểu viết lách hệ thống.",
          circumventionAcknowledged: true,
        },
      ],
    });

    expect(res).toMatchObject({
      contentItemId: ITEM_ID,
      status: "pending_review",
      dismissedCount: 1,
    });
    expect(calls.find((c) => c.op === "update" && c.table === "checks")?.payload).toMatchObject({
      overridden_by: "u-mai",
      override_reason: CIRCUMVENTION_DISMISS_REASON,
    });
    expect(calls.find((c) => c.op === "insert" && c.table === "approval_events")?.payload).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          variant_id: VAR_ID,
          actor_id: "u-mai",
          action: "override_check",
          comment: CIRCUMVENTION_DISMISS_REASON,
        }),
      ]),
    );
  });

  it("MT-P3: toVariantRows gắn socialAssetId cho FB/IG và tính lại content_hash, email không gắn ảnh", () => {
    const assetId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const rows = toVariantRows(
      MEMBER,
      ITEM_ID,
      [
        {
          channel: "facebook",
          segment_id: null,
          subject: "",
          text: "Bài FB",
          hashtags: ["#fb"],
          cta: "",
          fact_ids_used: ["F1"],
          evidence: [],
        },
        {
          channel: "instagram",
          segment_id: null,
          subject: "",
          text: "Bài IG",
          hashtags: ["#ig"],
          cta: "",
          fact_ids_used: ["F1"],
          evidence: [],
        },
        {
          channel: "email",
          segment_id: "S1",
          subject: "Tiêu đề",
          text: "Nội dung email",
          hashtags: [],
          cta: "",
          fact_ids_used: ["F1"],
          evidence: [],
        },
      ],
      new Map(),
      assetId,
    );

    expect(rows[0].asset_ids).toEqual([assetId]);
    expect(rows[0].content_hash).toBe(variantContentHash("Bài FB", [assetId], ["#fb"]));
    expect(rows[1].asset_ids).toEqual([assetId]);
    expect(rows[1].content_hash).toBe(variantContentHash("Bài IG", [assetId], ["#ig"]));
    expect(rows[2].asset_ids).toEqual([]);
    expect(rows[2].content_hash).toBe(variantContentHash("Nội dung email", [], []));
  });

  it("MT-P3: chặn gửi duyệt bài FB/IG khi chưa có ảnh bằng thông báo dễ hiểu", async () => {
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "facebook", asset_ids: [] }],
      checks: [],
    });

    await expect(
      submitDraftForApproval(db, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: [] }],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(MISSING_SOCIAL_IMAGE_ERROR);
    expect(calls.some((c) => c.op === "update")).toBe(false);
  });

  it("MT-P3: bài chỉ có Email không bị chặn khi không có ảnh", async () => {
    const { db } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "email", asset_ids: [] }],
      checks: [],
    });

    const res = await submitDraftForApproval(db, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: [] }],
      dismissedFlags: [],
    });
    expect(res.status).toBe("pending_review");
  });

  it("MT-P3: thêm/đổi ảnh sau bước 3 → xác thực asset thuộc workspace, lưu asset_ids mới và tính lại content_hash", async () => {
    const newAssetId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "instagram", asset_ids: [] }],
      checks: [],
      assets: [{ id: newAssetId }],
    });

    const res = await submitDraftForApproval(db, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [
        {
          variantId: VAR_ID,
          body: baseVariant.body,
          hashtags: baseVariant.hashtags,
          assetIds: [newAssetId],
        },
      ],
      dismissedFlags: [],
    });

    expect(res.status).toBe("pending_review");
    const variantUpdate = calls.find((c) => c.table === "variants" && c.op === "update");
    expect(variantUpdate?.payload).toMatchObject({
      asset_ids: [newAssetId],
      content_hash: variantContentHash(baseVariant.body, [newAssetId], baseVariant.hashtags),
      version: baseVariant.version + 1,
    });
  });

  it("MT-P3: từ chối gửi duyệt khi assetId không thuộc workspace", async () => {
    const foreignAssetId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "facebook", asset_ids: [] }],
      checks: [],
      assets: [],
    });

    await expect(
      submitDraftForApproval(db, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [
          {
            variantId: VAR_ID,
            body: baseVariant.body,
            hashtags: baseVariant.hashtags,
            assetIds: [foreignAssetId],
          },
        ],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(/không thuộc thương hiệu/);
    expect(calls.some((c) => c.op === "update")).toBe(false);
  });

  it("D58: từ chối bỏ qua cờ ảnh nhạy cảm IMG-SENSITIVE ở server khi thiếu xác nhận tự chịu trách nhiệm", async () => {
    const assetId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const { db } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "facebook", asset_ids: [assetId] }],
      checks: [
        {
          id: "chk-img-sens",
          variant_id: VAR_ID,
          rule_id: "IMG-SENSITIVE",
          severity: "block",
          evidence: "",
          explanation: "Ảnh có nội dung nhạy cảm.",
          overridable: true,
          overridden_at: null,
        },
      ],
      assets: [{ id: assetId }],
    });

    await expect(
      submitDraftForApproval(db, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: [assetId] }],
        dismissedFlags: [
          {
            variantId: VAR_ID,
            rule_id: "IMG-SENSITIVE",
            evidence: "",
            explanation: "Ảnh có nội dung nhạy cảm.",
          },
        ],
      }),
    ).rejects.toThrow(/tự chịu trách nhiệm/);
  });

  it("D58: cho phép bỏ qua cờ ảnh nhạy cảm IMG-SENSITIVE ở server khi có xác nhận tự chịu trách nhiệm và ghi override_reason", async () => {
    const assetId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const { db, calls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "facebook", asset_ids: [assetId] }],
      checks: [
        {
          id: "chk-img-sens",
          variant_id: VAR_ID,
          rule_id: "IMG-SENSITIVE",
          severity: "block",
          evidence: "",
          explanation: "Ảnh có nội dung nhạy cảm.",
          overridable: true,
          overridden_at: null,
        },
      ],
      assets: [{ id: assetId }],
    });

    const result = await submitDraftForApproval(db, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: [assetId] }],
      dismissedFlags: [
        {
          variantId: VAR_ID,
          rule_id: "IMG-SENSITIVE",
          evidence: "",
          explanation: "Ảnh có nội dung nhạy cảm.",
          selfResponsibilityAcknowledged: true,
        },
      ],
    });

    expect(result.dismissedCount).toBe(1);
    const checkUpdate = calls.find((c) => c.table === "checks" && c.op === "update");
    expect(checkUpdate?.payload).toMatchObject({
      overridden_by: MEMBER.user_id,
      override_reason: SENSITIVE_DISMISS_REASON,
    });
    const eventInsert = calls.find((c) => c.table === "approval_events" && c.op === "insert");
    const insertedEvents = Array.isArray(eventInsert?.payload)
      ? (eventInsert.payload as Record<string, unknown>[])
      : [];
    expect(
      insertedEvents.some((e) => e.action === "override_check" && e.comment === SENSITIVE_DISMISS_REASON),
    ).toBe(true);
  });

  it("nhiều ảnh: toVariantRows lưu đúng thứ tự mảng ảnh theo kênh (FB fallback sang IG khi thiếu), email rỗng", () => {
    const igIds = ["ig-3", "ig-1", "ig-2"];
    const fbIds = ["fb-3", "", "fb-2"];
    const rows = toVariantRows(
      MEMBER,
      ITEM_ID,
      [
        { channel: "facebook", segment_id: null, subject: "", text: "FB", hashtags: [], cta: "", fact_ids_used: [], evidence: [] },
        { channel: "instagram", segment_id: null, subject: "", text: "IG", hashtags: [], cta: "", fact_ids_used: [], evidence: [] },
        { channel: "email", segment_id: "S1", subject: "Sub", text: "Mail", hashtags: [], cta: "", fact_ids_used: [], evidence: [] },
      ],
      new Map(),
      igIds,
      fbIds,
    );

    expect(rows[0].asset_ids).toEqual(["fb-3", "ig-1", "fb-2"]);
    expect(rows[1].asset_ids).toEqual(["ig-3", "ig-1", "ig-2"]);
    expect(rows[2].asset_ids).toEqual([]);
    // Đổi thứ tự ảnh phải đổi content_hash
    expect(variantContentHash("IG", ["ig-3", "ig-1", "ig-2"], [])).not.toBe(
      variantContentHash("IG", ["ig-1", "ig-2", "ig-3"], []),
    );
  });

  it("nhiều ảnh: saveDraftItem lọc asset thuộc workspace, giữ đúng thứ tự và tương thích ngược socialAssetId đơn", async () => {
    const { db, calls } = fakeDb2({
      "select:assets": { data: [{ id: "ig-2" }, { id: "fb-1" }, { id: "ig-1" }], error: null },
      "insert:content_items": { data: { id: "item-multi" }, error: null },
      "insert:variants": { data: [{ id: "v-fb" }, { id: "v-ig" }], error: null },
    });
    const drafts: VariantDraft[] = [
      { channel: "facebook", segment_id: null, subject: "", text: "FB", hashtags: [], cta: "", fact_ids_used: [], evidence: [] },
      { channel: "instagram", segment_id: null, subject: "", text: "IG", hashtags: [], cta: "", fact_ids_used: [], evidence: [] },
    ];

    await saveDraftItem(
      db,
      MEMBER,
      {
        sourceId: null,
        title: "Bài nhiều ảnh",
        socialAssetIds: ["ig-2", "ig-foreign", "ig-1"],
        fbAssetIds: ["fb-foreign", "fb-1", ""],
      },
      drafts,
    );

    const variantInsert = calls.find((c) => c.op === "insert" && c.table === "variants");
    const insertedRows = variantInsert?.payload as { channel: string; asset_ids: string[] }[];
    // Vị trí 0: fb-foreign không hợp lệ -> fallback ig-2; vị trí 1: fb-1 hợp lệ; vị trí 2: "" -> fallback ig-1
    expect(insertedRows[0].asset_ids).toEqual(["ig-2", "fb-1", "ig-1"]);
    expect(insertedRows[1].asset_ids).toEqual(["ig-2", "ig-1"]);
  });

  it("nhiều ảnh: submitDraftForApproval giữ nguyên thứ tự ảnh, chặn IG > 20, chặn FB > 30, chặn trùng ID", async () => {
    const makeIds = (n: number) =>
      Array.from({ length: n }, (_, i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`);

    // 1. Giữ nguyên thứ tự 3 ảnh
    const orderedIds = makeIds(3).reverse();
    const { db: dbOk, calls: callsOk } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "instagram", asset_ids: [] }],
      checks: [],
      assets: orderedIds.map((id) => ({ id })),
    });
    const okRes = await submitDraftForApproval(dbOk, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: orderedIds }],
      dismissedFlags: [],
    });
    expect(okRes.status).toBe("pending_review");
    const upd = callsOk.find((c) => c.table === "variants" && c.op === "update");
    expect((upd?.payload as { asset_ids: string[] }).asset_ids).toEqual(orderedIds);

    // 2. Instagram 21 ảnh → chặn rõ bằng tiếng Việt
    const ig21 = makeIds(21);
    const { db: dbIg } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "instagram", asset_ids: [] }],
      checks: [],
      assets: ig21.map((id) => ({ id })),
    });
    await expect(
      submitDraftForApproval(dbIg, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: ig21 }],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(/Instagram chỉ nhận tối đa 20 ảnh/);

    // 3. Facebook 30 ảnh được phép, 31 ảnh bị chặn
    const fb30 = makeIds(30);
    const { db: dbFb30 } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "facebook", asset_ids: [] }],
      checks: [],
      assets: fb30.map((id) => ({ id })),
    });
    await expect(
      submitDraftForApproval(dbFb30, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: fb30 }],
        dismissedFlags: [],
      }),
    ).resolves.toMatchObject({ status: "pending_review" });

    const fb31 = makeIds(31);
    const { db: dbFb31 } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "facebook", asset_ids: [] }],
      checks: [],
      assets: fb31.map((id) => ({ id })),
    });
    await expect(
      submitDraftForApproval(dbFb31, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: fb31 }],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(/Facebook chỉ nhận tối đa 30 ảnh/);

    // 4. Trùng ID ảnh → chặn
    const dupId = orderedIds[0];
    const { db: dbDup } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "facebook", asset_ids: [] }],
      checks: [],
      assets: [{ id: dupId }],
    });
    await expect(
      submitDraftForApproval(dbDup, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: [dupId, dupId] }],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(/trùng lặp/);
  });

  it("video: validateSocialAssetKinds và submitDraftForApproval cho phép 1 video, chặn >1 video và chặn trộn ảnh+video", async () => {
    expect(
      validateSocialAssetKinds([{ id: "v1", kind: "video", mime_type: "video/mp4" }]),
    ).toBeNull();
    expect(
      validateSocialAssetKinds([
        { id: "i1", kind: "edited", mime_type: "image/jpeg" },
        { id: "i2", kind: "edited", mime_type: "image/jpeg" },
      ]),
    ).toBeNull();
    expect(
      validateSocialAssetKinds([
        { id: "v1", kind: "video", mime_type: "video/mp4" },
        { id: "v2", kind: "video", mime_type: "video/quicktime" },
      ]),
    ).toMatch(/đúng 1 video/);
    expect(
      validateSocialAssetKinds([
        { id: "i1", kind: "edited", mime_type: "image/jpeg" },
        { id: "v1", kind: "video", mime_type: "video/mp4" },
      ]),
    ).toMatch(/Không thể trộn ảnh và video/);

    const vid1 = "11111111-1111-4111-8111-111111111111";
    const img1 = "22222222-2222-4222-8222-222222222222";
    const { db: dbMixed } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "facebook", asset_ids: [] }],
      checks: [],
      assets: [
        { id: vid1, kind: "video", mime_type: "video/mp4" },
        { id: img1, kind: "edited", mime_type: "image/jpeg" },
      ] as unknown as { id: string }[],
    });
    await expect(
      submitDraftForApproval(dbMixed, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: baseVariant.body, hashtags: baseVariant.hashtags, assetIds: [img1, vid1] }],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(/Không thể trộn ảnh và video/);
  });

  it("chốt chặn độ dài caption ở submitDraftForApproval: chặn IG/TikTok vượt 2.200 ký tự (gồm chân bài), cho qua <= 2.200 và Facebook", async () => {
    const img1 = "22222222-2222-4222-8222-222222222222";
    const vid1 = "11111111-1111-4111-8111-111111111111";
    const overBody = `${"a".repeat(2100)}\n\nHotline 0905123456 - ${"z".repeat(120)}`;
    const overLen = [...overBody].length;
    const formattedLen = String(overLen).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

    const { db: dbIgOver, calls: igCalls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "instagram", asset_ids: [img1] }],
      checks: [],
      assets: [{ id: img1, kind: "edited", mime_type: "image/jpeg" }] as unknown as { id: string }[],
    });
    await expect(
      submitDraftForApproval(dbIgOver, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: overBody, hashtags: [] }],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(`Bài + chân bài dài ${formattedLen}/2.200 ký tự trên Instagram: hãy rút gọn bài hoặc chân bài`);
    expect(igCalls.some((c) => c.op === "update" || c.op === "insert")).toBe(false);

    const { db: dbTtOver, calls: ttCalls } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "tiktok", asset_ids: [vid1] }],
      checks: [],
      assets: [{ id: vid1, kind: "video", mime_type: "video/mp4" }] as unknown as { id: string }[],
    });
    await expect(
      submitDraftForApproval(dbTtOver, MEMBER, {
        contentItemId: ITEM_ID,
        variants: [{ variantId: VAR_ID, body: overBody, hashtags: [] }],
        dismissedFlags: [],
      }),
    ).rejects.toThrow(`Bài + chân bài dài ${formattedLen}/2.200 ký tự trên TikTok: hãy rút gọn bài hoặc chân bài`);
    expect(ttCalls.some((c) => c.op === "update" || c.op === "insert")).toBe(false);

    // Không vượt 2.200 trên Instagram → cho qua bình thường
    const { db: dbIgOk } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "instagram", asset_ids: [img1] }],
      checks: [],
      assets: [{ id: img1, kind: "edited", mime_type: "image/jpeg" }] as unknown as { id: string }[],
    });
    const okIg = await submitDraftForApproval(dbIgOk, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: "a".repeat(2200), hashtags: [] }],
      dismissedFlags: [],
    });
    expect(okIg.status).toBe("pending_review");

    // Facebook chưa có giới hạn ký tự cứng trong code → vẫn cho qua
    const { db: dbFbOk } = fakeSubmitDb({
      item: { id: ITEM_ID, status: "draft" },
      variants: [{ ...baseVariant, channel: "facebook", asset_ids: [img1] }],
      checks: [],
      assets: [{ id: img1, kind: "edited", mime_type: "image/jpeg" }] as unknown as { id: string }[],
    });
    const okFb = await submitDraftForApproval(dbFbOk, MEMBER, {
      contentItemId: ITEM_ID,
      variants: [{ variantId: VAR_ID, body: overBody, hashtags: [] }],
      dismissedFlags: [],
    });
    expect(okFb.status).toBe("pending_review");
  });
});
