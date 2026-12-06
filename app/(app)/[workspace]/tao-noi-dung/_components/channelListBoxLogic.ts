// MT-P1: logic thuần cho list box chọn nhiều kênh "Đăng lên" (Facebook, Instagram, Email).
import { MAX_INSTAGRAM_IMAGES, instagramAllowedForImageCount } from "@/lib/publish/limits";

export type ChannelKey = "facebook" | "instagram" | "email";

export type ChannelSelection = Record<ChannelKey, boolean>;

export interface ChannelOption {
  key: ChannelKey;
  label: string;
}

export interface ChannelOptionState extends ChannelOption {
  disabled: boolean;
  hiddenLabel: string | null;
}

export const CHANNEL_OPTIONS: readonly ChannelOption[] = [
  { key: "facebook", label: "Facebook" },
  { key: "instagram", label: "Instagram" },
  { key: "email", label: "Email" },
] as const;

/** Mặc định chọn Facebook và Instagram; Email mặc định không chọn. */
export const DEFAULT_CHANNEL_SELECTION: ChannelSelection = {
  facebook: true,
  instagram: true,
  email: false,
};

export function toggleChannelSelection(
  current: ChannelSelection,
  key: ChannelKey,
): ChannelSelection {
  return { ...current, [key]: !current[key] };
}

export function getSelectedChannelKeys(selection: ChannelSelection): ChannelKey[] {
  return CHANNEL_OPTIONS.filter((opt) => selection[opt.key]).map((opt) => opt.key);
}

/** Tóm tắt hiển thị trên nút đóng list box, ví dụ: "Facebook, Instagram". */
export function formatSelectedChannelsSummary(selection: ChannelSelection): string {
  const labels = CHANNEL_OPTIONS.filter((opt) => selection[opt.key]).map((opt) => opt.label);
  return labels.length > 0 ? labels.join(", ") : "Chưa chọn kênh";
}

/** Tính trạng thái hiển thị từng kênh theo số ảnh đã thêm (> 20 ảnh tạm ẩn Instagram). */
export function getChannelOptionStates(imageCount: number): ChannelOptionState[] {
  const igAllowed = instagramAllowedForImageCount(imageCount);
  return CHANNEL_OPTIONS.map((opt) => {
    if (opt.key === "instagram" && !igAllowed) {
      return {
        ...opt,
        disabled: true,
        hiddenLabel: `tạm ẩn (>${MAX_INSTAGRAM_IMAGES} ảnh)`,
      };
    }
    return {
      ...opt,
      disabled: false,
      hiddenLabel: null,
    };
  });
}

export interface InstagramLimitReconcileResult {
  selection: ChannelSelection;
  rememberedInstagram: boolean | null;
}

/**
 * Tự tắt Instagram và ghi nhớ trạng thái cũ khi số ảnh vượt quá 20;
 * khi số ảnh giảm về ≤ 20 thì khôi phục trạng thái cũ (đã chọn thì chọn lại).
 */
export function reconcileChannelsForImageCount(
  current: ChannelSelection,
  imageCount: number,
  rememberedInstagram: boolean | null,
): InstagramLimitReconcileResult {
  const igAllowed = instagramAllowedForImageCount(imageCount);
  if (!igAllowed) {
    const nextRemembered = rememberedInstagram !== null ? rememberedInstagram : current.instagram;
    if (!current.instagram) {
      return { selection: current, rememberedInstagram: nextRemembered };
    }
    return {
      selection: { ...current, instagram: false },
      rememberedInstagram: nextRemembered,
    };
  }

  if (rememberedInstagram !== null) {
    return {
      selection:
        current.instagram === rememberedInstagram
          ? current
          : { ...current, instagram: rememberedInstagram },
      rememberedInstagram: null,
    };
  }

  return { selection: current, rememberedInstagram: null };
}
