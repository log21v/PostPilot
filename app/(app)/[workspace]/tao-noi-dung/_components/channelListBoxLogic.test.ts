// MT-P1: unit test cho list box chọn kênh "Đăng lên" (Facebook, Instagram, Email).
import { describe, expect, it } from "vitest";
import { MAX_INSTAGRAM_IMAGES } from "@/lib/publish/limits";
import {
  DEFAULT_CHANNEL_SELECTION,
  formatSelectedChannelsSummary,
  getChannelOptionStates,
  getSelectedChannelKeys,
  reconcileChannelsForImageCount,
  toggleChannelSelection,
} from "./channelListBoxLogic";

describe("channelListBoxLogic", () => {
  it("mặc định chọn Facebook và Instagram, TikTok và Email không chọn", () => {
    expect(DEFAULT_CHANNEL_SELECTION).toEqual({
      facebook: true,
      instagram: true,
      tiktok: false,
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

  it("getChannelOptionStates tạm ẩn và khóa Instagram khi > 20 ảnh, bật lại khi ≤ 20 ảnh", () => {
    const at20 = getChannelOptionStates(MAX_INSTAGRAM_IMAGES, false);
    const fb20 = at20.find((opt) => opt.key === "facebook")!;
    const ig20 = at20.find((opt) => opt.key === "instagram")!;
    const email20 = at20.find((opt) => opt.key === "email")!;
    expect(fb20.disabled).toBe(false);
    expect(ig20.disabled).toBe(false);
    expect(ig20.hiddenLabel).toBeNull();
    expect(email20.disabled).toBe(false);

    const at21 = getChannelOptionStates(MAX_INSTAGRAM_IMAGES + 1, false);
    const fb = at21.find((opt) => opt.key === "facebook")!;
    const ig = at21.find((opt) => opt.key === "instagram")!;
    const email = at21.find((opt) => opt.key === "email")!;
    expect(fb.disabled).toBe(false);
    expect(email.disabled).toBe(false);
    expect(ig.disabled).toBe(true);
    expect(ig.hiddenLabel).toContain("tạm ẩn");
  });

  it("reconcileChannelsForImageCount tự tắt Instagram khi > 20 ảnh và khôi phục đúng trạng thái cũ khi ≤ 20", () => {
    // Trước đó đang chọn Instagram -> vượt 20 ảnh sẽ tắt và ghi nhớ true
    const over = reconcileChannelsForImageCount(DEFAULT_CHANNEL_SELECTION, 21, null);
    expect(over.selection).toEqual({ facebook: true, instagram: false, tiktok: false, email: false });
    expect(over.rememberedInstagram).toBe(true);
    expect(over.tiktokAutoDisabled).toBe(false);

    // Tiếp tục thêm lên 25 ảnh -> vẫn giữ nhớ true
    const stillOver = reconcileChannelsForImageCount(over.selection, 25, over.rememberedInstagram);
    expect(stillOver.selection.instagram).toBe(false);
    expect(stillOver.rememberedInstagram).toBe(true);

    // Bớt xuống 20 ảnh -> khôi phục instagram: true và xóa nhớ
    const restored = reconcileChannelsForImageCount(stillOver.selection, 20, stillOver.rememberedInstagram);
    expect(restored.selection).toEqual({ facebook: true, instagram: true, tiktok: false, email: false });
    expect(restored.rememberedInstagram).toBeNull();

    // Nếu trước đó người dùng đã tự tắt Instagram -> vượt 20 rồi giảm xuống 20 vẫn giữ tắt
    const igOff = { facebook: true, instagram: false, tiktok: false, email: false };
    const overOff = reconcileChannelsForImageCount(igOff, 21, null);
    expect(overOff.selection.instagram).toBe(false);
    expect(overOff.rememberedInstagram).toBe(false);
    const restoredOff = reconcileChannelsForImageCount(overOff.selection, 20, overOff.rememberedInstagram);
    expect(restoredOff.selection.instagram).toBe(false);
    expect(restoredOff.rememberedInstagram).toBeNull();
  });

  it("TikTok luôn hiện trong danh sách, bị xám khi chưa có video, bật khi có video và tự tắt kèm báo khi gỡ video", () => {
    const noVideo = getChannelOptionStates(1, false);
    const tiktokOff = noVideo.find((opt) => opt.key === "tiktok");
    expect(tiktokOff).toBeDefined();
    expect(tiktokOff?.disabled).toBe(true);
    expect(tiktokOff?.hiddenLabel).toBe("Cần đính kèm video");

    const withVideo = getChannelOptionStates(0, true);
    const tiktokOn = withVideo.find((opt) => opt.key === "tiktok");
    expect(tiktokOn).toBeDefined();
    expect(tiktokOn?.disabled).toBe(false);
    expect(tiktokOn?.hiddenLabel).toBeNull();

    const selectedWithTikTok = { facebook: true, instagram: true, tiktok: true, email: false };
    const afterRemoveVideo = reconcileChannelsForImageCount(selectedWithTikTok, 0, null, false);
    expect(afterRemoveVideo.selection.tiktok).toBe(false);
    expect(afterRemoveVideo.tiktokAutoDisabled).toBe(true);

    const keepWithVideo = reconcileChannelsForImageCount(selectedWithTikTok, 0, null, true);
    expect(keepWithVideo.selection.tiktok).toBe(true);
    expect(keepWithVideo.tiktokAutoDisabled).toBe(false);
  });
});
