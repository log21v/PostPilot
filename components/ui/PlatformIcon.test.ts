import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlatformIcon, resolvePlatformIconColor } from "./PlatformIcon";

describe("PlatformIcon", () => {
  it("chọn đúng màu thương hiệu khi tone=brand và currentColor khi tone=inverse", () => {
    expect(resolvePlatformIconColor("facebook", "brand")).toContain("--color-brand-facebook");
    expect(resolvePlatformIconColor("instagram", "brand")).toBe("gradient");
    expect(resolvePlatformIconColor("email", "brand")).toContain("--color-brand-email");
    expect(resolvePlatformIconColor("message", "brand")).toContain("--color-primary");

    expect(resolvePlatformIconColor("facebook", "inverse")).toBe("currentColor");
    expect(resolvePlatformIconColor("instagram", "inverse")).toBe("currentColor");
    expect(resolvePlatformIconColor("email", "inverse")).toBe("currentColor");
  });

  it("render SVG inline có aria-hidden và đổi sang currentColor khi tone=inverse", () => {
    const fbBrand = renderToStaticMarkup(createElement(PlatformIcon, { platform: "facebook" }));
    expect(fbBrand).toContain('aria-hidden="true"');
    expect(fbBrand).toContain("var(--color-brand-facebook, #0866FF)");

    const fbInverse = renderToStaticMarkup(
      createElement(PlatformIcon, { platform: "facebook", tone: "inverse" }),
    );
    expect(fbInverse).toContain('fill="currentColor"');
    expect(fbInverse).toContain("<mask");

    const emailBrand = renderToStaticMarkup(createElement(PlatformIcon, { platform: "email" }));
    expect(emailBrand).toContain("var(--color-brand-email, #0F9D8A)");

    const emailInverse = renderToStaticMarkup(
      createElement(PlatformIcon, { platform: "email", tone: "inverse" }),
    );
    expect(emailInverse).toContain('stroke="currentColor"');
  });

  it("tạo id linearGradient duy nhất cho mỗi biểu tượng Instagram và không dùng gradient khi inverse", () => {
    const twoIcons = renderToStaticMarkup(
      createElement(
        "div",
        null,
        createElement(PlatformIcon, { platform: "instagram" }),
        createElement(PlatformIcon, { platform: "instagram" }),
      ),
    );
    const ids = [...twoIcons.matchAll(/<linearGradient id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);

    const igInverse = renderToStaticMarkup(
      createElement(PlatformIcon, { platform: "instagram", tone: "inverse" }),
    );
    expect(igInverse).not.toContain("<linearGradient");
    expect(igInverse).toContain('stroke="currentColor"');
  });
});
