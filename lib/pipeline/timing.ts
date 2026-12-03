// Người giữ: Thùy (T20, D43 sửa). Kiểu + cách hiển thị thời gian từng lần gọi Gemini.
// File thuần (không "server-only"): màn Tạo nội dung dùng `formatTimings` để in một dòng nhỏ cho người chạy chụp lại,
// vì Vercel Hobby chỉ giữ log 1 giờ. Chỉ chứa số đo, không chứa nội dung nguồn hay phản hồi của Gemini.

export type StepName = "step1" | "step2" | "step3" | "step4" | "edit" | "image";

/** Kết quả một lần gọi: xong, Google trả 504, máy tự ngắt vì hết giờ, 429/503, hoặc lỗi khác. */
export type AttemptOutcome = "ok" | "http_504" | "timeout" | "http_429" | "http_503" | "error";

export interface GeminiAttempt {
  /** Lần thử thứ mấy (bắt đầu từ 1). */
  attempt: number;
  /** Thời gian lần gọi này (ms). */
  ms: number;
  /** Mốc ngắt của lần gọi này (ms). */
  timeoutMs: number;
  outcome: AttemptOutcome;
  /** MT-P2: model của lần gọi này (bước 4 có thể chuyển sang model dự phòng). */
  model?: string;
}

export interface StepTiming extends GeminiAttempt {
  step: StepName;
}

const STEP_LABEL: Record<StepName, string> = {
  step1: "Bước 1",
  step2: "Bước 2",
  step3: "Bước 3",
  step4: "Bước 4",
  edit: "AI sửa bài",
  image: "Đọc ảnh",
};

const OUTCOME_LABEL: Record<AttemptOutcome, string> = {
  ok: "xong",
  http_504: "504",
  timeout: "hết giờ",
  http_429: "429",
  http_503: "503",
  error: "lỗi khác",
};

/** Ví dụ: "Bước 1 lần 1: 23,5 giây (xong) · Bước 2 lần 1: 8,1 giây (xong)". */
export function formatTimings(list: readonly StepTiming[]): string {
  return list
    .map(
      (t) =>
        `${STEP_LABEL[t.step]} lần ${t.attempt}: ${(t.ms / 1000).toLocaleString("vi-VN", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })} giây (${OUTCOME_LABEL[t.outcome]})`,
    )
    .join(" · ");
}
