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

import { callGeminiJson, GeminiError, MAX_ATTEMPTS, type GenerateFn } from "./gemini";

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
