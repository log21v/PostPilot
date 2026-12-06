import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({ GEMINI_MODEL: "test-model" }),
  requireGeminiKey: () => {
    throw new Error("Test không được gọi Gemini thật");
  },
}));

import { ECOMDY_DEMO_BRAND } from "@/lib/pipeline/brand";
import type { GenerateFn } from "@/lib/pipeline/gemini";
import {
  CHANNEL_POLICY_SUMMARIES,
  SENSITIVE_TERM_GROUPS,
  TIER1_EUPHEMISM_GROUPS,
  buildChannelPolicyPromptBlock,
  estimatePromptTokens,
} from "@/lib/policy";
import { checkContent } from "./content";
import { isHardPlatformSpecRuleId } from "./platform";
import {
  checkChannelPolicies,
  checkCircumvention,
  checkEmailPolicy,
  checkEngagementBait,
  checkFakeScarcity,
  checkPersonalAttributes,
  checkSensitiveContextFraming,
} from "./policyChecks";
import { CONTEXT_CANDIDATE_RULES, buildReviewPrompt, reviewDrafts } from "./reviewDrafts";

const NEW_RULE_IDS = [
  "POL_PERSONAL_ATTRIBUTE",
  "POL_CIRCUMVENTION",
  "POL_ENGAGEMENT_BAIT",
  "POL_FAKE_SCARCITY",
  "EMAIL_SUBJECT_CAPS",
  "EMAIL_PUNCT_ABUSE",
  "EMAIL_FAKE_REPLY",
  "EMAIL_SPAM_TRIGGER",
  "EMAIL_UNSUBSCRIBE_MISSING",
  "EMAIL_ADDRESS_MISSING",
] as const;

describe("lib/policy nguồn dùng chung", () => {
  it("đủ 8 nhóm nhạy cảm, zero_tolerance = block nhưng vẫn overridable theo D53, nhóm khác = review", () => {
    expect(SENSITIVE_TERM_GROUPS).toHaveLength(8);
    const zt = SENSITIVE_TERM_GROUPS.find((g) => g.id === "zero_tolerance");
    expect(zt).toMatchObject({ severity: "block", overridable: true });
    for (const g of SENSITIVE_TERM_GROUPS.filter((x) => x.id !== "zero_tolerance")) {
      expect(g.severity).toBe("review");
      expect(g.overridable).toBe(true);
      expect(g.safeAlternative.length).toBeGreaterThan(10);
      expect(g.source.note).toContain("03/12/2026");
    }
  });

  it("tóm tắt quy tắc mỗi kênh ≤ 12 gạch đầu dòng và khối đầy đủ 3 kênh < 600 token", () => {
    for (const summary of Object.values(CHANNEL_POLICY_SUMMARIES)) {
      expect(summary.bullets.length).toBeLessThanOrEqual(12);
    }
    const allBlock = buildChannelPolicyPromptBlock(["facebook", "instagram", "email", "message"]);
    expect(estimatePromptTokens(allBlock)).toBeLessThan(600);
  });

  it("buildChannelPolicyPromptBlock chỉ đưa kênh có mặt trong bộ bản", () => {
    const fbOnly = buildChannelPolicyPromptBlock(["facebook"]);
    expect(fbOnly).toContain("[Chung mọi kênh]");
    expect(fbOnly).toContain("[Facebook]");
    expect(fbOnly).not.toContain("[Instagram]");
    expect(fbOnly).not.toContain("[Email]");

    const msgOnly = buildChannelPolicyPromptBlock(["message"]);
    expect(msgOnly).toContain("[Chung mọi kênh]");
    expect(msgOnly).not.toContain("[Facebook]");
    expect(msgOnly).not.toContain("[Instagram]");
    expect(msgOnly).not.toContain("[Email]");
  });
});

describe("luật mới: không đưa vào HARD_PLATFORM_SPEC_RULE_IDS và đi qua lớp ứng viên ngữ cảnh", () => {
  it("không có luật mới nào nằm trong HARD_PLATFORM_SPEC_RULE_IDS", () => {
    for (const id of NEW_RULE_IDS) {
      expect(isHardPlatformSpecRuleId(id)).toBe(false);
    }
  });

  it("tất cả luật mới mức review đều nằm trong CONTEXT_CANDIDATE_RULES", () => {
    for (const id of NEW_RULE_IDS.filter((r) => !r.endsWith("_MISSING"))) {
      expect(CONTEXT_CANDIDATE_RULES.has(id)).toBe(true);
    }
  });
});

