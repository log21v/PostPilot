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

import {
  ACTION_BUDGET_MS,
  callGeminiJson,
  callGeminiJsonWithFallback,
  createTimeBudget,
  GeminiError,
  MAX_ATTEMPTS,
  MAX_CALL_TIMEOUT_MS,
  MIN_CALL_MS,
  startStepTimer,
  type GenerateFn,
} from "./gemini";
import { formatTimings } from "./timing";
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
      expect(err.message).toContain("hết 90 giây");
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

  });

  describe("T20: ngân sách thời gian + ghi thời gian từng lần gọi", () => {
    afterEach(() => vi.useRealTimers());

    it("hằng số: tổng 270 giây (dưới maxDuration 300), mỗi lần gọi tối đa 90 giây", () => {
      expect(ACTION_BUDGET_MS).toBe(270_000);
      expect(ACTION_BUDGET_MS).toBeLessThan(300_000);
      expect(MAX_CALL_TIMEOUT_MS).toBe(90_000);
      expect(MIN_CALL_MS).toBeLessThan(MAX_CALL_TIMEOUT_MS);
    });

    it("truyền mốc ngắt cho hàm gọi model: 90 giây khi ngân sách còn nhiều", async () => {
      const generate = vi.fn<GenerateFn>(async () => '{"ok":true}');
      await callGeminiJson(req, { generate, sleep: noSleep, cache: false });
      expect(generate.mock.calls[0][0].timeoutMs).toBe(MAX_CALL_TIMEOUT_MS);
    });

    it("Gemini giả lập chậm bị ngắt đúng mốc 90 giây mỗi lần gọi, thử lại 1 lần rồi dừng", async () => {
      vi.useFakeTimers();
      const generate = vi.fn<GenerateFn>(() => new Promise(() => {})); // không bao giờ trả
      const timer = startStepTimer("step1");
      const p = callGeminiJson(req, { generate, sleep: noSleep, cache: false, budget: timer.budget, onAttempt: timer.onAttempt }).catch((e) => e);
      await vi.advanceTimersByTimeAsync(MAX_CALL_TIMEOUT_MS - 1);
      expect(timer.timings).toHaveLength(0); // chưa tới mốc thì chưa ngắt
      await vi.advanceTimersByTimeAsync(1);
      expect(timer.timings).toEqual([{ step: "step1", attempt: 1, ms: MAX_CALL_TIMEOUT_MS, timeoutMs: MAX_CALL_TIMEOUT_MS, outcome: "timeout", model: "test-model" }]);
      await vi.advanceTimersByTimeAsync(MAX_CALL_TIMEOUT_MS);
      const err = await p;
      expect(generate).toHaveBeenCalledTimes(2);
      expect(timer.timings.map((t) => t.outcome)).toEqual(["timeout", "timeout"]);
      expect(err.message).toContain("hết 90 giây");
      expect(toStepError(err).error).toContain("quá lâu");
    });

    it("lần gọi sau chỉ được phần ngân sách còn lại", async () => {
      let now = 0;
      const budget = createTimeBudget(120_000, () => now);
      const generate = vi
        .fn<GenerateFn>()
        .mockImplementationOnce(async () => {
          now += 90_000;
          throw apiError(504);
        })
        .mockResolvedValueOnce('{"ok":true}');
      await callGeminiJson(req, { generate, sleep: noSleep, cache: false, budget });
      expect(generate.mock.calls.map((c) => c[0].timeoutMs)).toEqual([90_000, 30_000]);
    });

    it("hết ngân sách thì không thử lại; vẫn báo quá lâu và cho soạn tay", async () => {
      let now = 0;
      const budget = createTimeBudget(100_000, () => now);
      const generate = vi.fn<GenerateFn>(async () => {
        now += 90_000; // còn 10 giây < MIN_CALL_MS
        throw apiError(503);
      });
      const onAttempt = vi.fn();
      const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false, budget, onAttempt }).catch((e) => e);
      expect(generate).toHaveBeenCalledTimes(1);
      expect(noSleep).not.toHaveBeenCalled();
      expect(onAttempt).toHaveBeenCalledWith({ attempt: 1, ms: 90_000, timeoutMs: 90_000, outcome: "http_503", model: "test-model" });
      expect(err).toBeInstanceOf(GeminiError);
      expect(err.message).toContain("hết thời gian cho phép");
      const shown = toStepError(err);
      expect(shown).toMatchObject({ retryable: true });
      expect(shown.error).toContain("tự soạn tay");
    });

    it("ngân sách đã cạn trước khi gọi → không gọi Gemini", async () => {
      const budget = createTimeBudget(MIN_CALL_MS - 1);
      const generate = vi.fn<GenerateFn>(async () => '{"ok":true}');
      const err = await callGeminiJson(req, { generate, sleep: noSleep, cache: false, budget }).catch((e) => e);
      expect(generate).not.toHaveBeenCalled();
      expect(err).toBeInstanceOf(GeminiError);
    });

    it("ghi thời gian cho mỗi lần thử, kể cả lần lỗi; 504 vẫn chỉ thử lại 1 lần", async () => {
      let now = 0;
      const timer = startStepTimer("step3", createTimeBudget(ACTION_BUDGET_MS, () => now));
      const info = vi.spyOn(console, "info").mockImplementation(() => {});
      const generate = vi
        .fn<GenerateFn>()
        .mockImplementationOnce(async () => {
          now += 1_200;
          throw apiError(429);
        })
        .mockImplementationOnce(async () => {
          now += 2_000;
          throw apiError(504);
        })
        .mockImplementationOnce(async () => {
          now += 3_500;
          return '{"ok":true}';
        });
      await callGeminiJson(req, { generate, sleep: noSleep, cache: false, budget: timer.budget, onAttempt: timer.onAttempt });
      expect(timer.timings.map(({ attempt, ms, outcome }) => ({ attempt, ms, outcome }))).toEqual([
        { attempt: 1, ms: 1_200, outcome: "http_429" },
        { attempt: 2, ms: 2_000, outcome: "http_504" },
        { attempt: 3, ms: 3_500, outcome: "ok" },
      ]);
      expect(info).toHaveBeenCalledTimes(3);
      // log chỉ có số đo, không có prompt
      expect(info.mock.calls.flat().join(" ")).not.toContain(req.prompt + " ");
      info.mockRestore();
      expect(formatTimings(timer.timings)).toBe(
        "Bước 3 lần 1: 1,2 giây (429) · Bước 3 lần 2: 2,0 giây (504) · Bước 3 lần 3: 3,5 giây (xong)",
      );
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

  describe("MT-P2: hàm dùng chung cho đọc ảnh (MT-P3 của Ngân)", () => {
    const img = { mimeType: "image/png" as const, data: "aGVsbG8=" };

    it("truyền ảnh tới hàm gọi model và dùng model rà soát", async () => {
      const generate = vi.fn<GenerateFn>(async () => '{"ok":true}');
      const r = await callGeminiJsonWithFallback({ ...req, images: [img] }, { generate, sleep: noSleep, cache: false });
      expect(generate.mock.calls[0][0].images).toEqual([img]);
      expect(r).toEqual({ data: { ok: true }, model: "gemini-4-hydrogen", usedFallback: false });
    });

    it("ảnh + 503 → chuyển Flash, vẫn gửi ảnh", async () => {
      const generate = vi.fn<GenerateFn>().mockRejectedValueOnce(apiError(503)).mockResolvedValueOnce('{"ok":true}');
      const r = await callGeminiJsonWithFallback({ ...req, images: [img] }, { generate, sleep: noSleep, cache: false });
      expect(generate.mock.calls[1][0]).toMatchObject({ model: "gemini-3.8-flash", images: [img] });
      expect(r.usedFallback).toBe(true);
    });

    it("không có ảnh thì không gửi trường images (khóa cache bước chữ không đổi)", async () => {
      const generate = vi.fn<GenerateFn>(async () => '{"ok":true}');
      await callGeminiJson(req, { generate, sleep: noSleep, cache: false });
      expect(generate.mock.calls[0][0]).not.toHaveProperty("images");
    });
  });
});
