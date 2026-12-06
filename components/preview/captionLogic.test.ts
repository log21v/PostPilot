import { describe, expect, it } from "vitest";
import {
  combineCaptionWithHashtags,
  getAvatarInitial,
  hasLink,
  parseCaptionSegments,
  resolveFacebookPageName,
  resolveInstagramUsername,
} from "./captionLogic";

describe("parseCaptionSegments", () => {
  it("trả mảng rỗng khi caption rỗng", () => {
    expect(parseCaptionSegments("")).toEqual([]);
  });

  it("nhận diện hashtag tiếng Việt có dấu và giữ nguyên chữ xung quanh", () => {
    const result = parseCaptionSegments("Chụp ảnh #kỷyếu cùng #NắngSânTrường_2026 nhé!");
    expect(result).toEqual([
      { type: "text", text: "Chụp ảnh " },
      { type: "hashtag", text: "#kỷyếu" },
      { type: "text", text: " cùng " },
      { type: "hashtag", text: "#NắngSânTrường_2026" },
      { type: "text", text: " nhé!" },
    ]);
  });

  it("nhận diện link http, https và www và không dính dấu câu cuối câu", () => {
    const result = parseCaptionSegments(
      "Xem thêm tại https://ecomdy.vn/smart-plus, http://example.com/a#muc1 hoặc www.postpilot.vn.",
    );
    expect(result).toEqual([
      { type: "text", text: "Xem thêm tại " },
      { type: "link", text: "https://ecomdy.vn/smart-plus" },
      { type: "text", text: ", " },
      { type: "link", text: "http://example.com/a#muc1" },
      { type: "text", text: " hoặc " },
      { type: "link", text: "www.postpilot.vn" },
      { type: "text", text: "." },
    ]);
  });

  it("nhận diện mention @ và không tách nhầm địa chỉ email", () => {
    const result = parseCaptionSegments(
      "Nhắn @ecomdy.vn hoặc gửi mail tới hotro@ecomdy.vn nhé @ban_quan_tri!",
    );
    expect(result).toEqual([
      { type: "text", text: "Nhắn " },
      { type: "mention", text: "@ecomdy.vn" },
      { type: "text", text: " hoặc gửi mail tới hotro@ecomdy.vn nhé " },
      { type: "mention", text: "@ban_quan_tri" },
      { type: "text", text: "!" },
    ]);
  });

  it("giữ nguyên xuống dòng trong đoạn text", () => {
    const result = parseCaptionSegments("Dòng 1\nDòng 2 #ưuđãi");
    expect(result).toEqual([
      { type: "text", text: "Dòng 1\nDòng 2 " },
      { type: "hashtag", text: "#ưuđãi" },
    ]);
  });
});

describe("hasLink", () => {
  it("trả true khi có http, https hoặc www", () => {
    expect(hasLink("Chi tiết: https://ecomdy.vn")).toBe(true);
    expect(hasLink("Xem http://test.local/bai")).toBe(true);
    expect(hasLink("Truy cập www.studio.vn ngay")).toBe(true);
  });

  it("trả false khi không có link hoặc caption rỗng", () => {
    expect(hasLink("")).toBe(false);
    expect(hasLink("Ưu đãi giảm 10% #kỷyếu @studio")).toBe(false);
  });
});

describe("tiện ích tên tài khoản và gộp caption", () => {
  it("gộp body và hashtags mà không nhân đôi nếu đã có sẵn", () => {
    expect(combineCaptionWithHashtags("Xin chào", ["#kỷyếu", "#studio"])).toBe(
      "Xin chào\n\n#kỷyếu #studio",
    );
    expect(combineCaptionWithHashtags("Xin chào\n\n#kỷyếu #studio", ["#kỷyếu", "#studio"])).toBe(
      "Xin chào\n\n#kỷyếu #studio",
    );
  });

  it("chuẩn hóa tên Page, avatar initial và username Instagram có fallback", () => {
    expect(resolveFacebookPageName("Nắng Sân Trường Studio")).toBe("Nắng Sân Trường Studio");
    expect(resolveFacebookPageName("")).toBe("Trang của bạn");
    expect(resolveFacebookPageName("thương hiệu này")).toBe("Trang của bạn");

    expect(getAvatarInitial("Nắng Sân Trường")).toBe("N");
    expect(getAvatarInitial("Ecomdy", "e")).toBe("E");

    expect(resolveInstagramUsername("Nắng Sân Trường Studio")).toBe("nang_san_truong_studio");
    expect(resolveInstagramUsername("Đà Nẵng")).toBe("da_nang");
    expect(resolveInstagramUsername("")).toBe("tai_khoan_cua_ban");
    expect(resolveInstagramUsername("thương hiệu này")).toBe("tai_khoan_cua_ban");
  });
});