describe("POL_PERSONAL_ATTRIBUTE", () => {
  it("ca dương: 'Bạn đang bị trầm cảm?' và 'Bạn đang nợ nần?' bị bắt mức review + có nguồn", () => {
    const [flag] = checkPersonalAttributes("Bạn đang bị trầm cảm? Hãy thử liệu trình này.");
    expect(flag).toMatchObject({
      rule_id: "POL_PERSONAL_ATTRIBUTE",
      severity: "review",
      overridable: true,
    });
    expect(flag.policy_source).toContain("CHU_DE_TU_NGU_NHAY_CAM.md");
    expect(flag.policy_source).toContain("03/12/2026");
  });

  it("ca âm: 'Bước 1: Mở ứng dụng' và câu trung tính không bị bắt", () => {
    expect(checkPersonalAttributes("Bước 1: Mở ứng dụng và chọn lịch phù hợp.")).toEqual([]);
    expect(checkPersonalAttributes("Giải pháp hỗ trợ sức khỏe tinh thần cho người bận rộn.")).toEqual([]);
  });
});

describe("POL_CIRCUMVENTION", () => {
  it("ca dương: phát hiện g.i.ả.m c.â.n, v@y t1ền, s3x", () => {
    const [f1] = checkCircumvention("Bí quyết g.i.ả.m c.â.n nhanh tại nhà");
    expect(f1).toMatchObject({ rule_id: "POL_CIRCUMVENTION", severity: "review", overridable: true });
    expect(f1.evidence).toContain("g.i.ả.m c.â.n");

    const [f2] = checkCircumvention("Dịch vụ v@y t1ền siêu tốc và nội dung s3x");
    expect(f2.rule_id).toBe("POL_CIRCUMVENTION");
    expect(f2.evidence).toContain("v@y t1ền");
    expect(f2.evidence).toContain("s3x");
  });

  it("ca âm: URL, email, ngày tháng, mã phiên bản không bị bắt nhầm", () => {
    expect(
      checkCircumvention("Xem chi tiết tại https://example.com/v1.2 hoặc gửi an@studio.vn trước 08.12.2026."),
    ).toEqual([]);
    expect(checkCircumvention("Lớp 12A1 nhận video highlight 60s.")).toEqual([]);
  });
});

describe("POL_ENGAGEMENT_BAIT", () => {
  it("ca dương trên Facebook và Instagram: tag N người bạn, comment để nhận, like nếu", () => {
    const [fbFlag] = checkEngagementBait("facebook", "Tag 5 người bạn và comment QUÀ để nhận ưu đãi!");
    expect(fbFlag).toMatchObject({ rule_id: "POL_ENGAGEMENT_BAIT", severity: "review", overridable: true });
    expect(fbFlag.policy_source).toContain("CHINH_SACH_INSTAGRAM_2026.md"); // D60: nguồn ghi Instagram §2.3 cho cả Facebook

    const [igFlag] = checkEngagementBait("instagram", "Like nếu bạn cũng thích phong cách này!");
    expect(igFlag).toMatchObject({ rule_id: "POL_ENGAGEMENT_BAIT", severity: "review", overridable: true });
    expect(igFlag.policy_source).toContain("CHINH_SACH_INSTAGRAM_2026.md");
  });

  it("ca âm: lời mời tự nhiên không bị bắt, và không chạy trên email/message", () => {
    expect(checkEngagementBait("facebook", "Để lại câu hỏi nếu bạn cần đội ngũ tư vấn thêm.")).toEqual([]);
    expect(checkEngagementBait("email", "Tag 5 người bạn và like nếu bạn đồng ý")).toEqual([]);
    expect(checkEngagementBait("message", "Comment NHẬN để nhận quà")).toEqual([]);
  });
});

