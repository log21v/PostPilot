// Module thuần (không phụ thuộc React) tính bố cục xem trước và cảnh báo cắt ảnh
// cho 3 nền tảng của PostPilot: Facebook, Instagram, TikTok.
// Tham chiếu: postpilot-engine-spec.md, collage-grid-platforms.md, carousel-and-vertical-platforms.md.

export type PlatformId = "facebook" | "instagram" | "tiktok";

export type MediaOrientation = "landscape" | "portrait" | "square";

export type BatchType = "single" | "uniform" | "mixed";

export type ContainerType =
  | "single"
  | "collage_grid"
  | "locked_carousel"
  | "fullscreen_carousel";

export type FitMode = "cover" | "contain";

export type CropSeverity = "none" | "moderate" | "high";

export type CropAxisCut = "horizontal" | "vertical" | "none";

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface MediaItem {
  id: string;
  type: "image" | "video";
  width: number;
  height: number;
  url: string;
}

export interface CropWarning {
  mediaId: string;
  slotIndex: number;
  severity: CropSeverity;
  /** Phần trăm diện tích ảnh bị mất do cắt giữa (0..100). */
  cropLossPercent: number;
  axisCut: CropAxisCut;
  /** Thông báo tiếng Việt dễ hiểu cho người dùng phổ thông. */
  message: string;
}

export interface LayoutSlot {
  slotIndex: number;
  mediaId: string;
  gridArea?: string;
  /** Tỷ lệ chiều rộng / chiều cao của ô hiển thị. */
  targetRatio: number;
  fitMode: FitMode;
  /** Số ảnh ẩn sau ô cuối để hiện lớp phủ +N (nếu có). */
  overflowBadge?: number;
  cropWarning: CropWarning;
  /** Cảnh báo cắt trên lưới hồ sơ 3:4 của Instagram (chỉ có ở ảnh bìa / ô đầu Instagram). */
  profileGridCropWarning?: CropWarning;
}

export type FacebookGridCaseKey =
  | "fb_empty"
  | "fb_single"
  | "fb_2_land"
  | "fb_2_port"
  | "fb_2_sq"
  | "fb_3_land"
  | "fb_3_port"
  | "fb_4_sq"
  | "fb_4_land"
  | "fb_4_port"
  | "fb_5_sq_port"
  | "fb_5_land";

export interface PreviewLayoutResult {
  platform: PlatformId;
  caseKey?: string;
  containerType: ContainerType;
  /** Tỷ lệ khung ngoài (width / height) khi nền tảng khóa khung. */
  containerAspectRatio?: number;
  /** Các hàng của CSS grid-template-areas (chỉ dùng cho collage_grid). */
  gridTemplateAreas?: string[];
  gridTemplateColumns?: string;
  gridTemplateRows?: string;
  batchType: BatchType;
  slots: LayoutSlot[];
  /** Danh sách cảnh báo cắt ảnh (severity !== "none") trên các ô hiển thị. */
  warnings: CropWarning[];
  /** Số ảnh vượt giới hạn hiển thị của nền tảng. */
  overflowCount: number;
}

/** Hằng số giới hạn theo spec từng nền tảng. */
export const FB_SINGLE_MIN_RATIO = 4 / 5; // 0.8
export const FB_SINGLE_MAX_RATIO = 1.91;
export const FB_MAX_VISIBLE_TILES = 5;

export const IG_MIN_RATIO = 3 / 4; // 0.75
export const IG_MAX_RATIO = 1.91;
export const IG_PROFILE_GRID_RATIO = 3 / 4; // 0.75
export const IG_MAX_CAROUSEL_ITEMS = 20;

export const TIKTOK_VIEWPORT_RATIO = 9 / 16; // 0.5625
export const TIKTOK_MAX_PHOTO_ITEMS = 35;

/** Dung sai đồng nhất tỷ lệ theo spec (3%). */
export const BATCH_UNIFORM_TOLERANCE = 0.03;

/** Ngưỡng cảnh báo cắt ảnh theo postpilot-engine-spec.md (§2.2). */
export const CROP_MODERATE_THRESHOLD = 15;
export const CROP_HIGH_THRESHOLD = 30;

export function hasValidDimensions(width: number, height: number): boolean {
  return (
    typeof width === "number" &&
    typeof height === "number" &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0
  );
}

export function clampRatio(ratio: number, min: number, max: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 1;
  if (ratio < min) return min;
  if (ratio > max) return max;
  return ratio;
}

