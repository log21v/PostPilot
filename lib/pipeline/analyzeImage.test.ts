// MT-P3a (D51): đọc ảnh bằng Gemini giả lập. Không gọi Gemini thật, không dùng ảnh người thật (D36):
// "ảnh" ở đây chỉ là vài byte giả, đủ để kiểm việc truyền base64.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({ GEMINI_MODEL: "test-model" }),
  requireGeminiKey: () => {
    throw new Error("Test không được gọi Gemini thật");
  },
}));

import { ImageAnalysisSchema } from "@/lib/types/image";
import { analyzeImage, issuesToFlags, normalizeRegions } from "./analyzeImage";
import { GeminiError, type GenerateFn } from "./gemini";
import type { GeminiAttempt } from "./timing";

const IMAGE = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const BASE = { image: IMAGE, mimeType: "image/jpeg" as const, channel: "instagram" as const };
const fast = { sleep: async () => {}, cache: false };

const okJson = (over: Partial<{ regions: unknown[]; issues: unknown[] }> = {}) =>
  JSON.stringify({
    regions: [{ label: "subject", x: 0.2, y: 0.1, w: 0.5, h: 0.6, must_keep: true }],
    issues: [],
    ...over,
  });
const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

describe("MT-P3a analyzeImage (D51)", () => {
  it("mặc định dùng model rà soát gemini-4-hydrogen, gửi ảnh base64 đúng mimeType, trả đúng hợp đồng", async () => {
    const generate = vi.fn<GenerateFn>(async () => okJson());
    const r = await analyzeImage(BASE, { ...fast, generate });

    expect(generate).toHaveBeenCalledTimes(1);
    const args = generate.mock.calls[0][0];
    expect(args.model).toBe("gemini-4-hydrogen");
    expect(args.images).toEqual([{ mimeType: "image/jpeg", data: IMAGE.toString("base64") }]);
    expect(args.prompt).toContain("Instagram");
    expect(ImageAnalysisSchema.safeParse(r).success).toBe(true);
    expect(r).toEqual({
      regions: [{ label: "subject", x: 0.2, y: 0.1, w: 0.5, h: 0.6, must_keep: true }],
      flags: [],
      model: "gemini-4-hydrogen",
      usedFallback: false,
    });
  });

  it("kênh Facebook không nhắc cắt 4:5", async () => {
    const generate = vi.fn<GenerateFn>(async () => okJson());
    await analyzeImage({ ...BASE, channel: "facebook" }, { ...fast, generate });
    expect(generate.mock.calls[0][0].prompt).toContain("Facebook");
    expect(generate.mock.calls[0][0].prompt).not.toContain("4:5");
  });

  for (const status of [503, 429]) {
    it(`Hydrogen trả ${status} → chuyển sang gemini-3.8-flash, usedFallback = true`, async () => {
      const generate = vi.fn<GenerateFn>().mockRejectedValueOnce(httpError(status)).mockResolvedValueOnce(okJson());
      const attempts: GeminiAttempt[] = [];
      const r = await analyzeImage(BASE, { ...fast, generate, onAttempt: (a) => attempts.push(a) });
      expect(r).toMatchObject({ model: "gemini-3.8-flash", usedFallback: true });
      expect(generate.mock.calls.map((c) => c[0].model)).toEqual(["gemini-4-hydrogen", "gemini-3.8-flash"]);
      expect(attempts.map((a) => a.model)).toEqual(["gemini-4-hydrogen", "gemini-3.8-flash"]);
    });
  }

  it("cả 2 model lỗi → ném GeminiError (Ngân cắt giữa, hiện 'chưa kiểm được nội dung ảnh')", async () => {
    const generate = vi.fn<GenerateFn>().mockRejectedValue(httpError(400));
    await expect(analyzeImage(BASE, { ...fast, generate })).rejects.toBeInstanceOf(GeminiError);
  });

  it("signal đã hủy → ném lỗi, không gọi Gemini", async () => {
    const generate = vi.fn<GenerateFn>(async () => okJson());
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(analyzeImage({ ...BASE, signal: ctrl.signal }, { ...fast, generate })).rejects.toBeInstanceOf(
      GeminiError,
    );
    expect(generate).not.toHaveBeenCalled();
  });

  it("signal hủy giữa chừng → dừng ngay, không chờ Gemini trả", async () => {
    const ctrl = new AbortController();
    const generate = vi.fn<GenerateFn>(
      () =>
        new Promise<string>((resolve) => {
          ctrl.abort();
          setTimeout(() => resolve(okJson()), 50);
        }),
    );
    await expect(analyzeImage({ ...BASE, signal: ctrl.signal }, { ...fast, generate })).rejects.toThrow(
      /hết thời gian/,
    );
  });

  it("ảnh rỗng → ném lỗi, không gọi Gemini", async () => {
    const generate = vi.fn<GenerateFn>(async () => okJson());
    await expect(analyzeImage({ ...BASE, image: Buffer.alloc(0) }, { ...fast, generate })).rejects.toBeInstanceOf(
      GeminiError,
    );
    expect(generate).not.toHaveBeenCalled();
  });

  it("vấn đề ảnh → cờ IMG- đúng CheckFlag, mức do code quyết, gộp cùng loại", async () => {
    const generate = vi.fn<GenerateFn>(async () =>
      okJson({
        issues: [
          { type: "other_brand_mark", evidence: "góc phải dưới, hình mờ chữ" },
          { type: "other_brand_mark", evidence: "áo có logo lạ" },
          { type: "identifiable_minor", evidence: "hàng đầu, 3 bạn nhỏ nhìn rõ mặt" },
          { type: "sensitive_content", evidence: "giữa ảnh" },
          { type: "low_quality", evidence: "ảnh tối" },
        ],
      }),
    );
    const r = await analyzeImage(BASE, { ...fast, generate });
    const byId = Object.fromEntries(r.flags.map((f) => [f.rule_id, f]));
    expect(r.flags).toHaveLength(4);
    expect(byId["IMG-OTHER-BRAND"]).toMatchObject({
      category: "image",
      severity: "review",
      overridable: true,
      detected_by: "gemini",
      evidence: "góc phải dưới, hình mờ chữ; áo có logo lạ",
    });
    expect(byId["IMG-MINOR-FACE"]).toMatchObject({ severity: "review", overridable: true });
    expect(byId["IMG-SENSITIVE"]).toMatchObject({ severity: "block", overridable: true });
    expect(byId["IMG-LOW-QUALITY"]).toMatchObject({ severity: "info" });
    // Lời giải thích hiện cho người dùng không lộ mã kỹ thuật.
    for (const f of r.flags) expect(`${f.explanation} ${f.suggestion}`).not.toMatch(/IMG-|rule_id|\d{3}/);
  });

  it("vấn đề ảnh chính sách mới (before/after, cận cảnh/hở hang, y khoa, UI giả, watermark nền tảng khác) → mức review, overridable, có nguồn, 1 lời gọi", async () => {
    const generate = vi.fn<GenerateFn>(async () =>
      okJson({
        issues: [
          { type: "before_after", evidence: "chia đôi khung hình so sánh vóc dáng" },
          { type: "body_closeup_or_revealing", evidence: "cận cảnh vùng bụng" },
          { type: "medical_shock", evidence: "kim tiêm gần mặt" },
          { type: "fake_ui", evidence: "nút Play giả ở giữa ảnh" },
          { type: "other_platform_watermark", evidence: "logo TikTok góc dưới phải" },
        ],
      }),
    );
    const r = await analyzeImage(BASE, { ...fast, generate });
    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls[0][0].systemInstruction).toContain("before_after");
    expect(generate.mock.calls[0][0].systemInstruction).toContain("other_platform_watermark");
    expect(ImageAnalysisSchema.safeParse(r).success).toBe(true);
    expect(r.flags.map((f) => f.rule_id)).toEqual([
      "IMG-BEFORE-AFTER",
      "IMG-BODY-REVEALING",
      "IMG-MEDICAL-SHOCK",
      "IMG-FAKE-UI",
      "IMG-PLATFORM-WATERMARK",
    ]);
    for (const f of r.flags) {
      expect(f).toMatchObject({ category: "image", severity: "review", overridable: true, detected_by: "gemini" });
      expect(f.policy_source).toContain("docs/chinh-sach/");
      expect(`${f.explanation} ${f.suggestion}`).not.toMatch(/IMG-|rule_id|\d{3}/);
    }
  });

  it("Gemini trả JSON sai schema → ném lỗi", async () => {
    const generate = vi.fn<GenerateFn>(async () => JSON.stringify({ regions: [{ label: "face" }], issues: [] }));
    await expect(analyzeImage(BASE, { ...fast, generate })).rejects.toBeInstanceOf(GeminiError);
  });

  it("hỗ trợ description tùy chọn (tương thích ngược), làm sạch và cắt tối đa 600 ký tự", async () => {
    expect(
      ImageAnalysisSchema.safeParse({
        regions: [],
        flags: [],
        model: "gemini-4-hydrogen",
        usedFallback: false,
      }).success,
    ).toBe(true);

    expect(
      ImageAnalysisSchema.safeParse({
        regions: [],
        flags: [],
        description: "Nhóm bạn chụp ảnh hậu trường dưới nắng sân trường với máy ảnh và đạo cụ.",
        model: "gemini-4-hydrogen",
        usedFallback: false,
      }).success,
    ).toBe(true);

    const longDesc = `  Cảnh hậu trường buổi chụp ngoài trời.\n\t${"a".repeat(700)}  `;
    const generate = vi.fn<GenerateFn>(async () =>
      JSON.stringify({ regions: [], issues: [], description: longDesc }),
    );
    const r = await analyzeImage(BASE, { ...fast, generate });
    expect(r.description).toBeDefined();
    expect(r.description!.length).toBeLessThanOrEqual(600);
    expect(r.description).toMatch(/^Cảnh hậu trường buổi chụp ngoài trời\. a+$/);
  });
});

