import { describe, expect, it } from "vitest";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import {
  applyClientRechecks,
  applyDraftEdits,
  createVersionHistory,
  draftRefOf,
  formatDraftForEditing,
  isDraftManuallyEdited,
  parseEditedDraftContent,
  pushDraftVersion,
  recheckEditedDraftClient,
  revertDraftEdit,
  setDraftEdit,
  stepDraftVersion,
} from "./draftEditLogic";

const FB_DRAFT: VariantDraft = {
  channel: "facebook",
  segment_id: null,
  subject: "",
  text: "Chào bạn, TikTok vừa công bố Smart+ giúp tối ưu chiến dịch.\nNguồn: TikTok Newsroom, 07/10/2024.",
  hashtags: ["#Ecomdy", "#TikTokAds"],
  cta: "Liên hệ Ecomdy.",
  fact_ids_used: ["F1"],
  evidence: [],
};

const IG_DRAFT: VariantDraft = {
  channel: "instagram",
  segment_id: null,
  subject: "",
  text: "TikTok ra mắt Smart+ cho nhà quảng cáo.",
  hashtags: ["#Ecomdy", "#SmartPlus"],
  cta: "",
  fact_ids_used: ["F1"],
  evidence: [],
};

describe("draftEditLogic", () => {
  it("formatDraftForEditing gộp nội dung + hashtag; parseEditedDraftContent tách lại giữ xuống dòng", () => {
    const formatted = formatDraftForEditing(FB_DRAFT);
    expect(formatted).toBe(
      "Chào bạn, TikTok vừa công bố Smart+ giúp tối ưu chiến dịch.\nNguồn: TikTok Newsroom, 07/10/2024.\n\n#Ecomdy #TikTokAds",
    );

    const parsed = parseEditedDraftContent("Dòng 1\n\nDòng 2\n\n#Tag1 #Tag2");
    expect(parsed).toEqual({ text: "Dòng 1\n\nDòng 2", hashtags: ["#Tag1", "#Tag2"] });
  });

  it("setDraftEdit đánh dấu Đã sửa tay khi khác bản gốc và tự bỏ dấu khi sửa lại giống bản gốc hoặc hoàn tác", () => {
    let edits = setDraftEdit({}, FB_DRAFT, "Hook mới về Smart+\n\n#Ecomdy");
    expect(isDraftManuallyEdited(FB_DRAFT, edits)).toBe(true);

    const effective = applyDraftEdits([FB_DRAFT, IG_DRAFT], edits);
    expect(effective[0].text).toBe("Hook mới về Smart+");
    expect(effective[0].hashtags).toEqual(["#Ecomdy"]);
    expect(effective[1]).toBe(IG_DRAFT);

    // Sửa lại giống hệt bản AI gốc → không còn đánh dấu đã sửa tay
    edits = setDraftEdit(edits, FB_DRAFT, formatDraftForEditing(FB_DRAFT));
    expect(isDraftManuallyEdited(FB_DRAFT, edits)).toBe(false);

    // Hoàn tác về bản AI
    const edits2 = setDraftEdit({}, FB_DRAFT, "Bản sửa khác");
    const reverted = revertDraftEdit(edits2, draftRefOf(FB_DRAFT));
    expect(isDraftManuallyEdited(FB_DRAFT, reverted)).toBe(false);
  });

  it("recheckEditedDraftClient chạy lại luật mở đầu kiểu trò chuyện và luật Instagram không gọi Gemini", () => {
    const baseReview: DraftReview = {
      ref: "facebook:public",
      blocking: false,
      needs_review: true,
      flags: [
        {
          rule_id: "VOICE_CONVERSATIONAL_OPENING",
          category: "voice",
          severity: "review",
          evidence: '"Chào bạn"',
          explanation: "Mở đầu giống trò chuyện, chưa giống bài đăng",
          suggestion: "Bỏ lời chào",
          overridable: true,
          detected_by: "code",
        },
      ],
    };

    // Người dùng bỏ "Chào bạn" → hết cờ VOICE_CONVERSATIONAL_OPENING → Đạt
    const fixedFb: VariantDraft = {
      ...FB_DRAFT,
      text: "TikTok vừa công bố Smart+ giúp tối ưu chiến dịch.\nNguồn: TikTok Newsroom, 07/10/2024.",
    };
    const recheckedFb = recheckEditedDraftClient(fixedFb, baseReview);
    expect(recheckedFb.flags).toEqual([]);
    expect(recheckedFb.needs_review).toBe(false);

    // Người dùng sửa Instagram quá 2200 ký tự và mở đầu "Xin chào" → bắt cả block lẫn review
    const badIg: VariantDraft = {
      ...IG_DRAFT,
      text: `Xin chào! ${"a".repeat(2210)}`,
    };
    const recheckedIg = recheckEditedDraftClient(badIg);
    expect(recheckedIg.blocking).toBe(true);
    expect(recheckedIg.needs_review).toBe(true);
    expect(recheckedIg.flags.map((f) => f.rule_id)).toEqual(
      expect.arrayContaining(["VOICE_CONVERSATIONAL_OPENING", "IG_CAPTION_LENGTH"]),
    );
  });

  it("applyClientRechecks chỉ kiểm lại bản đã sửa tay, giữ nguyên bản chưa sửa", () => {
    const baseReviews: DraftReview[] = [
      {
        ref: "facebook:public",
        blocking: false,
        needs_review: true,
        flags: [
          {
            rule_id: "VOICE_CONVERSATIONAL_OPENING",
            category: "voice",
            severity: "review",
            evidence: '"Chào bạn"',
            explanation: "Mở đầu giống trò chuyện, chưa giống bài đăng",
            suggestion: "",
            overridable: true,
            detected_by: "code",
          },
        ],
      },
      {
        ref: "instagram:public",
        blocking: false,
        needs_review: false,
        flags: [],
      },
    ];

    const edits = setDraftEdit(
      {},
      FB_DRAFT,
      "TikTok vừa công bố Smart+ giúp tối ưu chiến dịch.\nNguồn: TikTok Newsroom, 07/10/2024.\n\n#Ecomdy #TikTokAds",
    );
    const effectiveDrafts = applyDraftEdits([FB_DRAFT, IG_DRAFT], edits);
    const updatedReviews = applyClientRechecks(effectiveDrafts, [FB_DRAFT, IG_DRAFT], edits, baseReviews);

    expect(updatedReviews?.[0].needs_review).toBe(false);
    expect(updatedReviews?.[0].flags).toEqual([]);
    expect(updatedReviews?.[1]).toBe(baseReviews[1]);
  });

  it("A1: sửa tay chèn dòng nguồn vào giữa đoạn → kiểm lại phía client báo LAYOUT_SOURCE_LINE", () => {
    const inlineSourceDraft: VariantDraft = {
      ...FB_DRAFT,
      text: "Smart+ tối ưu chiến dịch tự động. Nguồn: TikTok Newsroom, 07/10/2024.",
    };
    const rechecked = recheckEditedDraftClient(inlineSourceDraft);
    expect(rechecked.flags.map((f) => f.rule_id)).toContain("LAYOUT_SOURCE_LINE");
    expect(rechecked.blocking).toBe(false);
  });

  it("Đợt B1: lịch sử phiên bản viết lại lưu tuần tự và chuyển qua lại bằng ‹ ›", () => {
    let h = createVersionHistory("Bản 1");
    expect(h).toEqual({ versions: ["Bản 1"], index: 0 });

    h = pushDraftVersion(h, "Bản 2");
    h = pushDraftVersion(h, "Bản 3");
    expect(h).toEqual({ versions: ["Bản 1", "Bản 2", "Bản 3"], index: 2 });

    // Không thêm trùng nếu giống hệt bản hiện tại
    expect(pushDraftVersion(h, "Bản 3")).toEqual(h);

    const prev = stepDraftVersion(h, -1);
    expect(prev.index).toBe(1);
    expect(prev.versions[prev.index]).toBe("Bản 2");

    const backStart = stepDraftVersion(stepDraftVersion(prev, -1), -1);
    expect(backStart.index).toBe(0);

    const forward = stepDraftVersion(backStart, 1);
    expect(forward.index).toBe(1);
  });
});
