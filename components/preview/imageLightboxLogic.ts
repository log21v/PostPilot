// Logic thuần cho trạng thái mở/đóng và điều hướng lớp phủ xem ảnh lớn (ImageLightbox).

export interface ImageLightboxState {
  open: boolean;
  src: string | null;
  alt: string;
  caption: string | null;
  urls?: readonly string[];
  initialIndex?: number;
}

export function createClosedLightboxState(): ImageLightboxState {
  return {
    open: false,
    src: null,
    alt: "",
    caption: null,
  };
}

export function openLightboxState(
  src: string | null | undefined,
  alt: string,
  caption?: string | null,
): ImageLightboxState {
  const cleanSrc = src?.trim() ?? "";
  if (!cleanSrc) return createClosedLightboxState();
  return {
    open: true,
    src: cleanSrc,
    alt: alt.trim() || "Ảnh phóng to",
    caption: caption?.trim() || null,
  };
}

export function openLightboxGalleryState(
  urls: readonly string[],
  initialIndex: number,
  alt: string,
  caption?: string | null,
): ImageLightboxState {
  const cleanUrls = resolveLightboxUrls(urls);
  if (cleanUrls.length === 0) return createClosedLightboxState();
  const safeIndex = clampLightboxIndex(initialIndex, cleanUrls.length);
  return {
    open: true,
    src: cleanUrls[safeIndex] ?? null,
    urls: cleanUrls,
    initialIndex: safeIndex,
    alt: alt.trim() || "Ảnh phóng to",
    caption: caption?.trim() || null,
  };
}

export function closeLightboxState(): ImageLightboxState {
  return createClosedLightboxState();
}

export function resolveLightboxUrls(
  urls?: readonly string[],
  src?: string | null,
): string[] {
  if (urls && urls.length > 0) {
    const cleaned = urls.map((u) => u.trim()).filter((u) => u.length > 0);
    if (cleaned.length > 0) return cleaned;
  }
  const cleanSrc = src?.trim() ?? "";
  return cleanSrc ? [cleanSrc] : [];
}

export function clampLightboxIndex(index: number | undefined, total: number): number {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  if (safeTotal <= 0) return 0;
  if (index === undefined || !Number.isFinite(index)) return 0;
  const floored = Math.floor(index);
  if (floored < 0) return 0;
  if (floored >= safeTotal) return safeTotal - 1;
  return floored;
}

export function nextLightboxIndex(current: number, total: number, wrap = false): number {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  if (safeTotal <= 1) return 0;
  const safeCurrent = clampLightboxIndex(current, safeTotal);
  if (safeCurrent >= safeTotal - 1) {
    return wrap ? 0 : safeTotal - 1;
  }
  return safeCurrent + 1;
}

export function prevLightboxIndex(current: number, total: number, wrap = false): number {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  if (safeTotal <= 1) return 0;
  const safeCurrent = clampLightboxIndex(current, safeTotal);
  if (safeCurrent <= 0) {
    return wrap ? safeTotal - 1 : 0;
  }
  return safeCurrent - 1;
}

export type LightboxKeyAction = "close" | "prev" | "next" | null;

export function getLightboxKeyAction(key: string): LightboxKeyAction {
  if (key === "Escape") return "close";
  if (key === "ArrowLeft") return "prev";
  if (key === "ArrowRight") return "next";
  return null;
}

export function shouldCloseLightboxOnKey(key: string): boolean {
  return key === "Escape";
}

export function shouldCloseLightboxOnBackdropClick(isBackdropTarget: boolean): boolean {
  return isBackdropTarget;
}
