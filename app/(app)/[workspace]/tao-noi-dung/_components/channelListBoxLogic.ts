// MT-P1: logic thuần cho list box chọn nhiều kênh "Đăng lên" (Facebook, Instagram, TikTok, Email).
import {
  MAX_INSTAGRAM_IMAGES,
  MAX_TIKTOK_IMAGES,
  instagramAllowedForImageCount,
  tiktokAllowedForMedia,
} from "@/lib/publish/limits";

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

/** Kiểm tra kênh có được phép bật/tắt với số ảnh và trạng thái video hiện tại hay không. */
export function isChannelAllowedForMedia(
  key: ChannelKey,
  imageCount: number,
  hasVideo = false,
): boolean {
  if (key === "instagram") return instagramAllowedForImageCount(imageCount);
  if (key === "tiktok") return tiktokAllowedForMedia(imageCount, hasVideo);
  return true;
}

/**
 * Bật/tắt một kênh có kiểm điều kiện media hiện tại:
 * - Instagram chỉ bật/tắt khi ≤ 20 ảnh.
 * - TikTok bật/tắt khi có video hoặc 1–35 ảnh; giữ nguyên tham chiếu `current` nếu không hợp lệ.
 */
export function toggleChannelSelectionForMedia(
  current: ChannelSelection,
  key: ChannelKey,
  imageCount: number,
  hasVideo = false,
): ChannelSelection {
  if (!isChannelAllowedForMedia(key, imageCount, hasVideo)) {
    return current;
  }
  return toggleChannelSelection(current, key);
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
  const tiktokAllowed = tiktokAllowedForMedia(imageCount, hasVideo);
  return CHANNEL_OPTIONS.map((opt) => {
    if (opt.key === "instagram" && !igAllowed) {
      return {
        ...opt,
        disabled: true,
        hiddenLabel: `tạm ẩn (>${MAX_INSTAGRAM_IMAGES} ảnh)`,
      };
    }
    if (opt.key === "tiktok" && !tiktokAllowed) {
      return {
        ...opt,
        disabled: true,
        hiddenLabel:
          imageCount > MAX_TIKTOK_IMAGES
            ? `tạm ẩn (>${MAX_TIKTOK_IMAGES} ảnh)`
            : "Cần đính kèm ảnh hoặc video",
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
 * Tự tắt TikTok nếu không có video và số ảnh ngoài khoảng 1–35.
 */
export function reconcileChannelsForImageCount(
  current: ChannelSelection,
  imageCount: number,
  rememberedInstagram: boolean | null,
  hasVideo = false,
): InstagramLimitReconcileResult {
  const igAllowed = instagramAllowedForImageCount(imageCount);
  const tiktokAllowed = tiktokAllowedForMedia(imageCount, hasVideo);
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
  if (!tiktokAllowed && nextSelection.tiktok) {
    nextSelection = { ...nextSelection, tiktok: false };
    tiktokAutoDisabled = true;
  }

  return { selection: nextSelection, rememberedInstagram: nextRemembered, tiktokAutoDisabled };
}
