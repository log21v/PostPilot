"use server";
// Người giữ: Thùy (C07, C08). Server Function cho màn Tạo nội dung.
//
// CHỜ NGÂN GỘP C04/C05: chưa có đăng nhập và `requireMembership`, nên các hàm này chưa kiểm người gọi
// và chưa lưu `Source`/`Fact` vào DB. Khi có, phải kiểm Membership của workspace trước khi chạy
// (Server Function gọi được bằng POST trực tiếp, không chỉ qua giao diện).
// Trong lúc chờ: chỉ tải link công khai (chặn địa chỉ nội bộ), giới hạn thời gian và dung lượng;
// bước gọi Gemini (tốn tiền theo khóa) chỉ chạy khi phát triển trên máy (Q-AG-8).
import { extractFacts, type ExtractFactsResult } from "@/lib/pipeline/extractFacts";
import { logUsage, toStepError, type StepError } from "@/lib/pipeline/errors";
import { fetchSource, type FetchSourceResult } from "@/lib/sources/fetchSource";

/** Giới hạn độ dài nguồn gửi Gemini (ký tự), tránh tốn token vì dán nhầm cả trang dài. */
const MAX_SOURCE_CHARS = 30_000;

export async function fetchSourceAction(url: string): Promise<FetchSourceResult> {
  if (typeof url !== "string" || url.length > 2048) {
    return { ok: false, error: "Link không hợp lệ. Hãy dán nội dung bài vào ô bên dưới." };
  }
  return fetchSource(url);
}

/** Chưa có đăng nhập thì không cho người lạ gọi Gemini bằng khóa trả phí trên bản deploy. */
function geminiAllowed(): StepError | null {
  if (process.env.NODE_ENV === "production") {
    return {
      ok: false,
      retryable: false,
      error: "Bản deploy chưa bật gọi Gemini cho tới khi có đăng nhập. Bạn vẫn có thể tự soạn tay và gửi duyệt bình thường.",
    };
  }
  return null;
}

export type ExtractFactsActionResult = ({ ok: true } & ExtractFactsResult) | StepError;

/** Bước 1 (C08): trích dữ kiện từ văn bản nguồn đã làm sạch. */
export async function extractFactsAction(input: { text: string; url?: string }): Promise<ExtractFactsActionResult> {
  const blocked = geminiAllowed();
  if (blocked) return blocked;
  const text = typeof input?.text === "string" ? input.text.trim() : "";
  if (!text) return { ok: false, retryable: false, error: "Chưa có nội dung nguồn để trích dữ kiện." };
  if (text.length > MAX_SOURCE_CHARS) {
    return {
      ok: false,
      retryable: false,
      error: `Nguồn dài quá ${MAX_SOURCE_CHARS.toLocaleString("vi-VN")} ký tự. Hãy chỉ giữ phần nội dung chính của bài.`,
    };
  }
  const url = typeof input.url === "string" ? input.url.slice(0, 2048) : "";
  try {
    // Mức suy nghĩ: chưa truyền, chờ Long chốt Q-AG-4 (sau T1).
    const result = await extractFacts(text, { sourceUrl: url }, { onUsage: (u) => logUsage("step1", u) });
    return { ok: true, ...result };
  } catch (err) {
    console.error("[gemini] step1 lỗi", err instanceof Error ? err.message : err);
    return toStepError(err);
  }
}
