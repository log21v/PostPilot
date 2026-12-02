// MT-P1: unit test cho logic chọn chủ đề đăng bài ở điểm dừng 1 (phương án mặc định, ô nhập, giới hạn 200, rỗng).
import { describe, expect, it } from "vitest";
import {
  TOPIC_MAX_LENGTH,
  cleanCustomTopicInput,
  createDefaultTopicSelection,
  resolveSelectedTopic,
  sanitizeTopicText,
  type TopicChoiceOption,
} from "./topicChoiceLogic";

const SAMPLE_OPTIONS: TopicChoiceOption[] = [
  { title: "Điều kiện được phát LIVE", hint: "Nhấn các yêu cầu về độ tuổi và tài khoản." },
  { title: "Quy định an toàn khi LIVE", hint: "Nhắc các hành vi cần tránh khi phát trực tiếp." },
  { title: "Bán hàng qua LIVE an toàn", hint: "Tập trung vào cách bán hàng đúng quy định." },
];

describe("topicChoice", () => {
  it("mặc định chọn phương án 1 khi AI có đề xuất; không có phương án thì sang ô tự nhập", () => {
    expect(createDefaultTopicSelection(SAMPLE_OPTIONS)).toEqual({ kind: "option", index: 0 });
    expect(createDefaultTopicSelection([])).toEqual({ kind: "custom" });
  });

  it("trả tiêu đề đã làm sạch của phương án được chọn", () => {
    expect(resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "option", index: 0 }, "")).toBe(
      "Điều kiện được phát LIVE",
    );
    expect(resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "option", index: 2 }, "")).toBe(
      "Bán hàng qua LIVE an toàn",
    );
  });

  it("chọn ô tự nhập → lấy nội dung đã làm sạch, bỏ ký tự điều khiển và cắt tối đa 200 ký tự", () => {
    expect(
      resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "custom" }, "  Tập trung\n\tquy định\u0007 an toàn  "),
    ).toBe("Tập trung quy định an toàn");

    const longInput = "a".repeat(250);
    expect(cleanCustomTopicInput(longInput)).toHaveLength(TOPIC_MAX_LENGTH);
    expect(resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "custom" }, longInput)).toHaveLength(TOPIC_MAX_LENGTH);
  });

  it("không có phương án và ô nhập bỏ trống → trả chuỗi rỗng, vẫn cho tiếp tục", () => {
    expect(resolveSelectedTopic([], { kind: "custom" }, "   ")).toBe("");
    expect(resolveSelectedTopic(SAMPLE_OPTIONS, { kind: "option", index: 5 }, "")).toBe("");
    expect(sanitizeTopicText("\u0000\n\t   ")).toBe("");
  });
});
