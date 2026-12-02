// Người giữ: Thùy (C08). Làm trước ở TC-1, chưa nối DB.
import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI, type ThinkingLevel } from "@google/genai";
import type { z } from "zod";
import { requireGeminiKey, serverEnv } from "@/lib/env";
import type { AttemptOutcome, GeminiAttempt, StepName, StepTiming } from "./timing";

/** Mã HTTP được thử lại tới MAX_ATTEMPTS lần: quá tải/hết hạn mức tạm thời. */
const RETRYABLE_STATUS = new Set([429, 503]);
/** Tổng số lần gọi tối đa (gồm lần đầu). */
export const MAX_ATTEMPTS = 4;
/**
 * D32, D37: Google trả 504 (DEADLINE_EXCEEDED) hoặc máy tự ngắt khi hết giờ của lần gọi (lỗi hủy, không có mã)
 * thì chỉ thử lại 1 lần. Hai loại dùng chung lượt: tối đa 2 lần gọi bị 504/hết giờ.
 */
export const MAX_504_ATTEMPTS = 2;
/** Thời gian chờ trước lần thử lại thứ n (ms): 1s, 2s, 4s, cộng ngẫu nhiên tới 25%. */
const BASE_DELAY_MS = 1000;

// T20 (D43 sửa, Q-AG-18 (c)): thay mốc cố định 45 giây (D32) bằng ngân sách thời gian. Các con số ở đây để Long chỉnh.
/** Ngân sách tổng cho một Server Function (ms): chừa biên dưới `maxDuration = 300` giây của trang. */
export const ACTION_BUDGET_MS = 270_000;
/**
 * Thời gian tối đa một lần gọi Gemini (ms). SDK gửi kèm thời hạn này cho Google (header X-Server-Timeout), nên quá hạn
 * thường nhận 504; nếu máy mình ngắt trước thì là lỗi hủy không mã HTTP — cả hai thử lại 1 lần (D37).
 */
export const MAX_CALL_TIMEOUT_MS = 90_000;
/** Thời gian còn lại ít hơn mức này thì không gọi/thử lại nữa: một lần gọi ngắn hơn khó xong. */
export const MIN_CALL_MS = 15_000;

/** Hạn chót của một Server Function. Tạo một lần ở đầu action, dùng chung cho mọi lần gọi trong action đó. */
export interface TimeBudget {
  deadline: number;
  now: () => number;
}

export function createTimeBudget(totalMs: number = ACTION_BUDGET_MS, now: () => number = Date.now): TimeBudget {
  return { deadline: now() + totalMs, now };
}

function remainingMs(budget: TimeBudget): number {
  return budget.deadline - budget.now();
}

export const CACHE_DIR =path.join(process.cwd(), ".cache", "gemini");

