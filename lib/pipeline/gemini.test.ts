// Test không gọi Gemini thật: thay hàm gọi model bằng mock.
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({ GEMINI_MODEL: "test-model" }),
  requireGeminiKey: () => {
    throw new Error("Test không được gọi Gemini thật");
  },
}));

import { callGeminiJson, GeminiError, MAX_ATTEMPTS, REQUEST_TIMEOUT_MS, type GenerateFn } from "./gemini";
import { toStepError } from "./errors";

const schema = z.object({ ok: z.boolean() });
const req = { prompt: "p", jsonSchema: { type: "object" }, zodSchema: schema };
const noSleep = vi.fn(async () => {});

function apiError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), { status });
}

afterEach(() => noSleep.mockClear());

describe("callGeminiJson", () => {
  it("trả JSON đã kiểm schema", async () => {
    const generate: GenerateFn = async () => '{"ok":true}';
    await expect(callGeminiJson(req, { generate, sleep: noSleep, cache: false })).resolves.toEqual({ ok: true });
  });

  it("báo số token qua onUsage khi model trả usage", async () => {
    const usage = { promptTokens: 10, outputTokens: 5, thoughtsTokens: 3, totalTokens: 18 };
    const generate: GenerateFn = async () => ({ text: '{"ok":true}', usage });
    const onUsage = vi.fn();
    await expect(callGeminiJson(req, { generate, sleep: noSleep, cache: false, onUsage })).resolves.toEqual({ ok: true });
    expect(onUsage).toHaveBeenCalledWith(usage);
  });

  it("dùng model từ GEMINI_MODEL", async () => {
    const generate = vi.fn<GenerateFn>(async () => '{"ok":true}');
    await callGeminiJson(req, { generate, sleep: noSleep, cache: false });
    expect(generate.mock.calls[0][0].model).toBe("test-model");
  });

  it("429 rồi 503 rồi thành công → thử lại, chờ tăng dần", async () => {
    const generate = vi
      .fn<GenerateFn>()
      .mockRejectedValueOnce(apiError(429))
      .mockRejectedValueOnce(apiError(503))
      .mockResolvedValueOnce('{"ok":true}');
    await expect(callGeminiJson(req, { generate, sleep: noSleep, cache: false })).resolves.toEqual({ ok: true });
    expect(generate).toHaveBeenCalledTimes(3);
    const [first, second] = noSleep.mock.calls.map((c) => (c as unknown as [number])[0]);
    expect(first).toBeGreaterThanOrEqual(1000);
    expect(second).toBeGreaterThanOrEqual(2000);
  });

  it("429 mãi → dừng sau MAX_ATTEMPTS lần, báo lỗi rõ", async () => {
    const generate = vi.fn<GenerateFn>().mockRejectedValue(apiError(429));
    const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch((e) => e);
    expect(err).toBeInstanceOf(GeminiError);
    expect(err.kind).toBe("rate_limited");
    expect(err.message).toContain(`${MAX_ATTEMPTS} lần`);
    expect(generate).toHaveBeenCalledTimes(MAX_ATTEMPTS);
  });

  it("lỗi khác (400) → không thử lại", async () => {
    const generate = vi.fn<GenerateFn>().mockRejectedValue(apiError(400));
    const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch((e) => e);
    expect(err.kind).toBe("api_error");
    expect(generate).toHaveBeenCalledTimes(1);
  });

  describe("D32: 504 thử lại đúng 1 lần", () => {
    it("504 rồi thành công → trả kết quả, gọi 2 lần", async () => {
      const generate = vi.fn<GenerateFn>().mockRejectedValueOnce(apiError(504)).mockResolvedValueOnce('{"ok":true}');
      await expect(callGeminiJson(req, { generate, sleep: noSleep, cache: false })).resolves.toEqual({ ok: true });
      expect(generate).toHaveBeenCalledTimes(2);
    });

    it("504 hai lần liên tiếp → ném lỗi sau đúng 2 lần gọi, màn hình báo quá lâu và cho soạn tay", async () => {
      const generate = vi.fn<GenerateFn>().mockRejectedValue(apiError(504));
      const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch((e) => e);
      expect(err).toBeInstanceOf(GeminiError);
      expect(err).toMatchObject({ kind: "api_error", status: 504 });
      expect(generate).toHaveBeenCalledTimes(2);
      const shown = toStepError(err);
      expect(shown).toMatchObject({ retryable: true });
      expect(shown.error).toContain("quá lâu");
      expect(shown.error).toContain("tự soạn tay");
    });

    it("503 xen 504 → 504 vẫn chỉ được 1 lần thử lại", async () => {
      const generate = vi
        .fn<GenerateFn>()
        .mockRejectedValueOnce(apiError(504))
        .mockRejectedValueOnce(apiError(503))
        .mockRejectedValueOnce(apiError(504));
      const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch((e) => e);
      expect(err).toMatchObject({ status: 504 });
      expect(generate).toHaveBeenCalledTimes(3);
    });

    const abort = () => Object.assign(new Error("This operation was aborted"), { name: "AbortError" });

    it("D37: lỗi hủy do hết 45 giây rồi thành công → thử lại, gọi 2 lần", async () => {
      const generate = vi.fn<GenerateFn>().mockRejectedValueOnce(abort()).mockResolvedValueOnce('{"ok":true}');
      await expect(callGeminiJson(req, { generate, sleep: noSleep, cache: false })).resolves.toEqual({ ok: true });
      expect(generate).toHaveBeenCalledTimes(2);
    });

    it("D37: lỗi hủy rồi 504 → dùng chung lượt, dừng sau 2 lần gọi; màn hình báo quá lâu, cho soạn tay (E10)", async () => {
      const generate = vi.fn<GenerateFn>().mockRejectedValueOnce(abort()).mockRejectedValueOnce(apiError(504));
      const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch((e) => e);
      expect(err).toMatchObject({ kind: "api_error", status: 504 });
      expect(generate).toHaveBeenCalledTimes(2);
      const shown = toStepError(err);
      expect(shown.error).toContain("quá lâu");
      expect(shown.error).toContain("tự soạn tay");
    });

    it("D37: lỗi hủy hai lần → dừng sau 2 lần gọi, báo quá lâu", async () => {
      const generate = vi.fn<GenerateFn>().mockRejectedValue(abort());
      const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch((e) => e);
      expect(generate).toHaveBeenCalledTimes(2);
      expect(err.message).toContain("hết 45 giây");
      expect(toStepError(err)).toMatchObject({ retryable: true });
    });

    it("lỗi thường không mã HTTP (không phải hủy) → không thử lại", async () => {
      const generate = vi.fn<GenerateFn>().mockRejectedValue(new Error("fetch failed"));
      await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch(() => {});
      expect(generate).toHaveBeenCalledTimes(1);
    });

    it("503 liên tục vẫn dừng sau 4 lần", async () => {
      const generate = vi.fn<GenerateFn>().mockRejectedValue(apiError(503));
      await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch(() => {});
      expect(generate).toHaveBeenCalledTimes(4);
    });

    it("thời gian chờ mỗi lần gọi là 45 giây", () => {
      expect(REQUEST_TIMEOUT_MS).toBe(45_000);
    });
  });

  it("không phải JSON → invalid_json", async () => {
    const generate: GenerateFn = async () => "xin chào";
    const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch((e) => e);
    expect(err.kind).toBe("invalid_json");
  });

  it("JSON sai schema → schema_mismatch", async () => {
    const generate: GenerateFn = async () => '{"ok":"có"}';
    const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false }).catch((e) => e);
    expect(err.kind).toBe("schema_mismatch");
  });

  describe("cache theo hash đầu vào", () => {
    let dir: string | undefined;
    afterEach(async () => {
      if (dir) await rm(dir, { recursive: true, force: true });
    });

    it("lần 2 cùng đầu vào đọc cache, không gọi model", async () => {
      dir = await mkdtemp(path.join(os.tmpdir(), "gemini-cache-"));
      const generate = vi.fn<GenerateFn>(async () => '{"ok":true}');
      const deps = { generate, sleep: noSleep, cache: true, cacheDir: dir };
      await callGeminiJson(req, deps);
      await callGeminiJson(req, deps);
      expect(generate).toHaveBeenCalledTimes(1);
      expect(await readdir(dir)).toHaveLength(1);
    });

    it("đầu vào khác → gọi lại model", async () => {
      dir = await mkdtemp(path.join(os.tmpdir(), "gemini-cache-"));
      const generate = vi.fn<GenerateFn>(async () => '{"ok":true}');
      const deps = { generate, sleep: noSleep, cache: true, cacheDir: dir };
      await callGeminiJson(req, deps);
      await callGeminiJson({ ...req, prompt: "khác" }, deps);
      expect(generate).toHaveBeenCalledTimes(2);
    });

    it("kết quả sai schema không được lưu cache", async () => {
      dir = await mkdtemp(path.join(os.tmpdir(), "gemini-cache-"));
      const generate: GenerateFn = async () => '{"ok":"sai"}';
      await callGeminiJson(req, { generate, sleep: noSleep, cache: true, cacheDir: dir }).catch(() => {});
      expect(await readdir(dir)).toHaveLength(0);
    });
  });
});
