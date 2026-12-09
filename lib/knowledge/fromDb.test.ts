// RAG-SQL: đọc kho tri thức từ DB (client Supabase giả lập). Không gọi DB thật.
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

import { loadKnowledge, MAX_DB_CHUNKS, toChunkInput, vnDate, type ChunkRow } from "./fromDb";

const WS = "11111111-1111-1111-1111-111111111111";
const NOW = new Date("2026-12-03T03:00:00Z"); // 10:00 giờ VN

function doc(over: Partial<NonNullable<ChunkRow["knowledge_documents"]>> = {}) {
  return {
    id: "d1",
    type: "brief" as const,
    title: "Giữ nắng sớm — Mở lịch kỷ yếu mùa 2027",
    status: "approved" as const,
    version: 1,
    effective_from: null,
    effective_until: null,
    engagement_score: null,
    ...over,
  };
}
function row(id: string, text: string, d = doc(), section: string | null = d.title): ChunkRow {
  return { id, document_id: d.id, workspace_id: WS, section, text, knowledge_documents: d };
}

/** Client giả: ghi lại các bước truy vấn, trả `data`/`error` cho lời gọi cuối (`limit`). */
function fakeDb(result: { data?: unknown; error?: { message: string } | null; throws?: boolean }) {
  const calls: Array<[string, ...unknown[]]> = [];
  const q = {
    select: (...a: unknown[]) => (calls.push(["select", ...a]), q),
    eq: (...a: unknown[]) => (calls.push(["eq", ...a]), q),
    limit: async (...a: unknown[]) => {
      calls.push(["limit", ...a]);
      if (result.throws) throw new Error("mạng lỗi");
      return { data: result.data ?? null, error: result.error ?? null };
    },
  };
  const db = { from: (t: string) => (calls.push(["from", t]), q) } as unknown as SupabaseClient;
  return { db, calls };
}