/**
 * Xác định hướng ảnh theo so sánh chặt (strict comparison):
 * W > H = landscape, H > W = portrait, W === H = square.
 * Ví dụ 1000 x 998 được tính là landscape (đúng hành vi Facebook Classic Grid).
 */
export function getStrictOrientation(w: number, h: number): MediaOrientation {
  if (!hasValidDimensions(w, h)) return "square";
  if (w > h) return "landscape";
  if (h > w) return "portrait";
  return "square";
}

/**
 * Phân loại bộ ảnh: single (<= 1), uniform (mọi tỷ lệ lệch <= 3% so với ảnh đầu),
 * hoặc mixed (lệch > 3%).
 */
export function classifyBatch(
  items: readonly Pick<MediaItem, "width" | "height">[],
): BatchType {
  if (items.length <= 1) return "single";
  const first = items[0];
  const base = hasValidDimensions(first.width, first.height)
    ? first.width / first.height
    : 1;
  const isUniform = items.every((item) => {
    const r = hasValidDimensions(item.width, item.height)
      ? item.width / item.height
      : 1;
    return Math.abs(r - base) / base <= BATCH_UNIFORM_TOLERANCE + 1e-9;
  });
  return isUniform ? "uniform" : "mixed";
}

function formatAxisLabel(axisCut: CropAxisCut): string {
  if (axisCut === "horizontal") return "hai bên";
  if (axisCut === "vertical") return "trên dưới";
  return "";
}

/**
 * Tính phần trăm diện tích ảnh bị cắt giữa khi dùng object-fit: cover.
 * Công thức: loss = 1 - min(rImg / rSlot, rSlot / rImg).
 * Ngưỡng theo postpilot-engine-spec.md: moderate >= 15%, high >= 30%.
 */
export function computeCropWarning(
  media: Pick<MediaItem, "id" | "width" | "height">,
  slotIndex: number,
  rSlot: number,
  fitMode: FitMode,
): CropWarning {
  if (fitMode === "contain") {
    return {
      mediaId: media.id,
      slotIndex,
      severity: "none",
      cropLossPercent: 0,
      axisCut: "none",
      message: "Hiển thị trọn ảnh (có viền nền).",
    };
  }

  if (
    !hasValidDimensions(media.width, media.height) ||
    !Number.isFinite(rSlot) ||
    rSlot <= 0
  ) {
    return {
      mediaId: media.id,
      slotIndex,
      severity: "none",
      cropLossPercent: 0,
      axisCut: "none",
      message: "Vừa khung.",
    };
  }

  const rImg = media.width / media.height;
  const retainedFraction = Math.min(rImg / rSlot, rSlot / rImg);
  const cropLossPercent = Math.round((1 - retainedFraction) * 100);
  const axisCut: CropAxisCut =
    cropLossPercent === 0 ? "none" : rImg > rSlot ? "horizontal" : "vertical";

  let severity: CropSeverity = "none";
  if (cropLossPercent >= CROP_HIGH_THRESHOLD) severity = "high";
  else if (cropLossPercent >= CROP_MODERATE_THRESHOLD) severity = "moderate";

  const message =
    severity === "none"
      ? "Vừa khung."
      : `Ảnh sẽ bị cắt ~${cropLossPercent}% ${formatAxisLabel(axisCut)}`;

  return {
    mediaId: media.id,
    slotIndex,
    severity,
    cropLossPercent,
    axisCut,
    message,
  };
}

/** Tạo thông báo dễ hiểu cho cảnh báo cắt ở lưới hồ sơ 3:4 của Instagram. */
function buildInstagramProfileGridWarning(
  media: Pick<MediaItem, "id" | "width" | "height">,
): CropWarning {
  const base = computeCropWarning(media, 0, IG_PROFILE_GRID_RATIO, "cover");
  if (base.severity === "none") {
    return {
      ...base,
      message: "Ảnh bìa hiển thị gọn trên lưới hồ sơ 3:4.",
    };
  }
  return {
    ...base,
    message: `Trên lưới hồ sơ (3:4), ảnh bìa sẽ bị cắt ~${base.cropLossPercent}% ${formatAxisLabel(base.axisCut)}`,
  };
}

interface FacebookGridBlueprint {
  caseKey: FacebookGridCaseKey;
  containerAspectRatio: number;
  gridTemplateColumns: string;
  gridTemplateRows: string;
  gridTemplateAreas: string[];
  areas: readonly string[];
  slotRatios: readonly number[];
}

