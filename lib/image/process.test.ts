import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

const { membership, admin } = vi.hoisted(() => ({ membership: vi.fn(), admin: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/membership", () => ({ requireMembership: membership }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: admin }));
import { PAID_KEY_IMAGE_WARNING, processOriginalImage } from "./process";

const workspace = "workspace-1";
const originalId = "ac41ba5d-faa6-4f76-979e-a51d81f94c7a";
let original: Record<string, unknown>;
let source: Buffer;
let inserted: Record<string, unknown>[];
let uploaded: { path: string; bytes: Buffer }[];

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubEnv("GEMINI_PAID_KEY", "");
  source = await sharp({ create: { width: 800, height: 1200, channels: 3, background: "#224466" } })
    .png().toBuffer();
  original = {
    id: originalId, storage_path: `${workspace}/${originalId}.png`,
    mime_type: "image/png", kind: "original", rights_status: "user_confirmed",
    has_identifiable_people: false,
  };
  inserted = [];
  uploaded = [];
  membership.mockResolvedValue({ workspace_id: workspace });
  admin.mockReturnValue({
    from(table: string) {
      expect(table).toBe("assets");
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: original, error: null }),
        insert: async (rows: Record<string, unknown> | Record<string, unknown>[]) => {
          inserted.push(...(Array.isArray(rows) ? rows : [rows]));
          return { error: null };
        },
      };
      return query;
    },
    storage: {
      from: () => ({
        download: async () => ({ data: new Blob([new Uint8Array(source)]), error: null }),
        upload: async (path: string, bytes: Buffer) => {
          uploaded.push({ path, bytes });
          return { error: null };
        },
        remove: vi.fn(),
      }),
    },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("xử lý ảnh sau signed upload", () => {
  it("mock Gemini 1 lần, lưu riêng bản IG (cắt 4:5 cho 2:3) và bản FB (giữ 2:3), giữ ảnh gốc", async () => {
    const analyze = vi.fn().mockResolvedValue({
      regions: [{ label: "subject", x: 0.2, y: 0.1, w: 0.5, h: 0.3, must_keep: true }],
      flags: [{ rule_id: "IMG-LOW-QUALITY", category: "image", severity: "info",
        explanation: "Ảnh hơi mờ", evidence: "mờ", suggestion: "Đổi ảnh", overridable: true, detected_by: "gemini" }],
      description: "Buổi chụp ngoài sân trường với ánh nắng vàng nhẹ.",
      model: "mock-model", usedFallback: false,
    });
    const steps: string[] = [];
    const result = await processOriginalImage("user-1", workspace, originalId, step => steps.push(step), analyze);
    expect(steps).toEqual(["check", "resize", "crop"]);
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(analyze).toHaveBeenCalledWith(expect.objectContaining({ channel: "instagram", mimeType: "image/jpeg" }));
    expect(result).toMatchObject({
      calls: 1,
      warning: null,
      model: "mock-model",
      igAction: "crop_4x5",
      description: "Buổi chụp ngoài sân trường với ánh nắng vàng nhẹ.",
    });
    expect(result.fbAssetId).toBeTruthy();
    expect(result.fbAssetId).not.toBe(result.assetId);
    expect(result.flags).toHaveLength(1);
    expect(inserted).toHaveLength(2);
    expect(inserted[0]).toMatchObject({
      id: result.assetId, kind: "edited", mime_type: "image/jpeg", original_asset_id: originalId,
      width: 1080, height: 1350, workspace_id: workspace, storage_path: `${workspace}/${result.assetId}-ig.jpg`,
    });
    expect(inserted[1]).toMatchObject({
      id: result.fbAssetId, kind: "edited", mime_type: "image/jpeg", original_asset_id: originalId,
      width: 800, height: 1200, workspace_id: workspace, storage_path: `${workspace}/${result.fbAssetId}-fb.jpg`,
    });
    const igUpload = uploaded.find(u => u.path === `${workspace}/${result.assetId}-ig.jpg`);
    const fbUpload = uploaded.find(u => u.path === `${workspace}/${result.fbAssetId}-fb.jpg`);
    expect(igUpload).toBeTruthy();
    expect(fbUpload).toBeTruthy();
    expect(await sharp(igUpload!.bytes).metadata()).toMatchObject({ format: "jpeg", width: 1080, height: 1350 });
    expect(await sharp(fbUpload!.bytes).metadata()).toMatchObject({ format: "jpeg", width: 800, height: 1200 });
    expect(original.kind).toBe("original");
  });

  it("ảnh 1:1 giữ nguyên tỷ lệ cho cả IG và FB (igAction = keep)", async () => {
    source = await sharp({ create: { width: 1000, height: 1000, channels: 3, background: "#224466" } })
      .png().toBuffer();
    const analyze = vi.fn().mockResolvedValue({ regions: [], flags: [], model: "mock-model", usedFallback: false });
    const result = await processOriginalImage("user-1", workspace, originalId, undefined, analyze);
    expect(result.igAction).toBe("keep");
    expect(result.padded).toBe(false);
    expect(inserted).toHaveLength(2);
    expect(inserted[0]).toMatchObject({ id: result.assetId, width: 1000, height: 1000 });
    expect(inserted[1]).toMatchObject({ id: result.fbAssetId, width: 1000, height: 1000 });
  });

  it("không gửi ảnh có người lên Gemini, vẫn tạo 2 bản FB/IG và cảnh báo", async () => {
    original.has_identifiable_people = true;
    const analyze = vi.fn();
    const result = await processOriginalImage("user-1", workspace, originalId, undefined, analyze);
    expect(analyze).not.toHaveBeenCalled();
    expect(result.calls).toBe(0);
    expect(result.description).toBeNull();
    expect(result.warning).toBe(PAID_KEY_IMAGE_WARNING);
    expect(inserted).toHaveLength(2);
    expect(inserted[0]).toMatchObject({ has_identifiable_people: true, kind: "edited" });
    expect(inserted[1]).toMatchObject({ has_identifiable_people: true, kind: "edited" });
  });

  it("chấp nhận GEMINI_PAID_KEY dạng TRUE, 1 hoặc có khoảng trắng để gửi ảnh có người lên Gemini", async () => {
    original.has_identifiable_people = true;
    for (const raw of ["true", "TRUE", " 1 ", " True "]) {
      vi.stubEnv("GEMINI_PAID_KEY", raw);
      const analyze = vi.fn().mockResolvedValue({ regions: [], flags: [], model: "mock-model", usedFallback: false });
      const result = await processOriginalImage("user-1", workspace, originalId, undefined, analyze);
      expect(analyze).toHaveBeenCalledTimes(1);
      expect(result.warning).toBeNull();
    }
  });

  it("key trả phí: vẫn gửi ảnh có người lên Gemini, trả cờ IMG-MINOR-FACE và dùng vùng crop", async () => {
    original.has_identifiable_people = true;
    const analyze = vi.fn().mockResolvedValue({
      regions: [{ label: "subject", x: 0.2, y: 0.1, w: 0.5, h: 0.3, must_keep: true }],
      flags: [{
        rule_id: "IMG-MINOR-FACE", category: "image", severity: "review",
        explanation: "Ảnh có trẻ em hoặc học sinh nhìn rõ mặt.", evidence: "học sinh ở giữa ảnh",
        suggestion: "Chỉ đăng khi đã có đồng ý của phụ huynh/nhà trường.", overridable: true, detected_by: "gemini",
      }],
      model: "mock-review-model", usedFallback: false,
    });
    const result = await processOriginalImage("user-1", workspace, originalId, undefined, analyze, { paidKey: true });
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(analyze).toHaveBeenCalledWith(expect.objectContaining({ channel: "instagram", mimeType: "image/jpeg" }));
    expect(result).toMatchObject({ calls: 1, warning: null, model: "mock-review-model" });
    expect(result.flags.map(f => f.rule_id)).toContain("IMG-MINOR-FACE");
    expect(inserted[0]).toMatchObject({ has_identifiable_people: true, kind: "edited", width: 1080, height: 1350 });
    expect(inserted[1]).toMatchObject({ has_identifiable_people: true, kind: "edited", width: 800, height: 1200 });
  });

  it("key trả phí nhưng Gemini lỗi với ảnh có người: vẫn cắt giữa và báo chưa kiểm", async () => {
    original.has_identifiable_people = true;
    const analyze = vi.fn().mockRejectedValue(new Error("mock failure"));
    const result = await processOriginalImage("user-1", workspace, originalId, undefined, analyze, { paidKey: true });
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(result.flags).toEqual([]);
    expect(result.description).toBeNull();
    expect(result.warning).toContain("Chưa kiểm được");
    expect(result.calls).toBe(0);
    expect(inserted[0]).toMatchObject({ has_identifiable_people: true, kind: "edited", width: 1080, height: 1350 });
    expect(inserted[1]).toMatchObject({ has_identifiable_people: true, kind: "edited", width: 800, height: 1200 });
  });

  it("Gemini lỗi: không tự cho qua, vẫn cắt giữa và báo chưa kiểm", async () => {
    const analyze = vi.fn().mockRejectedValue(new Error("mock failure"));
    const result = await processOriginalImage("user-1", workspace, originalId, undefined, analyze);
    expect(result.flags).toEqual([]);
    expect(result.description).toBeNull();
    expect(result.warning).toContain("Chưa kiểm được");
    expect(result.calls).toBe(0);
  });

  it("chặn thiếu membership hoặc ảnh ngoài workspace trước khi gửi Gemini", async () => {
    const analyze = vi.fn();
    membership.mockRejectedValue(new Error("Forbidden"));
    await expect(processOriginalImage("bad", workspace, originalId, undefined, analyze)).rejects.toThrow("Forbidden");
    expect(admin).not.toHaveBeenCalled();
    membership.mockResolvedValue({});
    original.storage_path = "other-workspace/file.png";
    await expect(processOriginalImage("user-1", workspace, originalId, undefined, analyze)).rejects.toThrow();
    expect(analyze).not.toHaveBeenCalled();
  });
});
