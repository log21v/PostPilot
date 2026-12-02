// MT-P1: unit test cho hàng nút tab nền tảng ở khu bản nháp (chỉ hiện khi có hơn 1 nền tảng).
import { describe, expect, it } from "vitest";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import {
  buildDraftPlatformTabs,
  resolveActivePlatformTab,
  shouldShowPlatformTabs,
} from "./draftTabsLogic";

function makeDraft(channel: VariantDraft["channel"], segment_id: string | null = null): VariantDraft {
  return {
    channel,
    segment_id,
    subject: channel === "email" ? "Tiêu đề email" : "",
    text: `Nội dung ${channel}`,
    hashtags: [],
    cta: "",
    fact_ids_used: ["F1"],
    evidence: [],
  };
}

function makeReview(ref: string, issues: { severity: "block" | "review" | "info" }[] = []): DraftReview {
  return {
    ref,
    blocking: issues.some((i) => i.severity === "block"),
    needs_review: issues.some((i) => i.severity === "review" || i.severity === "block"),
    flags: issues.map((i, idx) => ({
      rule_id: `R${idx}`,
      category: "content",
      severity: i.severity,
      overridable: i.severity !== "block",
      evidence: "x",
      explanation: "y",
      suggestion: "z",
      detected_by: "code",
    })),
  };
}

describe("draftTabsLogic", () => {
  it("chỉ 1 nền tảng → không hiện hàng tab", () => {
    const tabs = buildDraftPlatformTabs([makeDraft("facebook")], [makeReview("facebook:public")]);
    expect(tabs).toHaveLength(1);
    expect(shouldShowPlatformTabs(tabs)).toBe(false);
    expect(tabs[0].label).toBe("Facebook");
    expect(tabs[0].status.label).toBe("Đạt");
  });

  it("nhiều hơn 1 nền tảng (Facebook + Instagram + Email) → hiện hàng tab đúng thứ tự kèm trạng thái", () => {
    const drafts = [
      makeDraft("instagram"),
      makeDraft("email", "S1"),
      makeDraft("email", "S2"),
      makeDraft("facebook"),
    ];
    const reviews = [
      makeReview("facebook:public"),
      makeReview("instagram:public", [{ severity: "review" }, { severity: "block" }]),
      makeReview("email:S1", [{ severity: "review" }]),
      makeReview("email:S2"),
    ];

    const tabs = buildDraftPlatformTabs(drafts, reviews);
    expect(shouldShowPlatformTabs(tabs)).toBe(true);
    expect(tabs.map((t) => t.channel)).toEqual(["facebook", "instagram", "email"]);
    expect(tabs.map((t) => t.label)).toEqual(["Facebook", "Instagram", "Email"]);
    expect(tabs[0].status.label).toBe("Đạt");
    expect(tabs[1].status.label).toBe("Cần xem 2 chỗ");
    expect(tabs[1].status.blocking).toBe(true);
    expect(tabs[2].drafts).toHaveLength(2);
    expect(tabs[2].status.label).toBe("Cần xem 1 chỗ");
  });

  it("giữ tab đang chọn nếu còn tồn tại, ngược lại quay về tab đầu tiên", () => {
    const tabs = buildDraftPlatformTabs([makeDraft("facebook"), makeDraft("instagram")], []);
    expect(resolveActivePlatformTab(tabs, "instagram")).toBe("instagram");
    expect(resolveActivePlatformTab(tabs, "email")).toBe("facebook");
    expect(resolveActivePlatformTab(tabs, null)).toBe("facebook");
    expect(resolveActivePlatformTab([], "facebook")).toBeNull();
  });
});
