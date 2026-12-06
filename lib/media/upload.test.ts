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
import {
  completeImageUpload,
  completeVideoUpload,
  hasVideoFtypBox,
  MAX_ORIGINAL_BYTES,
  MAX_VIDEO_BYTES,
  requestImageUpload,
  requestVideoUpload,
  validateVideoDuration,
} from "./upload";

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

describe("video upload validation & completeVideoUpload", () => {
  it("kiểm tra MIME, dung lượng 45 MB, thời lượng 3–90s và chữ ký ftyp", async () => {
    await expect(
      requestVideoUpload("user-A", workspaceId, "clip.webm", "video/webm", 1024),
    ).rejects.toThrow(/MP4 hoặc MOV/);
    await expect(
      requestVideoUpload("user-A", workspaceId, "big.mp4", "video/mp4", MAX_VIDEO_BYTES + 1),
    ).rejects.toThrow(/45 MB/);
    await expect(
      requestVideoUpload("user-A", workspaceId, "ok.mp4", "video/mp4", 1024),
    ).resolves.toMatchObject({ assetId });

    expect(validateVideoDuration(2.5)).toMatch(/tối thiểu 3 giây/i);
    expect(validateVideoDuration(90.5)).toMatch(/quá 90 giây/i);
    expect(validateVideoDuration(3)).toBeNull();
    expect(validateVideoDuration(90)).toBeNull();

    const validMp4Header = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
    const invalidHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(hasVideoFtypBox(validMp4Header)).toBe(true);
    expect(hasVideoFtypBox(invalidHeader)).toBe(false);
  });

  it("completeVideoUpload gọi HEAD + GET 64KB kiểm ftyp và lưu kind='video'", async () => {
    const createSignedUrl = vi.fn().mockResolvedValue({
      data: { signedUrl: "https://storage.example/signed-video.mp4" },
      error: null,
    });
    admin.mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: stored, error: null }) }),
          }),
        }),
        insert: async (value: Record<string, unknown>) => {
          stored = value;
          return { error: null };
        },
      }),
      storage: { from: () => ({ createSignedUrl }) },
    });

    const mp4Bytes = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    const fakeFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { "content-length": "1048576" } });
      }
      return new Response(mp4Bytes, { status: 206 });
    }) as unknown as typeof fetch;

    const res = await completeVideoUpload(
      {
        userId: "user-A",
        workspaceId,
        assetId,
        mime: "video/mp4",
        hasIdentifiablePeople: false,
        durationSeconds: 15,
        width: 1080,
        height: 1920,
      },
      fakeFetch,
    );

    expect(res.storagePath).toBe(`${workspaceId}/${assetId}.mp4`);
    expect(fakeFetch).toHaveBeenCalledTimes(2);
    expect(stored).toMatchObject({
      kind: "video",
      mime_type: "video/mp4",
      size_bytes: 1048576,
      duration_seconds: 15,
      width: 1080,
      height: 1920,
    });

    // Từ chối file không có chữ ký ftyp
    stored = null;
    const badFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { "content-length": "512" } });
      }
      return new Response(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), { status: 206 });
    }) as unknown as typeof fetch;
    await expect(
      completeVideoUpload(
        {
          userId: "user-A",
          workspaceId,
          assetId,
          mime: "video/mp4",
          hasIdentifiablePeople: false,
          durationSeconds: 10,
        },
        badFetch,
      ),
    ).rejects.toThrow(/MP4\/MOV/);
  });
});