const FACEBOOK_BLUEPRINTS: Record<
  Exclude<FacebookGridCaseKey, "fb_empty" | "fb_single">,
  FacebookGridBlueprint
> = {
  fb_2_land: {
    caseKey: "fb_2_land",
    containerAspectRatio: 1,
    gridTemplateColumns: "1fr",
    gridTemplateRows: "1fr 1fr",
    gridTemplateAreas: ['"a"', '"b"'],
    areas: ["a", "b"],
    slotRatios: [2.0, 2.0],
  },
  fb_2_port: {
    caseKey: "fb_2_port",
    containerAspectRatio: 1,
    gridTemplateColumns: "1fr 1fr",
    gridTemplateRows: "1fr",
    gridTemplateAreas: ['"a b"'],
    areas: ["a", "b"],
    slotRatios: [0.5, 0.5],
  },
  fb_2_sq: {
    caseKey: "fb_2_sq",
    containerAspectRatio: 2,
    gridTemplateColumns: "1fr 1fr",
    gridTemplateRows: "1fr",
    gridTemplateAreas: ['"a b"'],
    areas: ["a", "b"],
    slotRatios: [1.0, 1.0],
  },
  fb_3_land: {
    caseKey: "fb_3_land",
    containerAspectRatio: 1,
    gridTemplateColumns: "1fr 1fr",
    gridTemplateRows: "1fr 1fr",
    gridTemplateAreas: ['"a a"', '"b c"'],
    areas: ["a", "b", "c"],
    slotRatios: [2.0, 1.0, 1.0],
  },
  fb_3_port: {
    caseKey: "fb_3_port",
    containerAspectRatio: 1,
    gridTemplateColumns: "1fr 1fr",
    gridTemplateRows: "1fr 1fr",
    gridTemplateAreas: ['"a b"', '"a c"'],
    areas: ["a", "b", "c"],
    slotRatios: [0.5, 1.0, 1.0],
  },
  fb_4_sq: {
    caseKey: "fb_4_sq",
    containerAspectRatio: 1,
    gridTemplateColumns: "1fr 1fr",
    gridTemplateRows: "1fr 1fr",
    gridTemplateAreas: ['"a b"', '"c d"'],
    areas: ["a", "b", "c", "d"],
    slotRatios: [1.0, 1.0, 1.0, 1.0],
  },
  fb_4_land: {
    caseKey: "fb_4_land",
    containerAspectRatio: 1,
    gridTemplateColumns: "1fr 1fr 1fr",
    gridTemplateRows: "2fr 1fr",
    gridTemplateAreas: ['"a a a"', '"b c d"'],
    areas: ["a", "b", "c", "d"],
    slotRatios: [1.5, 1.0, 1.0, 1.0],
  },
  fb_4_port: {
    caseKey: "fb_4_port",
    containerAspectRatio: 1,
    gridTemplateColumns: "2fr 1fr",
    gridTemplateRows: "1fr 1fr 1fr",
    gridTemplateAreas: ['"a b"', '"a c"', '"a d"'],
    areas: ["a", "b", "c", "d"],
    slotRatios: [2 / 3, 1.0, 1.0, 1.0],
  },
  fb_5_sq_port: {
    caseKey: "fb_5_sq_port",
    containerAspectRatio: 6 / 5,
    gridTemplateColumns: "repeat(6, 1fr)",
    gridTemplateRows: "3fr 2fr",
    gridTemplateAreas: ['"a a a b b b"', '"c c d d e e"'],
    areas: ["a", "b", "c", "d", "e"],
    slotRatios: [1.0, 1.0, 1.0, 1.0, 1.0],
  },
  fb_5_land: {
    caseKey: "fb_5_land",
    containerAspectRatio: 1,
    gridTemplateColumns: "1fr 1fr",
    gridTemplateRows: "repeat(6, 1fr)",
    gridTemplateAreas: ['"a c"', '"a c"', '"a d"', '"b d"', '"b e"', '"b e"'],
    areas: ["a", "b", "c", "d", "e"],
    slotRatios: [1.0, 1.0, 1.5, 1.5, 1.5],
  },
};

