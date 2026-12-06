import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockRequireMembership = vi.fn();
vi.mock("@/lib/auth/membership", () => ({
  requireMembership: (...args: unknown[]) => mockRequireMembership(...args),
}));

const mockAssetMaybeSingle = vi.fn();
const mockAssetBatchEq = vi.fn();
const mockAssetBatchIn = vi.fn(() => ({ eq: mockAssetBatchEq }));
const mockCreateSignedUploadUrl = vi.fn();
const mockCreateSignedUrl = vi.fn();
const mockCreateSignedUrls = vi.fn();

const mockAdminClient = {
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        maybeSingle: mockAssetMaybeSingle,
      })),
      in: mockAssetBatchIn,
    })),
  })),
  storage: {
    from: vi.fn(() => ({
      createSignedUploadUrl: mockCreateSignedUploadUrl,
      createSignedUrl: mockCreateSignedUrl,
      createSignedUrls: mockCreateSignedUrls,
    })),
  },
};

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => mockAdminClient,
}));

import {
  createSignedUpload,
  getSignedMediaUrl,
  getSignedMediaUrls,
  isAllowedVideoMime,
  MediaNotFoundError,
  MediaValidationError,
} from "./signed";

describe("media signed URLs", () => {
  beforeEach(() => {
    mockRequireMembership.mockReset();
    mockAssetMaybeSingle.mockReset();
    mockAssetBatchEq.mockReset();
    mockAssetBatchIn.mockClear();
    mockAdminClient.from.mockClear();
    mockAdminClient.storage.from.mockClear();
    mockCreateSignedUploadUrl.mockReset();
    mockCreateSignedUrl.mockReset();
    mockCreateSignedUrls.mockReset();
  });

  it("createSignedUpload từ chối định dạng không hỗ trợ và cho phép video MP4/MOV", async () => {
    mockRequireMembership.mockResolvedValue({ role: "editor" });

    await expect(
      createSignedUpload("u-1", "w-1", "clip.webm", "video/webm")
    ).rejects.toBeInstanceOf(MediaValidationError);
    await expect(
      createSignedUpload("u-1", "w-1", "doc.pdf", "application/pdf")
    ).rejects.toBeInstanceOf(MediaValidationError);
    expect(mockCreateSignedUploadUrl).not.toHaveBeenCalled();

    expect(isAllowedVideoMime("video/mp4")).toBe(true);
    expect(isAllowedVideoMime("video/quicktime")).toBe(true);
    expect(isAllowedVideoMime("video/webm")).toBe(false);

    mockCreateSignedUploadUrl.mockResolvedValue({
      data: {
        signedUrl: "https://example.supabase.co/storage/v1/upload/sign/media/w-1/v.mp4?token=t",
        token: "t",
        path: "w-1/v.mp4",
      },
      error: null,
    });
    const mp4 = await createSignedUpload("u-1", "w-1", "reel.mp4", "video/mp4");
    expect(mp4.storagePath).toMatch(/^w-1\/[0-9a-f-]+\.mp4$/);

    const mov = await createSignedUpload("u-1", "w-1", "reel.mov", "video/quicktime");
    expect(mov.storagePath).toMatch(/^w-1\/[0-9a-f-]+\.mov$/);
  });

  it("createSignedUpload cấp URL tải lên đúng đường dẫn {workspace_id}/{asset_id}.{ext}", async () => {
    mockRequireMembership.mockResolvedValue({ role: "editor" });
    mockCreateSignedUploadUrl.mockResolvedValue({
      data: {
        signedUrl: "https://example.supabase.co/storage/v1/upload/sign/media/w-1/a.jpg?token=t",
        token: "t",
        path: "w-1/a.jpg",
      },
      error: null,
    });

    const result = await createSignedUpload("u-1", "w-1", "photo.jpeg", "image/jpeg");
    expect(mockRequireMembership).toHaveBeenCalledWith("u-1", "w-1");
    expect(result.storagePath).toMatch(/^w-1\/[0-9a-f-]+\.jpg$/);
    expect(result.signedUrl).toContain("https://");
  });

  it("getSignedMediaUrl kiểm Membership theo workspace của ảnh trước khi cấp URL", async () => {
    mockAssetMaybeSingle.mockResolvedValue({
      data: {
        id: "asset-1",
        workspace_id: "w-ecomdy",
        storage_path: "w-ecomdy/asset-1.jpg",
      },
      error: null,
    });
    mockRequireMembership.mockRejectedValue(new Error("Forbidden"));

    await expect(getSignedMediaUrl("u-nst", "asset-1", 3600)).rejects.toThrow("Forbidden");
    expect(mockRequireMembership).toHaveBeenCalledWith("u-nst", "w-ecomdy");
    expect(mockCreateSignedUrl).not.toHaveBeenCalled();
  });

  it("getSignedMediaUrl trả URL ký khi hợp lệ và báo 404 khi không có ảnh", async () => {
    mockAssetMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(getSignedMediaUrl("u-1", "missing", 3600)).rejects.toBeInstanceOf(
      MediaNotFoundError
    );

    mockAssetMaybeSingle.mockResolvedValueOnce({
      data: {
        id: "asset-1",
        workspace_id: "w-1",
        storage_path: "w-1/asset-1.png",
      },
      error: null,
    });
    mockRequireMembership.mockResolvedValue({ role: "editor" });
    mockCreateSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://example.supabase.co/storage/v1/object/sign/media/w-1/asset-1.png?token=abc" },
      error: null,
    });

    const res = await getSignedMediaUrl("u-1", "asset-1", 3600);
    expect(res.expiresIn).toBe(3600);
    expect(res.signedUrl).toContain("token=abc");
  });

  it("getSignedMediaUrls kiểm quyền một lần, truy vấn assets một lần và gọi createSignedUrls một lần", async () => {
    mockRequireMembership.mockResolvedValue({ role: "editor" });
    mockAssetBatchEq.mockResolvedValue({
      data: [
        { id: "a1", storage_path: "w-1/a1.jpg" },
        { id: "a2", storage_path: "w-1/a2.png" },
      ],
      error: null,
    });
    mockCreateSignedUrls.mockResolvedValue({
      data: [
        { path: "w-1/a1.jpg", signedUrl: "https://example.supabase.co/sign/a1", error: null },
        { path: "w-1/a2.png", signedUrl: "https://example.supabase.co/sign/a2", error: null },
      ],
      error: null,
    });

    const result = await getSignedMediaUrls("u-1", "w-1", ["a1", "a2", "a1"], 3600);

    expect(mockRequireMembership).toHaveBeenCalledTimes(1);
    expect(mockRequireMembership).toHaveBeenCalledWith("u-1", "w-1");
    expect(mockAdminClient.from).toHaveBeenCalledTimes(1);
    expect(mockAssetBatchIn).toHaveBeenCalledWith("id", ["a1", "a2"]);
    expect(mockAssetBatchEq).toHaveBeenCalledWith("workspace_id", "w-1");
    expect(mockCreateSignedUrls).toHaveBeenCalledTimes(1);
    expect(mockCreateSignedUrls).toHaveBeenCalledWith(["w-1/a1.jpg", "w-1/a2.png"], 3600);
    expect(result.get("a1")).toBe("https://example.supabase.co/sign/a1");
    expect(result.get("a2")).toBe("https://example.supabase.co/sign/a2");
    expect(result.size).toBe(2);
  });

  it("getSignedMediaUrls bỏ qua file lỗi riêng lẻ và trả Map rỗng khi danh sách trống", async () => {
    mockRequireMembership.mockResolvedValue({ role: "editor" });

    const empty = await getSignedMediaUrls("u-1", "w-1", []);
    expect(empty.size).toBe(0);
    expect(mockAdminClient.from).not.toHaveBeenCalled();
    expect(mockCreateSignedUrls).not.toHaveBeenCalled();

    mockAssetBatchEq.mockResolvedValue({
      data: [
        { id: "a1", storage_path: "w-1/a1.jpg" },
        { id: "a2", storage_path: "w-1/a2.png" },
      ],
      error: null,
    });
    mockCreateSignedUrls.mockResolvedValue({
      data: [
        { path: "w-1/a1.jpg", signedUrl: "https://example.supabase.co/sign/a1", error: null },
        { path: "w-1/a2.png", signedUrl: "", error: "Object not found" },
      ],
      error: null,
    });

    const partial = await getSignedMediaUrls("u-1", "w-1", ["a1", "a2"], 3600);
    expect(partial.size).toBe(1);
    expect(partial.get("a1")).toBe("https://example.supabase.co/sign/a1");
    expect(partial.has("a2")).toBe(false);
  });

  it("getSignedMediaUrls từ chối khi không có quyền workspace hoặc TTL không hợp lệ", async () => {
    await expect(getSignedMediaUrls("u-1", "w-1", ["a1"], 0)).rejects.toBeInstanceOf(
      MediaValidationError
    );

    mockRequireMembership.mockRejectedValue(new Error("Forbidden"));
    await expect(getSignedMediaUrls("u-other", "w-1", ["a1"], 3600)).rejects.toThrow("Forbidden");
    expect(mockAdminClient.from).not.toHaveBeenCalled();
    expect(mockCreateSignedUrls).not.toHaveBeenCalled();
  });
});
