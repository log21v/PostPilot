// MT-P1: unit test cho list box chọn kênh "Đăng lên" (Facebook, Instagram, Email).
import { describe, expect, it } from "vitest";
import { MAX_INSTAGRAM_IMAGES } from "@/lib/publish/limits";
import {
  DEFAULT_CHANNEL_SELECTION,
  formatSelectedChannelsSummary,
  getChannelOptionStates,
  getSelectedChannelKeys,
  isChannelAllowedForMedia,
  reconcileChannelsForImageCount,
  toggleChannelSelection,
  toggleChannelSelectionForMedia,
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

  it("TikTok bị xám khi không có ảnh lẫn video, chọn được khi có ảnh (1–35 ảnh) hoặc video, khóa khi >35 ảnh", () => {
    const empty = getChannelOptionStates(0, false);
    const tiktokEmpty = empty.find((opt) => opt.key === "tiktok");
    expect(tiktokEmpty).toBeDefined();
    expect(tiktokEmpty?.disabled).toBe(true);
    expect(tiktokEmpty?.hiddenLabel).toBe("Cần đính kèm ảnh hoặc video");

    const withOneImage = getChannelOptionStates(1, false);
    const tiktokWithImg = withOneImage.find((opt) => opt.key === "tiktok");
    expect(tiktokWithImg?.disabled).toBe(false);
    expect(tiktokWithImg?.hiddenLabel).toBeNull();

    const with35Images = getChannelOptionStates(35, false);
    const tiktok35 = with35Images.find((opt) => opt.key === "tiktok");
    expect(tiktok35?.disabled).toBe(false);
    expect(tiktok35?.hiddenLabel).toBeNull();

    const with36Images = getChannelOptionStates(36, false);
    const tiktok36 = with36Images.find((opt) => opt.key === "tiktok");
    expect(tiktok36?.disabled).toBe(true);
    expect(tiktok36?.hiddenLabel).toBe("tạm ẩn (>35 ảnh)");

    const withVideo = getChannelOptionStates(0, true);
    const tiktokOn = withVideo.find((opt) => opt.key === "tiktok");
    expect(tiktokOn).toBeDefined();
    expect(tiktokOn?.disabled).toBe(false);
    expect(tiktokOn?.hiddenLabel).toBeNull();

    const selectedWithTikTok = { facebook: true, instagram: true, tiktok: true, email: false };
    const afterRemoveAll = reconcileChannelsForImageCount(selectedWithTikTok, 0, null, false);
    expect(afterRemoveAll.selection.tiktok).toBe(false);
    expect(afterRemoveAll.tiktokAutoDisabled).toBe(true);

    const keepWithImages = reconcileChannelsForImageCount(selectedWithTikTok, 3, null, false);
    expect(keepWithImages.selection.tiktok).toBe(true);
    expect(keepWithImages.tiktokAutoDisabled).toBe(false);

    const keepWithVideo = reconcileChannelsForImageCount(selectedWithTikTok, 0, null, true);
    expect(keepWithVideo.selection.tiktok).toBe(true);
    expect(keepWithVideo.tiktokAutoDisabled).toBe(false);
  });

  it("toggleChannelSelectionForMedia bật/tắt TikTok khi có 1–35 ảnh hoặc video, chặn khi không có media hoặc >35 ảnh", () => {
    // Không có ảnh lẫn video -> bấm TikTok không đổi state
    expect(isChannelAllowedForMedia("tiktok", 0, false)).toBe(false);
    const noMedia = toggleChannelSelectionForMedia(DEFAULT_CHANNEL_SELECTION, "tiktok", 0, false);
    expect(noMedia).toBe(DEFAULT_CHANNEL_SELECTION);
    expect(noMedia.tiktok).toBe(false);

    // Có 1 ảnh (không video) -> bấm TikTok bật được rồi tắt được
    expect(isChannelAllowedForMedia("tiktok", 1, false)).toBe(true);
    const with1ImgOn = toggleChannelSelectionForMedia(DEFAULT_CHANNEL_SELECTION, "tiktok", 1, false);
    expect(with1ImgOn.tiktok).toBe(true);
    expect(getSelectedChannelKeys(with1ImgOn)).toEqual(["facebook", "instagram", "tiktok"]);
    const with1ImgOff = toggleChannelSelectionForMedia(with1ImgOn, "tiktok", 1, false);
    expect(with1ImgOff.tiktok).toBe(false);

    // Có 21–35 ảnh -> Instagram bị chặn nhưng TikTok vẫn bật/tắt được
    expect(isChannelAllowedForMedia("instagram", 25, false)).toBe(false);
    expect(isChannelAllowedForMedia("tiktok", 25, false)).toBe(true);
    const igBlocked = toggleChannelSelectionForMedia(DEFAULT_CHANNEL_SELECTION, "instagram", 25, false);
    expect(igBlocked).toBe(DEFAULT_CHANNEL_SELECTION);
    const ttAt35 = toggleChannelSelectionForMedia(DEFAULT_CHANNEL_SELECTION, "tiktok", 35, false);
    expect(ttAt35.tiktok).toBe(true);

    // Quá 35 ảnh -> TikTok bị chặn
    expect(isChannelAllowedForMedia("tiktok", 36, false)).toBe(false);
    const ttOver35 = toggleChannelSelectionForMedia(DEFAULT_CHANNEL_SELECTION, "tiktok", 36, false);
    expect(ttOver35).toBe(DEFAULT_CHANNEL_SELECTION);

    // Có video -> TikTok bật/tắt được
    expect(isChannelAllowedForMedia("tiktok", 0, true)).toBe(true);
    const withVideoOn = toggleChannelSelectionForMedia(DEFAULT_CHANNEL_SELECTION, "tiktok", 0, true);
    expect(withVideoOn.tiktok).toBe(true);
    const withVideoOff = toggleChannelSelectionForMedia(withVideoOn, "tiktok", 0, true);
    expect(withVideoOff.tiktok).toBe(false);
  });
});
