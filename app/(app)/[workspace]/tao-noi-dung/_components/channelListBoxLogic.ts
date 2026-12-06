// MT-P1: logic thuần cho list box chọn nhiều kênh "Đăng lên" (Facebook, Instagram, TikTok, Email).
import { MAX_INSTAGRAM_IMAGES, instagramAllowedForImageCount } from "@/lib/publish/limits";

export type ChannelKey = "facebook" | "instagram" | "tiktok" | "email";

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
  { key: "tiktok", label: "TikTok" },
  { key: "email", label: "Email" },
] as const;

/** Mặc định chọn Facebook và Instagram; TikTok và Email mặc định không chọn. */
export const DEFAULT_CHANNEL_SELECTION: ChannelSelection = {
  facebook: true,
  instagram: true,
  tiktok: false,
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

/** Tính trạng thái hiển thị từng kênh theo số ảnh và việc có video đính kèm hay không. */
export function getChannelOptionStates(imageCount: number, hasVideo = false): ChannelOptionState[] {
  const igAllowed = instagramAllowedForImageCount(imageCount);
  return CHANNEL_OPTIONS.map((opt) => {
    if (opt.key === "instagram" && !igAllowed) {
      return {
        ...opt,
        disabled: true,
        hiddenLabel: `tạm ẩn (>${MAX_INSTAGRAM_IMAGES} ảnh)`,
      };
    }
    if (opt.key === "tiktok" && !hasVideo) {
      return {
        ...opt,
        disabled: true,
        hiddenLabel: "Cần đính kèm video",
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
  tiktokAutoDisabled: boolean;
}

/**
 * Tự tắt Instagram và ghi nhớ trạng thái cũ khi số ảnh vượt quá 20;
 * khi số ảnh giảm về ≤ 20 thì khôi phục trạng thái cũ (đã chọn thì chọn lại).
 * Nếu không có video đính kèm thì tự tắt TikTok (TikTok chỉ đăng video).
 */
export function reconcileChannelsForImageCount(
  current: ChannelSelection,
  imageCount: number,
  rememberedInstagram: boolean | null,
  hasVideo = false,
): InstagramLimitReconcileResult {
  const igAllowed = instagramAllowedForImageCount(imageCount);
  let nextSelection = current;
  let nextRemembered = rememberedInstagram;

  if (!igAllowed) {
    nextRemembered = rememberedInstagram !== null ? rememberedInstagram : current.instagram;
    if (current.instagram) {
      nextSelection = { ...nextSelection, instagram: false };
    }
  } else if (rememberedInstagram !== null) {
    if (current.instagram !== rememberedInstagram) {
      nextSelection = { ...nextSelection, instagram: rememberedInstagram };
    }
    nextRemembered = null;
  }

  let tiktokAutoDisabled = false;
  if (!hasVideo && nextSelection.tiktok) {
    nextSelection = { ...nextSelection, tiktok: false };
    tiktokAutoDisabled = true;
  }

  return { selection: nextSelection, rememberedInstagram: nextRemembered, tiktokAutoDisabled };
}
