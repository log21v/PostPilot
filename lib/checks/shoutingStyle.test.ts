import { describe, expect, it } from "vitest";
import { checkShoutingStyle, findExclaimRuns, findShoutingLines } from "./shoutingStyle";

describe("Giấy 2.20 T3 — viết HOA cả câu, dãy !!!", () => {
  it("bắt dòng viết HOA toàn bộ (có dấu tiếng Việt), bỏ qua viết tắt ngắn, hashtag, câu thường", () => {
    expect(findShoutingLines("ƯU ĐÃI CỰC SỐC CHỈ HÔM NAY\nCâu bình thường.")).toEqual(["ƯU ĐÃI CỰC SỐC CHỈ HÔM NAY"]);
    expect(findShoutingLines("GMV MAX")).toEqual([]);
    expect(findShoutingLines("TikTok Shop ra mắt GMV Max tại Việt Nam.")).toEqual([]);
    expect(findShoutingLines("#ECOMDY #TIKTOKSHOP #GMVMAX")).toEqual([]);
  });

  it("bắt dãy từ 3 dấu có ít nhất 2 dấu chấm than; bỏ qua 1–2 dấu và ???", () => {
    expect(findExclaimRuns("Quá tuyệt!!! Thật sao?!! Ồ!")).toEqual(["!!!", "?!!"]);
    expect(findExclaimRuns("Tuyệt! Thật sao?! Gì vậy???")).toEqual([]);
  });

  it("2 cờ mức Thông tin cho mạng xã hội; email, tin nhắn không chạy", () => {
    const flags = checkShoutingStyle("instagram", "GIẢM GIÁ SỐC CHO MỌI GÓI CHỤP\nĐặt lịch ngay!!!");
    expect(flags.map((f) => [f.rule_id, f.severity, f.overridable])).toEqual([
      ["SOCIAL_SHOUTING_CAPS", "info", true],
      ["SOCIAL_EXCLAIM_RUN", "info", true],
    ]);
    expect(checkShoutingStyle("tiktok", "Xem ngay!!!")).toHaveLength(1);
    expect(checkShoutingStyle("email", "GIẢM GIÁ SỐC CHO MỌI GÓI CHỤP!!!")).toEqual([]);
    expect(checkShoutingStyle("message", "Xem ngay!!!")).toEqual([]);
    expect(checkShoutingStyle("facebook", "Một câu bình thường.")).toEqual([]);
  });
});
