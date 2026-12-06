// Logic thuần cho hàng đợi tải/xử lý nhiều ảnh hoặc 1 video (giới hạn đồng thời + kiểm tra lô tệp).
import { MAX_SOCIAL_IMAGES_HARD } from "@/lib/publish/limits";
import { isAllowedVideoMime, validateSelectedImageFile } from "./attachImageLogic";

/** Tối đa số ảnh tải lên và xử lý song song cùng lúc. */
export const MAX_UPLOAD_CONCURRENCY = 3;

/** Tối đa số ảnh gọi AI đọc lại song song khi đổi ô "Ảnh có người nhận diện được". */
export const MAX_REANALYZE_CONCURRENCY = 2;

export type AttachedMediaMode = "empty" | "image" | "video";

/**
 * Chạy `worker` trên danh sách `items` với tối đa `concurrency` tác vụ đồng thời,
 * giữ nguyên thứ tự kết quả trả về theo `items`.
 */
export async function runWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.floor(Number.isFinite(concurrency) ? concurrency : 1));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current], current);
    }
  }

  const workerCount = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

export interface BatchFileLike {
  name: string;
  type: string;
  size: number;
}

export interface BatchAddPlan<T extends BatchFileLike> {
  accepted: T[];
  rejectedCount: number;
  truncatedCount: number;
  errorMessage: string | null;
}

/**
 * Kiểm tra một lô tệp người dùng vừa chọn so với định dạng, dung lượng, quy tắc không trộn ảnh/video và trần số ảnh.
 * - Mỗi bài chỉ 1 video HOẶC nhiều ảnh (tối đa maxTotal), không trộn ảnh và video.
 */
export function planBatchAddFiles<T extends BatchFileLike>(
  files: readonly T[],
  currentCount: number,
  maxTotal: number = MAX_SOCIAL_IMAGES_HARD,
  currentMode: AttachedMediaMode = currentCount > 0 ? "image" : "empty",
): BatchAddPlan<T> {
  if (files.length === 0) {
    return { accepted: [], rejectedCount: 0, truncatedCount: 0, errorMessage: null };
  }

  if (currentMode === "video") {
    return {
      accepted: [],
      rejectedCount: files.length,
      truncatedCount: 0,
      errorMessage: "Mỗi bài chỉ được đính kèm 1 video. Hãy gỡ video hiện tại nếu muốn chọn ảnh hoặc video khác.",
    };
  }

  const validImages: T[] = [];
  const validVideos: T[] = [];
  let rejectedCount = 0;
  let firstRejectReason: string | null = null;

  for (const file of files) {
    const err = validateSelectedImageFile(file, true);
    if (err) {
      rejectedCount += 1;
      if (!firstRejectReason) firstRejectReason = err;
      continue;
    }
    if (isAllowedVideoMime(file.type)) {
      validVideos.push(file);
    } else {
      validImages.push(file);
    }
  }

  if (validImages.length === 0 && validVideos.length === 0) {
    return {
      accepted: [],
      rejectedCount,
      truncatedCount: 0,
      errorMessage: firstRejectReason ?? "Chưa có ảnh hoặc video hợp lệ để tải lên.",
    };
  }

  // Đã có ảnh → không cho thêm video
  if (currentMode === "image" && validVideos.length > 0) {
    if (validImages.length === 0) {
      return {
        accepted: [],
        rejectedCount: rejectedCount + validVideos.length,
        truncatedCount: 0,
        errorMessage: "Không thể trộn ảnh và video trong cùng một bài. Hãy gỡ hết ảnh nếu muốn chọn video.",
      };
    }
    rejectedCount += validVideos.length;
    if (!firstRejectReason) {
      firstRejectReason = "Không thể trộn ảnh và video trong cùng một bài.";
    }
  }

  // Chưa có gì trong bài, nhưng người dùng chọn lẫn cả ảnh và video cùng lúc
  if (currentMode === "empty" && validVideos.length > 0 && validImages.length > 0) {
    return {
      accepted: [],
      rejectedCount: files.length,
      truncatedCount: 0,
      errorMessage: "Không thể trộn ảnh và video trong cùng một bài. Hãy chỉ chọn ảnh hoặc chỉ chọn 1 video.",
    };
  }

  // Chế độ video (chưa có gì và chỉ chọn video)
  if (currentMode === "empty" && validVideos.length > 0) {
    const accepted = [validVideos[0]];
    const truncatedCount = Math.max(0, validVideos.length - 1);
    const notices: string[] = [];
    if (truncatedCount > 0) {
      notices.push("Mỗi bài chỉ được đính kèm đúng 1 video (đã chọn video đầu tiên).");
    }
    if (rejectedCount > 0) {
      notices.push(
        rejectedCount === 1
          ? `Đã bỏ qua 1 tệp không hợp lệ: ${firstRejectReason}`
          : `Đã bỏ qua ${rejectedCount} tệp không hợp lệ (${firstRejectReason})`,
      );
    }
    return {
      accepted,
      rejectedCount,
      truncatedCount,
      errorMessage: notices.length > 0 ? notices.join(" ") : null,
    };
  }

  // Chế độ ảnh
  const remaining = Math.max(0, maxTotal - Math.max(0, currentCount));
  if (remaining === 0) {
    return {
      accepted: [],
      rejectedCount,
      truncatedCount: validImages.length,
      errorMessage: `Đã đạt giới hạn tối đa ${maxTotal} ảnh cho mỗi bài. Hãy gỡ bớt ảnh nếu muốn thêm mới.`,
    };
  }

  const accepted = validImages.slice(0, remaining);
  const truncatedCount = Math.max(0, validImages.length - accepted.length);

  const notices: string[] = [];
  if (truncatedCount > 0) {
    notices.push(
      `Chỉ có thể đính kèm tối đa ${maxTotal} ảnh cho mỗi bài (đã thêm ${accepted.length} ảnh đầu tiên, bỏ qua ${truncatedCount} ảnh vượt giới hạn).`,
    );
  }
  if (rejectedCount > 0) {
    notices.push(
      rejectedCount === 1
        ? `Đã bỏ qua 1 tệp không hợp lệ: ${firstRejectReason}`
        : `Đã bỏ qua ${rejectedCount} tệp không hợp lệ (${firstRejectReason})`,
    );
  }

  return {
    accepted,
    rejectedCount,
    truncatedCount,
    errorMessage: notices.length > 0 ? notices.join(" ") : null,
  };
}
