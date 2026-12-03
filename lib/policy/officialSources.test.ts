// D56: tài liệu chính sách cần link chính thức và ngày xem trước 05/12/2026. Không gọi mạng.
import { describe, expect, it } from "vitest";
import {
  formatPolicySource,
  POLICY_OFFICIAL_SOURCES,
  POLICY_OFFICIAL_VIEWED_ON,
  POLICY_SOURCES,
  type PolicyFileName,
} from "./index";

const FOUR_POLICY_FILES: PolicyFileName[] = [
  "CHINH_SACH_FACEBOOK_2026.md",
  "CHINH_SACH_INSTAGRAM_2026.md",
  "CHINH_SACH_EMAIL_MARKETING.md",
  "CHU_DE_TU_NGU_NHAY_CAM.md",
];

/** dd/mm/yyyy → số yyyymmdd để so ngày. */
function ymd(viewedOn: string): number {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(viewedOn);
  if (!m) throw new Error(`Ngày sai dạng: ${viewedOn}`);
  return Number(`${m[3]}${m[2]}${m[1]}`);
}

describe("D56: link chính thức + ngày xem của 4 tài liệu chính sách", () => {
  it("cả 4 tài liệu đều có ít nhất 1 link https chính thức và ngày xem trước 05/12/2026", () => {
    for (const file of FOUR_POLICY_FILES) {
      const official = POLICY_OFFICIAL_SOURCES[file];
      expect(official, file).not.toBeNull();
      expect(official!.refs.length, file).toBeGreaterThan(0);
      for (const ref of official!.refs) {
        expect(ref.title.trim(), file).not.toBe("");
        expect(ref.url, file).toMatch(
          /^https:\/\/(transparency\.meta\.com|help\.instagram\.com|developers\.facebook\.com|www\.ftc\.gov|support\.google\.com)\//,
        );
      }
      expect(ymd(official!.viewedOn), file).toBeLessThan(20261205);
    }
    expect(POLICY_OFFICIAL_VIEWED_ON).toBe("04/12/2026");
  });

  it("hướng dẫn algospeak là tài liệu nội bộ, không gắn link chính thức", () => {
    expect(POLICY_OFFICIAL_SOURCES["HUONG_DAN_VIET_LACH_ALGOSPEAK.md"]).toBeNull();
  });

  it("chuỗi nguồn trong tooltip kèm link chính thức và ngày xem, vẫn giữ file + mục", () => {
    const s = formatPolicySource(POLICY_SOURCES.sensitiveMedical);
    expect(s).toContain("docs/chinh-sach/CHU_DE_TU_NGU_NHAY_CAM.md");
    expect(s).toContain("Mục 1");
    expect(s).toContain("03/12/2026");
    expect(s).toContain("xem ngày 04/12/2026");
    expect(s).toContain("https://transparency.meta.com/policies/ad-standards/");
    expect(s).not.toContain("chưa kèm link");
  });

  it("nguồn algospeak giữ chuỗi cũ, không có dòng link chính thức", () => {
    const s = formatPolicySource(POLICY_SOURCES.algospeakTier1);
    expect(s).toContain("HUONG_DAN_VIET_LACH_ALGOSPEAK.md");
    expect(s).not.toContain("Nguồn chính thức");
  });
});