/** Lỗi gọi Gemini, có thông điệp tiếng Việt dễ hiểu. Không chứa khóa hay nội dung nguồn. */
export class GeminiError extends Error {
  constructor(
    message: string,
    readonly kind: "rate_limited" | "api_error" | "invalid_json" | "schema_mismatch",
    readonly status?: number,
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

export interface GeminiJsonRequest<T> {
  /** Nội dung gửi model (đã bọc dữ liệu nguồn). */
  prompt: string;
  systemInstruction?: string;
  /** JSON schema gửi Gemini (structured output). Chỉ dùng các trường Gemini hỗ trợ. */
  jsonSchema: Record<string, unknown>;
  /** Schema zod để kiểm lại đầu ra trước khi dùng. */
  zodSchema: z.ZodType<T>;
  /** Mức suy nghĩ; không truyền thì dùng mặc định của model. */
  thinkingLevel?: ThinkingLevel;
}

/** Hàm gọi model thô, trả về chuỗi JSON. Tách ra để test thay bằng mock. */
export type GenerateFn = (args: {
  model: string;
  prompt: string;
  systemInstruction?: string;
  jsonSchema: Record<string, unknown>;
  thinkingLevel?: ThinkingLevel;
  /** T20: mốc ngắt của lần gọi này (ms), đã tính theo ngân sách còn lại. */
  timeoutMs: number;
}) => Promise<string | GenerateResult>;

/** Số token của một lần gọi (TC-FACT-09, B09). Trường nào model không trả thì để trống. */
export interface GeminiUsage {
  promptTokens?: number;
  outputTokens?: number;
  thoughtsTokens?: number;
  totalTokens?: number;
}

export interface GenerateResult {
  text: string;
  usage?: GeminiUsage;
}

export interface GeminiDeps {
  generate?: GenerateFn;
  model?: string;
  sleep?: (ms: number) => Promise<void>;
  /** Bật cache ổ đĩa. Mặc định chỉ bật khi NODE_ENV=development. */
  cache?: boolean;
  cacheDir?: string;
  /** Nhận số token sau mỗi lần gọi model thành công (không gọi khi đọc từ cache). */
  onUsage?: (usage: GeminiUsage) => void;
  /** T20: ngân sách thời gian của Server Function. Không truyền thì tạo mới ACTION_BUDGET_MS cho lần gọi này. */
  budget?: TimeBudget;
  /** T20: nhận số đo sau mỗi lần thử (kể cả lần lỗi). Chỉ có số, không có nội dung. */
  onAttempt?: (attempt: GeminiAttempt) => void;
}

/**
 * T20: bộ ghi thời gian cho một bước. Tạo ở đầu Server Function; truyền `budget` + `onAttempt` vào deps,
 * rồi trả `timings` về màn hình. Mỗi lần thử in một dòng `console.info` gọn (chỉ số).
 */
export function startStepTimer(step: StepName, budget: TimeBudget = createTimeBudget()) {
  const timings: StepTiming[] = [];
  return {
    budget,
    timings,
    onAttempt(a: GeminiAttempt) {
      timings.push({ step, ...a });
      console.info(`[gemini] ${step} lần ${a.attempt}: ${a.ms}ms, ngắt ở ${a.timeoutMs}ms, ${a.outcome}`);
    },
  };
}

const realGenerate: GenerateFn = async ({ model, prompt, systemInstruction, jsonSchema, thinkingLevel, timeoutMs }) => {
  // Không đặt retryOptions: SDK không tự thử lại, việc thử lại do callGeminiJson lo.
  // Giới hạn thời gian mỗi lần gọi (T20: theo ngân sách còn lại), để một yêu cầu treo không làm kẹt cả luồng.
  const ai = new GoogleGenAI({ apiKey: requireGeminiKey(), httpOptions: { timeout: timeoutMs } });
  const res = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema,
      ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
    },
  });
  const u = res.usageMetadata;
  return {
    text: res.text ?? "",
    usage: u && {
      promptTokens: u.promptTokenCount,
      outputTokens: u.candidatesTokenCount,
      thoughtsTokens: u.thoughtsTokenCount,
      totalTokens: u.totalTokenCount,
    },
  };
};

/**
 * Lỗi hủy do hết giờ phía máy (D37). SDK hủy yêu cầu bằng AbortController khi hết `httpOptions.timeout`
 * và ném lỗi tên "AbortError" (hoặc "TimeoutError") không có `status`. App không truyền tín hiệu hủy nào khác
 * cho SDK, nên mọi lỗi hủy ở đây đều là do hết giờ.
 */
export function isTimeoutAbort(err: unknown): boolean {
  return (
    !!err &&
    typeof err === "object" &&
    "name" in err &&
    (err.name === "AbortError" || err.name === "TimeoutError") &&
    statusOf(err) === undefined
  );
}

