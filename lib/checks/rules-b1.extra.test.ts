// Người giữ: Thùy (giấy 2.7: thêm test cho luật mới của Long). Biên của opening.ts, layout.ts và so khớp có dấu ở text.ts.
// Các ca bắt nhầm/bỏ sót ghi ở BAO_CAO_THUY mục "Test luật mới"; Long chốt sửa ở D52 (test cuối file).
import { describe, expect, it } from "vitest";
import { checkConversationalOpening, findConversationalOpeningMatches } from "./opening";
import { checkSocialLayout, MAX_SOCIAL_PARAGRAPH_CHARS } from "./layout";
import { findTerms } from "./text";

describe("opening: biên", () => {
  it("không nhầm từ bắt đầu giống cụm chào: Chào đón, Chào mừng, Hiện", () => {
    expect(findConversationalOpeningMatches("Chào đón mùa kỷ yếu 2027 cùng NST.")).toEqual([]);
    expect(findConversationalOpeningMatches("Chào mừng Smart+ đến Việt Nam.")).toEqual([]);
    expect(findConversationalOpeningMatches("Hiện đã có Smart+ cho shop.")).toEqual([]);
  });

  it("bỏ dòng chỉ có emoji khi lấy câu đầu", () => {
    expect(findConversationalOpeningMatches("🔥🔥🔥\nChào bạn, tin mới đây.")).toEqual(["Chào bạn"]);
  });

  it("cụm chào ở câu thứ 3 không tính", () => {
    expect(findConversationalOpeningMatches("Tin mới. Smart+ đã có. Chào bạn.")).toEqual([]);
  });

  it("gộp mọi cụm khớp vào một cờ, giữ nguyên chữ hoa/thường trong bài", () => {
    const flags = checkConversationalOpening("facebook", "Hi bạn! Dưới đây là tóm tắt Smart+.");
    expect(flags).toHaveLength(1);
    expect(flags[0].evidence).toBe('"Hi bạn", "Dưới đây là"');
  });
});

describe("layout: biên", () => {
  it("emoji tính 1 ký tự: đúng 400 không báo, 401 báo", () => {
    expect(checkSocialLayout("facebook", "😀".repeat(MAX_SOCIAL_PARAGRAPH_CHARS))).toEqual([]);
    expect(checkSocialLayout("facebook", "😀".repeat(MAX_SOCIAL_PARAGRAPH_CHARS + 1)).map((f) => f.rule_id)).toEqual([
      "LAYOUT_LONG_PARAGRAPH",
    ]);
  });

  it("xuống dòng kiểu Windows (CRLF) vẫn tách đoạn", () => {
    expect(checkSocialLayout("facebook", `${"a".repeat(300)}\r\n${"b".repeat(300)}`)).toEqual([]);
  });

  it("nhiều đoạn dài chỉ ra một cờ", () => {
    const text = `${"a".repeat(450)}\n${"b".repeat(450)}`;
    expect(checkSocialLayout("instagram", text).filter((f) => f.rule_id === "LAYOUT_LONG_PARAGRAPH")).toHaveLength(1);
  });

  it('"nguồn hàng:" không phải dòng nguồn', () => {
    expect(checkSocialLayout("facebook", "Mở rộng nguồn hàng: thêm 3 nhà cung cấp.")).toEqual([]);
  });

  it("đoạn dài và nguồn dính câu cùng lúc → 2 cờ, đều mức Thông tin", () => {
    const flags = checkSocialLayout("facebook", `${"a".repeat(410)}\nSmart+ đã có. Nguồn: TikTok, 07/10/2024.`);
    expect(flags.map((f) => [f.rule_id, f.severity])).toEqual([
      ["LAYOUT_LONG_PARAGRAPH", "info"],
      ["LAYOUT_SOURCE_LINE", "info"],
    ]);
  });
});

describe("text.findTerms: so khớp có dấu", () => {
  it("giữ dấu: 'đám bão' không khớp 'đảm bảo'", () => {
    expect(findTerms("Cơn bão lớn, đám đông kéo tới.", ["đảm bảo"])).toEqual([]);
  });

  it("chữ dạng NFD (dán từ máy Mac) vẫn khớp", () => {
    expect(findTerms("Ecomdy cam kết hiệu quả.".normalize("NFD"), ["cam kết hiệu quả"])).toEqual(["cam kết hiệu quả"]);
  });

  it("bài hoàn toàn không dấu thì so dạng bỏ dấu; bài có dấu thì không", () => {
    expect(findTerms("chung toi dam bao hieu qua", ["đảm bảo"])).toEqual(["đảm bảo"]);
    expect(findTerms("Chúng tôi dam bao hiệu quả", ["đảm bảo"])).toEqual([]);
  });

  it("trọn cụm: '100%' không khớp trong '1100%', khớp ở đầu/cuối bài", () => {
    expect(findTerms("tăng 1100% doanh thu", ["100%"])).toEqual([]);
    expect(findTerms("100% shop đều được", ["100%"])).toEqual(["100%"]);
    expect(findTerms("hoàn phí 100%", ["100%"])).toEqual(["100%"]);
  });

  it("không phân biệt hoa thường, kể cả chữ Đ", () => {
    expect(findTerms("ĐẢM BẢO lên đơn", ["đảm bảo"])).toEqual(["đảm bảo"]);
  });

  it("cụm có ký tự đặc biệt (Smart+) và khoảng trắng thừa", () => {
    expect(findTerms("Bật  Smart+   ngay", ["Smart+"])).toEqual(["Smart+"]);
    expect(findTerms("Bật tốt   nhất thị trường", ["tốt nhất thị trường"])).toEqual(["tốt nhất thị trường"]);
  });
});