function pickFacebookBlueprint(
  count: number,
  leadOrientation: MediaOrientation,
): FacebookGridBlueprint {
  if (count === 2) {
    if (leadOrientation === "landscape") return FACEBOOK_BLUEPRINTS.fb_2_land;
    if (leadOrientation === "portrait") return FACEBOOK_BLUEPRINTS.fb_2_port;
    return FACEBOOK_BLUEPRINTS.fb_2_sq;
  }
  if (count === 3) {
    return leadOrientation === "landscape"
      ? FACEBOOK_BLUEPRINTS.fb_3_land
      : FACEBOOK_BLUEPRINTS.fb_3_port;
  }
  if (count === 4) {
    if (leadOrientation === "landscape") return FACEBOOK_BLUEPRINTS.fb_4_land;
    if (leadOrientation === "portrait") return FACEBOOK_BLUEPRINTS.fb_4_port;
    return FACEBOOK_BLUEPRINTS.fb_4_sq;
  }
  // 5+ ảnh: ảnh đầu ngang -> 2 trái + 3 phải (fb_5_land); vuông/dọc -> 2 trên + 3 dưới (fb_5_sq_port).
  return leadOrientation === "landscape"
    ? FACEBOOK_BLUEPRINTS.fb_5_land
    : FACEBOOK_BLUEPRINTS.fb_5_sq_port;
}

/**
 * Resolver bố cục Facebook Classic Grid (1 ảnh và 2..N ảnh theo 10 mẫu chuẩn).
 */
export function resolveFacebookLayout(
  items: readonly MediaItem[],
): PreviewLayoutResult {
  const batchType = classifyBatch(items);

  if (items.length === 0) {
    return {
      platform: "facebook",
      caseKey: "fb_empty",
      containerType: "single",
      batchType: "single",
      slots: [],
      warnings: [],
      overflowCount: 0,
    };
  }

  if (items.length === 1) {
    const first = items[0];
    const hasDims = hasValidDimensions(first.width, first.height);
    const naturalRatio = hasDims ? first.width / first.height : 1;
    const targetRatio = hasDims
      ? clampRatio(naturalRatio, FB_SINGLE_MIN_RATIO, FB_SINGLE_MAX_RATIO)
      : 1;
    const cropWarning = computeCropWarning(first, 0, targetRatio, "cover");

    return {
      platform: "facebook",
      caseKey: "fb_single",
      containerType: "single",
      containerAspectRatio: hasDims ? targetRatio : undefined,
      batchType,
      slots: [
        {
          slotIndex: 0,
          mediaId: first.id,
          targetRatio,
          fitMode: "cover",
          cropWarning,
        },
      ],
      warnings: cropWarning.severity !== "none" ? [cropWarning] : [],
      overflowCount: 0,
    };
  }

  const visibleItems = items.slice(0, FB_MAX_VISIBLE_TILES);
  const overflowCount = Math.max(0, items.length - FB_MAX_VISIBLE_TILES);
  const leadOrientation = getStrictOrientation(items[0].width, items[0].height);
  const blueprint = pickFacebookBlueprint(visibleItems.length, leadOrientation);

  const slots: LayoutSlot[] = visibleItems.map((media, idx) => {
    const targetRatio = blueprint.slotRatios[idx] ?? 1;
    const cropWarning = computeCropWarning(media, idx, targetRatio, "cover");
    const isLastWithOverflow =
      idx === visibleItems.length - 1 && overflowCount > 0;
    return {
      slotIndex: idx,
      mediaId: media.id,
      gridArea: blueprint.areas[idx],
      targetRatio,
      fitMode: "cover",
      ...(isLastWithOverflow ? { overflowBadge: overflowCount } : {}),
      cropWarning,
    };
  });

  const warnings = slots
    .map((s) => s.cropWarning)
    .filter((w) => w.severity !== "none");

  return {
    platform: "facebook",
    caseKey: blueprint.caseKey,
    containerType: "collage_grid",
    containerAspectRatio: blueprint.containerAspectRatio,
    gridTemplateAreas: [...blueprint.gridTemplateAreas],
    gridTemplateColumns: blueprint.gridTemplateColumns,
    gridTemplateRows: blueprint.gridTemplateRows,
    batchType,
    slots,
    warnings,
    overflowCount,
  };
}

/**
 * Resolver bố cục Instagram Feed (1 ảnh hoặc Carousel khóa theo ảnh 1, kẹp 3:4..1.91:1)
 * kèm cảnh báo cắt ở lưới hồ sơ 3:4 cho ảnh bìa.
 */
