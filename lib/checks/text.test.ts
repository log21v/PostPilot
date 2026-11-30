// T17 (D40): nhận biết đoạn chỉ có emoji.
import { describe, expect, it } from "vitest";
import { isEmojiOnly } from "./text";

describe("isEmojiOnly", () => {
  it.each(["🔥", "🔥💯", '"🔥"', " 💰 💵 ", "🔥!"])("%s → chỉ có emoji", (s) => {
    expect(isEmojiOnly(s)).toBe(true);
  });

  it.each(["xịn nhất", "đẹp nhất 🔥", "100%", "#KyYeu2027", "", "   ", "!!"])("%s → không phải chỉ emoji", (s) => {
    expect(isEmojiOnly(s)).toBe(false);
  });
});
