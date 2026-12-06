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

  it("planBatchAddFiles lọc tệp lỗi, giữ tệp hợp lệ và chặn vượt MAX_SOCIAL_IMAGES_HARD (30)", () => {
    const img = (n: number) => ({ name: `anh-${n}.jpg`, type: "image/jpeg", size: 1024 });
    const vid = { name: "clip.mp4", type: "video/mp4", size: 2048 };

    // Lẫn 1 video và 2 ảnh hợp lệ -> nhận 2 ảnh, báo đã bỏ qua 1 tệp
    const mixed = planBatchAddFiles([img(1), vid, img(2)], 0, MAX_SOCIAL_IMAGES_HARD);
    expect(mixed.accepted.map((f) => f.name)).toEqual(["anh-1.jpg", "anh-2.jpg"]);
    expect(mixed.rejectedCount).toBe(1);
    expect(mixed.truncatedCount).toBe(0);
    expect(mixed.errorMessage).toMatch(/bỏ qua 1 tệp/i);

    // Đang có 28 ảnh, thêm 5 ảnh -> chỉ nhận 2 ảnh đầu và báo giới hạn 30
    const truncated = planBatchAddFiles(
      [img(1), img(2), img(3), img(4), img(5)],
      28,
      MAX_SOCIAL_IMAGES_HARD,
    );
    expect(truncated.accepted).toHaveLength(2);
    expect(truncated.truncatedCount).toBe(3);
    expect(truncated.errorMessage).toMatch(/tối đa 30 ảnh/);

    // Đã đủ 30 ảnh -> không nhận thêm
    const full = planBatchAddFiles([img(1)], 30, MAX_SOCIAL_IMAGES_HARD);
    expect(full.accepted).toHaveLength(0);
    expect(full.truncatedCount).toBe(1);
    expect(full.errorMessage).toMatch(/Đã đạt giới hạn tối đa 30 ảnh/);
  });
});