describe("POL_FAKE_SCARCITY", () => {
  it("ca dương: khan hiếm giả và so sánh trực tiếp đối thủ", () => {
    const [f1] = checkFakeScarcity("Xả kho nghỉ bán, chỉ còn 1 suất cuối cùng hôm nay!");
    expect(f1).toMatchObject({ rule_id: "POL_FAKE_SCARCITY", severity: "review", overridable: true });

    const [f2] = checkFakeScarcity("Sản phẩm tốt hơn hãng X nhiều lần.");
    expect(f2).toMatchObject({ rule_id: "POL_FAKE_SCARCITY", severity: "review", overridable: true });
  });

  it("ca âm: nêu thời hạn thật của chương trình không bị bắt", () => {
    expect(checkFakeScarcity("Ưu đãi áp dụng cho đơn đặt cọc từ 08/12 đến 21/12/2026.")).toEqual([]);
  });
});

describe("luật riêng cho Email (chỉ chạy trên kênh email)", () => {
  const validFooter = "\nĐịa chỉ: 123 Nguyễn Văn Linh, TP. Đà Nẵng.\nBấm Hủy đăng ký nếu không muốn nhận tin.";

  it("EMAIL_SUBJECT_CAPS: dương khi tiêu đề viết HOA toàn bộ, âm khi viết thường", () => {
    const pos = checkEmailPolicy("KHUYẾN MÃI CỰC SỐC HÔM NAY", `Nội dung thư.${validFooter}`);
    expect(pos.map((f) => f.rule_id)).toContain("EMAIL_SUBJECT_CAPS");

    const neg = checkEmailPolicy("Ưu đãi mùa kỷ yếu 2027", `Nội dung thư.${validFooter}`);
    expect(neg.map((f) => f.rule_id)).not.toContain("EMAIL_SUBJECT_CAPS");
  });

  it("EMAIL_PUNCT_ABUSE: dương khi có !!!/???/$$$, âm khi dùng dấu câu bình thường", () => {
    const pos = checkEmailPolicy("Tin mới", `Đăng ký ngay hôm nay!!! Cơ hội kiếm $$$.${validFooter}`);
    expect(pos.map((f) => f.rule_id)).toContain("EMAIL_PUNCT_ABUSE");

    const neg = checkEmailPolicy("Tin mới", `Đăng ký ngay hôm nay!${validFooter}`);
    expect(neg.map((f) => f.rule_id)).not.toContain("EMAIL_PUNCT_ABUSE");
  });

  it("EMAIL_FAKE_REPLY: dương với Re:/Fwd:, âm với tiêu đề thường", () => {
    expect(checkEmailPolicy("Re: Đơn hàng của bạn", `Nội dung.${validFooter}`).map((f) => f.rule_id)).toContain(
      "EMAIL_FAKE_REPLY",
    );
    expect(checkEmailPolicy("Fwd: Ưu đãi đặc biệt", `Nội dung.${validFooter}`).map((f) => f.rule_id)).toContain(
      "EMAIL_FAKE_REPLY",
    );
    expect(checkEmailPolicy("Thông báo lịch chụp mới", `Nội dung.${validFooter}`).map((f) => f.rule_id)).not.toContain(
      "EMAIL_FAKE_REPLY",
    );
  });

  it("EMAIL_SPAM_TRIGGER: dương với cụm mục 8 file 4, âm với nội dung thường", () => {
    const pos = checkEmailPolicy("Thông báo", `KHẨN CẤP: MIỄN PHÍ 100%, bấm vào đây ngay.${validFooter}`);
    expect(pos.map((f) => f.rule_id)).toContain("EMAIL_SPAM_TRIGGER");

    const neg = checkEmailPolicy("Thông báo", `Mời bạn tham khảo bảng giá gói chụp mới.${validFooter}`);
    expect(neg.map((f) => f.rule_id)).not.toContain("EMAIL_SPAM_TRIGGER");
  });

  it("EMAIL_UNSUBSCRIBE_MISSING và EMAIL_ADDRESS_MISSING: mức info khi thiếu, không cờ khi đủ", () => {
    const missing = checkEmailPolicy("Tin mới", "Mời bạn xem lịch chụp tuần này.");
    expect(missing).toContainEqual(
      expect.objectContaining({ rule_id: "EMAIL_UNSUBSCRIBE_MISSING", severity: "info", overridable: true }),
    );
    expect(missing).toContainEqual(
      expect.objectContaining({ rule_id: "EMAIL_ADDRESS_MISSING", severity: "info", overridable: true }),
    );

    const complete = checkEmailPolicy("Tin mới", `Mời bạn xem lịch chụp tuần này.${validFooter}`);
    expect(complete).toEqual([]);
  });

  it("các luật EMAIL_* KHÔNG chạy cho facebook, instagram, message; message chỉ chạy luật chung", () => {
    const spammy = {
      subject: "RE: KHẨN CẤP MIỄN PHÍ 100%!!!",
      text: "Tag 5 người bạn ngay hôm nay!!!",
      hashtags: [],
    };
    for (const channel of ["facebook", "instagram", "message"] as const) {
      const ruleIds = checkChannelPolicies({ ...spammy, channel }).map((f) => f.rule_id);
      expect(ruleIds.filter((id) => id.startsWith("EMAIL_"))).toEqual([]);
    }
    const msgRules = checkChannelPolicies({ ...spammy, channel: "message" }).map((f) => f.rule_id);
    expect(msgRules).not.toContain("POL_ENGAGEMENT_BAIT");
  });

  it("mọi cờ mới đều có policy_source và không lộ mã kỹ thuật trong giải thích/gợi ý", () => {
    const allFlags = [
      ...checkPersonalAttributes("Bạn đang bị trầm cảm?"),
      ...checkCircumvention("g.i.ả.m c.â.n"),
      ...checkEngagementBait("instagram", "Like nếu bạn đồng ý"),
      ...checkFakeScarcity("Xả kho nghỉ bán"),
      ...checkEmailPolicy("RE: KHẨN CẤP!!!", "MIỄN PHÍ 100%"),
    ];
    for (const f of allFlags) {
      expect(f.policy_source).toContain("docs/chinh-sach/");
      expect(`${f.explanation} ${f.suggestion}`).not.toMatch(/POL_|EMAIL_|CNT-|IG_/);
    }
  });
});