describe("normalizeRegions", () => {
  it("kẹp tọa độ vào 0..1, cắt vùng tràn mép, bỏ vùng rỗng", () => {
    const r = normalizeRegions([
      { label: "text", x: -0.1, y: 0.5, w: 0.4, h: 0.8, must_keep: true },
      { label: "logo", x: 0.9, y: 0.9, w: 0.5, h: 0.5, must_keep: false },
      { label: "subject", x: 0.3, y: 0.3, w: 0, h: 0.2, must_keep: true },
      { label: "subject", x: 1, y: 0.2, w: 0.2, h: 0.2, must_keep: true },
    ]);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ label: "text", x: 0, y: 0.5, w: 0.4 });
    expect(r[0].h).toBeCloseTo(0.5);
    expect(r[1].w).toBeCloseTo(0.1);
    expect(r[1].h).toBeCloseTo(0.1);
    for (const x of r) expect(x.x + x.w).toBeLessThanOrEqual(1);
  });

  it("giữ tối đa 6 vùng, ưu tiên must_keep", () => {
    const many = Array.from({ length: 9 }, (_, i) => ({
      label: "subject" as const,
      x: 0.05 * i,
      y: 0,
      w: 0.05,
      h: 0.1,
      must_keep: i >= 6,
    }));
    const r = normalizeRegions(many);
    expect(r).toHaveLength(6);
    expect(r.filter((x) => x.must_keep)).toHaveLength(3);
  });

  it("không có vùng → mảng rỗng (Ngân cắt giữa)", () => {
    expect(normalizeRegions([])).toEqual([]);
  });
});

describe("issuesToFlags", () => {
  it("bỏ bằng chứng rỗng, không có vấn đề thì không có cờ", () => {
    expect(issuesToFlags([])).toEqual([]);
    const [f] = issuesToFlags([{ type: "low_quality", evidence: "  " }]);
    expect(f.evidence).toBe("");
  });
});
