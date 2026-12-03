// Người giữ: Thùy (giấy 2.7: thêm test cho luật mới của Long). Biên của opening.ts, layout.ts và so khớp có dấu ở text.ts.
// Chỉ ghi hành vi ĐÚNG hiện có. Các ca bắt nhầm/bỏ sót ghi ở BAO_CAO_THUY mục "Test luật mới", chờ Long quyết.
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
