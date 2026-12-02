// MT-P1: unit test cho logic chọn chủ đề đăng bài & gộp chế độ ở điểm dừng 1 (giới hạn 1.000 ký tự).
import { describe, expect, it } from "vitest";
import {
  TOPIC_MAX_LENGTH,
  cleanCustomTopicInput,
  createDefaultTopicSelection,
  getTopicModeLabel,
  resolveSelectedMode,
  resolveSelectedTopic,
  sanitizeTopicText,
  type TopicChoiceOption,
} from "./topicChoiceLogic";

const SAMPLE_OPTIONS: TopicChoiceOption[] = [
  { title: "Điều kiện được phát LIVE", hint: "Nhấn các yêu cầu về độ tuổi và tài khoản.", mode: "update" },
  { title: "Ưu đãi đăng ký khóa LIVE", hint: "Mời đăng ký nhận ưu đãi học phí.", mode: "campaign" },
  { title: "Bán hàng qua LIVE an toàn", hint: "Tập trung vào cách bán hàng đúng quy định." },
];

describe("topicChoice", () => {
  it("mặc định chọn phương án 1 khi AI có đề xuất; không có phương án thì sang ô tự nhập", () => {
    expect(createDefaultTopicSelection(SAMPLE_OPTIONS)).toEqual({ kind: "option", index: 0 });
    expect(createDefaultTopicSelection([])).toEqual({ kind: "custom" });
  });

  it("trả nhãn chế độ chữ thường ngày cho từng phương án", () => {
    expect(getTopicModeLabel("campaign")).toBe("Quảng bá");
    expect(getTopicModeLabel("update")).toBe("Tin cập nhật");
    expect(getTopicModeLabel(undefined)).toBe("Tin cập nhật");
  });

  it("trả tiêu đề đã làm sạch của phương án được chọn", () => {
    expect(resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "option", index: 0 }, "")).toBe(
      "Điều kiện được phát LIVE",
    );
    expect(resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "option", index: 2 }, "")).toBe(
      "Bán hàng qua LIVE an toàn",
    );
  });

  it("chọn ô tự nhập nhiều dòng → giữ xuống dòng khi gõ, bỏ ký tự điều khiển và giới hạn 1.000 ký tự", () => {
    expect(TOPIC_MAX_LENGTH).toBe(1000);
    expect(cleanCustomTopicInput("Dòng 1\r\nDòng 2\u0007")).toBe("Dòng 1\nDòng 2 ");
    expect(
      resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "custom" }, "  Tập trung\n\tquy định\u0007 an toàn  "),
    ).toBe("Tập trung quy định an toàn");

    const longInput = "a".repeat(1200);
    expect(cleanCustomTopicInput(longInput)).toHaveLength(1000);
    expect(resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "custom" }, longInput)).toHaveLength(1000);
  });

  it("không có phương án và ô nhập bỏ trống → trả chuỗi rỗng, vẫn cho tiếp tục", () => {
    expect(resolveSelectedTopic([], { kind: "custom" }, "   ")).toBe("");
    expect(resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "option", index: 5 }, "")).toBe("");
    expect(sanitizeTopicText("\u0000\n\t   ")).toBe("");
  });

  it("chọn phương án nào thì dùng đúng chế độ của phương án đó (thiếu mode → update)", () => {
    expect(resolveSelectedMode(SAMPLE_OPTIONS, { kind: "option", index: 0 }, "", "campaign")).toBe("update");
    expect(resolveSelectedMode(SAMPLE_OPTIONS, { kind: "option", index: 1 }, "", "update")).toBe("campaign");
    expect(resolveSelectedMode(SAMPLE_OPTIONS, { kind: "option", index: 2 }, "", "campaign")).toBe("update");
  });

  it("mô tả tự nhập: có tín hiệu quảng bá → campaign; không có → dùng suggestedMode của AI, mặc định update", () => {
    expect(
      resolveSelectedMode(SAMPLE_OPTIONS, { kind: "custom" }, "Nhấn ưu đãi giảm 20% khi đăng ký sớm", "update"),
    ).toBe("campaign");
    expect(
      resolveSelectedMode(SAMPLE_OPTIONS, { kind: "custom" }, "Tóm tắt các điểm mới cho người mới bắt đầu", "campaign"),
    ).toBe("campaign");
    expect(
      resolveSelectedMode(SAMPLE_OPTIONS, { kind: "custom" }, "Tóm tắt các điểm mới cho người mới bắt đầu", "update"),
    ).toBe("update");
    expect(
      resolveSelectedMode(SAMPLE_OPTIONS, { kind: "custom" }, "Tóm tắt ngắn gọn", undefined),
    ).toBe("update");
  });
});
