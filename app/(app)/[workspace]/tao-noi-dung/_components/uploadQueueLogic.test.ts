import { describe, expect, it } from "vitest";
import { MAX_SOCIAL_IMAGES_HARD } from "@/lib/publish/limits";
import { planBatchAddFiles, runWithConcurrency } from "./uploadQueueLogic";

describe("uploadQueueLogic", () => {
  it("runWithConcurrency giới hạn đúng tối đa K tác vụ đồng thời và giữ thứ tự kết quả", async () => {
    let active = 0;
    let peak = 0;
    const delays = [40, 10, 30, 5, 20];

    const results = await runWithConcurrency(delays, 2, async (ms, index) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, ms));
      active -= 1;
      return `item-${index}-${ms}`;
    });

    expect(peak).toBeLessThanOrEqual(2);
    expect(peak).toBe(2);
    expect(results).toEqual([
      "item-0-40",
      "item-1-10",
      "item-2-30",
      "item-3-5",
      "item-4-20",
    ]);
    expect(await runWithConcurrency([], 3, async () => 1)).toEqual([]);
  });

  it("planBatchAddFiles lọc tệp lỗi, giữ tệp hợp lệ, chặn trộn ảnh/video và chặn vượt MAX_SOCIAL_IMAGES_HARD (35)", () => {
    const img = (n: number) => ({ name: `anh-${n}.jpg`, type: "image/jpeg", size: 1024 });
    const badVid = { name: "clip.webm", type: "video/webm", size: 2048 };
    const mp4 = (n: number) => ({ name: `reel-${n}.mp4`, type: "video/mp4", size: 2048 });

    // Lẫn 1 tệp định dạng lỗi và 2 ảnh hợp lệ -> nhận 2 ảnh, báo đã bỏ qua 1 tệp
    const withInvalid = planBatchAddFiles([img(1), badVid, img(2)], 0, MAX_SOCIAL_IMAGES_HARD, "empty");
    expect(withInvalid.accepted.map((f) => f.name)).toEqual(["anh-1.jpg", "anh-2.jpg"]);
    expect(withInvalid.rejectedCount).toBe(1);
    expect(withInvalid.truncatedCount).toBe(0);
    expect(withInvalid.errorMessage).toMatch(/bỏ qua 1 tệp/i);

    // Chọn lẫn ảnh và video MP4 cùng lúc -> chặn trộn
    const mixed = planBatchAddFiles([img(1), mp4(1)], 0, MAX_SOCIAL_IMAGES_HARD, "empty");
    expect(mixed.accepted).toHaveLength(0);
    expect(mixed.errorMessage).toMatch(/Không thể trộn ảnh và video/i);

    // Chọn 2 video MP4 -> chỉ nhận video đầu tiên
    const twoVideos = planBatchAddFiles([mp4(1), mp4(2)], 0, MAX_SOCIAL_IMAGES_HARD, "empty");
    expect(twoVideos.accepted.map((f) => f.name)).toEqual(["reel-1.mp4"]);
    expect(twoVideos.truncatedCount).toBe(1);

    // Đã có video -> khóa thêm ảnh hoặc video mới
    const lockedByVideo = planBatchAddFiles([img(1)], 1, MAX_SOCIAL_IMAGES_HARD, "video");
    expect(lockedByVideo.accepted).toHaveLength(0);
    expect(lockedByVideo.errorMessage).toMatch(/chỉ được đính kèm 1 video/i);

    // Đã có ảnh -> khóa thêm video
    const lockedByImage = planBatchAddFiles([mp4(1)], 1, MAX_SOCIAL_IMAGES_HARD, "image");
    expect(lockedByImage.accepted).toHaveLength(0);
    expect(lockedByImage.errorMessage).toMatch(/Không thể trộn ảnh và video/i);

    // Đang có 33 ảnh, thêm 5 ảnh -> chỉ nhận 2 ảnh đầu và báo giới hạn 35
    const truncated = planBatchAddFiles(
      [img(1), img(2), img(3), img(4), img(5)],
      MAX_SOCIAL_IMAGES_HARD - 2,
      MAX_SOCIAL_IMAGES_HARD,
      "image",
    );
    expect(truncated.accepted).toHaveLength(2);
    expect(truncated.truncatedCount).toBe(3);
    expect(truncated.errorMessage).toMatch(/tối đa 35 ảnh/);

    // Đã đủ 35 ảnh -> không nhận thêm
    const full = planBatchAddFiles([img(1)], MAX_SOCIAL_IMAGES_HARD, MAX_SOCIAL_IMAGES_HARD, "image");
    expect(full.accepted).toHaveLength(0);
    expect(full.truncatedCount).toBe(1);
    expect(full.errorMessage).toMatch(/Đã đạt giới hạn tối đa 35 ảnh/);
  });
});
