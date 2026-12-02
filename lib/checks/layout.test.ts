import { describe, expect, it } from "vitest";
import { checkSocialLayout } from "./layout";

describe("checkSocialLayout", () => {
  it("đoạn liền > 400 ký tự không xuống dòng → 1 cờ INFO LAYOUT_LONG_PARAGRAPH", () => {
    const longLine = "a".repeat(401);
    const flags = checkSocialLayout("facebook", longLine);
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({
      rule_id: "LAYOUT_LONG_PARAGRAPH",
      severity: "info",
      explanation: "Đoạn quá dài, nên chia nhỏ",
      detected_by: "code",
    });
    expect(flags[0].evidence.length).toBe(80);
  });

  it("hai đoạn 300 ký tự có xuống dòng → không báo dài", () => {
    const text = `${"a".repeat(300)}\n\n${"b".repeat(300)}`;
    expect(checkSocialLayout("instagram", text)).toEqual([]);
  });

  it('dòng "Nguồn:" dính vào cuối câu → cờ INFO LAYOUT_SOURCE_LINE', () => {
    const text = "Smart+ giúp tăng trưởng. Nguồn: TikTok Newsroom, 07/10/2024.";
    const flags = checkSocialLayout("facebook", text);
    expect(flags).toHaveLength(1);
    expect(flags[0]).toMatchObject({
      rule_id: "LAYOUT_SOURCE_LINE",
      severity: "info",
      evidence: "Nguồn: TikTok Newsroom, 07/10/2024.",
      explanation: "Nên để nguồn ở dòng riêng",
      detected_by: "code",
    });
  });

  it('dòng "Nguồn:" đứng riêng (kể cả có emoji đầu dòng) → không cờ', () => {
    const plain = "Smart+ giúp tăng trưởng.\n\nNguồn: TikTok Newsroom, 07/10/2024.";
    const withEmoji = "Smart+ giúp tăng trưởng.\n\n📌 Nguồn: TikTok Newsroom, 07/10/2024.";
    expect(checkSocialLayout("facebook", plain)).toEqual([]);
    expect(checkSocialLayout("instagram", withEmoji)).toEqual([]);
  });

  it("không áp dụng cho email và tin nhắn", () => {
    const text = `${"a".repeat(450)} Nguồn: TikTok Newsroom, 07/10/2024.`;
    expect(checkSocialLayout("email", text)).toEqual([]);
    expect(checkSocialLayout("message", text)).toEqual([]);
  });
});
