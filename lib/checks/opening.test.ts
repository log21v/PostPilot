import { describe, expect, it } from "vitest";
import {
  checkConversationalOpening,
  extractOpeningSentences,
  findConversationalOpeningMatches,
} from "./opening";

describe("checkConversationalOpening", () => {
  it("bắt mở đầu kiểu trò chuyện ở 1–2 câu đầu trên Facebook/Instagram (không phân biệt hoa thường)", () => {
    const fb = checkConversationalOpening(
      "facebook",
      "Chào bạn, việc quản lý dung lượng ảnh trên máy giờ dễ hơn nhiều.\nNguồn: Blog, 01/12/2026.",
    );
    expect(fb).toHaveLength(1);
    expect(fb[0]).toMatchObject({
      rule_id: "VOICE_CONVERSATIONAL_OPENING",
      category: "voice",
      severity: "review",
      overridable: true,
      detected_by: "code",
      explanation: "Mở đầu giống trò chuyện, chưa giống bài đăng",
    });
    expect(fb[0].evidence).toContain("Chào bạn");

    const ig = checkConversationalOpening(
      "instagram",
      "XIN CHÀO! Dưới đây là bài viết tóm tắt tính năng mới cho bạn.",
    );
    expect(ig).toHaveLength(1);
    expect(ig[0].evidence).toContain("XIN CHÀO");
    expect(ig[0].evidence).toContain("Dưới đây là");
  });

  it("bắt lời dẫn meta như Theo yêu cầu, Bài viết này, Tôi sẽ, Mình sẽ ở câu thứ 2", () => {
    const cases = [
      "Tối ưu dung lượng iPhone. Bài viết này tổng hợp 3 cách giải phóng bộ nhớ.",
      "Theo yêu cầu của bạn, đây là tóm tắt tính năng mới.",
      "Mình sẽ chia sẻ nhanh cách bật Smart+ hôm nay.",
      "Tôi sẽ tóm tắt các điểm mới của bản cập nhật.",
    ];
    for (const text of cases) {
      const flags = checkConversationalOpening("facebook", text);
      expect(flags, text).toHaveLength(1);
      expect(flags[0].severity).toBe("review");
      expect(flags[0].explanation).toBe("Mở đầu giống trò chuyện, chưa giống bài đăng");
    }
  });

  it("không gắn cờ cho email và tin nhắn gửi riêng (được phép Chào [Tên khách],)", () => {
    expect(
      checkConversationalOpening("email", "Chào [Tên khách], TikTok vừa ra mắt Smart+."),
    ).toEqual([]);
    expect(
      checkConversationalOpening("message", "Xin chào [Tên khách], mời bạn xem ưu đãi."),
    ).toEqual([]);
  });

  it("không gắn cờ khi bài mở đầu bằng câu móc tự nhiên hoặc cụm từ chỉ xuất hiện từ câu thứ 3 trở đi", () => {
    expect(
      checkConversationalOpening(
        "facebook",
        "Đầy bộ nhớ giữa lúc cần chụp ảnh? 3 cách dọn dung lượng nhanh ngay trên máy.\nNếu cần hỗ trợ thêm, tôi sẽ hướng dẫn chi tiết ở bình luận.",
      ),
    ).toEqual([]);
  });

  it("extractOpeningSentences chỉ lấy tối đa 2 câu đầu có chữ", () => {
    expect(extractOpeningSentences("Câu 1! Câu 2? Câu 3: Chào bạn.")).toBe("Câu 1. Câu 2");
    expect(findConversationalOpeningMatches("Câu 1! Câu 2? Câu 3: Chào bạn.")).toEqual([]);
  });
});
