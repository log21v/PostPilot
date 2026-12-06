import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { codeChecks, type DraftCheckContext } from "./draftChecks";
import { checkFooterLinks, findFooterLinks } from "./linkCaption";
import { DEMO_BRANDS } from "@/lib/pipeline/brand";

describe("Giấy 2.20 T1 — chân bài có link", () => {
  it("tìm link http, www và tên miền; không bắt email, hotline", () => {
    const footer = "Địa chỉ: 12 Lê Lợi, Đà Nẵng\nHotline: 0905 000 000\nEmail: hotro@nangsantruong.vn\nWebsite: https://nangsantruong.vn/lien-he.\nFanpage: www.facebook.com/nst\nShop: nst.shop";
    expect(findFooterLinks(footer)).toEqual(["https://nangsantruong.vn/lien-he", "www.facebook.com/nst", "nst.shop"]);
    expect(findFooterLinks("Hotline: 0905 000 000\nEmail: a@b.com")).toEqual([]);
    expect(findFooterLinks(undefined)).toEqual([]);
  });

  it("FB/IG/TikTok có link → 1 cờ Phải sửa (Long 07/12), bỏ qua được, gợi ý bình luận đầu; email, tin nhắn không có", () => {
    const [fb] = checkFooterLinks("facebook", "Website: nangsantruong.vn");
    expect(fb).toMatchObject({ rule_id: "FOOTER_LINK", severity: "block", overridable: true, evidence: '"nangsantruong.vn"' });
    expect(fb.suggestion).toContain("bình luận đầu tiên");
    expect(fb.policy_source).toContain("GIC_01 §3");
    expect(checkFooterLinks("instagram", "Web: a.vn")[0].explanation).toContain("không bấm được");
    expect(checkFooterLinks("tiktok", "Web: a.vn")).toHaveLength(1);
    expect(checkFooterLinks("email", "Web: a.vn")).toEqual([]);
    expect(checkFooterLinks("facebook", "Hotline: 0905 000 000")).toEqual([]);
  });

  it("codeChecks: link trong chân bài được bắt dù chân bài đã gỡ khỏi phần kiểm nội dung", () => {
    const ctx: DraftCheckContext = { brand: DEMO_BRANDS["nang-san-truong-studio"] ?? Object.values(DEMO_BRANDS)[0], mode: "campaign", allowedNumbers: new Set(), inputMode: "idea" };
    const footer = "Website: nangsantruong.vn";
    const flags = codeChecks(
      { ref: "facebook:public", channel: "facebook", segment_id: null, text: "Ảnh kỷ yếu đẹp.", hashtags: [], publishText: `Ảnh kỷ yếu đẹp.\n\n${footer}`, postFooter: footer },
      ctx,
    );
    expect(flags.filter((f) => f.rule_id === "FOOTER_LINK")).toHaveLength(1);
    const none = codeChecks({ ref: "facebook:public", channel: "facebook", segment_id: null, text: "Ảnh kỷ yếu đẹp.", hashtags: [] }, ctx);
    expect(none.some((f) => f.rule_id === "FOOTER_LINK")).toBe(false);
  });
});