export function resolveInstagramLayout(
  items: readonly MediaItem[],
): PreviewLayoutResult {
  const batchType = classifyBatch(items);

  if (items.length === 0) {
    return {
      platform: "instagram",
      containerType: "single",
      batchType: "single",
      slots: [],
      warnings: [],
      overflowCount: 0,
    };
  }

  const visibleItems = items.slice(0, IG_MAX_CAROUSEL_ITEMS);
  const overflowCount = Math.max(0, items.length - IG_MAX_CAROUSEL_ITEMS);
  const first = visibleItems[0];
  const hasFirstDims = hasValidDimensions(first.width, first.height);
  const lockedRatio = hasFirstDims
    ? clampRatio(first.width / first.height, IG_MIN_RATIO, IG_MAX_RATIO)
    : 1;

  const containerType: ContainerType =
    visibleItems.length === 1 ? "single" : "locked_carousel";

  const slots: LayoutSlot[] = visibleItems.map((media, idx) => {
    const cropWarning = computeCropWarning(media, idx, lockedRatio, "cover");
    const isLastWithOverflow =
      idx === visibleItems.length - 1 && overflowCount > 0;
    return {
      slotIndex: idx,
      mediaId: media.id,
      targetRatio: lockedRatio,
      fitMode: "cover",
      ...(isLastWithOverflow ? { overflowBadge: overflowCount } : {}),
      cropWarning,
      ...(idx === 0
        ? { profileGridCropWarning: buildInstagramProfileGridWarning(media) }
        : {}),
    };
  });

  const warnings = slots
    .map((s) => s.cropWarning)
    .filter((w) => w.severity !== "none");

  return {
    platform: "instagram",
    containerType,
    containerAspectRatio: lockedRatio,
    batchType,
    slots,
    warnings,
    overflowCount,
  };
}

/**
 * Resolver bố cục TikTok Photo Mode (khung dọc 9:16, tối đa 35 ảnh, contain không cắt ảnh).
 */
export function resolveTikTokLayout(
  items: readonly MediaItem[],
): PreviewLayoutResult {
  const batchType = classifyBatch(items);

  if (items.length === 0) {
    return {
      platform: "tiktok",
      containerType: "fullscreen_carousel",
      containerAspectRatio: TIKTOK_VIEWPORT_RATIO,
      batchType: "single",
      slots: [],
      warnings: [],
      overflowCount: 0,
    };
  }

  const visibleItems = items.slice(0, TIKTOK_MAX_PHOTO_ITEMS);
  const overflowCount = Math.max(0, items.length - TIKTOK_MAX_PHOTO_ITEMS);

  const slots: LayoutSlot[] = visibleItems.map((media, idx) => {
    const naturalRatio = hasValidDimensions(media.width, media.height)
      ? media.width / media.height
      : TIKTOK_VIEWPORT_RATIO;
    const cropWarning = computeCropWarning(
      media,
      idx,
      TIKTOK_VIEWPORT_RATIO,
      "contain",
    );
    const isLastWithOverflow =
      idx === visibleItems.length - 1 && overflowCount > 0;
    return {
      slotIndex: idx,
      mediaId: media.id,
      targetRatio: naturalRatio,
      fitMode: "contain",
      ...(isLastWithOverflow ? { overflowBadge: overflowCount } : {}),
      cropWarning,
    };
  });

  return {
    platform: "tiktok",
    containerType: "fullscreen_carousel",
    containerAspectRatio: TIKTOK_VIEWPORT_RATIO,
    batchType,
    slots,
    warnings: [],
    overflowCount,
  };
}

/** Hàm điều phối chung theo nền tảng. */
export function resolvePreviewLayout(
  platform: PlatformId,
  items: readonly MediaItem[],
): PreviewLayoutResult {
  if (platform === "facebook") return resolveFacebookLayout(items);
  if (platform === "instagram") return resolveInstagramLayout(items);
  return resolveTikTokLayout(items);
}

/**
 * Tạo mảng MediaItem từ danh sách URL và kích thước đã biết (từ dữ liệu bài hoặc đo client).
 */
export function buildPreviewMediaItems(
  urls: readonly string[],
  knownDimensions?: readonly (ImageDimensions | null | undefined)[],
  measuredByUrl?: Readonly<Record<string, ImageDimensions>>,
): MediaItem[] {
  return urls.map((url, idx) => {
    const known = knownDimensions?.[idx];
    const measured = measuredByUrl?.[url];
    const dims =
      known && hasValidDimensions(known.width, known.height)
        ? known
        : measured && hasValidDimensions(measured.width, measured.height)
          ? measured
          : { width: 0, height: 0 };
    return {
      id: `media-${idx}`,
      type: "image",
      width: dims.width,
      height: dims.height,
      url,
    };
  });
}
