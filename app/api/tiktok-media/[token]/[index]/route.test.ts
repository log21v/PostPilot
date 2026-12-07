import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import sharp from "sharp";

const TEST_KEY = randomBytes(32).toString("base64");

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({ TOKEN_ENCRYPTION_KEY: TEST_KEY }),
}));

const dbState = {
  publishRecord: null as { variant_id: string } | null,
  variant: null as { asset_ids: string[] } | null,
  assets: {} as Record<string, { storage_path: string; kind?: string; mime_type?: string }>,
  blobs: {} as Record<string, Buffer>,
};

function makeFakeDb() {
  return {
    from(table: string) {
      const filters: Record<string, string> = {};
      const chain = {
        select() {
          return chain;
        },
        eq(col: string, val: string) {
          filters[col] = val;
          return chain;
        },
        async maybeSingle() {
          if (table === "publish_records") {
            return { data: dbState.publishRecord, error: null };
          }
          if (table === "variants") {
            return { data: dbState.variant, error: null };
          }
          if (table === "assets") {
            const row = dbState.assets[filters.id] ?? null;
            return { data: row, error: null };
          }
          return { data: null, error: null };
        },
      };
      return chain;
    },
    storage: {
      from() {
        return {
          async download(path: string) {
            const buf = dbState.blobs[path];
            if (!buf) {
              return { data: null, error: { message: "not found" } };
            }
            return {
              data: new Blob([new Uint8Array(buf)]),
              error: null,
            };
          },
        };
      },
    },
  };
}

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => makeFakeDb(),
}));

import { signTikTokMediaToken } from "@/lib/publish/tiktokMediaToken";
import { GET } from "./route";

async function createSampleImage(
  format: "jpeg" | "png" | "webp",
  width = 120,
  height = 80,
): Promise<Buffer> {
  const base = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 220, g: 120, b: 60 },
    },
  });
  if (format === "jpeg") return base.jpeg().toBuffer();
  if (format === "webp") return base.webp().toBuffer();
  return base.png().toBuffer();
}

describe("GET /api/tiktok-media/[token]/[index]", () => {
  beforeEach(() => {
    dbState.publishRecord = { variant_id: "var-1" };
    dbState.variant = { asset_ids: ["asset-0", "asset-1"] };
    dbState.assets = {};
    dbState.blobs = {};
  });

  it("trả 404 (không lộ lý do) khi token sai chữ ký, hết hạn, hoặc chỉ số không hợp lệ", async () => {
    const expired = signTikTokMediaToken(
      { workspaceId: "ws-1", publishRecordId: "rec-1", exp: Date.now() - 1000 },
      TEST_KEY,
    );
    const valid = signTikTokMediaToken(
      { workspaceId: "ws-1", publishRecordId: "rec-1" },
      TEST_KEY,
    );

    const cases = [
      { token: "invalid.sig", index: "0" },
      { token: expired, index: "0" },
      { token: valid, index: "-1" },
      { token: valid, index: "abc" },
      { token: valid, index: "35" },
      { token: valid, index: "5" }, // vượt số ảnh của variant
    ];

    for (const c of cases) {
      const req = new NextRequest(`https://postpilot.example/api/tiktok-media/${c.token}/${c.index}`);
      const res = await GET(req, { params: Promise.resolve(c) });
      expect(res.status).toBe(404);
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
      expect(await res.text()).toBe("");
    }
  });

  it("trả 404 nếu asset không thuộc workspace hoặc là video", async () => {
    const token = signTikTokMediaToken(
      { workspaceId: "ws-1", publishRecordId: "rec-1" },
      TEST_KEY,
    );
    dbState.assets["asset-0"] = {
      storage_path: "ws-other/photo.jpg",
      kind: "edited",
      mime_type: "image/jpeg",
    };
    dbState.assets["asset-1"] = {
      storage_path: "ws-1/clip.mp4",
      kind: "video",
      mime_type: "video/mp4",
    };

    const resWrongWs = await GET(
      new NextRequest(`https://postpilot.example/api/tiktok-media/${token}/0`),
      { params: Promise.resolve({ token, index: "0" }) },
    );
    expect(resWrongWs.status).toBe(404);

    const resVideo = await GET(
      new NextRequest(`https://postpilot.example/api/tiktok-media/${token}/1`),
      { params: Promise.resolve({ token, index: "1" }) },
    );
    expect(resVideo.status).toBe(404);
  });

  it("trả 200 với Content-Type đúng cho JPEG và WEBP", async () => {
    const token = signTikTokMediaToken(
      { workspaceId: "ws-1", publishRecordId: "rec-1" },
      TEST_KEY,
    );
    const jpegBytes = await createSampleImage("jpeg");
    const webpBytes = await createSampleImage("webp");
    dbState.assets["asset-0"] = {
      storage_path: "ws-1/a.jpg",
      kind: "edited",
      mime_type: "image/jpeg",
    };
    dbState.assets["asset-1"] = {
      storage_path: "ws-1/b.webp",
      kind: "edited",
      mime_type: "image/webp",
    };
    dbState.blobs["ws-1/a.jpg"] = jpegBytes;
    dbState.blobs["ws-1/b.webp"] = webpBytes;

    const resJpeg = await GET(
      new NextRequest(`https://postpilot.example/api/tiktok-media/${token}/0`),
      { params: Promise.resolve({ token, index: "0" }) },
    );
    expect(resJpeg.status).toBe(200);
    expect(resJpeg.headers.get("Content-Type")).toBe("image/jpeg");
    expect(resJpeg.headers.get("Cache-Control")).toBe("private, no-store");
    const outJpeg = Buffer.from(await resJpeg.arrayBuffer());
    expect((await sharp(outJpeg).metadata()).format).toBe("jpeg");

    const resWebp = await GET(
      new NextRequest(`https://postpilot.example/api/tiktok-media/${token}/1`),
      { params: Promise.resolve({ token, index: "1" }) },
    );
    expect(resWebp.status).toBe(200);
    expect(resWebp.headers.get("Content-Type")).toBe("image/webp");
    expect(resWebp.headers.get("Cache-Control")).toBe("private, no-store");
    const outWebp = Buffer.from(await resWebp.arrayBuffer());
    expect((await sharp(outWebp).metadata()).format).toBe("webp");
  });

  it("chuyển PNG sang JPEG bằng sharp và giữ nguyên tỉ lệ", async () => {
    const token = signTikTokMediaToken(
      { workspaceId: "ws-1", publishRecordId: "rec-1" },
      TEST_KEY,
    );
    const pngBytes = await createSampleImage("png", 160, 80);
    dbState.assets["asset-0"] = {
      storage_path: "ws-1/c.png",
      kind: "original",
      mime_type: "image/png",
    };
    dbState.blobs["ws-1/c.png"] = pngBytes;

    const res = await GET(
      new NextRequest(`https://postpilot.example/api/tiktok-media/${token}/0`),
      { params: Promise.resolve({ token, index: "0" }) },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/jpeg");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    const outBuf = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(outBuf).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(160);
    expect(meta.height).toBe(80);
  });
});
