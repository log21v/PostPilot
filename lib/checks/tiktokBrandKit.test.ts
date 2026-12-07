import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));

import { buildAiEditSystemInstruction } from "@/lib/pipeline/aiEditDraft";
import { buildGenerateVariantsSystemInstruction } from "@/lib/pipeline/generateVariants";
import {
  AiProfileSchema,
  BusinessInputSchema,
  normalizeAiProfile,
  profileToBrandDraft,
  type AiProfile,
} from "@/lib/pipeline/businessProfileSchema";
import { loadStoredBusinessProfile, resolveWorkspaceBrand } from "@/lib/pipeline/workspaceBrand";
import {
  buildChannelPolicyPromptBlock,
  CHANNEL_POLICY_SUMMARIES,
  estimatePromptTokens,
  TIKTOK_POLICY_SOURCE_NOTE,
} from "@/lib/policy";
import { checkBrandHashtagMissing, checkBrandPronoun } from "./brandChecks";
import { codeChecks } from "./draftChecks";
import { checkEngagementBait } from "./engagementBait";
import { HARD_PLATFORM_SPEC_RULE_IDS } from "./platform";
import {
  checkChannelPolicies,
  checkOffplatformRedirect,
  checkTikTokCommercialDisclosure,
} from "./policyChecks";
import { aiCheckToFlag, buildBrandReviewBlock, buildReviewPrompt } from "./reviewDrafts";
import { findTerms } from "./text";

const FULL_INPUT = BusinessInputSchema.parse({
  brandName: "Tiệm Trà An Nhiên",
  industry: "food_beverage",
  products: "Trà hoa thảo mộc và bánh ít ngọt",
  region: "Đà Nẵng",
  goals: ["awareness", "sales"],
  goalsNote: "Tập trung khách đặt combo chiều",
  voiceTraits: ["Gần gũi", "Ấm áp"],
  voiceCustom: "nhẹ nhàng, không phô trương",
  selfName: "mình",
  readerName: "bạn",
  voiceNotes: "Không dùng từ quá hoa mỹ",
  postFooter: "Địa chỉ: 12 Lê Lợi, Đà Nẵng",
  brandHashtag: "TraAnNhien",
  campaignHashtag: "ChieuThuGian",
});

const FULL_AI: AiProfile = normalizeAiProfile(
  AiProfileSchema.parse({
    summary: "Tiệm trà thảo mộc tại Đà Nẵng.",
    personality: ["Thân thiện", "Tinh tế"],
    audience: { buyer: "Dân văn phòng 24–38 tuổi", user: "Người thích đồ uống nhẹ", note: "Ưu tiên vị thanh" },
    segments: [{ code: "S1", name: "Khách văn phòng", criteria: "Đặt trà buổi chiều" }],
    voice: {
      selfName: "mình",
      readerName: "bạn",
      style: ["Câu ngắn gọn, tự nhiên."],
    },
    bannedTerms: ["rẻ nhất", "tuyệt đối", "độc"],
    bannedTopics: ["chính trị"],
    industryCautions: ["Không nói quá công dụng chữa bệnh của trà thảo mộc."],
    defaultCta: "Nhắn cho mình để đặt trà giao tận nơi nhé.",
    suggestedHashtags: ["#TraThaoMoc", "#DaNang"],
    wordLimits: { facebook: { min: 50, max: 130 }, instagram: { max: 70 } },
  }),
);

