// Người giữ: Thùy (C12). D58 (Long chốt 04/12/2026, giấy 2.12): 10 luật Chặn bỏ qua được, lời giải thích uyển ngữ,
// bỏ bước nhóm khách cho Nắng Sân Trường Studio ở chế độ Chiến dịch.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { Membership } from "@/lib/types/db";
import { IMAGE_ISSUE_POLICY } from "@/lib/pipeline/analyzeImage";
import { toCheckRows } from "@/lib/pipeline/persist";
import { skipsSegmentStep } from "@/lib/pipeline/segments";
import { checkContent } from "./content";
import { variantFlagToCheck } from "./draftChecks";
import { HARD_PLATFORM_SPEC_RULE_IDS } from "./platform";
import { aiCheckToFlag, buildReachSensitiveWordingFlags } from "./reviewDrafts";
import type { CheckFlag } from "./types";

const MEMBER = { id: "m1", user_id: "u1", workspace_id: "ws-1", role: "editor", created_at: "" } as Membership;

function ai(type: "unsupported_claim" | "overgeneralization"): CheckFlag {
  return aiCheckToFlag({
    variant_ref: "facebook:public",
    type,
    severity: "block",
    overridable: false,
    rule_id: "",
    excerpt: "x",
    explanation: "",
    suggestion: "",
  });
}

describe("D58: 10 luật Chặn đổi sang bỏ qua được, giữ mức Chặn", () => {
  const flags: CheckFlag[] = [
    variantFlagToCheck({ variant_ref: "email:S5", code: "unknown_fact_id", message: "" }),
    variantFlagToCheck({ variant_ref: "email:S5", code: "unknown_chunk_id", message: "" }),
    variantFlagToCheck({ variant_ref: "email:S5", code: "voice_example_as_evidence", message: "" }),
    variantFlagToCheck({ variant_ref: "email:S5", code: "missing_source_date", message: "" }),
    variantFlagToCheck({ variant_ref: "email:S5", code: "number_not_in_sources", message: "" }),
    variantFlagToCheck({ variant_ref: "email:S5", code: "unexpected_variant", message: "" }),
    ai("unsupported_claim"),
    ai("overgeneralization"),
    checkContent("CCCD 001203004567").find((f) => f.rule_id === "CNT-03")!,
    { ...IMAGE_ISSUE_POLICY.sensitive_content, category: "image", evidence: "ảnh", suggestion: "" } as CheckFlag,
  ];

  it("đủ đúng 10 mã theo giấy 2.12", () => {
    expect(flags.map((f) => f.rule_id).sort()).toEqual(
      [
        "AI_OVERGENERALIZATION",
        "AI_UNSUPPORTED_CLAIM",
        "CNT-03",
        "IMG-SENSITIVE",
        "NUMBER_NOT_IN_SOURCES",
        "RAG_SAMPLE_AS_EVIDENCE",
        "RAG_UNKNOWN_CHUNK_ID",
        "RAG_UNKNOWN_FACT_ID",
        "SOURCE_DATE_MISSING",
        "VAR_NOT_IN_MATRIX",
      ].sort(),
    );
  });

  it("mỗi mã vẫn là Chặn, bỏ qua được, không thuộc nhóm chặn cứng", () => {
    for (const f of flags) {
      expect(f, f.rule_id).toMatchObject({ severity: "block", overridable: true });
      expect(HARD_PLATFORM_SPEC_RULE_IDS.has(f.rule_id), f.rule_id).toBe(false);
    }
  });

  it("DB lưu giá trị mới: dòng checks có overridable = true", () => {
    const rows = toCheckRows(MEMBER, "v1", flags);
    expect(rows.every((r) => r.overridable === true && r.severity === "block")).toBe(true);
  });

  it("mã chặn cứng quy cách API vẫn không bỏ qua được", () => {
    const [row] = toCheckRows(MEMBER, "v1", [
      { rule_id: "IG_CAPTION_LENGTH", category: "platform_spec", severity: "block", evidence: "", explanation: "", suggestion: "", overridable: true },
    ]);
    expect(row.overridable).toBe(false);
  });
});

describe("D58: lời giải thích REACH_SENSITIVE_WORDING không theo kiểu né bộ lọc", () => {
  const text = "Nếu bạn có ý định tự tử, hãy gọi người thân ngay.";
  const [flag] = buildReachSensitiveWordingFlags(text, [
    { id: "c1", variant_ref: "facebook:public", rule_id: "CNT-01", evidence: '"tự tử"', context: text },
  ]);

  it("vẫn có cờ và cặp thay từ trang trọng", () => {
    expect(flag).toBeDefined();
    expect(flag.suggestion).toContain('"tự tử" →');
  });

  it("không còn chữ 'né bộ lọc', 'an toàn phân phối', 'bộ lọc'", () => {
    const all = `${flag.explanation} ${flag.suggestion}`.toLocaleLowerCase("vi");
    expect(all).not.toContain("né bộ lọc");
    expect(all).not.toContain("an toàn phân phối");
    expect(all).not.toContain("bộ lọc");
    expect(flag.explanation).toContain("trang trọng");
  });
});

describe("D58: kịch bản B Nắng Sân Trường Studio, chế độ Chiến dịch tắt bước nhóm khách", () => {
  it("Nắng Sân Trường Studio + Chiến dịch → bỏ bước nhóm khách", () => {
    expect(skipsSegmentStep("nang-san-truong-studio", "campaign")).toBe(true);
  });
  it("Nắng Sân Trường Studio + Cập nhật → vẫn chạy", () => {
    expect(skipsSegmentStep("nang-san-truong-studio", "update")).toBe(false);
  });
  it("Ecomdy giữ nguyên ở cả 2 chế độ", () => {
    expect(skipsSegmentStep("ecomdy-demo", "campaign")).toBe(false);
    expect(skipsSegmentStep("ecomdy-demo", "update")).toBe(false);
  });
});
