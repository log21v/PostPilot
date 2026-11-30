"use server";
// Người giữ: Thùy (C07, C08, C10). Server Function cho màn Tạo nội dung.
//
// D33: bật trên Vercel cho 3 thành viên test; khi C05 gộp phải thêm kiểm đăng nhập + `requireMembership`
// ngay ở cả 3 Server Function (gọi được bằng POST trực tiếp, không chỉ qua giao diện).
// Trong lúc chờ: chỉ tải link công khai (chặn địa chỉ nội bộ), giới hạn thời gian, dung lượng và độ dài
// nguồn; Long đã đặt hạn mức chi tiêu cho khóa Gemini. Chưa lưu `Source`/`Fact` vào DB (chờ C04).
import { assessSegments, type AssessSegmentsResult } from "@/lib/pipeline/assessSegments";
import { extractFacts, FactListSchema, type ExtractFactsResult } from "@/lib/pipeline/extractFacts";
import { logUsage, toStepError, type StepError } from "@/lib/pipeline/errors";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import { STEP1_THINKING_LEVEL, STEP2_THINKING_LEVEL } from "@/lib/pipeline/thinking";
import { fetchSource, type FetchSourceResult } from "@/lib/sources/fetchSource";
import { z } from "zod";

/** Giới hạn độ dài nguồn gửi Gemini (ký tự), tránh tốn token vì dán nhầm cả trang dài. */
const MAX_SOURCE_CHARS = 30_000;

/** Kiểm mối nối chú thích màn hình gửi lên (không tin dữ liệu từ trình duyệt). */
const FootnotesSchema = z
  .array(z.object({ marker: z.number().int().min(1).max(99), excerpt: z.string().max(300), note: z.string().max(300) }))
  .max(30);

export async function fetchSourceAction(url: string): Promise<FetchSourceResult> {
  if (typeof url !== "string" || url.length > 2048) {
    return { ok: false, error: "Link không hợp lệ. Hãy dán nội dung bài vào ô bên dưới." };
  }
  return fetchSource(url);
}

export type ExtractFactsActionResult = ({ ok: true } & ExtractFactsResult) | StepError;

/** Bước 1 (C08): trích dữ kiện từ văn bản nguồn đã làm sạch. */
export async function extractFactsAction(input: {
  text: string;
  url?: string;
  footnotes?: unknown;
}): Promise<ExtractFactsActionResult> {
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
  const notes = FootnotesSchema.safeParse(input.footnotes ?? []);
  const footnotes = notes.success ? notes.data : [];
  try {
    const result = await extractFacts(
      text,
      { sourceUrl: url, thinkingLevel: STEP1_THINKING_LEVEL, footnotes },
      { onUsage: (u) => logUsage("step1", u) },
    );
    return { ok: true, ...result };
  } catch (err) {
    console.error("[gemini] step1 lỗi", err instanceof Error ? err.message : err);
    return toStepError(err);
  }
}

export type AssessSegmentsActionResult = ({ ok: true } & AssessSegmentsResult) | StepError;

/**
 * Bước 2 (C10): đánh giá từng tệp khách theo các dữ kiện người dùng đã chọn.
 * Danh sách tệp lấy ở server (tạm từ GIC_02 cho tới khi có C06), không nhận từ trình duyệt.
 */
export async function assessSegmentsAction(input: {
  facts: unknown;
  source?: { title?: unknown; url?: unknown };
}): Promise<AssessSegmentsActionResult> {
  const parsed = FactListSchema.safeParse(input?.facts);
  if (!parsed.success) return { ok: false, retryable: false, error: "Danh sách dữ kiện không hợp lệ. Hãy rút ý chính lại." };
  if (parsed.data.length === 0) {
    return { ok: false, retryable: false, error: "Hãy chọn ít nhất một ý chính trước khi đánh giá nhóm khách." };
  }
  try {
    const result = await assessSegments(
      parsed.data,
      DEMO_SEGMENTS,
      {
        thinkingLevel: STEP2_THINKING_LEVEL,
        // T11: tiêu đề + URL để bước 2 biết sản phẩm chính (applies vs other_product).
        source: {
          title: typeof input.source?.title === "string" ? input.source.title.slice(0, 500) : undefined,
          url: typeof input.source?.url === "string" ? input.source.url.slice(0, 2048) : undefined,
        },
      },
      { onUsage: (u) => logUsage("step2", u) },
    );
    return { ok: true, ...result };
  } catch (err) {
    console.error("[gemini] step2 lỗi", err instanceof Error ? err.message : err);
    return toStepError(err);
  }
}
