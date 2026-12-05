// Giấy 2.16 mục 5 (D51): ảnh chưa kiểm được thì bước 4 có cờ "Cần người duyệt: chưa kiểm được nội dung ảnh".
import { describe, expect, it } from "vitest";
import type { CheckFlag } from "@/lib/checks/types";
import {
  IMAGE_UNCHECKED_RULE_ID,
  buildImageFlagsByRef,
  reviewFlagsForAttachedImage,
} from "./attachImageLogic";
import { ruleTitle } from "./flagHighlightLogic";

const AI_FLAG: CheckFlag = {
  rule_id: "IMG-LOW-QUALITY",
  category: "image",
  severity: "info",
  evidence: "ảnh mờ",
  explanation: "Ảnh hơi mờ.",
  suggestion: "Dùng ảnh rõ hơn.",
  overridable: true,
  detected_by: "image",
};

describe("ảnh chưa kiểm được → cờ Cần người duyệt", () => {
  it("có warning, không có cờ AI → 1 cờ IMG-UNCHECKED mức review, bỏ qua được", () => {
    const flags = reviewFlagsForAttachedImage({ flags: [], warning: "Chưa kiểm được nội dung ảnh; cần người kiểm lại trước khi đăng." });
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({ rule_id: IMAGE_UNCHECKED_RULE_ID, category: "image", severity: "review", overridable: true });
    expect(ruleTitle(IMAGE_UNCHECKED_RULE_ID)).toBe("Chưa kiểm được nội dung ảnh");
  });

  it("đã kiểm được (có cờ AI hoặc không có warning) → giữ nguyên, không thêm cờ", () => {
    expect(reviewFlagsForAttachedImage({ flags: [AI_FLAG], warning: null })).toEqual([AI_FLAG]);
    expect(reviewFlagsForAttachedImage({ flags: [], warning: null })).toEqual([]);
    expect(reviewFlagsForAttachedImage({ flags: [], warning: "   " })).toEqual([]);
  });

  it("không có ảnh → không có cờ", () => {
    expect(reviewFlagsForAttachedImage(null)).toEqual([]);
  });

  it("cờ chỉ gắn cho bài Facebook/Instagram, không gắn email", () => {
    const map = buildImageFlagsByRef(
      [
        { channel: "facebook", segment_id: null },
        { channel: "instagram", segment_id: null },
        { channel: "email", segment_id: "S1" },
      ],
      reviewFlagsForAttachedImage({ flags: [], warning: "Chưa kiểm được nội dung ảnh." }),
    );
    expect(Object.keys(map).sort()).toEqual(["facebook:public", "instagram:public"]);
    expect(map["facebook:public"][0].rule_id).toBe(IMAGE_UNCHECKED_RULE_ID);
  });
});
