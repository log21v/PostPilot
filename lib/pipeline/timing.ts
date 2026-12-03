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

function formatSecondsVi(ms: number): string {
  return (ms / 1000).toLocaleString("vi-VN", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/**
 * Ví dụ: "Bước 1 lần 1: 23,5 giây (xong) · Bước 2 lần 1: 8,1 giây (xong) · AI sửa bài (3 lần, tổng 8,4 giây; gần nhất 2,1 giây)".
 * Riêng các lần gọi "edit" được cộng dồn gọn theo tổng số lần, tổng thời gian và lần gần nhất.
 */
export function formatTimings(list: readonly StepTiming[]): string {
  const editTimings = list.filter((t) => t.step === "edit");
  const parts: string[] = [];
  let editInserted = false;

  for (const t of list) {
    if (t.step === "edit") {
      if (!editInserted) {
        editInserted = true;
        const totalMs = editTimings.reduce((sum, item) => sum + item.ms, 0);
        const latest = editTimings[editTimings.length - 1];
        const suffix = latest.outcome === "ok" ? "" : `, ${OUTCOME_LABEL[latest.outcome]}`;
        parts.push(
          `${STEP_LABEL.edit} (${editTimings.length} lần, tổng ${formatSecondsVi(totalMs)} giây; gần nhất ${formatSecondsVi(latest.ms)} giây${suffix})`,
        );
      }
      continue;
    }
    parts.push(
      `${STEP_LABEL[t.step]} lần ${t.attempt}: ${formatSecondsVi(t.ms)} giây (${OUTCOME_LABEL[t.outcome]})`,
    );
  }

  return parts.join(" · ");
}
