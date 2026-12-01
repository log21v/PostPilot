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
  saveChecks,
  saveDraftItem,
  saveSourceAndFacts,
  toCheckRows,
  toDateOrNull,
  toFactRows,
  toSourceRow,
  toVariantRows,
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