describe("1. Chính sách TikTok — lib/policy & code checks", () => {
  it("CHANNEL_POLICY_SUMMARIES.tiktok có ≤ 6 gạch đầu dòng và đúng nguồn Long cung cấp 07/12/2026", () => {
    const tt = CHANNEL_POLICY_SUMMARIES.tiktok;
    expect(tt.bullets.length).toBeLessThanOrEqual(6);
    expect(tt.bullets.length).toBeGreaterThanOrEqual(4);
    expect(tt.source.note).toBe(TIKTOK_POLICY_SOURCE_NOTE);
    expect(tt.source.note).toContain("docs/chinh-sach/CHINH_SACH_TIKTOK_2026.md, Long cung cấp 07/12/2026");
  });

  it("buildChannelPolicyPromptBlock chỉ nạp khối TikTok khi lô có bài TikTok", () => {
    const withTikTok = buildChannelPolicyPromptBlock(["facebook", "tiktok"]);
    expect(withTikTok).toContain("[TikTok]");
    expect(withTikTok).toContain("Công bố nội dung thương mại");
    expect(withTikTok).toContain("CHINH_SACH_TIKTOK_2026.md");

    const withoutTikTok = buildChannelPolicyPromptBlock(["facebook", "instagram"]);
    expect(withoutTikTok).not.toContain("[TikTok]");
  });

  it("prompt viết bài và sửa bài AI nạp khối chính sách TikTok khi có kênh TikTok", () => {
    const brand = profileToBrandDraft("tra-an-nhien", FULL_INPUT, FULL_AI);
    const writeWithTt = buildGenerateVariantsSystemInstruction({
      mode: "campaign",
      brand,
      facts: [],
      segments: [],
      matrix: {
        slots: [{ channel: "tiktok", segment_id: null }],
        skipped_segments: [],
        needs_expert_input: false,
      },
      knowledge: { chunks: [], voice_examples: [] },
    } as unknown as Parameters<typeof buildGenerateVariantsSystemInstruction>[0]);
    expect(writeWithTt).toContain("Quy tắc bài TikTok");
    expect(writeWithTt).toContain("Công bố nội dung thương mại");

    const writeFbOnly = buildGenerateVariantsSystemInstruction({
      mode: "campaign",
      brand,
      facts: [],
      segments: [],
      matrix: {
        slots: [{ channel: "facebook", segment_id: null }],
        skipped_segments: [],
        needs_expert_input: false,
      },
      knowledge: { chunks: [], voice_examples: [] },
    } as unknown as Parameters<typeof buildGenerateVariantsSystemInstruction>[0]);
    expect(writeFbOnly).not.toContain("Quy tắc bài TikTok");

    const editTt = buildAiEditSystemInstruction({
      mode: "full",
      brand,
      channel: "tiktok",
      currentText: "Trà hoa chiều nay.",
      currentHashtags: ["#TraAnNhien"],
      facts: [],
    });
    expect(editTt).toContain("Quy tắc bài TikTok");

    const editFb = buildAiEditSystemInstruction({
      mode: "full",
      brand,
      channel: "facebook",
      currentText: "Trà hoa chiều nay.",
      currentHashtags: ["#TraAnNhien"],
      facts: [],
    });
    expect(editFb).not.toContain("Quy tắc bài TikTok");
  });

  it("POL_OFFPLATFORM_REDIRECT trên TikTok bắt đối thủ, link ở bio, SĐT, website ngoài, mã QR và không trùng cờ POST_LINK", () => {
    expect(checkOffplatformRedirect("tiktok", "Đặt mua trên Shopee hoặc Lazada ngay nhé.")[0]?.rule_id).toBe(
      "POL_OFFPLATFORM_REDIRECT",
    );
    expect(checkOffplatformRedirect("tiktok", "Nhắn tin qua Zalo hoặc Facebook để tư vấn.")[0]?.rule_id).toBe(
      "POL_OFFPLATFORM_REDIRECT",
    );
    expect(checkOffplatformRedirect("tiktok", "Xem thêm tại link ở bio nhé.")[0]?.rule_id).toBe(
      "POL_OFFPLATFORM_REDIRECT",
    );
    expect(checkOffplatformRedirect("tiktok", "Gọi ngay 0912 345 678 để đặt hàng.")[0]?.rule_id).toBe(
      "POL_OFFPLATFORM_REDIRECT",
    );
    expect(checkOffplatformRedirect("tiktok", "Truy cập website chính thức để xem menu.")[0]?.rule_id).toBe(
      "POL_OFFPLATFORM_REDIRECT",
    );
    expect(checkOffplatformRedirect("tiktok", "Quét mã QR để nhận voucher.")[0]?.rule_id).toBe(
      "POL_OFFPLATFORM_REDIRECT",
    );

    // Không trùng cờ POST_LINK khi URL đã bị POL_OFFPLATFORM_REDIRECT bắt (shopee.vn).
    const shopeeFlags = checkChannelPolicies({
      channel: "tiktok",
      text: "Mua tại https://shopee.vn/tra-an-nhien nhé.",
    });
    expect(shopeeFlags.some((f) => f.rule_id === "POL_OFFPLATFORM_REDIRECT")).toBe(true);
    expect(shopeeFlags.some((f) => f.rule_id === "POST_LINK")).toBe(false);
  });

  it('POL_ENGAGEMENT_BAIT trên TikTok bắt "follow để xem phần 2" và "comment ... để nhận"', () => {
    const f1 = checkEngagementBait("tiktok", "Follow để xem phần 2 cực hay nhé!");
    expect(f1).toHaveLength(1);
    expect(f1[0]).toMatchObject({ rule_id: "POL_ENGAGEMENT_BAIT", severity: "review", overridable: true });

    const f2 = checkEngagementBait("tiktok", "Comment để nhận quà miễn phí ngay hôm nay.");
    expect(f2).toHaveLength(1);
    expect(f2[0].rule_id).toBe("POL_ENGAGEMENT_BAIT");

    const f3 = checkEngagementBait("tiktok", "Comment TRÀ để nhận mã giảm giá.");
    expect(f3).toHaveLength(1);
    expect(f3[0].rule_id).toBe("POL_ENGAGEMENT_BAIT");
  });

  it("TIKTOK_COMMERCIAL_DISCLOSURE (info, bỏ qua được) nhắc bật công bố thương mại khi có dấu hiệu quảng bá", () => {
    const promo = checkTikTokCommercialDisclosure("tiktok", "Combo trà hoa giá chỉ 89.000đ, ưu đãi đặt hàng hôm nay.");
    expect(promo).toHaveLength(1);
    expect(promo[0]).toMatchObject({
      rule_id: "TIKTOK_COMMERCIAL_DISCLOSURE",
      severity: "info",
      overridable: true,
    });
    expect(promo[0].suggestion).toContain("Công bố nội dung thương mại");
    expect(HARD_PLATFORM_SPEC_RULE_IDS.has("TIKTOK_COMMERCIAL_DISCLOSURE")).toBe(false);

    // Không kích hoạt với bài chia sẻ không quảng bá hoặc kênh Facebook.
    expect(checkTikTokCommercialDisclosure("tiktok", "3 mẹo pha trà hoa thơm lâu tại nhà.")).toEqual([]);
    expect(checkTikTokCommercialDisclosure("facebook", "Ưu đãi giảm giá đặt hàng hôm nay.")).toEqual([]);
  });
});

