import { describe, expect, it } from "vitest";
import {
  emptyBusinessInput,
  linesToList,
  parseHashtags,
  parseSampleUrls,
  profileStatusLabel,
  renumberSegments,
  validateBusinessInput,
} from "./profileFormLogic";

describe("form Hồ sơ doanh nghiệp", () => {
  it("mỗi dòng một mục, bỏ trống và trùng", () => {
    expect(linesToList("đỗ 100%\n\n Đỗ 100% \nchắc chắn đỗ")).toEqual(["đỗ 100%", "chắc chắn đỗ"]);
  });
  it("hashtag tự thêm #, tối đa 5", () => {
    expect(parseHashtags("AnhDuong, #LuyenThi a b c d")).toEqual(["#AnhDuong", "#LuyenThi", "#a", "#b", "#c"]);
  });
  it("link bài mẫu: chỉ http(s)", () => {
    const r = parseSampleUrls("https://facebook.com/p/1\nkhong-phai-link\nftp://x");
    expect(r.urls).toEqual(["https://facebook.com/p/1"]);
    expect(r.invalid).toEqual(["khong-phai-link", "ftp://x"]);
  });
  it("kiểm trước khi gọi AI", () => {
    const empty = emptyBusinessInput("NST");
    expect(validateBusinessInput(empty)).toBe("Hãy ghi ngành nghề của bạn.");
    expect(validateBusinessInput({ ...empty, industry: "education" })).toBe("Hãy mô tả sản phẩm hoặc dịch vụ chính.");
    expect(validateBusinessInput({ ...empty, industry: "education", products: "Luyện thi" })).toBeNull();
  });
  it("đánh lại mã nhóm khách sau khi xóa", () => {
    expect(
      renumberSegments([
        { code: "S2", name: "A", criteria: "a" },
        { code: "S5", name: "B", criteria: "b" },
      ]).map((s) => s.code),
    ).toEqual(["S1", "S2"]);
  });
  it("nhãn trạng thái không hiện mã kỹ thuật", () => {
    expect(profileStatusLabel("none", null)).toContain("Chưa có hồ sơ");
    expect(profileStatusLabel("draft", null)).toContain("chờ bạn xem và xác nhận");
    expect(profileStatusLabel("confirmed", "2026-12-06T05:00:00Z")).toContain("Đã xác nhận");
  });
});
