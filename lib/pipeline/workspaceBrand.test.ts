import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BusinessInputSchema, type AiProfile } from "./businessProfileSchema";
import { DEMO_SEGMENTS } from "./segments";
import { loadStoredBusinessProfile, resolveWorkspaceBrand, type StoredBusinessProfile } from "./workspaceBrand";

const INPUT = BusinessInputSchema.parse({
  brandName: "Nắng Sân Trường Studio",
  industry: "photography_events",
  products: "Chụp ảnh kỷ yếu",
});
const AI: AiProfile = {
  summary: "Studio chụp kỷ yếu.",
  personality: ["Ấm áp"],
  audience: { buyer: "Đại diện lớp", user: "Học sinh lớp 12", note: "Nhắm đại diện lớp." },
  segments: [{ code: "S1", name: "Lớp 12", criteria: "Sắp tốt nghiệp" }],
  voice: { selfName: "NST", readerName: "các bạn", style: ["Câu ngắn"] },
  bannedTerms: ["rẻ nhất"],
  bannedTopics: [],
  industryCautions: [],
  defaultCta: "Nhắn NST nhé.",
  suggestedHashtags: ["#NangSanTruongStudio"],
  wordLimits: { facebook: { min: 60, max: 120 }, instagram: { max: 60 } },
};
const stored = (p: Partial<StoredBusinessProfile>): StoredBusinessProfile => ({
  input: INPUT,
  ai: AI,
  status: "confirmed",
  model: "gemini-4-hydrogen",
  generatedAt: null,
  confirmedAt: null,
  ...p,
});

describe("resolveWorkspaceBrand", () => {
  it("hồ sơ đã xác nhận → dùng hồ sơ (kể cả nhóm khách của hồ sơ)", () => {
    const ws = resolveWorkspaceBrand("nang-san-truong-studio", stored({}))!;
    expect(ws.source).toBe("profile");
    expect(ws.brand.banned_terms).toEqual(["rẻ nhất"]);
    expect(ws.segments).toEqual([{ id: "S1", name: "Lớp 12", criteria: "Sắp tốt nghiệp" }]);
  });
  it("hồ sơ mới là bản nháp AI → chưa dùng, rơi về hồ sơ mẫu", () => {
    expect(resolveWorkspaceBrand("ecomdy-demo", stored({ status: "draft" }))?.source).toBe("demo");
  });
  it("hồ sơ mẫu: không còn từ cấm viết cứng; Ecomdy giữ 5 nhóm mẫu, Nắng Sân Trường Studio không có nhóm khách", () => {
    const eco = resolveWorkspaceBrand("ecomdy-demo", stored({ status: "none", ai: null }))!;
    expect(eco.brand.banned_terms).toEqual([]);
    expect(eco.segments).toBe(DEMO_SEGMENTS);
    expect(resolveWorkspaceBrand("nang-san-truong-studio", stored({ status: "none" }))!.segments).toEqual([]);
  });
  it("workspace mới chưa có hồ sơ mẫu và chưa xác nhận hồ sơ → null (màn hình nhắc tạo hồ sơ)", () => {
    expect(resolveWorkspaceBrand("workspace-moi", stored({ status: "none" }))).toBeNull();
  });
});

function fakeDb(result: { data: unknown; error: unknown }) {
  const calls: Array<[string, unknown]> = [];
  const q = {
    select: vi.fn(() => q),
    eq: vi.fn((c: string, v: unknown) => (calls.push([c, v]), q)),
    maybeSingle: vi.fn(async () => result),
  };
  return { db: { from: vi.fn(() => q) } as unknown as SupabaseClient, calls };
}

describe("loadStoredBusinessProfile", () => {
  it("lọc theo workspace_id, đọc đúng hồ sơ đã xác nhận", async () => {
    const { db, calls } = fakeDb({
      data: { business_input: INPUT, ai_profile: AI, profile_status: "confirmed", profile_model: "m", generated_at: null, confirmed_at: "2026-12-06T05:00:00Z" },
      error: null,
    });
    const s = await loadStoredBusinessProfile(db, "ws-1");
    expect(calls).toEqual([["workspace_id", "ws-1"]]);
    expect(s.status).toBe("confirmed");
    expect(s.input?.brandName).toBe("Nắng Sân Trường Studio");
  });
  it("chưa chạy migration (lỗi cột) hoặc hồ sơ AI hỏng → rỗng", async () => {
    expect((await loadStoredBusinessProfile(fakeDb({ data: null, error: { message: "column does not exist" } }).db, "ws")).status).toBe("none");
    const bad = await loadStoredBusinessProfile(
      fakeDb({ data: { business_input: INPUT, ai_profile: { summary: 1 }, profile_status: "confirmed" }, error: null }).db,
      "ws",
    );
    expect(bad.status).toBe("none");
  });
});
