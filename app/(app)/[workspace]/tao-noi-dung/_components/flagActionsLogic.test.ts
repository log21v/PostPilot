import { describe, expect, it } from "vitest";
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
  restoreDismissedFlags,
} from "./flagActionsLogic";

const BLOCK_NON_OVERRIDABLE: CheckFlag = {
  rule_id: "AI_OVERGENERALIZATION",
  category: "grounding",
  severity: "block",
  evidence: "tăng 52% ROAS",
  explanation: "Số liệu thiếu điều kiện áp dụng",
  suggestion: "Ghi rõ áp dụng cho chiến dịch thử nghiệm",
  overridable: false,
  detected_by: "gemini",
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
  flags: [BLOCK_NON_OVERRIDABLE, REVIEW_OVERRIDABLE],
  blocking: true,
  needs_review: true,
};

describe("flagActionsLogic", () => {
  it("không cho bỏ qua cờ overridable=false; cho bỏ qua cờ overridable=true và giảm số đếm", () => {
    expect(canDismissFlag(BLOCK_NON_OVERRIDABLE)).toBe(false);
    expect(canDismissFlag(REVIEW_OVERRIDABLE)).toBe(true);

    const afterTryBlock = markFlagDismissed(undefined, "facebook:public", BLOCK_NON_OVERRIDABLE);
    expect(afterTryBlock.dismissedKeys).toHaveLength(0);

    const afterDismissReview = markFlagDismissed(afterTryBlock, "facebook:public", REVIEW_OVERRIDABLE);
    expect(countDismissedFlags(BASE_REVIEW.flags, afterDismissReview)).toBe(1);
    expect(collectAllDismissedFlags({ "facebook:public": afterDismissReview })).toEqual([
      {
        ref: "facebook:public",
        rule_id: "VOICE_CONVERSATIONAL_OPENING",
        evidence: '"Chào bạn"',
        explanation: "Mở đầu giống trò chuyện",
      },
    ]);

    const filtered = applyFlagStateToReview(BASE_REVIEW, afterDismissReview);
    expect(filtered.flags).toHaveLength(1);
    expect(filtered.blocking).toBe(true);
    expect(filtered.needs_review).toBe(false);
  });

  it("đánh dấu resolved ẩn cờ, tính lại blocking, và khôi phục chỉ mở lại cờ đã bỏ qua", () => {
    let state = markFlagResolved(undefined, BLOCK_NON_OVERRIDABLE);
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

  it("locateSingleFlagRange định vị đúng evidence và replaceTextRange thay đúng chỗ", () => {
    const text = "Smart+ giúp tăng 52% ROAS cho chiến dịch.";
    const { text: nfc, range } = locateSingleFlagRange(text, BLOCK_NON_OVERRIDABLE);
    expect(range).not.toBeNull();
    if (!range) return;
    expect(nfc.slice(range.start, range.end)).toBe("tăng 52% ROAS");
    expect(replaceTextRange(nfc, range.start, range.end, "tăng 52% ROAS trong thử nghiệm")).toBe(
      "Smart+ giúp tăng 52% ROAS trong thử nghiệm cho chiến dịch.",
    );
  });

  it("buildFlagFixInstruction gộp suggestion + explanation và cắt tối đa 300 ký tự", () => {
    const short = buildFlagFixInstruction(BLOCK_NON_OVERRIDABLE);
    expect(short).toBe("Ghi rõ áp dụng cho chiến dịch thử nghiệm — Số liệu thiếu điều kiện áp dụng");

    const long = buildFlagFixInstruction({ suggestion: "a".repeat(250), explanation: "b".repeat(250) });
    expect(long.length).toBeLessThanOrEqual(300);
  });
});
