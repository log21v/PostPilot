import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));
const { membership, admin, signed } = vi.hoisted(() => ({
  membership: vi.fn(),
  admin: vi.fn(),
  signed: vi.fn(),
}));
vi.mock("@/lib/auth/membership", () => ({ requireMembership: membership }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: admin }));
vi.mock("./signed", async importOriginal => {
  const original = await importOriginal<typeof import("./signed")>();
  return { ...original, createSignedUpload: signed };
});
import { completeImageUpload, MAX_ORIGINAL_BYTES, requestImageUpload } from "./upload";

const assetId = "40da834c-98a0-49b7-a8c7-2793e2d397f1";
const workspaceId = "workspace-A";
let stored: Record<string, unknown> | null;
let download: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  stored = null;
  membership.mockResolvedValue({ workspace_id: workspaceId });
  signed.mockResolvedValue({ assetId, signedUrl: "https://storage.example/upload" });
  download = vi.fn();
  admin.mockReturnValue({
    from: (table: string) => {
      if (table !== "assets") throw new Error("unexpected table");
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: stored, error: null }) }),
          }),
        }),
        insert: async (value: Record<string, unknown>) => {
          stored = value;
          return { error: null };
        },
      };
    },
    storage: { from: () => ({ download }) },
  });
});

describe("signed media upload", () => {
  it("chặn video, ảnh rỗng và ảnh quá lớn trước khi cấp signed URL", async () => {
    await expect(requestImageUpload("user-A", workspaceId, "video.mp4", "video/mp4", 200)).rejects.toThrow();
    await expect(requestImageUpload("user-A", workspaceId, "x.png", "image/png", MAX_ORIGINAL_BYTES + 1)).rejects.toThrow();
    await expect(requestImageUpload("user-A", workspaceId, "x.png", "image/png", 0)).rejects.toThrow();
    expect(signed).not.toHaveBeenCalled();
  });

  it("không đọc kho riêng nếu thiếu membership", async () => {
    membership.mockRejectedValue(new Error("Forbidden"));
    await expect(completeImageUpload("other", workspaceId, assetId, "image/jpeg", true))
      .rejects.toThrow("Forbidden");
    expect(admin).not.toHaveBeenCalled();
  });

  it("từ chối bytes PNG giả tên JPEG trước khi ghi DB", async () => {
    const bytes = await sharp({ create: { width: 12, height: 10, channels: 3, background: "#ffffff" } }).png().toBuffer();
    download.mockResolvedValue({ data: new Blob([new Uint8Array(bytes)]), error: null });
    await expect(completeImageUpload("user-A", workspaceId, assetId, "image/jpeg", true))
      .rejects.toThrow("định dạng thật khác");
    expect(stored).toBeNull();
  });

  it("đọc bytes thật, lưu ảnh gốc và xác nhận lại không tạo dòng trùng", async () => {
    const bytes = await sharp({ create: { width: 320, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
    download.mockResolvedValue({ data: new Blob([new Uint8Array(bytes)]), error: null });
    const first = await completeImageUpload("user-A", workspaceId, assetId, "image/jpeg", true);
    expect(first.storagePath).toBe(`${workspaceId}/${assetId}.jpg`);
    expect(stored).toMatchObject({
      kind: "original", workspace_id: workspaceId, width: 320, height: 400,
      mime_type: "image/jpeg", has_identifiable_people: true, size_bytes: bytes.length,
    });
    await completeImageUpload("user-A", workspaceId, assetId, "image/jpeg", true);
    expect(download).toHaveBeenCalledTimes(1);
  });
});
