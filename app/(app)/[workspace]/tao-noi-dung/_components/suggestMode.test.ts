// Unit test cho suggestMode: mặc định "update", chỉ "campaign" khi có tín hiệu ưu đãi rõ ràng.
import { describe, expect, it } from "vitest";
import { suggestMode } from "./suggestMode";

describe("suggestMode", () => {
  it("chuỗi rỗng hoặc chỉ có khoảng trắng → trả update", () => {
    expect(suggestMode("").mode).toBe("update");
    expect(suggestMode("   \n\t ").mode).toBe("update");
  });

  it("tin tức thông thường (kể cả có số phần trăm hiệu quả) → trả update", () => {
    const res = suggestMode(
      "TikTok công bố Smart+ giúp nhà quảng cáo tăng 52% ROAS theo báo cáo ngày 07/10/2024.",
    );
    expect(res.mode).toBe("update");
    expect(res.reason.length).toBeGreaterThan(5);
  });

  it("nội dung khuyến mãi, giảm giá, voucher, combo, phần trăm giảm → trả campaign kèm lý do", () => {
    const cases = [
      "Chương trình khuyến mãi mùa hè dành cho khách hàng mới.",
      "Nhận ngay ưu đãi học phí trong tháng 12.",
      "Nhập mã giảm 50K hoặc dùng voucher khi thanh toán.",
      "Flash sale cuối tuần, mua 1 tặng 1 cho toàn bộ gói chụp.",
      "Gói combo chụp ảnh kỷ yếu trọn gói, đăng ký ngay hôm nay.",
      "Giảm ngay 30% cho khách đặt lịch trước ngày 20.",
      "Ưu đãi đặc biệt -25% toàn bộ dịch vụ.",
    ];

    for (const text of cases) {
      const res = suggestMode(text);
      expect(res.mode, `Mong đợi campaign cho: ${text}`).toBe("campaign");
      expect(res.reason.length).toBeGreaterThan(5);
    }
  });
});
