// E10, TC-FACT-08: lỗi Gemini → thông báo tiếng Việt, luôn nhắc soạn tay được.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: () => ({}), requireGeminiKey: () => "" }));

import { toStepError } from "./errors";
import { GeminiError } from "./gemini";

describe("toStepError", () => {
  it.each([
    [new GeminiError("x", "rate_limited", 503), true, "quá tải"],
    [new GeminiError("x", "schema_mismatch"), true, "sai định dạng"],
    [new GeminiError("x", "api_error", 504), true, "quá lâu"],
    [new GeminiError("x", "api_error"), true, "quá lâu"],
    [new GeminiError("x", "api_error", 403), false, "403"],
    [new Error("Thiếu biến môi trường GEMINI_API_KEY nên chưa gọi được Gemini."), false, "khóa Gemini"],
    ["lạ", true, "lỗi"],
  ])("%s → retryable=%s", (err, retryable, text) => {
    const r = toStepError(err);
    expect(r.ok).toBe(false);
    expect(r.retryable).toBe(retryable);
    expect(r.error).toContain(text);
    expect(r.error).toContain("tự soạn tay");
  });

  it("không đưa thông điệp kỹ thuật gốc ra màn hình", () => {
    const r = toStepError(new GeminiError("chi tiết nội bộ key=abc", "api_error", 400));
    expect(r.error).not.toContain("key=abc");
  });
});
