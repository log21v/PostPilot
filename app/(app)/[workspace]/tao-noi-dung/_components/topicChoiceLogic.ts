// MT-P1: logic thuần cho bước chọn chủ đề đăng bài ở điểm dừng 1 (tách riêng để unit test không cần DOM).
// Kiểu cục bộ trong tao-noi-dung/ (không đổi lib/types/).

export const TOPIC_MAX_LENGTH = 200;

export interface TopicChoiceOption {
  title: string;
  hint: string;
}

export type TopicSelection =
  | { kind: "option"; index: number }
  | { kind: "custom" };

/** Mặc định chọn phương án 1 nếu AI trả ít nhất 1 phương án; không có phương án thì sang ô tự nhập. */
export function createDefaultTopicSelection(options: readonly TopicChoiceOption[]): TopicSelection {
  return options.length > 0 ? { kind: "option", index: 0 } : { kind: "custom" };
}

/** Làm sạch dữ liệu khi người dùng gõ vào ô một dòng: bỏ ký tự điều khiển và giới hạn 200 ký tự. */
export function cleanCustomTopicInput(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F-\u009F]+/g, " ").slice(0, TOPIC_MAX_LENGTH);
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
