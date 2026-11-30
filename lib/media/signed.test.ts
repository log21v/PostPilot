import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockRequireMembership = vi.fn();
vi.mock("@/lib/auth/membership", () => ({
  requireMembership: (...args: unknown[]) => mockRequireMembership(...args),
}));

const mockAssetMaybeSingle = vi.fn();
const mockCreateSignedUploadUrl = vi.fn();
const mockCreateSignedUrl = vi.fn();

const mockAdminClient = {
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        maybeSingle: mockAssetMaybeSingle,
      })),
    })),
  })),
  storage: {
    from: vi.fn(() => ({
      createSignedUploadUrl: mockCreateSignedUploadUrl,
      createSignedUrl: mockCreateSignedUrl,
    })),
  },
};

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => mockAdminClient,
}));

import {
  createSignedUpload,
  getSignedMediaUrl,
  MediaNotFoundError,
  MediaValidationError,
} from "./signed";

describe("media signed URLs", () => {
  beforeEach(() => {
    mockRequireMembership.mockReset();
    mockAssetMaybeSingle.mockReset();
    mockCreateSignedUploadUrl.mockReset();
    mockCreateSignedUrl.mockReset();
  });

  it("createSignedUpload từ chối file video hoặc định dạng không phải ảnh", async () => {
    mockRequireMembership.mockResolvedValue({ role: "editor" });

    await expect(
      createSignedUpload("u-1", "w-1", "clip.mp4", "video/mp4")
    ).rejects.toBeInstanceOf(MediaValidationError);
    expect(mockCreateSignedUploadUrl).not.toHaveBeenCalled();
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
});
