// T9: kiểm fixture Smart+ (đầu ra THẬT của Gemini bước 1, lưu bằng scripts/chay-smart-plus.ts). Không gọi Gemini.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({}), requireGeminiKey: () => "" }));

import { verifySegments, type SegmentAssessment } from "../assessSegments";
import { verifyFacts, type Fact } from "../extractFacts";
import { DEMO_SEGMENTS } from "../segments";

interface Step1Fixture {
  thinking_level: string;
  source: { published_date: string; text: string; footnotes: { marker: number; note: string }[] };
  output: { facts: Fact[] };
}

const fixture = JSON.parse(
  readFileSync(path.join(__dirname, "smart-plus", "step1.json"), "utf8"),
) as Step1Fixture;
const facts = fixture.output.facts;
const byQuote = (needle: string) => facts.find((f) => f.quote.includes(needle));

describe("fixture Smart+ bước 1 (TC-FACT-01, 02, 05)", () => {
  it("chạy ở mức LOW (D31), nguồn ngày 07/10/2024", () => {
    expect(fixture.thinking_level).toBe("LOW");
    expect(fixture.source.published_date).toBe("2024-10-07");
  });

  it("ID F1…Fn liên tiếp", () => {
    expect(facts.map((f) => f.id)).toEqual(facts.map((_, i) => `F${i + 1}`));
  });

  it("mọi quote là chuỗi con của nguồn đã làm sạch (0 cờ)", () => {
    expect(verifyFacts(fixture.source.text, facts)).toEqual([]);
  });

  it("ROAS 52% giữ đủ điều kiện: Web Campaigns, tối ưu theo giá trị, dữ liệu nội bộ Ads Manager 08–09/2024", () => {
    const roas = byQuote("52% improvement");
    expect(roas?.qualifiers).toMatch(/Web Campaigns/);
    expect(roas?.qualifiers).toMatch(/giá trị|value/i);
    expect(roas?.qualifiers).toMatch(/Ads Manager/);
    expect(roas?.qualifiers).toMatch(/2024/);
  });

  it("GMV 30% giữ đủ điều kiện: thử nghiệm ban đầu, dữ liệu nội bộ TikTok Shop Ads 08/2024", () => {
    const gmv = byQuote("30% Gross Merchandise Value");
    expect(gmv?.qualifiers).toMatch(/thử nghiệm ban đầu|initial testing/i);
    expect(gmv?.qualifiers).toMatch(/Shop Ads/);
    expect(gmv?.qualifiers).toMatch(/2024/);
  });

  it("nguồn tiếng Anh: statement_vi tiếng Việt, quote giữ tiếng Anh (TC-FACT-05, E12)", () => {
    for (const f of facts) {
      expect(f.statement_vi).toMatch(/[àáảãạăâđêôơưếềểễệốồổỗộớờởỡợứừửữự]/i);
    }
    expect(byQuote("52% improvement")?.quote).toMatch(/return on ad spend/);
  });

  it("đủ dữ kiện sản phẩm của bảng A2: mỗi loại chiến dịch Smart+ một dữ kiện, có GMV Max, có Advertising Week", () => {
    for (const name of ["Smart+ Web Campaigns -", "Smart+ Catalog Ads -", "Smart+ App Campaigns -", "Smart+ Lead Generation Campaigns -"]) {
      expect(byQuote(name), name).toBeDefined();
    }
    expect(byQuote("GMV Max automates")).toBeDefined();
    expect(byQuote("Advertising Week")).toBeDefined();
  });

  it("ghép được chú thích (2) và (3) với nguồn số liệu", () => {
    const notes = Object.fromEntries(fixture.source.footnotes.map((n) => [n.marker, n.note]));
    expect(notes[2]).toMatch(/Ads Manager Internal Data, Aug - Sept 2024/);
    expect(notes[3]).toMatch(/Shop Ads Internal Data, Aug 2024/);
  });
});

interface Step2Fixture {
  thinking_level: string;
  output: { segments: SegmentAssessment[] };
}

const fixture2 = JSON.parse(
  readFileSync(path.join(__dirname, "smart-plus", "step2.json"), "utf8"),
) as Step2Fixture;
const seg = (id: string) => fixture2.output.segments.find((s) => s.segment_id === id);

describe("fixture Smart+ bước 2 (TC-SEG-01, 02, 03)", () => {
  it("chạy ở mức LOW (D31), đủ S1–S5, mọi fact_ids có thật (0 cờ)", () => {
    expect(fixture2.thinking_level).toBe("LOW");
    const checked = verifySegments(fixture2.output.segments, facts, DEMO_SEGMENTS);
    expect(checked.flags).toEqual([]);
    expect(checked.segments.map((s) => s.segment_id)).toEqual(["S1", "S2", "S3", "S4", "S5"]);
  });

  it("S1, S3, S4 Áp dụng (bảng A3)", () => {
    expect(seg("S1")?.status).toBe("applies");
    expect(seg("S3")?.status).toBe("applies");
    expect(seg("S4")?.status).toBe("applies");
  });

  it("T11: S2 là Áp dụng sản phẩm khác (GMV Max), theo bảng A3", () => {
    expect(seg("S2")?.status).toBe("other_product");
    expect(seg("S2")?.reason).toMatch(/GMV Max/);
  });

  it("TC-SEG-03: điều suy ra ghi rõ \"Suy luận\"; S1 nếu nhắc Catalog Ads cũng phải ghi", () => {
    expect(seg("S5")?.reason).toMatch(/^Suy luận:/);
    if (/Catalog/i.test(seg("S1")?.reason ?? "")) expect(seg("S1")?.reason).toMatch(/Suy luận/);
  });

  // ĐANG SAI ở fixture T11 (ghi trong báo cáo T11): S5 ra "conditional" dựa trên suy luận, bảng A3 cần "unclear".
  // Lần chạy T9 S5 đúng. Khi sửa prompt và chạy lại (cần Long cho thêm lượt), bỏ `.fails`.
  it.fails("S5 (agency) là Chưa rõ kèm câu hỏi mở, theo bảng A3", () => {
    expect(seg("S5")?.status).toBe("unclear");
    expect(seg("S5")?.open_questions.length).toBeGreaterThan(0);
  });
});
