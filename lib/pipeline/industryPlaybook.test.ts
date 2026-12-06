import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { INDUSTRIES } from "./businessProfileSchema";
import { DEMO_BRANDS } from "./brand";
import { buildGenerateVariantsSystemInstruction } from "./generateVariants";
import { checkAiTone } from "./humanizerVi";
import {
  buildIndustryProfileGuidance,
  buildIndustryWritingGuidance,
  funnelForGoals,
  industryPlaybookFor,
} from "./industryPlaybook";
import { INDUSTRY_PLAYBOOK_DATA } from "./industryPlaybookData";

describe("QC 07/12 — văn phong 14 ngành (bộ dữ liệu Long gửi)", () => {
  it("mọi ngành trong Hồ sơ DN (trừ Khác) đều có dữ liệu", () => {
    for (const ind of INDUSTRIES) {
      if (ind.id === "other") expect(industryPlaybookFor(ind.id)).toBeNull();
      else expect(industryPlaybookFor(ind.id), ind.id).not.toBeNull();
    }
  });

  it("dữ liệu đã gọt: không còn link, tag bạn bè, emoji, tên nền tảng mạng xã hội hay sàn khác", () => {
    const all = JSON.stringify(INDUSTRY_PLAYBOOK_DATA.industries);
    expect(all).not.toMatch(/https?:\/\/|www\.|\btag bạn|gắn thẻ/i);
    expect(all).not.toMatch(/\p{Extended_Pictographic}/u);
    for (const p of Object.values(INDUSTRY_PLAYBOOK_DATA.industries)) {
      for (const h of p.hooks) expect(h.text).not.toMatch(/facebook|instagram|youtube|shopee|lazada|zalo/i);
    }
  });

  it("mục tiêu → tầng phễu: doanh số là tầng chốt, khách tiềm năng là tầng cân nhắc, nhận diện là tầng đầu", () => {
    expect(funnelForGoals(["awareness"])).toBe("tofu");
    expect(funnelForGoals(["awareness", "leads"])).toBe("mofu");
    expect(funnelForGoals(["community", "sales"])).toBe("bofu");
    expect(funnelForGoals([])).toBeNull();
  });

  it("khối viết bài: có giọng ngành, nỗi ngại, từ tránh, tuân thủ ngành nhạy cảm, câu móc chỉ học cấu trúc, lời kêu gọi theo phễu", () => {
    const g = buildIndustryWritingGuidance({ industryId: "beauty_spa", goals: ["leads"] });
    expect(g).toContain("VĂN PHONG NGÀNH");
    expect(g).toContain("xưng hô theo hồ sơ thương hiệu");
    expect(g).toContain("Người đọc thường còn băn khoăn");
    expect(g).toContain("Tuân thủ ngành");
    expect(g).toContain("KHÔNG chép con số");
    expect(g).toContain("nhắn tin cho trang");
    expect(g).toContain("Chống văn sáo");
    expect(buildIndustryWritingGuidance({ industryId: "other", goals: [] })).toBe("");
  });

  it("AI sửa 1 bài TikTok chỉ thấy câu móc TikTok", () => {
    const g = buildIndustryWritingGuidance({ industryId: "food_beverage", channel: "tiktok" });
    expect(g).toContain("[TikTok]");
    expect(g).not.toContain("[Facebook]");
  });

  it("khối lập hồ sơ: có từ cần tránh của ngành để AI đưa vào Từ không dùng", () => {
    const g = buildIndustryProfileGuidance("food_beverage");
    expect(g).toContain("DỮ LIỆU VĂN PHONG NGÀNH");
    expect(g).toContain("Từ không dùng");
    expect(g).toContain("Ngon bá cháy");
    expect(buildIndustryProfileGuidance(undefined)).toBe("");
  });

  it("prompt viết bài của thương hiệu có ngành chứa khối văn phong ngành", () => {
    const sys = buildGenerateVariantsSystemInstruction({
      brand: DEMO_BRANDS["nang-san-truong-studio"],
      mode: "campaign",
      facts: [],
      matrix: { channels: ["facebook"], segments: [] },
      source: { title: "t", url: "", publisher: "", published_date: "" },
    } as unknown as Parameters<typeof buildGenerateVariantsSystemInstruction>[0]);
    expect(sys).toContain("VĂN PHONG NGÀNH");
  });

  it("luật giọng AI bắt câu mở bài sáo của bộ dữ liệu", () => {
    expect(checkAiTone("Trong bối cảnh hiện nay, nhiều lớp chọn chụp kỷ yếu sớm.")[0]?.rule_id).toBe("VOICE_AI_TONE");
    expect(checkAiTone("Không thể phủ nhận rằng mùa kỷ yếu rất bận.")).toHaveLength(1);
    expect(checkAiTone("Lớp đặt cọc trước 21/12 được giảm 10%.")).toEqual([]);
  });
});