describe("loadKnowledge (RAG-SQL)", () => {
  it("lọc workspace_id của Membership ngay trong truy vấn, có trần số đoạn", async () => {
    const { db, calls } = fakeDb({ data: [row("c1", "Lớp đặt cọc được giữ ngày chụp kỷ yếu.")] });
    await loadKnowledge(db, { workspace_id: WS }, { workspaceSlug: "nang-san-truong-studio", query: "kỷ yếu", now: NOW });
    expect(calls).toContainEqual(["from", "knowledge_chunks"]);
    expect(calls).toContainEqual(["eq", "workspace_id", WS]);
    expect(calls).toContainEqual(["limit", MAX_DB_CHUNKS]);
    const select = calls.find((c) => c[0] === "select")?.[1] as string;
    expect(select).toContain("knowledge_documents!inner(");
  });

  it("có dữ liệu → source 'db', trả đoạn khớp câu hỏi kèm tên tài liệu đã tra", async () => {
    const guide = doc({ id: "d2", type: "brand_guide", title: "Giọng văn NST" });
    const { db } = fakeDb({
      data: [row("c1", "Lớp đặt cọc 08/12–21/12 được giữ ngày chụp kỷ yếu."), row("c2", "Xưng tụi mình.", guide)],
    });
    const r = await loadKnowledge(db, { workspace_id: WS }, { workspaceSlug: "x", query: "Mở lịch ky yeu 2027", now: NOW });
    expect(r.source).toBe("db");
    expect(r.result.workspace_id).toBe(WS);
    expect(r.result.chunks.map((c) => [c.chunk_id, c.doc_title])).toEqual([
      ["c1", "Giữ nắng sớm — Mở lịch kỷ yếu mùa 2027"],
      ["c2", "Giọng văn NST"],
    ]);
    expect(r.result.no_evidence_found).toBe(false);
  });

  it("bỏ tài liệu nháp/thu hồi và đã hết hạn (theo giờ VN)", async () => {
    const { db } = fakeDb({
      data: [
        row("draft", "kỷ yếu nháp", doc({ id: "d3", status: "draft" })),
        row("old", "kỷ yếu cũ", doc({ id: "d4", effective_until: "2026-12-02T16:59:59+00:00" })), // 02/12 23:59 VN
        row("ok", "kỷ yếu còn hạn", doc({ id: "d5", effective_until: "2026-12-21T16:59:59+00:00" })),
      ],
    });
    const r = await loadKnowledge(db, { workspace_id: WS }, { workspaceSlug: "x", query: "kỷ yếu", now: NOW });
    expect(r.source).toBe("db");
    expect(r.result.selected_chunk_ids).toEqual(["ok"]);
    expect(r.result.filtered_out).toEqual({ draft_or_revoked: 1, expired_or_not_started: 1 });
  });

  it("bài mẫu xếp theo điểm tương tác (numeric trả về dạng chuỗi), chỉ làm mẫu giọng văn", async () => {
    const s = (id: string, score: string) => row(id, `bài ${id}`, doc({ id, type: "sample_post", title: `Bài ${id}`, engagement_score: score }));
    const { db } = fakeDb({ data: [s("a", "1.00"), s("b", "42.00"), s("c", "6.00")] });
    const r = await loadKnowledge(db, { workspace_id: WS }, { workspaceSlug: "x", query: "gì đó", now: NOW });
    const samples = r.result.chunks.filter((c) => c.role === "voice_example");
    expect(samples.map((c) => [c.chunk_id, c.engagement_score])).toEqual([
      ["b", 42],
      ["c", 6],
    ]);
  });

  it("bảng rỗng → dùng bộ mẫu theo slug, đánh dấu 'demo'", async () => {
    const { db } = fakeDb({ data: [] });
    const r = await loadKnowledge(db, { workspace_id: WS }, { workspaceSlug: "ecomdy-demo", query: "Smart+", now: NOW });
    expect(r.source).toBe("demo");
    expect(r.result.workspace_id).toBe("ecomdy-demo");
    expect(r.result.chunks.length).toBeGreaterThan(0);
  });

  it("DB trả lỗi hoặc ném lỗi → bộ mẫu, không làm hỏng bước viết bài", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const res of [{ error: { message: "permission denied" } }, { throws: true }]) {
      const { db } = fakeDb(res);
      const r = await loadKnowledge(db, { workspace_id: WS }, { workspaceSlug: "ecomdy-demo", query: "Smart+", now: NOW });
      expect(r.source).toBe("demo");
    }
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it("workspace có tài liệu nhưng toàn bản nháp → vẫn là 'db', không lấy bộ mẫu của ai khác", async () => {
    const { db } = fakeDb({ data: [row("draft", "kỷ yếu", doc({ status: "draft" }))] });
    const r = await loadKnowledge(db, { workspace_id: WS }, { workspaceSlug: "ecomdy-demo", query: "kỷ yếu", now: NOW });
    expect(r.source).toBe("db");
    expect(r.result.chunks).toEqual([]);
  });
});

describe("toChunkInput / vnDate", () => {
  it("mốc giờ UTC đổi sang ngày VN", () => {
    expect(vnDate("2026-12-21T16:59:59+00:00")).toBe("2026-12-21");
    expect(vnDate("2026-12-21T17:00:00+00:00")).toBe("2026-12-22");
  });

  it("section trùng tên tài liệu thì bỏ; thiếu tài liệu hoặc chữ rỗng thì bỏ hàng", () => {
    expect(toChunkInput(row("c1", "abc"))?.section).toBeUndefined();
    expect(toChunkInput(row("c1", "abc", doc(), "Giá"))?.section).toBe("Giá");
    expect(toChunkInput({ ...row("c1", "abc"), knowledge_documents: null })).toBeNull();
    expect(toChunkInput(row("c1", "  "))).toBeNull();
  });

  it("nhận tài liệu dạng mảng (kiểu trả của PostgREST)", () => {
    const r = row("c1", "abc");
    expect(toChunkInput({ ...r, knowledge_documents: [doc()] })?.doc_type).toBe("brief");
  });
});

describe("loadKnowledge: tạo client lỗi", () => {
  it("hàm tạo client ném lỗi (thiếu biến môi trường) → bộ mẫu", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await loadKnowledge(
      () => {
        throw new Error("supabaseUrl is required.");
      },
      { workspace_id: WS },
      { workspaceSlug: "ecomdy-demo", query: "Smart+", now: NOW },
    );
    expect(r.source).toBe("demo");
    spy.mockRestore();
  });
});
