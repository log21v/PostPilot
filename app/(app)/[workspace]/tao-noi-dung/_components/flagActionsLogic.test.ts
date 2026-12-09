import { describe, expect, it } from "vitest";
import {
  CIRCUMVENTION_DISMISS_REASON,
  SENSITIVE_DISMISS_REASON,
  isSelfResponsibilityReason,
} from "@/lib/checks/circumvention";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import {
  applyFlagStateToReview,
  buildFlagFixInstruction,
  canDismissFlag,
  collectAllDismissedFlags,
  countDismissedFlags,
  locateSingleFlagRange,
  markFlagDismissed,
  markFlagResolved,
  replaceTextRange,
  requiresCircumventionConfirmation,
  requiresSelfResponsibility,
  requiresSelfResponsibilityConfirmation,
  restoreDismissedFlags,
} from "./flagActionsLogic";

const BLOCK_OVERRIDABLE: CheckFlag = {
  rule_id: "AI_OVERGENERALIZATION",
  category: "grounding",
  severity: "block",
  evidence: "tăng 52% ROAS",
  explanation: "Số liệu thiếu điều kiện áp dụng",
  suggestion: "Ghi rõ áp dụng cho chiến dịch thử nghiệm",
  overridable: true,
  detected_by: "gemini",
};

const SELF_HARM_NON_OVERRIDABLE: CheckFlag = {
  rule_id: "CNT-SELF-HARM",
  category: "content",
  severity: "block",
  evidence: '"tự tử"',
  explanation: "Bài có nội dung về tự tử hoặc tự hại. Không được đăng nội dung này.",
  suggestion: "Xóa hoàn toàn nội dung liên quan đến tự tử hoặc tự hại khỏi bài viết.",
  overridable: false,
  detected_by: "code",
};

const REVIEW_OVERRIDABLE: CheckFlag = {
  rule_id: "VOICE_CONVERSATIONAL_OPENING",
  category: "voice",
  severity: "review",
  evidence: '"Chào bạn"',
  explanation: "Mở đầu giống trò chuyện",
  suggestion: "Đổi sang câu mở đầu trực tiếp",
  overridable: true,
  detected_by: "code",
};

const BASE_REVIEW: DraftReview = {
  ref: "facebook:public",
  flags: [BLOCK_OVERRIDABLE, REVIEW_OVERRIDABLE],
  blocking: true,
  needs_review: true,
};

