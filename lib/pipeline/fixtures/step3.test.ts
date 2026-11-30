// T12: kiểm fixture bước 3 (đầu ra THẬT của Gemini, lưu bằng scripts/chay-smart-plus.ts --buoc3 / --buoc3-nst).
// Không gọi Gemini.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({}), requireGeminiKey: () => "" }));

import { DEMO_KNOWLEDGE } from "@/lib/knowledge/demoChunks";
import { retrieveKnowledge } from "@/lib/knowledge/retrieve";
import type { Fact } from "../extractFacts";
import { verifyVariants, type RawVariant, type VariantDraft } from "../generateVariants";
import type { VariantSlot } from "../variantMatrix";
import { slotRef } from "../variantMatrix";

interface Step3Fixture {
  thinking_level: string;
  mode: "update" | "campaign";
  slots: VariantSlot[];
  knowledge_chunk_ids: string[];
  output: { variants: VariantDraft[] };
  flags: unknown[];
}

const read = <T,>(...p: string[]) => JSON.parse(readFileSync(path.join(__dirname, ...p), "utf8")) as T;
const smart = read<Step3Fixture>("smart-plus", "step3.json");
const nst = read<Step3Fixture>("nst", "step3.json");
const step1 = read<{ source: { published_date: string; title: string; url: string; text: string }; output: { facts: Fact[] } }>(
  "smart-plus",
  "step1.json",
);

/** VariantDraft (sau kiểm) → dạng Gemini trả, để chạy lại verifyVariants trên fixture. */
const toRaw = (v: VariantDraft): RawVariant => ({
  ...v,
  segment_id: v.segment_id ?? "",
  evidence: v.evidence.map((e) => ({ claim: e.claim, fact_id: e.fact_id ?? "", chunk_id: e.chunk_id ?? "" })),
});

describe("fixture bước 3 Smart+ (A4, TC-GEN-01 đến 04)", () => {
  const refs = smart.output.variants.map(slotRef);

  it("chạy ở LOW (D37), không cờ", () => {
    expect(smart.thinking_level).toBe("LOW");
    expect(smart.flags).toEqual([]);
  });

  it("D25: 1 FB, 1 IG, 4 email, 4 tin nhắn cho S1–S4; S5 không có bản", () => {
    expect(refs).toEqual([
      "facebook:public",
      "instagram:public",
      "email:S1",
      "email:S2",
      "email:S3",
      "email:S4",
      "message:S1",
      "message:S2",
      "message:S3",
      "message:S4",
    ]);
  });

  it("kiểm lại bằng code trên fixture: ID có thật, [Tên khách] giữ nguyên, nguồn + ngày, số có trong dữ kiện", () => {
    const knowledge = retrieveKnowledge(DEMO_KNOWLEDGE, { workspaceId: "ecomdy-demo", query: "x", today: "2026-11-30" });
    const knowledgeWithIds = {
      ...knowledge,
      chunks: DEMO_KNOWLEDGE.filter((c) => smart.knowledge_chunk_ids.includes(c.chunk_id)).map((c) => ({
        chunk_id: c.chunk_id,
        document_id: c.document_id,
        doc_type: c.doc_type,
        doc_title: c.doc_title,
        doc_version: c.doc_version,
        section: c.section ?? "",
        text: c.text,
        role: c.doc_type === "sample_post" ? ("voice_example" as const) : ("evidence" as const),
      })),
    };
    const r = verifyVariants(smart.output.variants.map(toRaw), {
      matrix: { slots: smart.slots, needs_expert_input: false, skipped_segments: [] },
      facts: step1.output.facts,
      knowledge: knowledgeWithIds,
      source: { title: step1.source.title, publisher: "TikTok Newsroom", published_date: step1.source.published_date, url: step1.source.url },
      sourceText: step1.source.text,
    });
    expect(r.flags).toEqual([]);
  });

  it("mọi bản có fact_ids_used và evidence", () => {
    for (const v of smart.output.variants) {
      expect(v.fact_ids_used.length, slotRef(v)).toBeGreaterThan(0);
      expect(v.evidence.length, slotRef(v)).toBeGreaterThan(0);
    }
  });

  it("số liệu đi kèm điều kiện: 52% có Ads Manager + 2024, 30% có Shop Ads + 2024", () => {
    for (const v of smart.output.variants) {
      if (v.text.includes("52%")) expect(v.text, slotRef(v)).toMatch(/Ads Manager[\s\S]*2024/);
      if (v.text.includes("30%")) expect(v.text, slotRef(v)).toMatch(/Shop Ads[\s\S]*2024/);
    }
  });
});

describe("fixture bước 3 Nắng Sân Trường Studio (B2, chế độ Chiến dịch)", () => {
  it("chạy ở LOW, 2 bài công khai, không cờ", () => {
    expect(nst.thinking_level).toBe("LOW");
    expect(nst.output.variants.map(slotRef)).toEqual(["facebook:public", "instagram:public"]);
    expect(nst.flags).toEqual([]);
  });

  it("bài mẫu điểm cao được truy xuất trước (D23); bằng chứng chỉ trỏ brief, không trỏ bài mẫu (RAG-04)", () => {
    expect(nst.knowledge_chunk_ids.indexOf("nst-sample-2")).toBeLessThan(nst.knowledge_chunk_ids.indexOf("nst-sample-1"));
    for (const v of nst.output.variants) {
      for (const e of v.evidence) expect(e.chunk_id).toBe("nst-brief-b1");
    }
  });

  it("ưu đãi khớp brief: 08/12–21/12/2026, giảm 10%, video 60 giây", () => {
    for (const v of nst.output.variants) {
      expect(v.text).toMatch(/08\/12/);
      expect(v.text).toMatch(/21\/12\/2026/);
      expect(v.text).toMatch(/10%/);
      expect(v.text).toMatch(/60 giây/);
    }
  });

  it("giọng NST, không tên studio thật: có \"NST\", hashtag thương hiệu demo", () => {
    for (const v of nst.output.variants) {
      expect(v.text).toMatch(/NST/);
      expect(v.hashtags).toContain("#NangSanTruongStudio");
    }
  });
});
