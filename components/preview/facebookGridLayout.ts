// Hàm thuần tính bố cục lưới nhiều ảnh cho khung xem trước Facebook.
// Lưu ý: Meta không công bố chính thức quy tắc lưới; bố cục dưới đây xấp xỉ
// cách Facebook hiển thị ảnh dựa trên số lượng ảnh và hướng của ảnh đầu tiên.

export type ImageOrientation = "landscape" | "portrait" | "square";

export interface FacebookGridTile {
  /** Chỉ số ảnh thật trong mảng imageUrls (0-based). */
  index: number;
  colStart: number;
  colSpan: number;
  rowStart: number;
  rowSpan: number;
}

export interface FacebookGridLayout {
  mode: "empty" | "single" | "grid";
  /** Tỷ lệ khung tổng dạng CSS aspect-ratio (null khi không có ảnh hoặc chỉ 1 ảnh giữ nguyên tỷ lệ gốc). */
  aspectRatio: string | null;
  gridTemplateColumns: string;
  gridTemplateRows: string;
  tiles: FacebookGridTile[];
  /** Số ảnh ẩn sau ô cuối để hiện lớp phủ "+N" (0 nếu không ẩn ảnh nào). */
  hidden: number;
}

/**
 * Phân loại hướng ảnh từ tỷ lệ width / height:
 * - > 1.1: ngang (landscape)
 * - < 0.9: dọc (portrait)
 * - còn lại (gồm cả giá trị không hợp lệ): vuông (square)
 */
export function orientationOfRatio(ratio: number): ImageOrientation {
  if (!Number.isFinite(ratio) || ratio <= 0) return "square";
  if (ratio > 1.1) return "landscape";
  if (ratio < 0.9) return "portrait";
  return "square";
}

function tile(
  index: number,
  colStart: number,
  colSpan: number,
  rowStart: number,
  rowSpan: number,
): FacebookGridTile {
  return { index, colStart, colSpan, rowStart, rowSpan };
}

/**
 * Tính bố cục lưới Facebook cho `count` ảnh dựa trên hướng của ảnh đầu tiên.
 * Mặc định hiển thị tối đa `maxTiles = 5` ô; ảnh dư được gộp vào `hidden` cho lớp phủ "+N".
 */