describe("flagActionsLogic", () => {
  it("cho phép bỏ qua cờ overridable=true (kể cả block), KHÔNG cho bỏ qua cờ overridable=false", () => {
    expect(canDismissFlag(BLOCK_OVERRIDABLE)).toBe(true);
    expect(canDismissFlag(REVIEW_OVERRIDABLE)).toBe(true);
    expect(canDismissFlag(SELF_HARM_NON_OVERRIDABLE)).toBe(false);

    const cannotDismiss = markFlagDismissed(undefined, "facebook:public", SELF_HARM_NON_OVERRIDABLE);
    expect(cannotDismiss.dismissedKeys).toHaveLength(0);
    expect(cannotDismiss.dismissedRecords).toHaveLength(0);

    const afterDismissBlock = markFlagDismissed(undefined, "facebook:public", BLOCK_OVERRIDABLE);
    expect(afterDismissBlock.dismissedKeys).toHaveLength(1);

    const filteredAfterBlock = applyFlagStateToReview(BASE_REVIEW, afterDismissBlock);
    expect(filteredAfterBlock.flags).toEqual([REVIEW_OVERRIDABLE]);
    expect(filteredAfterBlock.blocking).toBe(false);
    expect(filteredAfterBlock.needs_review).toBe(true);

    const afterDismissAll = markFlagDismissed(afterDismissBlock, "facebook:public", REVIEW_OVERRIDABLE);
    expect(countDismissedFlags(BASE_REVIEW.flags, afterDismissAll)).toBe(2);
    expect(collectAllDismissedFlags({ "facebook:public": afterDismissAll })).toEqual([
      {
        ref: "facebook:public",
        rule_id: "AI_OVERGENERALIZATION",
        evidence: "tăng 52% ROAS",
        explanation: "Số liệu thiếu điều kiện áp dụng",
      },
      {
        ref: "facebook:public",
        rule_id: "VOICE_CONVERSATIONAL_OPENING",
        evidence: '"Chào bạn"',
        explanation: "Mở đầu giống trò chuyện",
      },
    ]);

    const filteredAll = applyFlagStateToReview(BASE_REVIEW, afterDismissAll);
    expect(filteredAll.flags).toHaveLength(0);
    expect(filteredAll.blocking).toBe(false);
    expect(filteredAll.needs_review).toBe(false);
  });

  it("đánh dấu resolved ẩn cờ, tính lại blocking, và khôi phục chỉ mở lại cờ đã bỏ qua", () => {
    let state = markFlagResolved(undefined, BLOCK_OVERRIDABLE);
    state = markFlagDismissed(state, "facebook:public", REVIEW_OVERRIDABLE);

    const filtered = applyFlagStateToReview(BASE_REVIEW, state);
    expect(filtered.flags).toHaveLength(0);
    expect(filtered.blocking).toBe(false);
    expect(filtered.needs_review).toBe(false);

    const restored = restoreDismissedFlags(state);
    expect(countDismissedFlags(BASE_REVIEW.flags, restored)).toBe(0);
    const afterRestore = applyFlagStateToReview(BASE_REVIEW, restored);
    expect(afterRestore.flags).toEqual([REVIEW_OVERRIDABLE]);
    expect(afterRestore.blocking).toBe(false);
    expect(afterRestore.needs_review).toBe(true);
  });

  it("locateSingleFlagRange mở rộng ra đúng phạm vi CÂU chứa evidence và replaceTextRange thay đúng câu", () => {
    const text = "Mở đầu bài viết. Smart+ giúp tăng 52% ROAS cho chiến dịch. Kết thúc bài.";
    const { text: nfc, range } = locateSingleFlagRange(text, BLOCK_OVERRIDABLE);
    expect(range).not.toBeNull();
    if (!range) return;
    expect(nfc.slice(range.start, range.end)).toBe("Smart+ giúp tăng 52% ROAS cho chiến dịch.");
    expect(
      replaceTextRange(nfc, range.start, range.end, "Smart+ giúp tăng 52% ROAS trong thử nghiệm."),
    ).toBe("Mở đầu bài viết. Smart+ giúp tăng 52% ROAS trong thử nghiệm. Kết thúc bài.");
  });

  it("buildFlagFixInstruction gộp suggestion + explanation và cắt tối đa 300 ký tự", () => {
    const short = buildFlagFixInstruction(BLOCK_OVERRIDABLE);
    expect(short).toBe("Ghi rõ áp dụng cho chiến dịch thử nghiệm — Số liệu thiếu điều kiện áp dụng");

    const long = buildFlagFixInstruction({ suggestion: "a".repeat(250), explanation: "b".repeat(250) });
    expect(long.length).toBeLessThanOrEqual(300);
  });

  it("bỏ qua 1 thẻ đã gộp (merged_sources) sẽ ghi nhận bỏ qua cho tất cả cờ nguồn", () => {
    const mergedFlag: CheckFlag = {
      rule_id: "AI_SENSITIVE_TOPIC",
      category: "content",
      severity: "block",
      evidence: "tự tử",
      explanation: "Nội dung nhạy cảm về tự hại.",
      suggestion: "Bỏ đoạn này.",
      overridable: true,
      detected_by: "gemini",
      merged_sources: [
        { rule_id: "CNT-01", evidence: '"tự tử"', explanation: "Từ thuộc nhóm nhạy cảm", detected_by: "code" },
        { rule_id: "AI_SENSITIVE_TOPIC", evidence: "tự tử", explanation: "Nội dung nhạy cảm về tự hại.", detected_by: "gemini" },
      ],
    };

    const next = markFlagDismissed(undefined, "facebook:public", mergedFlag, {
      selfResponsibilityAcknowledged: true,
    });
    expect(next.dismissedRecords.map((r) => r.rule_id)).toEqual(
      expect.arrayContaining(["CNT-01", "AI_SENSITIVE_TOPIC"]),
    );
    expect(next.dismissedRecords).toHaveLength(2);
    expect(next.dismissedRecords.every((r) => r.reason === SENSITIVE_DISMISS_REASON)).toBe(true);
  });

  it("D53: lỗi quy cách API nền tảng (caption quá giới hạn IG) không bỏ qua được ở client và vẫn chặn gửi duyệt", () => {
    const igCaptionFlag: CheckFlag = {
      rule_id: "IG_CAPTION_LENGTH",
      category: "platform_spec",
      severity: "block",
      evidence: "2350 ký tự",
      explanation: "Caption Instagram tối đa 2200 ký tự.",
      suggestion: "Rút gọn còn tối đa 2200 ký tự.",
      overridable: false,
      detected_by: "code",
    };

    expect(canDismissFlag(igCaptionFlag)).toBe(false);

    const afterDismiss = markFlagDismissed(undefined, "instagram:public", igCaptionFlag);
    expect(afterDismiss.dismissedKeys).toHaveLength(0);
    expect(afterDismiss.dismissedRecords).toHaveLength(0);

    const review: DraftReview = {
      ref: "instagram:public",
      flags: [igCaptionFlag],
      blocking: true,
      needs_review: false,
    };
    const filtered = applyFlagStateToReview(review, afterDismiss);
    expect(filtered.flags).toEqual([igCaptionFlag]);
    expect(filtered.blocking).toBe(true);
  });

  it("D53 + C: cờ nội dung nhạy cảm cần xác nhận tự chịu trách nhiệm trước khi bỏ qua và ghi lý do riêng", () => {
    const sensitiveFlag: CheckFlag = {
      rule_id: "AI_SENSITIVE_TOPIC",
      category: "content",
      severity: "block",
      evidence: "chủ đề nhạy cảm",
      explanation: "Nội dung có yếu tố nhạy cảm.",
      suggestion: "Cân nhắc diễn đạt lại.",
      overridable: true,
      detected_by: "gemini",
    };

    expect(canDismissFlag(sensitiveFlag)).toBe(true);
    expect(requiresSelfResponsibility(sensitiveFlag)).toBe(true);
    expect(requiresSelfResponsibilityConfirmation(sensitiveFlag)).toBe("sensitive");

    const withoutAck = markFlagDismissed(undefined, "facebook:public", sensitiveFlag);
    expect(withoutAck.dismissedKeys).toHaveLength(0);

    const next = markFlagDismissed(undefined, "facebook:public", sensitiveFlag, {
      selfResponsibilityAcknowledged: true,
    });
    expect(next.dismissedKeys).toHaveLength(1);
    expect(next.dismissedRecords).toEqual([
      {
        ref: "facebook:public",
        rule_id: "AI_SENSITIVE_TOPIC",
        evidence: "chủ đề nhạy cảm",
        explanation: "Nội dung có yếu tố nhạy cảm.",
        reason: SENSITIVE_DISMISS_REASON,
        selfResponsibilityAcknowledged: true,
      },
    ]);

    const review: DraftReview = {
      ref: "facebook:public",
      flags: [sensitiveFlag],
      blocking: true,
      needs_review: false,
    };
    const filtered = applyFlagStateToReview(review, next);
    expect(filtered.flags).toHaveLength(0);
    expect(filtered.blocking).toBe(false);
  });

  it("D53: thẻ gộp có chứa cờ quy cách API cứng trong merged_sources sẽ bị chặn không bỏ qua được", () => {
    const mergedHardFlag: CheckFlag = {
      rule_id: "AI_PLATFORM_SPEC",
      category: "platform_spec",
      severity: "block",
      evidence: "2350 ký tự",
      explanation: "Caption vượt quá giới hạn ký tự của Instagram.",
      suggestion: "Rút gọn còn tối đa 2200 ký tự.",
      overridable: false,
      detected_by: "gemini",
      merged_sources: [
        {
          rule_id: "IG_CAPTION_LENGTH",
          evidence: "2350 ký tự",
          explanation: "Caption Instagram tối đa 2200 ký tự.",
          detected_by: "code",
        },
        {
          rule_id: "AI_PLATFORM_SPEC",
          evidence: "2350 ký tự",
          explanation: "Caption vượt quá giới hạn ký tự của Instagram.",
          detected_by: "gemini",
        },
      ],
    };

    expect(canDismissFlag(mergedHardFlag)).toBe(false);
    const next = markFlagDismissed(undefined, "instagram:public", mergedHardFlag);
    expect(next.dismissedKeys).toHaveLength(0);
    expect(next.dismissedRecords).toHaveLength(0);

    const review: DraftReview = {
      ref: "instagram:public",
      flags: [mergedHardFlag],
      blocking: true,
      needs_review: false,
    };
    const filtered = applyFlagStateToReview(review, next);
    expect(filtered.flags).toEqual([mergedHardFlag]);
    expect(filtered.blocking).toBe(true);
  });

  it("03/12/2026: IG_HASHTAG_COUNT (>5 hashtag) là cảnh báo review và bỏ qua (dismiss) được", () => {
    const igHashtagFlag: CheckFlag = {
      rule_id: "IG_HASHTAG_COUNT",
      category: "platform_spec",
      severity: "review",
      evidence: "6 hashtag",
      explanation:
        "Instagram chỉ tính tối đa 5 hashtag mỗi bài. Hashtag từ thứ 6 vẫn đăng được nhưng không có tác dụng, chỉ hiện như chữ thường.",
      suggestion: "Giữ 5 hashtag quan trọng nhất.",
      overridable: true,
      detected_by: "code",
    };

    expect(canDismissFlag(igHashtagFlag)).toBe(true);
    const next = markFlagDismissed(undefined, "instagram:public", igHashtagFlag);
    expect(next.dismissedKeys).toHaveLength(1);
    expect(next.dismissedRecords).toHaveLength(1);
    expect(next.dismissedRecords[0].rule_id).toBe("IG_HASHTAG_COUNT");

    const review: DraftReview = {
      ref: "instagram:public",
      flags: [igHashtagFlag],
      blocking: false,
      needs_review: true,
    };
    const filtered = applyFlagStateToReview(review, next);
    expect(filtered.flags).toHaveLength(0);
    expect(filtered.blocking).toBe(false);
    expect(filtered.needs_review).toBe(false);
  });

  it("POL_CIRCUMVENTION: không ghi dismissal khi chưa tích xác nhận; có tích thì ghi kèm lý do tự chịu trách nhiệm", () => {
    const circumventionFlag: CheckFlag = {
      rule_id: "POL_CIRCUMVENTION",
      category: "content",
      severity: "review",
      evidence: '"g.i.ả.m c.â.n"',
      explanation: "Kiểu viết này bị nền tảng xếp vào lỗi lách hệ thống, có thể khóa trang; nên dùng uyển ngữ.",
      suggestion: "Viết tiếng Việt chuẩn và dùng uyển ngữ.",
      overridable: true,
      detected_by: "code",
    };

    expect(canDismissFlag(circumventionFlag)).toBe(true);
    expect(requiresCircumventionConfirmation(circumventionFlag)).toBe(true);
    expect(requiresCircumventionConfirmation(REVIEW_OVERRIDABLE)).toBe(false);

    // Chưa tích xác nhận (không truyền options hoặc false) -> không ghi dismissal.
    const withoutAck = markFlagDismissed(undefined, "facebook:public", circumventionFlag);
    expect(withoutAck.dismissedKeys).toHaveLength(0);
    expect(withoutAck.dismissedRecords).toHaveLength(0);

    const falseAck = markFlagDismissed(undefined, "facebook:public", circumventionFlag, {
      circumventionAcknowledged: false,
    });
    expect(falseAck.dismissedKeys).toHaveLength(0);
    expect(falseAck.dismissedRecords).toHaveLength(0);

    // Có tích xác nhận -> ghi dismissal kèm lý do xác nhận tự chịu trách nhiệm.
    const withAck = markFlagDismissed(undefined, "facebook:public", circumventionFlag, {
      circumventionAcknowledged: true,
    });
    expect(withAck.dismissedKeys).toHaveLength(1);
    expect(withAck.dismissedRecords).toEqual([
      {
        ref: "facebook:public",
        rule_id: "POL_CIRCUMVENTION",
        evidence: '"g.i.ả.m c.â.n"',
        explanation: "Kiểu viết này bị nền tảng xếp vào lỗi lách hệ thống, có thể khóa trang; nên dùng uyển ngữ.",
        reason: CIRCUMVENTION_DISMISS_REASON,
        circumventionAcknowledged: true,
        selfResponsibilityAcknowledged: true,
      },
    ]);

    const review: DraftReview = {
      ref: "facebook:public",
      flags: [circumventionFlag],
      blocking: false,
      needs_review: true,
    };
    expect(applyFlagStateToReview(review, withoutAck).flags).toEqual([circumventionFlag]);
    expect(applyFlagStateToReview(review, withAck).flags).toHaveLength(0);
  });

  it("POL_CIRCUMVENTION trong thẻ gộp (merged_sources): cũng yêu cầu xác nhận trước khi ghi dismissal", () => {
    const mergedCircumventionFlag: CheckFlag = {
      rule_id: "AI_SENSITIVE_TOPIC",
      category: "content",
      severity: "review",
      evidence: '"t.ự t.ử"',
      explanation: "Cách viết tách chữ thuộc lỗi lách kiểm duyệt.",
      suggestion: "Dùng uyển ngữ an toàn.",
      overridable: true,
      detected_by: "gemini",
      merged_sources: [
        {
          rule_id: "POL_CIRCUMVENTION",
          evidence: '"t.ự t.ử"',
          explanation: "Kiểu viết này bị nền tảng xếp vào lỗi lách hệ thống.",
          detected_by: "code",
        },
        {
          rule_id: "AI_SENSITIVE_TOPIC",
          evidence: '"t.ự t.ử"',
          explanation: "Cách viết tách chữ thuộc lỗi lách kiểm duyệt.",
          detected_by: "gemini",
        },
      ],
    };

    expect(requiresCircumventionConfirmation(mergedCircumventionFlag)).toBe(true);

    const withoutAck = markFlagDismissed(undefined, "facebook:public", mergedCircumventionFlag);
    expect(withoutAck.dismissedKeys).toHaveLength(0);
    expect(withoutAck.dismissedRecords).toHaveLength(0);

    const withAck = markFlagDismissed(undefined, "facebook:public", mergedCircumventionFlag, {
      circumventionAcknowledged: true,
    });
    expect(withAck.dismissedKeys).toHaveLength(1);
    expect(withAck.dismissedRecords).toHaveLength(2);
    expect(withAck.dismissedRecords.every((r) => r.reason === CIRCUMVENTION_DISMISS_REASON)).toBe(true);
    expect(withAck.dismissedRecords.every((r) => r.circumventionAcknowledged === true)).toBe(true);
  });

  it("C: requiresSelfResponsibility nhận diện đủ nhóm nhạy cảm + has_sensitive_terms và isSelfResponsibilityReason nhận cả 2 lý do", () => {
    const cases: CheckFlag[] = [
      { ...REVIEW_OVERRIDABLE, rule_id: "CNT-01", evidence: '"tự tử"' },
      { ...REVIEW_OVERRIDABLE, rule_id: "CNT-08", evidence: '"vay nóng"' },
      { ...REVIEW_OVERRIDABLE, rule_id: "REACH_SENSITIVE_WORDING", evidence: '"lừa đảo"' },
      { ...REVIEW_OVERRIDABLE, rule_id: "POL_PERSONAL_ATTRIBUTE", evidence: '"bạn đang bị béo phì"' },
      {
        ...BLOCK_OVERRIDABLE,
        evidence: "nợ nần hoặc bị lừa đảo cho vay lãi suất cao",
        has_sensitive_terms: true,
      },
    ];
    for (const flag of cases) {
      expect(requiresSelfResponsibility(flag)).toBe(true);
      expect(requiresSelfResponsibilityConfirmation(flag)).toBe("sensitive");
    }
    expect(requiresSelfResponsibility(REVIEW_OVERRIDABLE)).toBe(false);
    expect(requiresSelfResponsibility(BLOCK_OVERRIDABLE)).toBe(false);

    expect(isSelfResponsibilityReason(CIRCUMVENTION_DISMISS_REASON)).toBe(true);
    expect(isSelfResponsibilityReason(SENSITIVE_DISMISS_REASON)).toBe(true);
    expect(isSelfResponsibilityReason("Người viết bỏ qua khi gửi duyệt")).toBe(false);
  });
});
