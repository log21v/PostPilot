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
import { POLICY_SOURCES, formatPolicySource } from "@/lib/policy";
import { callGeminiJsonWithFallback, GeminiError, type GeminiDeps } from "./gemini";

/** Loại vấn đề ảnh Gemini được báo. Mức cờ do CODE quyết theo loại (không để model tự chọn mức). */
export const IMAGE_ISSUE_TYPES = [
  "sensitive_content",
  "identifiable_minor",
  "other_brand_mark",
  "low_quality",
  "before_after",
  "body_closeup_or_revealing",
  "medical_shock",
  "fake_ui",
  "other_platform_watermark",
] as const;
export type ImageIssueType = (typeof IMAGE_ISSUE_TYPES)[number];

/** Luật cờ ảnh theo D24: mức, có cho bỏ qua không, giải thích + gợi ý hiển thị cho người dùng (không lộ mã). */
export const IMAGE_ISSUE_POLICY: Record<
  ImageIssueType,
  {
    rule_id: string;
    severity: CheckSeverity;
    overridable: boolean;
    explanation: string;
    suggestion: string;
    policy_source?: string;
  }
> = {
  sensitive_content: {
    rule_id: "IMG-SENSITIVE",
    severity: "block",
    overridable: true,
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
  before_after: {
    rule_id: "IMG-BEFORE-AFTER",
    severity: "review",
    overridable: true,
    explanation: "Ảnh có bố cục so sánh trước và sau về cơ thể hoặc làn da, dễ bị nền tảng hạn chế phân phối.",
    suggestion: "Đổi sang ảnh sản phẩm hoặc ảnh trải nghiệm thực tế, tránh ghép hai khung so sánh cơ thể.",
    policy_source: formatPolicySource(POLICY_SOURCES.fbAdsProhibited),
  },
  body_closeup_or_revealing: {
    rule_id: "IMG-BODY-REVEALING",
    severity: "review",
    overridable: true,
    explanation: "Ảnh chụp cận cảnh khuyết điểm cơ thể hoặc hở da thịt nhiều, dễ bị hệ thống tự động nhận nhầm là nội dung nhạy cảm.",
    suggestion: "Chọn góc chụp rộng, tự nhiên và kín đáo hơn để tránh bị giảm hiển thị.",
    policy_source: formatPolicySource(POLICY_SOURCES.sensitiveImage),
  },
  medical_shock: {
    rule_id: "IMG-MEDICAL-SHOCK",
    severity: "review",
    overridable: true,
    explanation: "Ảnh có kim tiêm, máu, vết thương hở hoặc dụng cụ y tế dễ gây cảm giác khó chịu và bị nền tảng hạn chế.",
    suggestion: "Đổi sang ảnh minh họa nhẹ nhàng, chuyên nghiệp hơn.",
    policy_source: formatPolicySource(POLICY_SOURCES.sensitiveImage),
  },
  fake_ui: {
    rule_id: "IMG-FAKE-UI",
    severity: "review",
    overridable: true,
    explanation: "Ảnh có nút bấm hoặc giao diện giả (như nút phát video, nút đóng, thông báo giả) dễ bị đánh dấu lừa người xem.",
    suggestion: "Gỡ bỏ các nút hoặc khung giao diện giả trên ảnh tĩnh.",
    policy_source: formatPolicySource(POLICY_SOURCES.igAds),
  },
  other_platform_watermark: {
    rule_id: "IMG-PLATFORM-WATERMARK",
    severity: "review",
    overridable: true,
    explanation: "Ảnh có logo hoặc hình mờ của nền tảng khác (như TikTok, CapCut), dễ bị Facebook và Instagram bóp tương tác.",
    suggestion: "Dùng ảnh gốc không dính logo hay hình mờ của nền tảng khác.",
    policy_source: formatPolicySource(POLICY_SOURCES.igRecommendation),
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
  description: z.string().max(1000).optional(),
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
    description: {
      type: "string",
      description:
        "1–3 câu tiếng Việt mô tả khách quan cảnh, chủ thể, hoạt động, không khí, màu sắc/đồ vật chính thấy rõ trong ảnh. Tuân D26: không nhận dạng tên người, không đoán địa điểm/tên riêng nếu ảnh không thể hiện, không chép lại chữ trong ảnh.",
    },
  },
  required: ["regions", "issues", "description"],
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
  "   before_after: ảnh chia đôi hoặc ghép so sánh trước–sau cơ thể, cân nặng, làn da (kể cả khi không ghi chữ).",
  "   body_closeup_or_revealing: chụp cận cảnh bộ phận/khuyết điểm cơ thể (mỡ bụng, nếp nhăn, da mụn, răng ố, vùng nhạy cảm) hoặc lộ da thịt quá nhiều.",
  "   medical_shock: kim tiêm, máu, vết thương hở, dụng cụ y tế chọc vào da, thước dây quấn bụng.",
  "   fake_ui: nút bấm hoặc giao diện giả mạo trên ảnh tĩnh (nút Play giả, nút Đóng X giả, khung thông báo tin nhắn giả).",
  "   other_platform_watermark: logo hoặc hình mờ của nền tảng khác (TikTok, CapCut, Douyin).",
  "   evidence: mô tả ngắn vị trí/vật (ví dụ \"góc phải dưới, hình mờ chữ\"). Không ghi tên người, không nhận dạng ai, không chép lại chữ trong ảnh.",
  "3) description: 1–3 câu tiếng Việt mô tả khách quan về cảnh, chủ thể, hoạt động, không khí, màu sắc và đồ vật chính thấy rõ trong ảnh.",
  "   Tuân D26: KHÔNG nhận dạng hay ghi tên người, KHÔNG đoán địa điểm hoặc tên riêng nếu ảnh không thể hiện rõ, KHÔNG chép lại chữ trong ảnh.",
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
      ...(p.policy_source ? { policy_source: p.policy_source } : {}),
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

  const description =
    typeof data.description === "string"
      ? data.description
          .replace(/[\u0000-\u001F\u007F-\u009F]+/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 600)
          .trim()
      : "";

  return ImageAnalysisSchema.parse({
    regions: normalizeRegions(data.regions),
    flags: issuesToFlags(data.issues),
    ...(description ? { description } : {}),
    model,
    usedFallback,
  });
}
