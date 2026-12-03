import { describe, expect, it } from "vitest";
import { pastedSourcePublishedDate } from "./textSourceLogic";

const TEXT = "Thông báo: mở lịch chụp kỷ yếu mùa 2027 từ ngày 15/12/2026. Đặt cọc trước 31/12/2026.";

describe("Q-AG-34: ngày đăng của nội dung tự dán", () => {
  it("không có link → không lấy ngày sự kiện trong bài làm ngày đăng", () => {
    expect(pastedSourcePublishedDate(TEXT)).toBe("");
    expect(pastedSourcePublishedDate(TEXT, { url: "", source_urls: [] })).toBe("");
  });

  it("dán tay sau khi đọc link lỗi (có link) → vẫn đoán như cũ", () => {
    expect(pastedSourcePublishedDate(TEXT, { url: "https://vi.example.com/bai" })).not.toBe("");
    expect(pastedSourcePublishedDate(TEXT, { url: "", source_urls: ["https://vi.example.com/bai"] })).not.toBe("");
  });

  it("đã có ngày đăng thì giữ nguyên", () => {
    expect(pastedSourcePublishedDate(TEXT, { published_date: "2026-12-01" })).toBe("2026-12-01");
  });
});