describe("2. Brand Kit — loadWorkspaceBrand, prompt viết/sửa/kiểm và luật code", () => {
  it("loadStoredBusinessProfile giữ hồ sơ đã xác nhận kể cả khi postFooter cũ có link (không rơi về DEMO_BRANDS)", async () => {
    const legacyRow = {
      business_input: {
        brandName: "Tiệm Trà An Nhiên",
        industry: "food_beverage",
        products: "Trà hoa",
        postFooter: "Web: traannhien.vn",
        sampleUrls: ["not-a-valid-url", "https://example.com/bai-1"],
      },
      ai_profile: FULL_AI,
      profile_status: "confirmed",
      profile_model: "gemini-4-hydrogen",
      generated_at: "2026-12-06T00:00:00Z",
      confirmed_at: "2026-12-06T01:00:00Z",
    };
    const q = {
      select: vi.fn(() => q),
      eq: vi.fn(() => q),
      maybeSingle: vi.fn(async () => ({ data: legacyRow, error: null })),
    };
    const db = { from: vi.fn(() => q) } as unknown as SupabaseClient;

    const stored = await loadStoredBusinessProfile(db, "ws-tra");
    expect(stored.status).toBe("confirmed");
    expect(stored.input?.brandName).toBe("Tiệm Trà An Nhiên");
    expect(stored.input?.sampleUrls).toEqual(["https://example.com/bai-1"]);

    const resolved = resolveWorkspaceBrand("ecomdy-demo", stored);
    expect(resolved?.source).toBe("profile");
    expect(resolved?.brand.name).toBe("Tiệm Trà An Nhiên");
  });

  it("Mọi trường Hồ sơ doanh nghiệp đều đi vào prompt viết bài và sửa AI", () => {
    const brand = profileToBrandDraft("tra-an-nhien", FULL_INPUT, FULL_AI);
    const writeSys = buildGenerateVariantsSystemInstruction({
      mode: "campaign",
      brand,
      facts: [],
      segments: [],
      matrix: { slots: [{ channel: "facebook", segment_id: null }], skipped_segments: [], needs_expert_input: false },
      knowledge: { chunks: [], voice_examples: [] },
    } as unknown as Parameters<typeof buildGenerateVariantsSystemInstruction>[0]);

    const editSys = buildAiEditSystemInstruction({
      mode: "full",
      brand,
      channel: "facebook",
      currentText: "Trà hoa chiều nay.",
      currentHashtags: ["#TraAnNhien"],
      facts: [],
    });

    for (const prompt of [writeSys, editSys]) {
      expect(prompt).toContain("Tiệm Trà An Nhiên");
      expect(prompt).toContain('Xưng "mình"; gọi người đọc "bạn"');
      expect(prompt).toContain("Gần gũi, Ấm áp");
      expect(prompt).toContain("nhẹ nhàng, không phô trương");
      expect(prompt).toContain("Không dùng từ quá hoa mỹ");
      expect(prompt).toContain("Dân văn phòng 24–38 tuổi");
      expect(prompt).toContain("Tập trung khách đặt combo chiều");
      expect(prompt).toContain("Không nói quá công dụng chữa bệnh của trà thảo mộc");
      expect(prompt).toContain("rẻ nhất");
      expect(prompt).toContain("chính trị");
      expect(prompt).toContain("Nhắn cho mình để đặt trà giao tận nơi nhé.");
      expect(prompt).toContain("KHÔNG tự viết lại các thông tin liên hệ");
      expect(prompt).toContain("#TraAnNhien");
      expect(prompt).toContain("Facebook 50–130 chữ");
      expect(prompt).toContain("VĂN PHONG NGÀNH");
    }
    expect(writeSys).toContain("#ChieuThuGian");
    expect(writeSys).toContain("#TraThaoMoc");
  });

  it("buildReviewPrompt chứa khối Hồ sơ thương hiệu ≤ 250 token và khối chính sách TikTok khi có bài TikTok", () => {
    const brand = profileToBrandDraft("tra-an-nhien", FULL_INPUT, FULL_AI);
    const brandBlock = buildBrandReviewBlock(brand);
    expect(brandBlock).toContain("HỒ SƠ THƯƠNG HIỆU CẦN ĐỐI CHIẾU");
    expect(brandBlock).toContain('Xưng "mình"');
    expect(brandBlock).toContain("Không nói quá công dụng chữa bệnh");
    expect(brandBlock).toContain("Nhắn cho mình để đặt trà giao tận nơi nhé.");
    expect(brandBlock).toContain("#TraAnNhien");
    expect(estimatePromptTokens(brandBlock)).toBeLessThanOrEqual(250);

    const reviewPrompt = buildReviewPrompt({
      drafts: [
        {
          ref: "tiktok:public",
          channel: "tiktok",
          segment_id: null,
          text: "Trà hoa chiều nay cực thơm.",
          hashtags: ["#TraAnNhien"],
        },
      ],
      brand,
      mode: "campaign",
      facts: [],
      chunks: [],
    });
    expect(reviewPrompt).toContain("HỒ SƠ THƯƠNG HIỆU CẦN ĐỐI CHIẾU");
    expect(reviewPrompt).toContain("[TikTok]");
  });

  it("aiCheckToFlag ánh xạ brand_voice → AI_BRAND_VOICE và brand_rule → AI_BRAND_RULE (review, bỏ qua được)", () => {
    const voiceFlag = aiCheckToFlag({
      variant_ref: "facebook:public",
      severity: "block",
      rule_id: "ANY",
      overridable: false,
      type: "brand_voice",
      excerpt: "Chúng tôi hân hạnh phục vụ",
      explanation: "Sai xưng hô so với hồ sơ",
      suggestion: 'Đổi sang xưng "mình"',
    });
    expect(voiceFlag).toMatchObject({
      rule_id: "AI_BRAND_VOICE",
      category: "voice",
      severity: "review",
      overridable: true,
    });

    const ruleFlag = aiCheckToFlag({
      variant_ref: "facebook:public",
      severity: "block",
      rule_id: "ANY",
      overridable: false,
      type: "brand_rule",
      excerpt: "Trà hoa giúp chữa khỏi mất ngủ",
      explanation: "Vi phạm điều cấm hứa ngành ăn uống",
      suggestion: "Bỏ khẳng định chữa bệnh",
    });
    expect(ruleFlag).toMatchObject({
      rule_id: "AI_BRAND_RULE",
      category: "content",
      severity: "review",
      overridable: true,
    });
    expect(HARD_PLATFORM_SPEC_RULE_IDS.has("AI_BRAND_VOICE")).toBe(false);
    expect(HARD_PLATFORM_SPEC_RULE_IDS.has("AI_BRAND_RULE")).toBe(false);
  });

  it("BRAND_HASHTAG_MISSING (info, bỏ qua được) kiểm thiếu hashtag thương hiệu trên FB/IG/TikTok", () => {
    const brand = profileToBrandDraft("tra-an-nhien", FULL_INPUT, FULL_AI);
    const missing = checkBrandHashtagMissing("tiktok", "Trà hoa chiều nay #TraThaoMoc", brand);
    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({
      rule_id: "BRAND_HASHTAG_MISSING",
      severity: "info",
      overridable: true,
    });
    expect(HARD_PLATFORM_SPEC_RULE_IDS.has("BRAND_HASHTAG_MISSING")).toBe(false);

    // Đủ hashtag (không phân biệt hoa thường) → không báo.
    expect(checkBrandHashtagMissing("facebook", "Trà hoa chiều nay #traannhien", brand)).toEqual([]);
    // Email không áp dụng.
    expect(checkBrandHashtagMissing("email", "Chào bạn, trà hoa chiều nay.", brand)).toEqual([]);
  });

  it("BRAND_PRONOUN (review, bỏ qua được) chỉ bắt khi bài xưng hô lệch hẳn hồ sơ nhiều lần", () => {
    const brand = profileToBrandDraft("tra-an-nhien", FULL_INPUT, FULL_AI);
    const mismatch = checkBrandPronoun(
      "Chúng tôi vừa ra mắt trà hoa mới. Shop luôn chọn nguyên liệu sạch cho đơn hàng của bạn.",
      brand,
    );
    expect(mismatch).toHaveLength(1);
    expect(mismatch[0]).toMatchObject({
      rule_id: "BRAND_PRONOUN",
      severity: "review",
      overridable: true,
    });
    expect(HARD_PLATFORM_SPEC_RULE_IDS.has("BRAND_PRONOUN")).toBe(false);

    // Chỉ xuất hiện 1 lần → không chắc chắn, để AI quyết.
    expect(checkBrandPronoun("Mình vừa pha trà mới. Ghé shop chơi nhé.", brand)).toEqual([]);
    // Đúng xưng hô → không báo.
    expect(checkBrandPronoun("Mình vừa pha trà hoa mới cho bạn thưởng thức.", brand)).toEqual([]);
  });
});

