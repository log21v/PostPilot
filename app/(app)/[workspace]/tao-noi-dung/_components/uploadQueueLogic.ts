// Logic thuần cho hàng đợi tải/xử lý nhiều ảnh (giới hạn đồng thời + kiểm tra lô tệp).
import { MAX_SOCIAL_IMAGES_HARD } from "@/lib/publish/limits";
import { validateSelectedImageFile } from "./attachImageLogic";

/** Tối đa số ảnh tải lên và xử lý song song cùng lúc. */
export const MAX_UPLOAD_CONCURRENCY = 3;

/** Tối đa số ảnh gọi AI đọc lại song song khi đổi ô "Ảnh có người nhận diện được". */
export const MAX_REANALYZE_CONCURRENCY = 2;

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
 * Kiểm tra một lô tệp người dùng vừa chọn so với định dạng, dung lượng và trần số ảnh tối đa.
 * Tệp hợp lệ vẫn được nhận (không để 1 tệp lỗi chặn cả lô), đồng thời gom thông báo rõ ràng.
 */
export function planBatchAddFiles<T extends BatchFileLike>(
  files: readonly T[],
  currentCount: number,
  maxTotal: number = MAX_SOCIAL_IMAGES_HARD,
): BatchAddPlan<T> {
  if (files.length === 0) {
    return { accepted: [], rejectedCount: 0, truncatedCount: 0, errorMessage: null };
  }

  const valid: T[] = [];
  let rejectedCount = 0;
  let firstRejectReason: string | null = null;

  for (const file of files) {
    const err = validateSelectedImageFile(file, true);
    if (err) {
      rejectedCount += 1;
      if (!firstRejectReason) firstRejectReason = err;
    } else {
      valid.push(file);
    }
  }

  const remaining = Math.max(0, maxTotal - Math.max(0, currentCount));
  if (valid.length === 0) {
    return {
      accepted: [],
      rejectedCount,
      truncatedCount: 0,
      errorMessage: firstRejectReason ?? "Chưa có ảnh hợp lệ để tải lên.",
    };
  }

  if (remaining === 0) {
    return {
      accepted: [],
      rejectedCount,
      truncatedCount: valid.length,
      errorMessage: `Đã đạt giới hạn tối đa ${maxTotal} ảnh cho mỗi bài. Hãy gỡ bớt ảnh nếu muốn thêm mới.`,
    };
  }

  const accepted = valid.slice(0, remaining);
  const truncatedCount = Math.max(0, valid.length - accepted.length);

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
