// T3/T4: lưu Source + Fact bằng DB giả lập (không gọi Supabase thật).
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Membership } from "@/lib/types/db";
import type { Fact } from "./extractFacts";
import { saveSourceAndFacts, toDateOrNull, toFactRows, toSourceRow, type SourceInput } from "./persist";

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
