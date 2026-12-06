import { describe, expect, it } from "vitest";
import { recheckEditedDraftClient } from "@/app/(app)/[workspace]/tao-noi-dung/_components/draftEditLogic";
import { checkContent } from "./content";
import { findGibberishTokens, isGibberishToken } from "./gibberish";
import { locateFlagSentence } from "./sentence";

describe("phát hiện chuỗi ký tự vô nghĩa (CNT-GIBBERISH)", () => {
  it("bắt các chuỗi gõ nhầm bàn phím / vô nghĩa bắt buộc", () => {
    expect(findGibberishTokens("Bài viết cập nhật mới audmanaijvbajbvcac.")).toEqual(["audmanaijvbajbvcac"]);
    expect(findGibberishTokens("Thử gõ asdfghjkl vào cuối dòng")).toEqual(["asdfghjkl"]);
    expect(findGibberishTokens("Chuỗi qwrtzxcv không có nghĩa")).toEqual(["qwrtzxcv"]);
    expect(isGibberishToken("audmanaijvbajbvcac")).toBe(true);
    expect(isGibberishToken("asdfghjkl")).toBe(true);
    expect(isGibberishToken("qwrtzxcv")).toBe(true);
  });

  it("không báo nhầm từ tiếng Anh, tên nền tảng, tiếng Việt không dấu, hashtag và URL", () => {
    const safeWords = [
      "Campaigns",
      "Advertising",
      "Smart",
      "Lead",
      "Generation",
      "ROAS",
      "Newsroom",
      "TikTok",
      "Ecomdy",
      "nguyen",
      "truong",
      "nghieng",
      "khuyen",
      "chuyen",
      "strengths",
      "rhythm",
      "Instagram",
      "Facebook",
      "Thumbnail",
      "automation",
      "optimization",
    ];
    for (const word of safeWords) {
      expect(findGibberishTokens(word), `không được bắt "${word}"`).toEqual([]);
    }

    const safeSentence = [
      "Chiến dịch Campaigns và Advertising với Smart Lead Generation giúp tối ưu ROAS trên Newsroom, TikTok, Instagram, Facebook.",
      "Đội ngũ Ecomdy hỗ trợ Thumbnail, automation, optimization cùng #DigitalMarketing và @ecomdy_team.",
      "Xem chi tiết tại https://market-tool.ecomdymedia.com hoặc email support@ecomdymedia.com.",
      "Tên không dấu như nguyen, truong, nghieng, khuyen, chuyen hay từ strengths, rhythm đều hợp lệ.",
    ].join(" ");
    expect(findGibberishTokens(safeSentence)).toEqual([]);
  });

  it("không báo nhầm đoạn tiếng Việt có dấu dài", () => {
    const vietnameseParagraph =
      "Trong quý vừa qua, nhiều doanh nghiệp vừa và nhỏ đã chủ động chuyển đổi quy trình sản xuất nội dung đa kênh, " +
      "tập trung xây dựng thông điệp nhất quán giữa bài đăng mạng xã hội và bản tin khách hàng để nâng cao tỷ lệ chuyển đổi bền vững.";
    expect(findGibberishTokens(vietnameseParagraph)).toEqual([]);
  });

  it("bỏ qua token có số, dấu +, chữ in hoa viết tắt ≤ 6 và tên thương hiệu/nguồn cho phép", () => {
    expect(findGibberishTokens("Phiên bản xjkv123 và abc+defgh và QWRTZX đều bỏ qua.")).toEqual([]);
    expect(findGibberishTokens("Thương hiệu Qwrtzxcv công bố báo cáo.", { ignoreNames: ["Qwrtzxcv Media"] })).toEqual(
      [],
    );
  });

  it("checkContent gắn đúng cờ CNT-GIBBERISH theo câu và chạy cả khi tự kiểm lại sau khi sửa", () => {
    const text = "Câu đầu tiên hoàn toàn bình thường. Câu thứ hai có thêm audmanaijvbajbvcac ở cuối.";
    const flags = checkContent(text).filter((f) => f.rule_id === "CNT-GIBBERISH");
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({
      rule_id: "CNT-GIBBERISH",
      category: "content",
      severity: "review",
      overridable: true,
      policy_source: "quy tắc đội 06/12",
      evidence: '"audmanaijvbajbvcac"',
      explanation: "Có chuỗi ký tự không có nghĩa: “audmanaijvbajbvcac”",
      suggestion: "Xóa hoặc sửa thành từ có nghĩa",
    });

    const located = locateFlagSentence(text, flags[0]);
    expect(located.sentence?.text).toBe("Câu thứ hai có thêm audmanaijvbajbvcac ở cuối.");

    // Kiểm lại phía client sau khi người dùng gõ thêm chuỗi vô nghĩa, rồi xóa đi.
    const edited = recheckEditedDraftClient({
      channel: "facebook",
      segment_id: null,
      subject: "",
      text,
      hashtags: [],
      cta: "",
      fact_ids_used: [],
      evidence: [],
    });
    expect(edited.flags.some((f) => f.rule_id === "CNT-GIBBERISH")).toBe(true);

    const fixed = recheckEditedDraftClient(
      {
        channel: "facebook",
        segment_id: null,
        subject: "",
        text: "Câu đầu tiên hoàn toàn bình thường. Câu thứ hai đã sửa xong.",
        hashtags: [],
        cta: "",
        fact_ids_used: [],
        evidence: [],
      },
      edited,
      text,
    );
    expect(fixed.flags.some((f) => f.rule_id === "CNT-GIBBERISH")).toBe(false);
  });
});
