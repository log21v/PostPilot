// Người giữ: Thùy (C08, C10–C12). Đổi lỗi Gemini thành thông báo tiếng Việt cho màn hình (E10, TC-FACT-08).
import { GeminiError, type GeminiUsage } from "./gemini";
import type { StepTiming } from "./timing";

export type StepError = {
  ok: false;
  /** T20: thời gian từng lần gọi Gemini của bước này (có cả khi lỗi). */
  timings?: StepTiming[];
  /** Thông báo hiện cho người dùng: luôn nhắc vẫn soạn tay được (E10). */
  error: string;
  /** Có nên cho bấm "Thử lại" không (lỗi tạm thời). */
  retryable: boolean;
};

const MANUAL = "Bạn vẫn có thể tự soạn tay và gửi duyệt bình thường.";

/** Không đưa chi tiết kỹ thuật (khóa, nội dung nguồn) ra màn hình. */
export function toStepError(err: unknown): StepError {
  if (err instanceof GeminiError) {
    switch (err.kind) {
      case "rate_limited":
        return { ok: false, retryable: true, error: `Gemini đang quá tải, thử lại sau ít phút. ${MANUAL}` };
      case "invalid_json":
      case "schema_mismatch":
        return { ok: false, retryable: true, error: `Gemini trả kết quả sai định dạng nên chưa dùng được. ${MANUAL}` };
      case "api_error":
        // 4xx (khóa sai, yêu cầu sai): thử lại cũng vậy. Còn lại (500, 504, hết giờ): có thể thử lại.
        if (err.status !== undefined && err.status >= 400 && err.status < 500) {
          return { ok: false, retryable: false, error: `Không gọi được Gemini (lỗi ${err.status}). ${MANUAL}` };
        }
        return { ok: false, retryable: true, error: `Gemini phản hồi quá lâu hoặc đang lỗi. ${MANUAL}` };
    }
  }
  if (err instanceof Error && /GEMINI_API_KEY/.test(err.message)) {
    return { ok: false, retryable: false, error: `Chưa cấu hình khóa Gemini trên máy chủ. ${MANUAL}` };
  }
  return { ok: false, retryable: true, error: `Có lỗi khi gọi Gemini. ${MANUAL}` };
}

/** Ghi log số token mỗi lần gọi (TC-FACT-09, B09). Chỉ ghi số, không ghi nội dung. */
export function logUsage(step: string, usage: GeminiUsage): void {
  console.info(`[gemini] ${step} tokens`, JSON.stringify(usage));
}