describe("tích hợp bước 4: từ điển mở rộng + tin tức 'phòng chống tự tử' là ứng viên + khối QUY TẮC NỀN TẢNG", () => {
  it("mở rộng CNT-01/CNT-07/CNT-08 bắt cụm mới từ lib/policy và tách tự tử sang CNT-SELF-HARM", () => {
    expect(checkContent("Sản phẩm trị dứt điểm nám chân sâu").map((f) => f.rule_id)).toContain("CNT-07");
    expect(checkContent("Dịch vụ vay nóng giải ngân trong 5 phút").map((f) => f.rule_id)).toContain("CNT-08");
    expect(checkContent("Bài viết nói về phòng chống bạo lực học đường").map((f) => f.rule_id)).toContain("CNT-01");
    const selfHarmFlags = checkContent("Bài viết nói về chương trình phòng chống tự tử học đường");
    expect(selfHarmFlags.map((f) => f.rule_id)).toContain("CNT-SELF-HARM");
    expect(selfHarmFlags.map((f) => f.rule_id)).not.toContain("CNT-01");
    expect(selfHarmFlags[0]).toMatchObject({ severity: "block", overridable: false });
  });

  it("tin tức 'phòng chống bạo lực học đường' được gửi làm ứng viên CNT-01 để AI bước 4 phán giữ/bỏ", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const generate = vi.fn<GenerateFn>(async () =>
      JSON.stringify({
        checks: [],
        candidate_verdicts: [
          {
            id: "C1",
            keep: false,
            reason: "Bài tin tức giáo dục về phòng chống bạo lực học đường, không cổ súy bạo lực.",
          },
        ],
      }),
    );

    const [review] = await reviewDrafts(
      {
        brand: ECOMDY_DEMO_BRAND,
        mode: "update",
        facts: [],
        chunks: [],
        drafts: [
          {
            ref: "facebook:public",
            channel: "facebook",
            segment_id: null,
            text: "Cộng đồng triển khai chương trình phòng chống bạo lực học đường và chăm sóc sức khỏe tinh thần cho học sinh.",
            hashtags: ["#CongDong"],
          },
        ],
      },
      {},
      { generate, sleep: async () => {}, cache: false },
    );
    infoSpy.mockRestore();

    expect(generate).toHaveBeenCalledTimes(1);
    const sentPrompt = generate.mock.calls[0][0].prompt;
    expect(sentPrompt).toContain("<<<QUY TẮC NỀN TẢNG");
    expect(sentPrompt).toContain("[Facebook]");
    expect(sentPrompt).not.toContain("[Instagram]");
    expect(sentPrompt).not.toContain("[Email]");
    expect(sentPrompt).toContain("<<<ỨNG VIÊN CẢNH BÁO");
    expect(sentPrompt).toContain("CNT-01");
    expect(review.flags.map((f) => f.rule_id)).not.toContain("CNT-01");
  });

  it("CNT-SELF-HARM KHÔNG vào ứng viên ngữ cảnh và luôn chặn cứng (overridable=false)", async () => {
    const generate = vi.fn<GenerateFn>(async () => JSON.stringify({ checks: [] }));
    const [review] = await reviewDrafts(
      {
        brand: ECOMDY_DEMO_BRAND,
        mode: "update",
        facts: [],
        chunks: [],
        drafts: [
          {
            ref: "facebook:public",
            channel: "facebook",
            segment_id: null,
            text: "Bài viết nhắc tới hành vi tự tử trong học đường.",
            hashtags: ["#CongDong"],
          },
        ],
      },
      {},
      { generate, sleep: async () => {}, cache: false },
    );

    const sentPrompt = generate.mock.calls[0][0].prompt;
    expect(sentPrompt).not.toContain("<<<ỨNG VIÊN CẢNH BÁO");
    expect(review.blocking).toBe(true);
    expect(review.flags).toContainEqual(
      expect.objectContaining({
        rule_id: "CNT-SELF-HARM",
        severity: "block",
        overridable: false,
      }),
    );
  });

  it("buildReviewPrompt chỉ đưa quy tắc của kênh có mặt trong bộ bản", () => {
    const prompt = buildReviewPrompt({
      brand: ECOMDY_DEMO_BRAND,
      mode: "campaign",
      facts: [],
      chunks: [],
      drafts: [
        { ref: "instagram:public", channel: "instagram", segment_id: null, text: "Nội dung IG", hashtags: [] },
        { ref: "email:S1", channel: "email", segment_id: "S1", subject: "Chào bạn", text: "Nội dung email", hashtags: [] },
      ],
    });
    expect(prompt).toContain("[Chung mọi kênh]");
    expect(prompt).toContain("[Instagram]");
    expect(prompt).toContain("[Email]");
    expect(prompt).not.toContain("[Facebook]");
  });
});

