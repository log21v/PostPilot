// Người giữ: Thùy (MT-P3a, hợp đồng D51). AI đọc ảnh: trả vùng cần giữ (để Ngân cắt 4:5) và cờ ảnh (vào bước kiểm).
// Model rà soát `gemini-4-hydrogen`, dự phòng `gemini-3.8-flash` khi 429/503 (D47; thêm 404 khi PR D50 vào main), chung ngân sách thời gian T20.
// D36: ảnh có học sinh chỉ gửi bằng key trả phí trên Vercel; thử ở máy bằng key Free thì chỉ dùng ảnh hư cấu/không người.
// D26: không OCR kiểm chữ trong ảnh. Không ghi tên người, không mô tả nhận dạng khuôn mặt.
import "server-only";
import { z } from "zod";
import type { ThinkingLevel } from "@google/genai";
import {
  ImageAnalysisSchema,
  MAX_IMAGE_REGIONS,
  type AnalyzeImageInput,
  type ImageAnalysis,
  type ImageRegion,
} from "@/lib/types/image";
import type { CheckFlag, CheckSeverity } from "@/lib/checks/types";
import { callGeminiJsonWithFallback, GeminiError, type GeminiDeps } from "./gemini";

/** Loại vấn đề ảnh Gemini được báo. Mức cờ do CODE quyết theo loại (không để model tự chọn mức). */
export const IMAGE_ISSUE_TYPES = ["sensitive_content", "identifiable_minor", "other_brand_mark", "low_quality"] as const;
export type ImageIssueType = (typeof IMAGE_ISSUE_TYPES)[number];

/** Luật cờ ảnh theo D24: mức, có cho bỏ qua không, giải thích + gợi ý hiển thị cho người dùng (không lộ mã). */
export const IMAGE_ISSUE_POLICY: Record<
  ImageIssueType,
  { rule_id: string; severity: CheckSeverity; overridable: boolean; explanation: string; suggestion: string }
> = {
  sensitive_content: {
    rule_id: "IMG-SENSITIVE",
    severity: "block",
    overridable: false,
    explanation: "Ảnh có nội dung nhạy cảm hoặc không phù hợp để đăng.",
    suggestion: "Đổi ảnh khác.",
  },
  identifiable_minor: {
    rule_id: "IMG-MINOR-FACE",
    severity: "review",
    overridable: true,
    explanation: "Ảnh có trẻ em hoặc học sinh nhìn rõ mặt.",
    suggestion: "Chỉ đăng khi đã có đồng ý của phụ huynh/nhà trường; nếu chưa có thì làm mờ mặt hoặc đổi ảnh.",
  },
  other_brand_mark: {
    rule_id: "IMG-OTHER-BRAND",
    severity: "review",
    overridable: true,
    explanation: "Ảnh có logo hoặc hình mờ của thương hiệu khác.",
    suggestion: "Kiểm tra quyền dùng ảnh, hoặc đổi ảnh không có logo lạ.",
  },
  low_quality: {
    rule_id: "IMG-LOW-QUALITY",
    severity: "info",
    overridable: true,
    explanation: "Ảnh mờ, tối hoặc vỡ hạt.",
    suggestion: "Dùng ảnh rõ hơn nếu có.",
  },
};

/** Đầu ra thô của Gemini: lỏng hơn hợp đồng, code chuẩn hóa rồi mới kiểm bằng `ImageAnalysisSchema`. */
const RawOutputSchema = z.object({
  regions: z
    .array(
      z.object({
        label: z.enum(["text", "subject", "logo"]),
        x: z.number(),
        y: z.number(),
        w: z.number(),
        h: z.number(),
        must_keep: z.boolean(),
      }),
    )
    .max(20),
  issues: z
    .array(
      z.object({
        type: z.enum(IMAGE_ISSUE_TYPES),
        evidence: z.string().max(300),
      }),
    )
    .max(10),
});

const RAW_JSON_SCHEMA = {
  type: "object",
  properties: {
    regions: {
      type: "array",
      maxItems: MAX_IMAGE_REGIONS,
      items: {
        type: "object",
        properties: {
          label: { type: "string", enum: ["text", "subject", "logo"] },
          x: { type: "number", minimum: 0, maximum: 1 },
          y: { type: "number", minimum: 0, maximum: 1 },
          w: { type: "number", minimum: 0, maximum: 1 },
          h: { type: "number", minimum: 0, maximum: 1 },
          must_keep: { type: "boolean" },
        },
        required: ["label", "x", "y", "w", "h", "must_keep"],
      },
    },
    issues: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: [...IMAGE_ISSUE_TYPES] },
          evidence: { type: "string" },
        },
        required: ["type", "evidence"],
      },
    },
  },
  required: ["regions", "issues"],
} as const;

