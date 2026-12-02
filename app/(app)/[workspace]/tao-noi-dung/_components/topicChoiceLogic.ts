// MT-P1: logic thuần cho bước chọn chủ đề đăng bài ở điểm dừng 1 (tách riêng để unit test không cần DOM).
// Kiểu cục bộ trong tao-noi-dung/ (không đổi lib/types/).
import { suggestMode, type SuggestedMode } from "./suggestMode";

export const TOPIC_MAX_LENGTH = 1000;

export interface TopicChoiceOption {
  title: string;
  hint: string;
  mode?: SuggestedMode;
}

export type TopicSelection =
  | { kind: "option"; index: number }
  | { kind: "custom" };

/** Nhãn chữ thường ngày cho chế độ của từng phương án chủ đề. */
export function getTopicModeLabel(mode?: SuggestedMode): string {
  return mode === "campaign" ? "Quảng bá" : "Tin cập nhật";
}

/** Mặc định chọn phương án 1 nếu AI trả ít nhất 1 phương án; không có phương án thì sang ô tự nhập. */
export function createDefaultTopicSelection(options: readonly TopicChoiceOption[]): TopicSelection {
  return options.length > 0 ? { kind: "option", index: 0 } : { kind: "custom" };
}

/** Làm sạch dữ liệu khi người dùng gõ vào vùng mô tả nhiều dòng: giữ xuống dòng, bỏ ký tự điều khiển khác và giới hạn 1.000 ký tự. */
export function cleanCustomTopicInput(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]+/g, " ")
    .slice(0, TOPIC_MAX_LENGTH);
}

/** Làm sạch chuỗi chủ đề trước khi gửi lên server hoặc hiện trên báo cáo. */
export function sanitizeTopicText(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F-\u009F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, TOPIC_MAX_LENGTH)
    .trim();
}

/**
 * Trả chuỗi chủ đề cuối cùng (đã làm sạch) từ phương án đang chọn hoặc ô tự nhập.
 * Có thể trả chuỗi rỗng khi người dùng không chọn phương án và bỏ trống ô nhập.
 */
export function resolveSelectedTopic(
  options: readonly TopicChoiceOption[],
  selection: TopicSelection,
  customTopic: string,
): string {
  if (selection.kind === "option") {
    const chosen = options[selection.index];
    if (chosen) return sanitizeTopicText(chosen.title);
  }
  return sanitizeTopicText(customTopic);
}

/**
 * Xác định chế độ viết ("update" hoặc "campaign") từ lựa chọn chủ đề:
 * - Chọn phương án AI: dùng đúng chế độ của phương án đó (thiếu → "update").
 * - Tự nhập mô tả: nếu mô tả có tín hiệu quảng bá (suggestMode) → "campaign",
 *   ngược lại dùng suggestedMode của AI (mặc định "update").
 */
export function resolveSelectedMode(
  options: readonly TopicChoiceOption[],
  selection: TopicSelection,
  customTopic: string,
  aiSuggestedMode?: SuggestedMode,
): SuggestedMode {
  if (selection.kind === "option") {
    const chosen = options[selection.index];
    if (chosen) return chosen.mode === "campaign" ? "campaign" : "update";
  }

  const customSuggestion = suggestMode(customTopic);
  if (customSuggestion.mode === "campaign") {
    return "campaign";
  }
  return aiSuggestedMode === "campaign" ? "campaign" : "update";
}
