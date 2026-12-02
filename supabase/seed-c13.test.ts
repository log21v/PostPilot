import { afterEach, expect, it, vi } from "vitest";
import sharp from "sharp";
import { contentHash } from "../lib/approval/hash";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

type Row = { id: string; body?: string; asset_ids?: string[]; content_hash?: string; status?: string };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("seed chạy lại giữ bản đã duyệt và chỉ lưu một JPEG trong kho riêng", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "mock");
  const rows = new Map<string, Map<string, Row>>();
  const objects = new Map<string, Buffer>();
  const media = {
    async upload(path: string, data: Buffer, options: { upsert: boolean }) {
      expect(options.upsert).toBe(false);
      if (objects.has(path)) return { error: new Error("already exists") };
      objects.set(path, data);
      return { error: null };
    },
    async download(path: string) {
      return { data: new Blob([new Uint8Array(objects.get(path)!)]), error: null };
    },
  };
  createClient.mockReturnValue({
    auth: { admin: { listUsers: () => ({ data: { users: [{ id: "mai", email: "mai@postpilot.example.com" }] } }) } },
    storage: { getBucket: () => ({ data: { public: false } }), from: () => media },
    from(table: string) {
      const query = {
        select: () => query,
        eq: () => query,
        single: () => ({ data: { id: "workspace" } }),
        upsert(input: Row | Row[], options: { ignoreDuplicates: boolean; onConflict: string }) {
          expect(options).toEqual({ ignoreDuplicates: true, onConflict: "id" });
          if (!rows.has(table)) rows.set(table, new Map());
          const records = rows.get(table)!;
          for (const row of Array.isArray(input) ? input : [input]) {
            if (!records.has(row.id)) records.set(row.id, row);
          }
          return { error: null };
        },
      };
      return query;
    },
  });

  await import("./seed-c13.mjs");
  const variants = [...rows.get("variants")!.values()];
  for (const variant of variants) {
    expect(variant.content_hash).toBe(contentHash(variant.body!, variant.asset_ids!));
    variant.status = "approved";
  }
  vi.resetModules();
  await import("./seed-c13.mjs");

  expect(rows.get("content_items")!.size).toBe(1);
  expect(rows.get("assets")!.size).toBe(1);
  expect([...rows.get("variants")!.values()].map(row => row.status)).toEqual(["approved", "approved"]);
  expect(objects.size).toBe(1);
  const [jpeg] = objects.values();
  await expect(sharp(jpeg).metadata()).resolves.toMatchObject({ format: "jpeg", width: 1080, height: 1350 });
});