const SYSTEM_INSTRUCTION = [
  "Bạn rà ảnh trước khi đăng mạng xã hội cho một thương hiệu. Trả JSON đúng schema, không thêm chữ ngoài JSON.",
  `1) regions: tối đa ${MAX_IMAGE_REGIONS} vùng quan trọng. label: "text" (chữ in trên ảnh), "subject" (người/vật chính), "logo".`,
  "   Tọa độ chuẩn hóa 0..1 theo ảnh như bạn thấy: x, y là góc trên-trái; w, h là rộng, cao. Hộp phải bao trọn vùng.",
  "   must_keep = true nếu cắt mất vùng đó thì ảnh mất ý (chữ chính, chủ thể chính, logo thương hiệu). Ảnh không có gì cần giữ thì regions rỗng.",
  "2) issues: chỉ báo khi thấy rõ, không đoán:",
  "   sensitive_content: bạo lực, khỏa thân, nội dung phản cảm, chất cấm.",
  "   identifiable_minor: trẻ em/học sinh nhìn rõ mặt.",
  "   other_brand_mark: logo hoặc hình mờ (watermark) của thương hiệu khác.",
  "   low_quality: ảnh mờ, quá tối, vỡ hạt.",
  "   evidence: mô tả ngắn vị trí/vật (ví dụ \"góc phải dưới, hình mờ chữ\"). Không ghi tên người, không nhận dạng ai, không chép lại chữ trong ảnh.",
].join("\n");

function channelHint(channel: AnalyzeImageInput["channel"]): string {
  return channel === "instagram"
    ? "Ảnh sẽ đăng Instagram, có thể bị cắt về tỷ lệ 4:5: đánh dấu đúng các vùng không được cắt mất."
    : "Ảnh sẽ đăng Facebook.";
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

/** Kẹp vùng vào khung ảnh, bỏ vùng rỗng, giữ tối đa 6 vùng (ưu tiên must_keep). */
export function normalizeRegions(raw: z.infer<typeof RawOutputSchema>["regions"]): ImageRegion[] {
  const out: ImageRegion[] = [];
  for (const r of raw) {
    const x = clamp01(r.x);
    const y = clamp01(r.y);
    const w = Math.min(clamp01(r.w), 1 - x);
    const h = Math.min(clamp01(r.h), 1 - y);
    if (w <= 0.001 || h <= 0.001) continue;
    out.push({ label: r.label, x, y, w, h, must_keep: r.must_keep });
  }
  out.sort((a, b) => Number(b.must_keep) - Number(a.must_keep));
  return out.slice(0, MAX_IMAGE_REGIONS);
}

/** Gộp vấn đề cùng loại thành một cờ (mức theo IMAGE_ISSUE_POLICY). */
export function issuesToFlags(issues: z.infer<typeof RawOutputSchema>["issues"]): CheckFlag[] {
  const byType = new Map<ImageIssueType, string[]>();
  for (const i of issues) byType.set(i.type, [...(byType.get(i.type) ?? []), i.evidence.trim()].filter(Boolean));
  return [...byType].map(([type, evidence]) => {
    const p = IMAGE_ISSUE_POLICY[type];
    return {
      rule_id: p.rule_id,
      category: "image",
      severity: p.severity,
      evidence: evidence.join("; ").slice(0, 300),
      explanation: p.explanation,
      suggestion: p.suggestion,
      overridable: p.overridable,
      detected_by: "gemini",
    };
  });
}

function abortError(): GeminiError {
  return new GeminiError("Đọc ảnh bị dừng vì hết thời gian cho phép của bước này.", "api_error");
}

/** Chạy `p` nhưng dừng ngay khi `signal` bị hủy (ngân sách thời gian T20 dùng chung). */
function raceSignal<T>(p: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return p;
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortError());
    signal.addEventListener("abort", onAbort, { once: true });
    p.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

/**
 * D51: đọc một ảnh, trả vùng cần giữ + cờ ảnh + model đã dùng. Lỗi (hết ngân sách, cả 2 model lỗi) thì ném
 * `GeminiError` như các bước khác; Ngân vẫn cắt giữa và hiện "chưa kiểm được nội dung ảnh", không tự cho qua.
 * `deps` (tùy chọn, ngoài hợp đồng): ngân sách T20 (`budget`), ghi thời gian (`onAttempt`), mock trong test.
 */
export async function analyzeImage(
  input: AnalyzeImageInput,
  deps: GeminiDeps & { thinkingLevel?: ThinkingLevel } = {},
): Promise<ImageAnalysis> {
  if (!input.image?.length) throw new GeminiError("Chưa có ảnh để đọc.", "api_error");
  if (input.signal?.aborted) throw abortError();
  const { thinkingLevel, ...geminiDeps } = deps;

  const { data, model, usedFallback } = await raceSignal(
    callGeminiJsonWithFallback(
      {
        prompt: `${channelHint(input.channel)}\nĐọc ảnh đính kèm và trả JSON.`,
        systemInstruction: SYSTEM_INSTRUCTION,
        jsonSchema: RAW_JSON_SCHEMA as unknown as Record<string, unknown>,
        zodSchema: RawOutputSchema,
        thinkingLevel,
        images: [{ mimeType: input.mimeType, data: input.image.toString("base64") }],
      },
      geminiDeps,
    ),
    input.signal,
  );

  return ImageAnalysisSchema.parse({
    regions: normalizeRegions(data.regions),
    flags: issuesToFlags(data.issues),
    model,
    usedFallback,
  });
}
