// Hàm thuần hỗ trợ carousel xem trước Instagram và chuẩn hóa mảng URL ảnh xem trước.

import { IG_MAX_RATIO, IG_MIN_RATIO } from "./layoutEngine";

/** Tỷ lệ khung hình nhỏ nhất Instagram cho phép trong Feed/carousel (3:4 = 0.75). */
export const IG_CAROUSEL_MIN_RATIO = IG_MIN_RATIO;
/** Tỷ lệ khung hình lớn nhất Instagram cho phép trong Feed/carousel (1.91:1). */
export const IG_CAROUSEL_MAX_RATIO = IG_MAX_RATIO;

/** Ngưỡng tối đa số ảnh hiển thị đầy đủ tất cả chấm tròn; vượt quá sẽ gom cửa sổ chấm + hiện chỉ số. */
export const IG_CAROUSEL_FULL_DOTS_LIMIT = 10;

export interface CarouselDotWindow {
  /** Danh sách chỉ số slide (0-based) cần hiển thị dấu chấm. */
  indices: number[];
  /** Có slide ẩn phía bên trái cửa sổ chấm. */
  hasLeftMore: boolean;
  /** Có slide ẩn phía bên phải cửa sổ chấm. */
  hasRightMore: boolean;
  /** Có đang ở chế độ rút gọn (nhiều hơn 10 ảnh) hay không. */
  compact: boolean;
}

/**
 * Chuẩn hóa danh sách URL ảnh từ prop mới `imageUrls` và prop cũ `imageUrl` (tương thích ngược).
 * - Nếu truyền `imageUrls` (kể cả mảng rỗng), dùng `imageUrls` sau khi bỏ chuỗi rỗng.
 * - Nếu chỉ truyền `imageUrl` (không truyền `imageUrls`), coi là mảng 1 phần tử.
 */
export function resolvePreviewImageUrls(
  imageUrls?: readonly string[],
  imageUrl?: string | null,
): string[] {
  if (imageUrls !== undefined) {
    return imageUrls.map((url) => url.trim()).filter((url) => url.length > 0);
  }
  const single = imageUrl?.trim() ?? "";
  return single ? [single] : [];
}

/**
 * Kẹp tỷ lệ width/height của ảnh đầu carousel Instagram trong khoảng [4/5, 1.91/1].
 * Trả về 1 (vuông) khi tỷ lệ không hợp lệ hoặc chưa đọc được.
 */
export function clampInstagramCarouselRatio(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 1;
  if (ratio < IG_CAROUSEL_MIN_RATIO) return IG_CAROUSEL_MIN_RATIO;
  if (ratio > IG_CAROUSEL_MAX_RATIO) return IG_CAROUSEL_MAX_RATIO;
  return ratio;
}

export function clampCarouselIndex(index: number, total: number): number {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  if (safeTotal <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  const floored = Math.floor(index);
  if (floored < 0) return 0;
  if (floored >= safeTotal) return safeTotal - 1;
  return floored;
}

/**
 * Tính cửa sổ dấu chấm chỉ báo cho carousel:
 * - <= 1 ảnh: không hiện chấm.
 * - 2..10 ảnh: hiện đủ toàn bộ chấm.
 * - > 10 ảnh: chỉ hiện cửa sổ `windowSize` chấm lân cận ảnh đang xem (mặc định 7).
 */
export function getCarouselDotWindow(
  total: number,
  activeIndex: number,
  windowSize = 7,
): CarouselDotWindow {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  if (safeTotal <= 1) {
    return { indices: [], hasLeftMore: false, hasRightMore: false, compact: false };
  }

  if (safeTotal <= IG_CAROUSEL_FULL_DOTS_LIMIT) {
    return {
      indices: Array.from({ length: safeTotal }, (_, i) => i),
      hasLeftMore: false,
      hasRightMore: false,
      compact: false,
    };
  }

  const safeWindow = Math.max(3, Math.min(safeTotal, Math.floor(windowSize)));
  const current = clampCarouselIndex(activeIndex, safeTotal);
  const half = Math.floor(safeWindow / 2);

  let start = current - half;
  if (start < 0) start = 0;
  if (start + safeWindow > safeTotal) start = safeTotal - safeWindow;
  const end = start + safeWindow - 1;

  const indices: number[] = [];
  for (let i = start; i <= end; i += 1) {
    indices.push(i);
  }

  return {
    indices,
    hasLeftMore: start > 0,
    hasRightMore: end < safeTotal - 1,
    compact: true,
  };
}