describe("3. Từ cấm thương hiệu không dấu, không phân biệt hoa thường, viết dính (WS_PROHIBITED_TERM)", () => {
  const brand = profileToBrandDraft("tra-an-nhien", FULL_INPUT, FULL_AI);

  it("findTerms với tùy chọn từ cấm bắt có dấu, không dấu trong bài có dấu, viết HOA, viết dính và không báo nhầm từ ngắn", () => {
    const opts = { matchDiacriticInsensitive: true, matchJoined: true };
    const terms = ["rẻ nhất", "tuyệt đối", "khuyến", "độc"];

    // Có dấu
    expect(findTerms("Sản phẩm rẻ nhất khu vực", terms, opts)).toEqual(["rẻ nhất"]);
    // Không dấu trong bài có dấu
    expect(findTerms("Sản phẩm re nhat khu vực hôm nay", terms, opts)).toEqual(["rẻ nhất"]);
    // Viết HOA có dấu và không dấu
    expect(findTerms("Cam kết TUYỆT ĐỐI an toàn", terms, opts)).toEqual(["tuyệt đối"]);
    expect(findTerms("Cam kết TUYET DOI an toàn", terms, opts)).toEqual(["tuyệt đối"]);
    // Viết dính bỏ khoảng trắng (cụm ≥ 2 âm tiết)
    expect(findTerms("Hàng renhat thị trường hôm nay", terms, opts)).toEqual(["rẻ nhất"]);
    expect(findTerms("Hàng rẻnhất thị trường hôm nay", terms, opts)).toEqual(["rẻ nhất"]);
    expect(findTerms("Cam kết TUYETDOI cho khách", terms, opts)).toEqual(["tuyệt đối"]);
    // Từ đơn ≥ 5 ký tự khớp không dấu
    expect(findTerms("Chương trình khuyen mại mùa hè", terms, opts)).toEqual(["khuyến"]);
    // Không báo nhầm từ ngắn (< 5 ký tự, 1 âm tiết): "đọc" KHÔNG khớp "độc"
    expect(findTerms("Mời bạn đọc bài viết này nhé", terms, opts)).toEqual([]);
    expect(findTerms("Hàng độc bản tại tiệm", terms, opts)).toEqual(["độc"]);
    // Giữ ranh giới từ: không khớp giữa chữ
    expect(findTerms("Từ prenhatx không phải từ cấm", terms, opts)).toEqual([]);
  });

  it("codeChecks gắn WS_PROHIBITED_TERM cho từ cấm viết không dấu và viết dính trong bài tiếng Việt có dấu", () => {
    const flags = codeChecks(
      {
        ref: "facebook:public",
        channel: "facebook",
        segment_id: null,
        text: "Trà hoa chiều nay re nhat khu vực, hương vị tuyetdoi thanh mát.",
        hashtags: ["#TraAnNhien"],
      },
      {
        brand,
        mode: "campaign",
        allowedNumbers: new Set(),
      },
    );
    const bannedFlags = flags.filter((f) => f.rule_id === "WS_PROHIBITED_TERM");
    expect(bannedFlags.map((f) => f.evidence)).toEqual(['"rẻ nhất"', '"tuyệt đối"']);
    expect(bannedFlags.every((f) => f.severity === "block" && f.overridable === true)).toBe(true);
  });
});
