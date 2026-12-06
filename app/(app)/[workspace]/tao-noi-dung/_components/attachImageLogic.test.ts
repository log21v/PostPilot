import { describe, expect, it } from "vitest";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import { canDismissFlag, requiresSelfResponsibility } from "./flagActionsLogic";
import {
  MAX_IMAGE_BYTES,
  MISSING_SOCIAL_IMAGE_ERROR,
  applyProcessStepToImageStages,
  assetIdsForChannel,
  buildImageFlagsByRef,
  createInitialImageStages,
  failRunningImageStages,
  formatProcessPaddedNotice,
  hasSocialChannelMissingImage,
  imageDescriptionForWriting,
  mergeImageFlagsIntoReviews,
  parseProcessNdjsonLine,
  previewUrlForChannel,
  updateImageStage,
  validateSelectedImageFile,
} from "./attachImageLogic";

const IMG_SENSITIVE: CheckFlag = {
  rule_id: "IMG-SENSITIVE",
  category: "image",
  severity: "block",
  overridable: true,
  evidence: "",
  explanation: "Ảnh có nội dung nhạy cảm.",
  suggestion: "Đổi ảnh khác.",
  detected_by: "image",
};

const IMG_MINOR: CheckFlag = {
  rule_id: "IMG-MINOR-FACE",
  category: "image",
  severity: "review",
  overridable: true,
  evidence: "",
  explanation: "Ảnh có học sinh nhìn rõ mặt.",
  suggestion: "Chỉ đăng khi có đồng ý.",
  detected_by: "image",
};

const TEXT_FLAG: CheckFlag = {
  rule_id: "CNT-07",
  category: "content",
  severity: "review",
  overridable: true,
  evidence: "hiệu quả nhất",
  explanation: "Từ khẳng định tuyệt đối.",
  suggestion: "Giảm nhẹ câu chữ.",
  detected_by: "code",
};

const DRAFTS: Pick<VariantDraft, "channel" | "segment_id">[] = [
  { channel: "facebook", segment_id: null },
  { channel: "instagram", segment_id: null },
  { channel: "email", segment_id: "S1" },
  { channel: "message", segment_id: "S1" },
];