export function facebookGridLayout(
  count: number,
  firstOrientation: ImageOrientation,
  maxTiles = 5,
): FacebookGridLayout {
  const normalizedCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const normalizedMax = Number.isFinite(maxTiles) ? Math.max(1, Math.min(5, Math.floor(maxTiles))) : 5;

  if (normalizedCount === 0) {
    return {
      mode: "empty",
      aspectRatio: null,
      gridTemplateColumns: "1fr",
      gridTemplateRows: "1fr",
      tiles: [],
      hidden: 0,
    };
  }

  const visibleCount = Math.min(normalizedCount, normalizedMax);
  const hidden = Math.max(0, normalizedCount - visibleCount);

  if (visibleCount === 1) {
    return {
      mode: "single",
      aspectRatio: null,
      gridTemplateColumns: "1fr",
      gridTemplateRows: "1fr",
      tiles: [tile(0, 1, 1, 1, 1)],
      hidden,
    };
  }

  const isLandscape = firstOrientation === "landscape";
  const aspectRatio = isLandscape ? "4 / 3" : "1 / 1";

  if (visibleCount === 2) {
    if (isLandscape) {
      // Ảnh đầu ngang: xếp trên - dưới.
      return {
        mode: "grid",
        aspectRatio,
        gridTemplateColumns: "minmax(0, 1fr)",
        gridTemplateRows: "repeat(2, minmax(0, 1fr))",
        tiles: [tile(0, 1, 1, 1, 1), tile(1, 1, 1, 2, 1)],
        hidden,
      };
    }
    // Ảnh đầu dọc/vuông: xếp cạnh nhau.
    return {
      mode: "grid",
      aspectRatio,
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
      gridTemplateRows: "minmax(0, 1fr)",
      tiles: [tile(0, 1, 1, 1, 1), tile(1, 2, 1, 1, 1)],
      hidden,
    };
  }

  if (visibleCount === 3) {
    if (isLandscape) {
      // Ảnh đầu ngang: 1 ô lớn phía trên + 2 ô nhỏ cạnh nhau phía dưới.
      return {
        mode: "grid",
        aspectRatio,
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gridTemplateRows: "3fr 2fr",
        tiles: [tile(0, 1, 2, 1, 1), tile(1, 1, 1, 2, 1), tile(2, 2, 1, 2, 1)],
        hidden,
      };
    }
    // Ảnh đầu dọc/vuông: 1 ô lớn bên trái + 2 ô xếp dọc bên phải.
    return {
      mode: "grid",
      aspectRatio,
      gridTemplateColumns: "3fr 2fr",
      gridTemplateRows: "repeat(2, minmax(0, 1fr))",
      tiles: [tile(0, 1, 1, 1, 2), tile(1, 2, 1, 1, 1), tile(2, 2, 1, 2, 1)],
      hidden,
    };
  }

  if (visibleCount === 4) {
    if (isLandscape) {
      // Ảnh đầu ngang: 1 ô lớn trên + 3 ô nhỏ hàng ngang phía dưới.
      return {
        mode: "grid",
        aspectRatio,
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gridTemplateRows: "2fr 1fr",
        tiles: [
          tile(0, 1, 3, 1, 1),
          tile(1, 1, 1, 2, 1),
          tile(2, 2, 1, 2, 1),
          tile(3, 3, 1, 2, 1),
        ],
        hidden,
      };
    }
    if (firstOrientation === "square") {
      // Ảnh đầu vuông: lưới 2x2 cân đối.
      return {
        mode: "grid",
        aspectRatio,
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gridTemplateRows: "repeat(2, minmax(0, 1fr))",
        tiles: [
          tile(0, 1, 1, 1, 1),
          tile(1, 2, 1, 1, 1),
          tile(2, 1, 1, 2, 1),
          tile(3, 2, 1, 2, 1),
        ],
        hidden,
      };
    }
    // Ảnh đầu dọc: 1 ô lớn bên trái + 3 ô xếp dọc bên phải.
    return {
      mode: "grid",
      aspectRatio,
      gridTemplateColumns: "2fr 1fr",
      gridTemplateRows: "repeat(3, minmax(0, 1fr))",
      tiles: [
        tile(0, 1, 1, 1, 3),
        tile(1, 2, 1, 1, 1),
        tile(2, 2, 1, 2, 1),
        tile(3, 2, 1, 3, 1),
      ],
      hidden,
    };
  }

  // 5 ảnh trở lên: hiện 5 ô đầu, số ảnh dư nằm trong `hidden` để hiện "+N" trên ô thứ 5.
  if (isLandscape) {
    // Hàng trên 2 ô, hàng dưới 3 ô (dùng lưới 6 cột để chia đều 3+3 và 2+2+2).
    return {
      mode: "grid",
      aspectRatio,
      gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
      gridTemplateRows: "3fr 2fr",
      tiles: [
        tile(0, 1, 3, 1, 1),
        tile(1, 4, 3, 1, 1),
        tile(2, 1, 2, 2, 1),
        tile(3, 3, 2, 2, 1),
        tile(4, 5, 2, 2, 1),
      ],
      hidden,
    };
  }

  // Ảnh đầu dọc/vuông: cột trái 2 ô, cột phải 3 ô (dùng lưới 6 hàng để chia đều 3+3 và 2+2+2).
  return {
    mode: "grid",
    aspectRatio,
    gridTemplateColumns: "3fr 2fr",
    gridTemplateRows: "repeat(6, minmax(0, 1fr))",
    tiles: [
      tile(0, 1, 1, 1, 3),
      tile(1, 1, 1, 4, 3),
      tile(2, 2, 1, 1, 2),
      tile(3, 2, 1, 3, 2),
      tile(4, 2, 1, 5, 2),
    ],
    hidden,
  };
}
