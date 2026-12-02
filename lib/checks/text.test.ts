// T17 (D40): nhận biết đoạn chỉ có emoji; A2: so khớp từ khóa có dấu tiếng Việt.
import { describe, expect, it } from "vitest";
import { findTerms, isEmojiOnly, isUnaccented } from "./text";

describe("isEmojiOnly", () => {
  it.each(["🔥", "🔥💯", '"🔥"', " 💰 💵 ", "🔥!"])("%s → chỉ có emoji", (s) => {
    expect(isEmojiOnly(s)).toBe(true);
  });

  it.each(["xịn nhất", "đẹp nhất 🔥", "100%", "#KyYeu2027", "", "   ", "!!"])("%s → không phải chỉ emoji", (s) => {
    expect(isEmojiOnly(s)).toBe(false);
  });
});

describe("findTerms (so khớp có dấu theo ranh giới từ)", () => {
  it('"từ từ" KHÔNG khớp "tự tử"', () => {
    expect(findTerms("Cứ từ từ tối ưu chiến dịch nhé", ["tự tử"])).toEqual([]);
  });

  it('"tự tử" và "Tự Tử" có khớp (không phân biệt hoa thường)', () => {
    expect(findTerms("có ý định tự tử", ["tự tử"])).toEqual(["tự tử"]);
    expect(findTerms("Cảnh báo hành vi Tự Tử", ["tự tử"])).toEqual(["tự tử"]);
  });

  it('"tự tửa" không khớp giữa chữ', () => {
    expect(findTerms("tự tửa", ["tự tử"])).toEqual([]);
  });

  it("khớp cả chuỗi ở dạng NFD sau chuẩn hóa NFC", () => {
    const nfd = "Hành vi tự tử cần ngăn chặn".normalize("NFD");
    expect(findTerms(nfd, ["tự tử"])).toEqual(["tự tử"]);
  });

  it("chỉ fallback bỏ dấu khi đầu vào hoàn toàn không dấu", () => {
    expect(isUnaccented("y dinh tu tu")).toBe(true);
    expect(findTerms("y dinh tu tu", ["tự tử"])).toEqual(["tự tử"]);

    expect(isUnaccented("Bài có dấu nhưng ghi tu tu")).toBe(false);
    expect(findTerms("Bài có dấu nhưng ghi tu tu", ["tự tử"])).toEqual([]);
  });
});