describe("attachImageLogic", () => {
  it("validateSelectedImageFile từ chối video, sai định dạng, vượt 20MB hoặc chưa tích quyền", () => {
    expect(validateSelectedImageFile(null, true)).toBeTruthy();
    expect(validateSelectedImageFile({ type: "video/mp4", size: 1000 }, true)).toMatch(/video/i);
    expect(validateSelectedImageFile({ type: "image/gif", size: 1000 }, true)).toMatch(/JPEG, PNG hoặc WebP/);
    expect(validateSelectedImageFile({ type: "image/jpeg", size: MAX_IMAGE_BYTES + 1 }, true)).toMatch(/20 MB/);
    expect(validateSelectedImageFile({ type: "image/png", size: 1024 }, false)).toMatch(/quyền sử dụng/);
    expect(validateSelectedImageFile({ type: "image/webp", size: 2048 }, true)).toBeNull();
  });

  it("assetIdsForChannel tách bản FB và IG; ảnh cũ chỉ có 1 bản vẫn tương thích ngược; email/tin nhắn không gắn ảnh", () => {
    // Tách kênh khi có cả bản IG và FB
    expect(assetIdsForChannel("facebook", "asset-ig", "asset-fb")).toEqual(["asset-fb"]);
    expect(assetIdsForChannel("instagram", "asset-ig", "asset-fb")).toEqual(["asset-ig"]);
    expect(assetIdsForChannel("email", "asset-ig", "asset-fb")).toEqual([]);
    expect(assetIdsForChannel("message", "asset-ig", "asset-fb")).toEqual([]);
    // Tương thích ảnh cũ chỉ có 1 bản (không có fbAssetId)
    expect(assetIdsForChannel("facebook", "asset-4x5")).toEqual(["asset-4x5"]);
    expect(assetIdsForChannel("facebook", "asset-4x5", null)).toEqual(["asset-4x5"]);
    expect(assetIdsForChannel("instagram", "asset-4x5")).toEqual(["asset-4x5"]);
    expect(assetIdsForChannel("facebook", null)).toEqual([]);
  });

  it("previewUrlForChannel chọn đúng ảnh xem trước cho FB/IG và tương thích ảnh cũ", () => {
    expect(
      previewUrlForChannel("facebook", { previewUrl: "https://ig.jpg", fbPreviewUrl: "https://fb.jpg" }),
    ).toBe("https://fb.jpg");
    expect(
      previewUrlForChannel("instagram", { previewUrl: "https://ig.jpg", fbPreviewUrl: "https://fb.jpg" }),
    ).toBe("https://ig.jpg");
    expect(previewUrlForChannel("facebook", { previewUrl: "https://legacy.jpg" })).toBe("https://legacy.jpg");
    expect(previewUrlForChannel("email", { previewUrl: "https://ig.jpg", fbPreviewUrl: "https://fb.jpg" })).toBeNull();
  });

  it("hasSocialChannelMissingImage chặn khi có bài FB/IG mà thiếu ảnh; bài chỉ email thì không chặn", () => {
    expect(hasSocialChannelMissingImage(DRAFTS, null)).toBe(true);
    expect(hasSocialChannelMissingImage(DRAFTS, "asset-4x5")).toBe(false);
    expect(
      hasSocialChannelMissingImage(
        [
          { channel: "email" },
          { channel: "message" },
        ],
        null,
      ),
    ).toBe(false);
    expect(MISSING_SOCIAL_IMAGE_ERROR).toBe("Bài Facebook/Instagram cần 1 ảnh. Bấm Thêm ảnh ở cột trái.");
  });

  it("buildImageFlagsByRef chỉ gắn cờ IMG-* cho FB và IG, không gắn cho email/tin nhắn", () => {
    const map = buildImageFlagsByRef(DRAFTS, [IMG_MINOR]);
    expect(Object.keys(map).sort()).toEqual(["facebook:public", "instagram:public"]);
    expect(map["facebook:public"]).toHaveLength(1);
    expect(map["instagram:public"]).toHaveLength(1);
    expect(map["email:S1"]).toBeUndefined();
    expect(map["message:S1"]).toBeUndefined();
  });

  it("mergeImageFlagsIntoReviews thay cờ ảnh sau bước 4 mà giữ nguyên cờ chữ và bài email", () => {
    const initial: DraftReview[] = [
      { ref: "facebook:public", flags: [TEXT_FLAG, IMG_MINOR], blocking: false, needs_review: true },
      { ref: "instagram:public", flags: [IMG_MINOR], blocking: false, needs_review: true },
      { ref: "email:S1", flags: [TEXT_FLAG], blocking: false, needs_review: true },
    ];

    const withSensitive = mergeImageFlagsIntoReviews(initial, DRAFTS, [IMG_SENSITIVE]);
    expect(withSensitive).not.toBeNull();
    expect(withSensitive![0].flags.map((f) => f.rule_id)).toEqual(["CNT-07", "IMG-SENSITIVE"]);
    expect(withSensitive![0].blocking).toBe(true);
    expect(withSensitive![1].flags.map((f) => f.rule_id)).toEqual(["IMG-SENSITIVE"]);
    expect(withSensitive![1].blocking).toBe(true);
    expect(withSensitive![2].flags.map((f) => f.rule_id)).toEqual(["CNT-07"]);
    expect(withSensitive![2].blocking).toBe(false);

    const cleared = mergeImageFlagsIntoReviews(withSensitive, DRAFTS, []);
    expect(cleared![0].flags.map((f) => f.rule_id)).toEqual(["CNT-07"]);
    expect(cleared![0].blocking).toBe(false);
    expect(cleared![1].flags).toEqual([]);
    expect(cleared![1].blocking).toBe(false);
  });

  it("D58: canDismissFlag cho phép bỏ qua cả IMG-SENSITIVE và IMG-MINOR-FACE, riêng IMG-SENSITIVE cần xác nhận tự chịu trách nhiệm", () => {
    expect(canDismissFlag(IMG_SENSITIVE)).toBe(true);
    expect(requiresSelfResponsibility(IMG_SENSITIVE)).toBe(true);
    expect(canDismissFlag(IMG_MINOR)).toBe(true);
    expect(requiresSelfResponsibility(IMG_MINOR)).toBe(false);
  });

  it("parseProcessNdjsonLine đọc đúng step, success, error và bỏ qua dòng trống", () => {
    expect(parseProcessNdjsonLine("")).toEqual({ kind: "ignore" });
    expect(parseProcessNdjsonLine('{"step":"check","status":"done"}')).toEqual({
      kind: "step",
      step: "check",
    });
    expect(
      parseProcessNdjsonLine(
        JSON.stringify({
          status: "success",
          result: {
            assetId: "a1",
            fbAssetId: "a1-fb",
            igAction: "crop_4x5",
            padded: true,
            flags: [IMG_MINOR],
            description: "  Khung cảnh chụp ảnh ngoài trời nắng ấm.  ",
            warning: "Cần người kiểm lại.",
          },
        }),
      ),
    ).toMatchObject({
      kind: "success",
      result: {
        assetId: "a1",
        fbAssetId: "a1-fb",
        igAction: "crop_4x5",
        padded: true,
        flags: [IMG_MINOR],
        description: "Khung cảnh chụp ảnh ngoài trời nắng ấm.",
        warning: "Cần người kiểm lại.",
      },
    });
    expect(parseProcessNdjsonLine('{"status":"error","message":"Lỗi xử lý"}')).toEqual({
      kind: "error",
      message: "Lỗi xử lý",
    });
    expect(formatProcessPaddedNotice(true)).toMatch(/viền trắng/);
    expect(formatProcessPaddedNotice(false)).toBeNull();
  });

  it("chuyển trạng thái 5 bước xử lý ảnh đúng thứ tự và đánh dấu lỗi đúng bước đang chạy", () => {
    const initial = createInitialImageStages();
    expect(initial.map((s) => s.id)).toEqual([
      "img_upload",
      "img_check",
      "img_ai",
      "img_resize",
      "img_crop",
    ]);
    expect(initial.every((s) => s.status === "pending")).toBe(true);

    const uploading = updateImageStage(initial, "img_upload", { status: "running" });
    expect(uploading[0].status).toBe("running");

    const afterCheck = applyProcessStepToImageStages(uploading, "check");
    expect(afterCheck.map((s) => s.status)).toEqual(["done", "done", "running", "pending", "pending"]);

    const failedAtAi = failRunningImageStages(afterCheck, "Lỗi AI");
    expect(failedAtAi.find((s) => s.id === "img_ai")).toMatchObject({
      status: "error",
      summary: "Lỗi AI",
    });

    const afterResize = applyProcessStepToImageStages(afterCheck, "resize");
    expect(afterResize.map((s) => s.status)).toEqual(["done", "done", "done", "done", "running"]);

    const afterCrop = applyProcessStepToImageStages(afterResize, "crop");
    expect(afterCrop.every((s) => s.status === "done")).toBe(true);
  });

  it("imageDescriptionForWriting trả mô tả sạch khi có và null khi thiếu hoặc rỗng", () => {
    expect(imageDescriptionForWriting(null)).toBeNull();
    expect(imageDescriptionForWriting(undefined)).toBeNull();
    expect(imageDescriptionForWriting({ description: null })).toBeNull();
    expect(imageDescriptionForWriting({ description: "   \n  " })).toBeNull();
    expect(
      imageDescriptionForWriting({ description: "  Nhóm học sinh chụp ảnh kỷ yếu giữa sân trường nắng vàng.  " }),
    ).toBe("Nhóm học sinh chụp ảnh kỷ yếu giữa sân trường nắng vàng.");
  });
});
