// MT-P1: unit test cho list box chọn kênh "Đăng lên" (Facebook, Instagram, Email).
import { describe, expect, it } from "vitest";
import {
  DEFAULT_CHANNEL_SELECTION,
  formatSelectedChannelsSummary,
  getSelectedChannelKeys,
  toggleChannelSelection,
} from "./channelListBoxLogic";

describe("channelListBoxLogic", () => {
  it("mặc định chọn Facebook và Instagram, Email không chọn", () => {
    expect(DEFAULT_CHANNEL_SELECTION).toEqual({
      facebook: true,
      instagram: true,
      email: false,
    });
    expect(getSelectedChannelKeys(DEFAULT_CHANNEL_SELECTION)).toEqual(["facebook", "instagram"]);
    expect(formatSelectedChannelsSummary(DEFAULT_CHANNEL_SELECTION)).toBe("Facebook, Instagram");
  });

  it("bật/tắt từng kênh cập nhật danh sách và chuỗi tóm tắt đúng thứ tự", () => {
    const withEmail = toggleChannelSelection(DEFAULT_CHANNEL_SELECTION, "email");
    expect(getSelectedChannelKeys(withEmail)).toEqual(["facebook", "instagram", "email"]);
    expect(formatSelectedChannelsSummary(withEmail)).toBe("Facebook, Instagram, Email");

    const onlyInstagram = toggleChannelSelection(DEFAULT_CHANNEL_SELECTION, "facebook");
    expect(getSelectedChannelKeys(onlyInstagram)).toEqual(["instagram"]);
    expect(formatSelectedChannelsSummary(onlyInstagram)).toBe("Instagram");

    const none = toggleChannelSelection(onlyInstagram, "instagram");
    expect(getSelectedChannelKeys(none)).toEqual([]);
    expect(formatSelectedChannelsSummary(none)).toBe("Chưa chọn kênh");
  });
});
