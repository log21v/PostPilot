import { describe, expect, it } from "vitest";
import { checkAiTone, checkEmoji, HUMANIZER_VI_RULES, stripEmoji } from "./humanizerVi";

describe("humanizer tiếng Việt: chỉ dẫn prompt", () => {
  it("giữ nguyên dữ kiện và cấm emoji", () => {
    expect(HUMANIZER_VI_RULES).toContain("Giữ nguyên MỌI dữ kiện");
    expect(HUMANIZER_VI_RULES).toContain("Không dùng emoji");
  });
});

describe("checkAiTone: dấu hiệu giọng AI", () => {
  it.each([
    ["Khóa học không chỉ giúp con giỏi Toán mà còn tự tin hơn.", "không chỉ… mà còn…"],
    ["Hãy cùng Ánh Dương chuẩn bị cho kỳ thi.", "mở màn rào đón"],
    ["Lớp mở từ 10/12. Đừng bỏ lỡ!", "câu kết khẩu hiệu"],
    ["Dưới đây là lịch học mới của trung tâm.", "câu kiểu chatbot"],
    ["Nhiều nghiên cứu chỉ ra học nhóm hiệu quả hơn.", "mượn uy tín mơ hồ"],
  ])("bắt: %s", (text, label) => {
    const [flag] = checkAiTone(text);
    expect(flag).toMatchObject({ rule_id: "VOICE_AI_TONE", severity: "info", overridable: true });
    expect(flag.evidence).toContain(label);
  });

  it("từ thổi phồng có dấu đầu chữ (đỉnh cao) vẫn bắt được khi đi cùng dấu hiệu yếu khác", () => {
    const [flag] = checkAiTone("Cùng con chạm tới đỉnh cao và nâng tầm kỹ năng.");
    expect(flag?.evidence).toContain("đỉnh cao");
  });

  it("một từ thổi phồng đứng riêng không bắt (dấu hiệu yếu)", () => {
    expect(checkAiTone("Buổi học kết thúc trọn vẹn lúc 17 giờ.")).toEqual([]);
  });

  it("câu bình thường không bắt nhầm", () => {
    expect(checkAiTone("Trung tâm mở lớp luyện thi vào lớp 10 từ ngày 10/12/2026. Học phí 1.500.000 đồng mỗi tháng.")).toEqual([]);
    expect(checkAiTone("Chỉ còn vài chỗ cho lớp tối thứ Bảy.")).toEqual([]);
  });
});

describe("checkEmoji: đội đã bỏ emoji", () => {
  it("có emoji → Cần người duyệt, bỏ qua được", () => {
    const [flag] = checkEmoji("Mở lớp mới ✨ 👉 nhắn tin ngay");
    expect(flag).toMatchObject({ rule_id: "VOICE_EMOJI", severity: "review", overridable: true });
    expect(flag.evidence).toContain("✨");
  });
  it("không có emoji, dấu • không tính là emoji", () => {
    expect(checkEmoji("• Lớp sáng\n• Lớp tối")).toEqual([]);
  });
  it("stripEmoji bỏ emoji, giữ chữ", () => {
    expect(stripEmoji("✨ Mở lớp mới 👉 nhắn tin")).toBe("Mở lớp mới nhắn tin");
  });
});