function statusOf(err: unknown): number | undefined {
  if (err && typeof err === "object" && "status" in err && typeof err.status === "number") return err.status;
  return undefined;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Hash đầu vào làm khóa cache. */
export function cacheKey(parts: Record<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

/**
 * Gọi Gemini với structured output, tự thử lại khi 429/503 (chờ tăng dần, tối đa
 * MAX_ATTEMPTS lần) và khi 504 hoặc hết giờ (đúng 1 lần, D32, D37), rồi kiểm JSON bằng zod. Khi phát triển, cache kết quả theo hash đầu vào
 * ở `.cache/gemini/` (đã gitignore).
 */
export async function callGeminiJson<T>(req: GeminiJsonRequest<T>, deps: GeminiDeps = {}): Promise<T> {
  const generate = deps.generate ?? realGenerate;
  const sleep = deps.sleep ?? defaultSleep;
  const model = deps.model ?? serverEnv().GEMINI_MODEL;
  const useCache = deps.cache ?? process.env.NODE_ENV === "development";
  const cacheDir = deps.cacheDir ?? CACHE_DIR;

  const args = {
    model,
    prompt: req.prompt,
    systemInstruction: req.systemInstruction,
    jsonSchema: req.jsonSchema,
    thinkingLevel: req.thinkingLevel,
  };
  const cacheFile = path.join(cacheDir, `${cacheKey(args)}.json`);

  let raw: string | undefined;
  if (useCache) {
    raw = await readFile(cacheFile, "utf8").catch(() => undefined);
  }

  if (raw === undefined) {
    const out = await generateWithRetry(generate, args, sleep, deps.budget ?? createTimeBudget(), deps.onAttempt);
    if (typeof out === "string") {
      raw = out;
    } else {
      raw = out.text;
      if (out.usage) deps.onUsage?.(out.usage);
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new GeminiError("Gemini trả về nội dung không phải JSON hợp lệ.", "invalid_json");
  }

  const result = req.zodSchema.safeParse(parsed);
  if (!result.success) {
    const where = result.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".") || "(gốc)"}: ${i.message}`)
      .join("; ");
    throw new GeminiError(`JSON của Gemini không khớp schema: ${where}`, "schema_mismatch");
  }

  // Chỉ lưu cache khi kết quả hợp lệ, để lần sau không đọc lại kết quả hỏng.
  if (useCache) {
    await mkdir(cacheDir, { recursive: true });
    await writeFile(cacheFile, raw, "utf8");
  }

  return result.data;
}

/**
 * Ngắt lần gọi đúng mốc `ms` dù hàm gọi model có tự ngắt hay không (lưới an toàn cho SDK, và để test được bằng mock chậm).
 * Ném lỗi tên "TimeoutError" không mã HTTP → được xếp như lỗi hủy do hết giờ.
 */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error(`Hết ${ms} ms`), { name: "TimeoutError" })), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

function outcomeOf(err: unknown): AttemptOutcome {
  const status = statusOf(err);
  if (status === 504) return "http_504";
  if (isTimeoutAbort(err)) return "timeout";
  if (status === 429) return "http_429";
  if (status === 503) return "http_503";
  return "error";
}

function budgetExhausted(attempts: number): GeminiError {
  return new GeminiError(
    `Gemini phản hồi quá lâu: đã dùng hết thời gian cho phép của bước này (${ACTION_BUDGET_MS / 1000} giây) sau ${attempts} lần gọi, không thử lại nữa.`,
    "api_error",
  );
}

async function generateWithRetry(
  generate: GenerateFn,
  args: Omit<Parameters<GenerateFn>[0], "timeoutMs">,
  sleep: (ms: number) => Promise<void>,
  budget: TimeBudget,
  onAttempt?: (attempt: GeminiAttempt) => void,
): Promise<string | GenerateResult> {
  let deadlineHits = 0;
  for (let attempt = 1; ; attempt++) {
    // T20: trước mỗi lần gọi, tính thời gian còn lại; không đủ cho một lần gọi nữa thì dừng.
    const left = remainingMs(budget);
    if (left < MIN_CALL_MS) throw budgetExhausted(attempt - 1);
    const timeoutMs = Math.min(MAX_CALL_TIMEOUT_MS, left);
    const started = budget.now();
    try {
      const out = await withTimeout(generate({ ...args, timeoutMs }), timeoutMs);
      onAttempt?.({ attempt, ms: budget.now() - started, timeoutMs, outcome: "ok" });
      return out;
    } catch (err) {
      onAttempt?.({ attempt, ms: budget.now() - started, timeoutMs, outcome: outcomeOf(err) });
      const status = statusOf(err);
      if (status === 504 || isTimeoutAbort(err)) {
        deadlineHits++;
        if (deadlineHits >= MAX_504_ATTEMPTS || attempt >= MAX_ATTEMPTS) {
          throw new GeminiError(
            `Gemini phản hồi quá lâu (${status === 504 ? "HTTP 504" : `hết ${Math.round(timeoutMs / 1000)} giây`}); đã thử lại ${deadlineHits - 1} lần.`,
            "api_error",
            status,
          );
        }
      } else if (status === undefined || !RETRYABLE_STATUS.has(status)) {
        throw new GeminiError(
          `Gọi Gemini lỗi${status ? ` (HTTP ${status})` : ""}: ${err instanceof Error ? err.message : String(err)}`,
          "api_error",
          status,
        );
      } else if (attempt >= MAX_ATTEMPTS) {
        throw new GeminiError(
          `Gemini đang quá tải hoặc hết hạn mức (HTTP ${status}); đã thử ${MAX_ATTEMPTS} lần. Thử lại sau ít phút.`,
          "rate_limited",
          status,
        );
      }
      const base = BASE_DELAY_MS * 2 ** (attempt - 1);
      const delay = base + Math.floor(Math.random() * base * 0.25);
      // T20: chờ xong mà không còn đủ thời gian cho một lần gọi nữa thì dừng luôn, không chờ vô ích.
      if (remainingMs(budget) - delay < MIN_CALL_MS) throw budgetExhausted(attempt);
      await sleep(delay);
    }
  }
}
