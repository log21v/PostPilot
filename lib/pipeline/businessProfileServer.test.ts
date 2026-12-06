import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProfileImages, loadSampleTexts } from "./businessProfileServer";

async function tinyPng(): Promise<Blob> {
  const buf = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#ffcc00" } }).png().toBuffer();
  return new Blob([new Uint8Array(buf)], { type: "image/png" });
}

function fakeDb(rows: Array<Record<string, unknown>>) {
  const filters: Array<[string, unknown]> = [];
  const q = {
    select: vi.fn(() => q),
    eq: vi.fn((c: string, v: unknown) => (filters.push([c, v]), q)),
    in: vi.fn(async () => ({ data: rows, error: null })),
  };
  const download = vi.fn(async () => ({ data: await tinyPng(), error: null }));
  const db = {
    from: vi.fn(() => q),
    storage: { from: vi.fn(() => ({ download })) },
  } as unknown as SupabaseClient;
  return { db, filters, download };
}

describe("loadProfileImages", () => {
  it("chỉ đọc ảnh trong workspace; ảnh có người bỏ qua khi không có key trả phí (D36)", async () => {
    const { db, filters, download } = fakeDb([
      { id: "a1", storage_path: "ws-1/a1.png", mime_type: "image/png", has_identifiable_people: false },
      { id: "a2", storage_path: "ws-1/a2.png", mime_type: "image/png", has_identifiable_people: true },
      { id: "a3", storage_path: "ws-KHAC/a3.png", mime_type: "image/png", has_identifiable_people: false },
    ]);
    const res = await loadProfileImages(db, "ws-1", ["a1", "a2", "a3", "a4"], { paidKey: false });
    expect(filters).toEqual([["workspace_id", "ws-1"]]);
    expect(res.loadedIds).toEqual(["a1"]);
    expect(res.skippedPeople).toBe(1);
    expect(res.failed).toBe(2);
    expect(download).toHaveBeenCalledTimes(1);
    expect(res.images[0].mimeType).toBe("image/jpeg");
  });
  it("có key trả phí thì ảnh có người được gửi", async () => {
    const { db } = fakeDb([{ id: "a2", storage_path: "ws-1/a2.png", mime_type: "image/png", has_identifiable_people: true }]);
    const res = await loadProfileImages(db, "ws-1", ["a2"], { paidKey: true });
    expect(res.loadedIds).toEqual(["a2"]);
  });
});

describe("loadSampleTexts", () => {
  it("link lỗi được ghi lại, không làm hỏng cả lần tạo hồ sơ", async () => {
    const fetchOne = vi.fn(async (url: string) =>
      url.includes("ok")
        ? ({ ok: true, source: { text: "Bài mẫu thật" } } as never)
        : ({ ok: false, error: "x" } as never),
    );
    const res = await loadSampleTexts(["https://a.vn/ok", "https://a.vn/loi"], { fetchOne });
    expect(res.texts).toEqual(["Bài mẫu thật"]);
    expect(res.failedUrls).toEqual(["https://a.vn/loi"]);
  });
});
