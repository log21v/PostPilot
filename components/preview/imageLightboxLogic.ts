// Logic thuần cho trạng thái mở/đóng lớp phủ xem ảnh lớn (ImageLightbox).

export interface ImageLightboxState {
  open: boolean;
  src: string | null;
  alt: string;
  caption: string | null;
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

export function closeLightboxState(): ImageLightboxState {
  return createClosedLightboxState();
}

export function shouldCloseLightboxOnKey(key: string): boolean {
  return key === "Escape";
}

export function shouldCloseLightboxOnBackdropClick(isBackdropTarget: boolean): boolean {
  return isBackdropTarget;
}