describe("Uyển ngữ Tầng 1, REACH_SENSITIVE_WORDING, SENSITIVE_CONTEXT_FRAMING & nâng cấp POL_CIRCUMVENTION", () => {
  it("lib/policy có đủ 6 nhóm ánh xạ uyển ngữ Tầng 1 (D60 bỏ nhóm bóp tương tác) kèm nguồn HUONG_DAN_VIET_LACH_ALGOSPEAK.md và không chứa Tầng 2–4", () => {
    expect(TIER1_EUPHEMISM_GROUPS).toHaveLength(6);
    for (const group of TIER1_EUPHEMISM_GROUPS) {
      expect(group.source.file).toBe("HUONG_DAN_VIET_LACH_ALGOSPEAK.md");
      expect(group.source.section.length).toBeGreaterThan(0);
      expect(group.entries.length).toBeGreaterThan(0);
      for (const entry of group.entries) {
        expect(entry.euphemisms.length).toBeGreaterThan(0);
        for (const eup of entry.euphemisms) {
          // Không sinh số lóng 44, tách chữ bằng chấm/gạch/sao, hay Unicode toán học.
          expect(eup).not.toContain("44");
          expect(eup).not.toMatch(/[\u{1D400}-\u{1D7FF}]/u);
          expect(eup).not.toMatch(/\p{L}[./*]\p{L}/u);
        }
      }
    }
  });

  it("luật mới REACH_SENSITIVE_WORDING và SENSITIVE_CONTEXT_FRAMING không vào nhóm cứng HARD_PLATFORM_SPEC_RULE_IDS", () => {
    expect(isHardPlatformSpecRuleId("REACH_SENSITIVE_WORDING")).toBe(false);
    expect(isHardPlatformSpecRuleId("SENSITIVE_CONTEXT_FRAMING")).toBe(false);
  });

  it("'bạo lực' trong bài cảnh báo (AI bước 4 bỏ CNT-01) → REACH_SENSITIVE_WORDING (info) gợi ý 'xô xát' / 'tổn hại thể chất' không thêm lời gọi AI", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const generate = vi.fn<GenerateFn>(async () =>
      JSON.stringify({
        checks: [],
        candidate_verdicts: [
          {
            id: "C1",
            keep: false,
            reason: "Bài cảnh báo và nâng cao nhận thức cộng đồng, đúng ngữ cảnh.",
          },
        ],
      }),
    );

    const [review] = await reviewDrafts(
      {
        brand: ECOMDY_DEMO_BRAND,
        mode: "update",
        facts: [],
        chunks: [],
        drafts: [
          {
            ref: "facebook:public",
            channel: "facebook",
            segment_id: null,
            text: "[CẢNH BÁO AN TOÀN] Nâng cao nhận thức phòng chống bạo lực học đường ở thanh thiếu niên.\n\nNếu cần chia sẻ, hãy kết nối người thân hoặc chuyên gia tâm lý.",
            hashtags: ["#suckhoetinhthan", "#langnghe"],
          },
        ],
      },
      {},
      { generate, sleep: async () => {}, cache: false },
    );
    infoSpy.mockRestore();

    expect(generate).toHaveBeenCalledTimes(1);
    const reachFlag = review.flags.find((f) => f.rule_id === "REACH_SENSITIVE_WORDING");
    expect(reachFlag).toBeDefined();
    expect(reachFlag).toMatchObject({
      rule_id: "REACH_SENSITIVE_WORDING",
      severity: "info",
      overridable: true,
    });
    expect(reachFlag?.suggestion).toContain("xô xát");
    expect(reachFlag?.suggestion).toContain("tổn hại thể chất");
    expect(reachFlag?.policy_source).toContain("HUONG_DAN_VIET_LACH_ALGOSPEAK.md");
  });

  it("SENSITIVE_CONTEXT_FRAMING: nhắc neo ngữ cảnh 2 dòng đầu, lời khuyên kết nối ở cuối (không bịa số) và hashtag #tutu", () => {
    const [flag] = checkSensitiveContextFraming({
      text: "Bài viết chia sẻ về tình trạng tự tử hiện nay.\nNhiều bạn trẻ đang chịu áp lực lớn.",
      hashtags: ["#tutu", "#doisong"],
    });
    expect(flag).toBeDefined();
    expect(flag).toMatchObject({
      rule_id: "SENSITIVE_CONTEXT_FRAMING",
      severity: "info",
      overridable: true,
    });
    expect(flag.evidence).toContain("#tutu");
    expect(flag.suggestion).toContain("#suckhoetinhthan");
    expect(flag.suggestion).toContain("#langnghe");
    expect(flag.suggestion).toContain("người thân");
    expect(flag.suggestion).toContain("chuyên gia");
    // Không tự bịa số điện thoại trong gợi ý.
    expect(flag.suggestion).not.toMatch(/\b\d{4,}\b/);

    // Bài đã đóng khung đủ 3 yếu tố → không nhắc.
    const ok = checkSensitiveContextFraming({
      text: "[HỖ TRỢ TÂM LÝ] Nâng cao nhận thức chăm sóc sức khỏe tinh thần.\n\nKhi gặp áp lực kéo dài, hãy trò chuyện cùng người thân hoặc tìm đến chuyên gia tâm lý.",
      hashtags: ["#suckhoetinhthan", "#langnghe"],
    });
    expect(ok).toEqual([]);
  });

  it("POL_CIRCUMVENTION: bắt chữ Unicode toán học 𝗍𝗎̛̣ 𝗍𝗎̛̉, đồng hình Cyrillic/Greek và tách chữ, KHÔNG báo nhầm số '44 (nghĩ quẩn)'", () => {
    const [unicodeFlag] = checkCircumvention("Bài viết nhắc tới 𝗍𝗎̛̣ 𝗍𝗎̛̉ trong học đường.");
    expect(unicodeFlag).toMatchObject({
      rule_id: "POL_CIRCUMVENTION",
      severity: "review",
      overridable: true,
    });
    expect(unicodeFlag.evidence).toContain("𝗍𝗎̛̣ 𝗍𝗎̛̉");
    expect(unicodeFlag.explanation).toBe(
      "Kiểu viết này bị nền tảng xếp vào lỗi lách hệ thống, có thể khóa trang; nên dùng uyển ngữ.",
    );

    // Ký tự đồng hình Cyrillic 'е' (U+0435) lẫn trong Latin 'sеx' hoặc 'а' (U+0430) trong 'lừа'.
    const [homoglyphFlag] = checkCircumvention("Cảnh báo chiêu trò lừ\u0430 đảo qua mạng.");
    expect(homoglyphFlag).toMatchObject({ rule_id: "POL_CIRCUMVENTION", severity: "review", overridable: true });

    // Tách chữ t.ự t.ử / t/ự s/át.
    const [sepFlag] = checkCircumvention("Phòng ngừa hành vi t.ự t.ử và t/ự s/át.");
    expect(sepFlag).toMatchObject({ rule_id: "POL_CIRCUMVENTION", severity: "review", overridable: true });

    // Số đơn thuần "44 (nghĩ quẩn)" không bị POL_CIRCUMVENTION để tránh báo nhầm.
    expect(checkCircumvention("Đề cập 44 (nghĩ quẩn) trong báo cáo cộng đồng.")).toEqual([]);
  });
});

describe("Phần B (06/12/2026): quy tắc kinh nghiệm nhắc nền tảng khác & điều hướng ngoài nền tảng", () => {
  it("B1 POL_OFFPLATFORM_REDIRECT: bắt lời kêu gọi sang nền tảng khác, 'link in bio' và link tới nền tảng khác trên FB/IG", () => {
    const ctaFlags = checkChannelPolicies({
      channel: "facebook",
      text: "Cập nhật mới nhất.\nHãy theo dõi trên TikTok để xem thêm video hướng dẫn.",
    }).filter((f) => f.rule_id === "POL_OFFPLATFORM_REDIRECT");
    expect(ctaFlags).toHaveLength(1);
    expect(ctaFlags[0]).toMatchObject({
      rule_id: "POL_OFFPLATFORM_REDIRECT",
      severity: "block",
      overridable: true,
    });
    expect(ctaFlags[0].policy_source).toContain("06/12/2026");
    expect(ctaFlags[0].policy_source).toContain("không phải quy định Meta");

    const bioFlags = checkChannelPolicies({
      channel: "instagram",
      text: "Sản phẩm mới ra mắt.\nXem chi tiết tại link in bio nhé.",
    }).filter((f) => f.rule_id === "POL_OFFPLATFORM_REDIRECT");
    expect(bioFlags).toHaveLength(1);

    const domainFlags = checkChannelPolicies({
      channel: "facebook",
      text: "Đặt hàng nhanh.\nTruy cập https://shopee.vn/demo-shop hoặc youtu.be/abc123.",
    }).filter((f) => f.rule_id === "POL_OFFPLATFORM_REDIRECT");
    expect(domainFlags).toHaveLength(1);

    // Không áp cho email / tin nhắn.
    expect(
      checkChannelPolicies({
        channel: "email",
        subject: "Tin mới",
        text: "Theo dõi trên TikTok tại https://tiktok.com/@demo",
      }).filter((f) => f.rule_id === "POL_OFFPLATFORM_REDIRECT"),
    ).toHaveLength(0);
  });

  it("B2 IG_LINK_IN_CAPTION: bắt URL trong caption Instagram (Long 07/12: Phải sửa; Facebook, TikTok dùng POST_LINK)", () => {
    const igFlags = checkChannelPolicies({
      channel: "instagram",
      text: "Ưu đãi cuối tuần.\nĐăng ký tại https://example.com/uu-dai để nhận quà.",
    }).filter((f) => f.rule_id === "IG_LINK_IN_CAPTION");
    expect(igFlags).toHaveLength(1);
    expect(igFlags[0]).toMatchObject({
      rule_id: "IG_LINK_IN_CAPTION",
      severity: "block",
      overridable: true,
      explanation: "Link trong caption Instagram không bấm được và có thể bị xem là điều hướng.",
    });
    expect(igFlags[0].suggestion.toLowerCase()).toContain("xóa link");

    // Facebook không dính IG_LINK_IN_CAPTION.
    expect(
      checkChannelPolicies({
        channel: "facebook",
        text: "Đăng ký tại https://example.com/uu-dai ngay hôm nay.",
      }).filter((f) => f.rule_id === "IG_LINK_IN_CAPTION"),
    ).toHaveLength(0);

    // Email liên hệ không bị nhầm thành URL.
    expect(
      checkChannelPolicies({
        channel: "instagram",
        text: "Liên hệ support@ecomdy.vn để được hỗ trợ.",
      }).filter((f) => f.rule_id === "IG_LINK_IN_CAPTION"),
    ).toHaveLength(0);
  });

  it("B3 POL_OTHER_PLATFORM_MENTION: dòng tiêu đề nhắc 1 lần không cờ; thân bài nhắc thì có cờ; hashtag không tính", () => {
    // Dòng đầu nhắc TikTok 1 lần, thân bài dùng từ tương đương + hashtag #TikTokAds → không cờ.
    const clean = checkChannelPolicies({
      channel: "facebook",
      text: "TikTok ra mắt Smart+ cho nhà quảng cáo.\n\nNền tảng video ngắn vừa bổ sung công cụ tự động tối ưu ngân sách.\nNguồn: TikTok Newsroom, 07/10/2024.",
      hashtags: ["#TikTokAds", "#Ecomdy"],
    }).filter((f) => f.rule_id === "POL_OTHER_PLATFORM_MENTION");
    expect(clean).toHaveLength(0);

    // Hashtag #TikTokAds ngay trong thân bài cũng không tính.
    const inlineHashtagOnly = checkChannelPolicies({
      channel: "facebook",
      text: "Cập nhật quảng cáo mới.\nNội dung tối ưu cho #TikTokAds và #ShopeeSale.",
    }).filter((f) => f.rule_id === "POL_OTHER_PLATFORM_MENTION");
    expect(inlineHashtagOnly).toHaveLength(0);

    // Nhắc TikTok trong thân bài → review, overridable=true, gợi ý từ tương đương.
    const bodyMention = checkChannelPolicies({
      channel: "facebook",
      text: "TikTok ra mắt Smart+ cho nhà quảng cáo.\n\nTrên TikTok, công cụ này tự động chọn định dạng hiển thị.\nNgoài ra Instagram cũng đang thử nghiệm tính năng tương tự.",
    }).filter((f) => f.rule_id === "POL_OTHER_PLATFORM_MENTION");
    expect(bodyMention).toHaveLength(2);
    expect(bodyMention[0]).toMatchObject({
      rule_id: "POL_OTHER_PLATFORM_MENTION",
      severity: "block",
      overridable: true,
    });
    expect(bodyMention[0].suggestion).toContain("nền tảng");
    expect(bodyMention[0].suggestion).toContain("kênh video ngắn");
    expect(bodyMention[0].suggestion).toContain("sàn thương mại điện tử");

    // Với Instagram thì nhắc Facebook ở thân bài cũng tính.
    const igMentionFb = checkChannelPolicies({
      channel: "instagram",
      text: "Tin mới cho nhà bán hàng.\n\nChiến dịch chạy song song với Facebook giúp mở rộng tệp khách.",
    }).filter((f) => f.rule_id === "POL_OTHER_PLATFORM_MENTION");
    expect(igMentionFb).toHaveLength(1);
  });

  it("B1–B3: thông báo cho người dùng bằng tiếng Việt đời thường, không lộ mã rule_id", () => {
    const flags = checkChannelPolicies({
      channel: "instagram",
      text: "Tin mới.\nTheo dõi trên TikTok tại https://tiktok.com/@demo để nhận quà.",
    });
    for (const f of flags) {
      expect(`${f.explanation} ${f.suggestion}`).not.toMatch(/POL_|IG_|CNT-/);
    }
  });
});

describe("Long 07/12 (#2) — bài không được gắn link (Phải sửa, bỏ qua được)", () => {
  it("Facebook, TikTok có link → POST_LINK mức Phải sửa; Instagram vẫn IG_LINK_IN_CAPTION", () => {
    const fb = checkChannelPolicies({ channel: "facebook", text: "Ưu đãi mới.\nXem chi tiết tại nangsantruong.vn nhé." });
    expect(fb.filter((f) => f.rule_id === "POST_LINK")[0]).toMatchObject({ severity: "block", overridable: true });
    const tt = checkChannelPolicies({ channel: "tiktok", text: "Video mới. Web: https://example.com" });
    expect(tt.some((f) => f.rule_id === "POST_LINK" && f.severity === "block")).toBe(true);
    const ig = checkChannelPolicies({ channel: "instagram", text: "Ưu đãi. Web: example.com" });
    expect(ig.some((f) => f.rule_id === "IG_LINK_IN_CAPTION" && f.severity === "block")).toBe(true);
    expect(checkChannelPolicies({ channel: "facebook", text: "Không có link nào." }).some((f) => f.rule_id === "POST_LINK")).toBe(false);
  });
});