describe("D52: thu hẹp luật mở đầu và bố cục", () => {
  it('"mình sẽ"/"mình xin" chỉ bắt khi đứng đầu câu', () => {
    expect(findConversationalOpeningMatches("Tụi mình sẽ giữ nắng sớm cho lớp bạn 🌞 Đặt cọc từ 08/12.")).toEqual([]);
    expect(findConversationalOpeningMatches("Shop mình sẽ được hoàn 60% chi phí ads.")).toEqual([]);
    expect(findConversationalOpeningMatches("Mình sẽ chia sẻ nhanh cách bật Smart+.")).toEqual(["Mình sẽ"]);
    expect(findConversationalOpeningMatches("Smart+ đã có. 👉 Mình xin tóm tắt 3 điểm.")).toEqual(["Mình xin"]);
  });

  it('chỉ bắt "theo yêu cầu của bạn", không bắt câu tin chính sách', () => {
    expect(findConversationalOpeningMatches("Theo yêu cầu mới của TikTok, shop phải xác minh tài khoản.")).toEqual([]);
    expect(findConversationalOpeningMatches("Theo yêu cầu của TikTok, shop phải xác minh.")).toEqual([]);
    expect(findConversationalOpeningMatches("Theo yêu cầu của bạn, đây là tóm tắt.")).toEqual(["Theo yêu cầu của bạn"]);
  });

  it('"hello" chỉ bắt khi kèm dấu phẩy hoặc chấm than', () => {
    expect(findConversationalOpeningMatches("Hello Kitty x TikTok Shop: bộ sưu tập mới.")).toEqual([]);
    expect(findConversationalOpeningMatches("Hello, Smart+ đã có.")).toEqual(["Hello"]);
    expect(findConversationalOpeningMatches("HELLO ! Tin mới đây.")).toEqual(["HELLO"]);
  });

  it("chữ NFD (dán từ máy Mac) vẫn bị bắt", () => {
    expect(findConversationalOpeningMatches("Chào bạn, hôm nay có tin mới.".normalize("NFD"))).toEqual(["Chào bạn"]);
    expect(
      checkSocialLayout("facebook", "Tin mới. Nguồn: TikTok, 07/10/2024.".normalize("NFD")).map((f) => f.rule_id),
    ).toEqual(["LAYOUT_SOURCE_LINE"]);
  });

  it("dòng chỉ có hashtag hoặc link không tính đoạn quá dài; đoạn văn dài vẫn báo", () => {
    const tags = Array.from({ length: 30 }, (_, i) => `#TikTokShopViet${i}`).join(" ");
    expect(checkSocialLayout("instagram", `Bài ngắn.\n\n${tags}`)).toEqual([]);
    expect(checkSocialLayout("facebook", `Xem thêm:\nhttps://example.com/${"a".repeat(420)}`)).toEqual([]);
    expect(checkSocialLayout("facebook", `${"chữ ".repeat(110)}#tag`).map((f) => f.rule_id)).toEqual([
      "LAYOUT_LONG_PARAGRAPH",
    ]);
  });

  it('dòng nguồn: "Nguồn:" viết hoa N, hoặc "nguồn:" kèm tên và ngày', () => {
    expect(checkSocialLayout("facebook", "Đa dạng nguồn: khách mới từ Live.")).toEqual([]);
    expect(checkSocialLayout("facebook", "Tăng nguồn: 07/10/2024.")).toEqual([]); // chỉ ngày, không tên
    expect(checkSocialLayout("facebook", "Smart+ đã có, nguồn: TikTok Newsroom, 07/10/2024.").map((f) => f.rule_id)).toEqual([
      "LAYOUT_SOURCE_LINE",
    ]);
    expect(checkSocialLayout("facebook", "Smart+ đã có. Nguồn: TikTok Newsroom.").map((f) => f.rule_id)).toEqual([
      "LAYOUT_SOURCE_LINE",
    ]);
  });
});
