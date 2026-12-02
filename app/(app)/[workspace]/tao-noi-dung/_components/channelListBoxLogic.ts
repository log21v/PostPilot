// MT-P1: logic thuần cho list box chọn nhiều kênh "Đăng lên" (Facebook, Instagram, Email).

export type ChannelKey = "facebook" | "instagram" | "email";

export type ChannelSelection = Record<ChannelKey, boolean>;

export interface ChannelOption {
  key: ChannelKey;
  label: string;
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
