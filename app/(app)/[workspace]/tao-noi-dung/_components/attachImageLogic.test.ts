import { describe, expect, it } from "vitest";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import { canDismissFlag, requiresSelfResponsibility } from "./flagActionsLogic";
import {
  MAX_COMBINED_IMAGE_DESCRIPTION_LENGTH,
  MAX_IMAGE_BYTES,
  MISSING_SOCIAL_IMAGE_ERROR,
  applyProcessStepToImageStages,
  assetIdsForChannel,
  buildImageFlagsByRef,
  countActiveAttachedImages,
  createAttachedImageId,
  createInitialImageStages,
  failRunningImageStages,
  formatProcessPaddedNotice,
  hasSocialChannelMissingImage,
  imageDescriptionForWriting,
  instagramRatioMismatch,
  mergeImageFlagsIntoReviews,
  moveImage,
  parseProcessNdjsonLine,
  previewUrlForChannel,
  previewUrlsForChannel,
  readyImagesSignature,
  removeImage,
  replaceImage,
  reviewFlagsForAttachedImages,
  updateImageStage,
  validateSelectedImageFile,
  withImageIndexPrefix,
  type AttachedImageState,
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
  it("validateSelectedImageFile nhận ảnh ≤20MB và video MP4/MOV ≤45MB; từ chối sai định dạng, quá dung lượng hoặc chưa tích quyền", () => {
    expect(validateSelectedImageFile(null, true)).toBeTruthy();
    expect(validateSelectedImageFile({ type: "video/mp4", size: 1000 }, true)).toBeNull();
    expect(validateSelectedImageFile({ type: "video/quicktime", size: 45 * 1024 * 1024 }, true)).toBeNull();
    expect(validateSelectedImageFile({ type: "video/mp4", size: 45 * 1024 * 1024 + 1 }, true)).toMatch(/45 MB/);
    expect(validateSelectedImageFile({ type: "video/webm", size: 1000 }, true)).toMatch(/MP4 hoặc MOV/);
    expect(validateSelectedImageFile({ type: "image/gif", size: 1000 }, true)).toMatch(/JPEG, PNG, WebP/);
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
    expect(MISSING_SOCIAL_IMAGE_ERROR).toBe(
      "Bài Facebook/Instagram cần 1 ảnh hoặc 1 video. Bấm Thêm ảnh/video ở cột trái.",
    );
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

  it("withImageIndexPrefix và reviewFlagsForAttachedImages gắn tiền tố 'Ảnh k: ' khi có >= 2 ảnh và giữ nguyên khi 1 ảnh", () => {
    const flagWithEvidence: CheckFlag = { ...IMG_MINOR, evidence: "học sinh đứng giữa khung" };
    // 1 ảnh: giữ nguyên evidence
    expect(withImageIndexPrefix([flagWithEvidence, IMG_SENSITIVE], 0, 1)).toEqual([
      flagWithEvidence,
      IMG_SENSITIVE,
    ]);

    // >= 2 ảnh: gắn tiền tố và không lặp nếu đã gắn
    const prefixed = withImageIndexPrefix([flagWithEvidence, IMG_SENSITIVE], 1, 3);
    expect(prefixed[0].evidence).toBe("Ảnh 2: học sinh đứng giữa khung");
    expect(prefixed[1].evidence).toBe("Ảnh 2");
    expect(withImageIndexPrefix(prefixed, 1, 3)).toEqual(prefixed);

    // Gộp nhiều ảnh cùng rule_id → evidence khác nhau để không đè khóa bỏ qua ở server
    const combined = reviewFlagsForAttachedImages([
      { flags: [IMG_MINOR], warning: null },
      { flags: [IMG_MINOR], warning: null },
      { flags: [], warning: "Chưa kiểm được nội dung ảnh" },
    ]);
    expect(combined).toHaveLength(3);
    expect(combined.map((f) => [f.rule_id, f.evidence])).toEqual([
      ["IMG-MINOR-FACE", "Ảnh 1"],
      ["IMG-MINOR-FACE", "Ảnh 2"],
      ["IMG-UNCHECKED", "Ảnh 3: Ảnh đính kèm"],
    ]);

    // Bỏ qua ảnh đang tải hoặc lỗi khi gộp cờ
    const withLoading = reviewFlagsForAttachedImages([
      { status: "uploading", flags: [IMG_SENSITIVE], warning: null },
      { status: "ready", flags: [IMG_MINOR], warning: null },
      { status: "error", flags: [], warning: "Lỗi" },
    ]);
    expect(withLoading).toHaveLength(1);
    expect(withLoading[0].evidence).toBe("");
  });

  it("createAttachedImageId tạo id ổn định khác nhau mỗi lần gọi", () => {
    const a = createAttachedImageId();
    const b = createAttachedImageId();
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
    expect(a).not.toBe(b);
  });

  it("assetIdsForChannel và previewUrlsForChannel với mảng ảnh: giữ thứ tự, tách FB/IG, bỏ ảnh đang tải hoặc lỗi", () => {
    const images: Pick<
      AttachedImageState,
      "status" | "editedAssetId" | "fbAssetId" | "previewUrl" | "fbPreviewUrl"
    >[] = [
      {
        status: "ready",
        editedAssetId: "ig-1",
        fbAssetId: "fb-1",
        previewUrl: "https://ig/1.jpg",
        fbPreviewUrl: "https://fb/1.jpg",
      },
      {
        status: "uploading",
        editedAssetId: "",
        fbAssetId: null,
        previewUrl: null,
        fbPreviewUrl: null,
      },
      {
        status: "ready",
        editedAssetId: "ig-2",
        fbAssetId: null,
        previewUrl: "https://ig/2.jpg",
        fbPreviewUrl: null,
      },
      {
        status: "error",
        editedAssetId: "ig-err",
        fbAssetId: "fb-err",
        previewUrl: "https://ig/err.jpg",
        fbPreviewUrl: "https://fb/err.jpg",
      },
    ];

    expect(assetIdsForChannel("facebook", images)).toEqual(["fb-1", "ig-2"]);
    expect(assetIdsForChannel("instagram", images)).toEqual(["ig-1", "ig-2"]);
    expect(assetIdsForChannel("email", images)).toEqual([]);

    expect(previewUrlsForChannel("facebook", images)).toEqual([
      "https://fb/1.jpg",
      "https://ig/2.jpg",
    ]);
    expect(previewUrlsForChannel("instagram", images)).toEqual([
      "https://ig/1.jpg",
      "https://ig/2.jpg",
    ]);
    expect(previewUrlsForChannel("message", images)).toEqual([]);
  });

  it("hasSocialChannelMissingImage với mảng ảnh: cần >= 1 ảnh sẵn sàng", () => {
    expect(hasSocialChannelMissingImage(DRAFTS, [])).toBe(true);
    expect(
      hasSocialChannelMissingImage(DRAFTS, [
        { status: "uploading", editedAssetId: "" },
        { status: "error", editedAssetId: "" },
      ]),
    ).toBe(true);
    expect(
      hasSocialChannelMissingImage(DRAFTS, [
        { status: "uploading", editedAssetId: "" },
        { status: "ready", editedAssetId: "ig-1" },
      ]),
    ).toBe(false);
    expect(hasSocialChannelMissingImage([{ channel: "email" }], [])).toBe(false);
  });

  it("imageDescriptionForWriting với mảng ảnh: 1 ảnh giữ nguyên, >= 2 ảnh gộp theo thứ tự và cắt <= 600 ký tự ưu tiên ảnh đầu", () => {
    expect(imageDescriptionForWriting([])).toBeNull();
    expect(
      imageDescriptionForWriting([
        { status: "ready", description: "  Khung cảnh sân trường nắng nhẹ.  " },
      ]),
    ).toBe("Khung cảnh sân trường nắng nhẹ.");

    // >= 2 ảnh sẵn sàng -> gộp "Ảnh 1: ...; Ảnh 2: ..."
    expect(
      imageDescriptionForWriting([
        { status: "ready", description: "Cổng trường đầy hoa phượng." },
        { status: "uploading", description: "Đang tải nên bỏ qua" },
        { status: "ready", description: "Lớp học chụp ảnh kỷ yếu." },
      ]),
    ).toBe("Ảnh 1: Cổng trường đầy hoa phượng.; Ảnh 2: Lớp học chụp ảnh kỷ yếu.");

    // Cắt <= 600 ký tự, ưu tiên giữ trọn ảnh đầu
    const long1 = "A".repeat(320);
    const long2 = "B".repeat(320);
    const long3 = "C".repeat(200);
    const combined = imageDescriptionForWriting([
      { status: "ready", description: long1 },
      { status: "ready", description: long2 },
      { status: "ready", description: long3 },
    ]);
    expect(combined).not.toBeNull();
    expect(combined!.length).toBeLessThanOrEqual(MAX_COMBINED_IMAGE_DESCRIPTION_LENGTH);
    expect(combined).toContain(`Ảnh 1: ${long1}`);
    expect(combined).toContain("Ảnh 2: ");
  });

  it("moveImage, removeImage, replaceImage thuần và không đột biến mảng gốc", () => {
    const items = [
      { id: "a", name: "1" },
      { id: "b", name: "2" },
      { id: "c", name: "3" },
    ];

    const moved = moveImage(items, 0, 2);
    expect(moved.map((i) => i.id)).toEqual(["b", "c", "a"]);
    expect([...moved.map((i) => i.id)].sort()).toEqual([...items.map((i) => i.id)].sort());
    expect(items.map((i) => i.id)).toEqual(["a", "b", "c"]);
    // Biên không hợp lệ trả bản sao giữ nguyên
    expect(moveImage(items, -1, 1).map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(moveImage(items, 1, 5).map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(moveImage(items, 1, 1).map((i) => i.id)).toEqual(["a", "b", "c"]);

    const removed = removeImage(items, "b");
    expect(removed.map((i) => i.id)).toEqual(["a", "c"]);
    expect(items).toHaveLength(3);

    const replaced = replaceImage(items, "b", { id: "b2", name: "2-new" });
    expect(replaced.map((i) => i.id)).toEqual(["a", "b2", "c"]);
    expect(items[1].id).toBe("b");
  });

  it("readyImagesSignature có tính đến thứ tự và bỏ qua ảnh đang tải hoặc lỗi", () => {
    const img1 = {
      status: "ready" as const,
      editedAssetId: "ig-1",
      fbAssetId: "fb-1",
      flags: [IMG_MINOR],
      warning: null,
      description: "Ảnh 1",
    };
    const img2 = {
      status: "ready" as const,
      editedAssetId: "ig-2",
      fbAssetId: "fb-2",
      flags: [],
      warning: null,
      description: "Ảnh 2",
    };
    const loading = {
      status: "uploading" as const,
      editedAssetId: "",
      fbAssetId: null,
      flags: [],
      warning: null,
      description: null,
    };

    const sig12 = readyImagesSignature([img1, img2]);
    const sig21 = readyImagesSignature([img2, img1]);
    expect(sig12).not.toBe(sig21);
    expect(readyImagesSignature([img1, loading, img2])).toBe(sig12);
  });

  it("countActiveAttachedImages đếm ảnh ready và đang tải/xử lý, không đếm ảnh lỗi", () => {
    expect(
      countActiveAttachedImages([
        { status: "ready" },
        { status: "uploading" },
        { status: "processing" },
        { status: "error" },
      ]),
    ).toBe(3);
  });

  it("instagramRatioMismatch phát hiện trộn hướng hoặc lệch tỷ lệ > 0.15 so với ảnh đầu tiên", () => {
    // 0 hoặc 1 ảnh -> false
    expect(instagramRatioMismatch([])).toBe(false);
    expect(instagramRatioMismatch([{ status: "ready", width: 1080, height: 1350 }])).toBe(false);

    // Cùng tỷ lệ 4:5 -> false
    expect(
      instagramRatioMismatch([
        { status: "ready", width: 1080, height: 1350 },
        { status: "ready", width: 800, height: 1000 },
      ]),
    ).toBe(false);

    // Cùng hướng ngang, lệch tỷ lệ nhỏ (1.5 vs 1.4 = 0.10 <= 0.15) -> false
    expect(
      instagramRatioMismatch([
        { status: "ready", width: 1500, height: 1000 },
        { status: "ready", width: 1400, height: 1000 },
      ]),
    ).toBe(false);

    // Trộn dọc (4:5) và ngang (16:9) -> true
    expect(
      instagramRatioMismatch([
        { status: "ready", width: 1080, height: 1350 },
        { status: "ready", width: 1920, height: 1080 },
      ]),
    ).toBe(true);

    // Trộn dọc (4:5) và vuông (1:1) -> true
    expect(
      instagramRatioMismatch([
        { status: "ready", width: 1080, height: 1350 },
        { status: "ready", width: 1080, height: 1080 },
      ]),
    ).toBe(true);

    // Cùng hướng ngang nhưng lệch tỷ lệ quá 0.15 (4:3 = 1.33 vs 1.91:1 = 1.91) -> true
    expect(
      instagramRatioMismatch([
        { status: "ready", width: 1200, height: 900 },
        { status: "ready", width: 1910, height: 1000 },
      ]),
    ).toBe(true);

    // Bỏ qua ảnh đang tải, lỗi hoặc chưa có kích thước
    expect(
      instagramRatioMismatch([
        { status: "ready", width: 1080, height: 1350 },
        { status: "uploading", width: 1920, height: 1080 },
        { status: "error", width: 1920, height: 1080 },
        { status: "ready", width: null, height: null },
      ]),
    ).toBe(false);
  });

  it("parseProcessNdjsonLine đọc thêm width/height và fbWidth/fbHeight khi server trả về", () => {
    const parsed = parseProcessNdjsonLine(
      JSON.stringify({
        status: "success",
        result: {
          assetId: "ig-1",
          fbAssetId: "fb-1",
          width: 1080,
          height: 1350,
          fbWidth: 1600,
          fbHeight: 1200,
          padded: false,
          flags: [],
          warning: null,
        },
      }),
    );
    expect(parsed).toMatchObject({
      kind: "success",
      result: {
        assetId: "ig-1",
        fbAssetId: "fb-1",
        width: 1080,
        height: 1350,
        fbWidth: 1600,
        fbHeight: 1200,
      },
    });
  });
});
