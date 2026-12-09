// Test ảnh đăng bài: bytes tổng hợp do sharp dựng ngay trong test, không có ảnh thật,
// không gọi mạng thật (rules: không gửi ảnh/không gọi Meta thật).
import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));

const mockDownload = vi.fn();
const mockCreateSignedUrl = vi.fn();
const mockStorageFrom = vi.fn(() => ({
  download: mockDownload,
  createSignedUrl: mockCreateSignedUrl,
}));

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({ storage: { from: mockStorageFrom } }),
}));

import { MEDIA_BUCKET } from "@/lib/media/signed";
import { PublishImageError, signedImageForPublish, validateInstagramImage } from "./image";

const WORKSPACE = "w-1";
const PATH = `${WORKSPACE}/asset-1.jpg`;

/** Bytes JPEG/PNG tổng hợp: chỉ để đọc metadata, không phải ảnh của khách. */
async function imageBytes(
  format: "jpeg" | "png",
  width: number,
  height: number
): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: 240, g: 240, b: 240 } },
  })[format]()
    .toBuffer();
}

function downloaded(bytes: Buffer) {
  const copy = Uint8Array.from(bytes);
  return { data: { arrayBuffer: async () => copy.buffer }, error: null };
}

describe("validateInstagramImage — kiểm bytes thật trước khi tạo container", () => {
  beforeEach(() => {
    mockDownload.mockReset();
    mockCreateSignedUrl.mockReset();
    mockStorageFrom.mockClear();
  });

  it("nhận ảnh JPEG 1080×1080 đọc từ kho riêng", async () => {
    mockDownload.mockResolvedValue(downloaded(await imageBytes("jpeg", 1080, 1080)));

    await expect(validateInstagramImage(PATH, WORKSPACE)).resolves.toBeUndefined();
    expect(mockStorageFrom).toHaveBeenCalledWith(MEDIA_BUCKET);
    expect(mockDownload).toHaveBeenCalledWith(PATH);
  });

  it("từ chối ảnh PNG dù tên file là .jpg (Instagram cần JPEG)", async () => {
    mockDownload.mockResolvedValue(downloaded(await imageBytes("png", 1080, 1080)));

    await expect(validateInstagramImage(PATH, WORKSPACE)).rejects.toBeInstanceOf(PublishImageError);
    await expect(validateInstagramImage(PATH, WORKSPACE)).rejects.toThrow(
      "Ảnh Instagram cần ở định dạng JPEG."
    );
  });

  it("từ chối bytes không phải ảnh", async () => {
    mockDownload.mockResolvedValue(downloaded(Buffer.from("khong-phai-anh")));

    await expect(validateInstagramImage(PATH, WORKSPACE)).rejects.toThrow(
      "Không đọc được định dạng ảnh Instagram."
    );
  });

  it("từ chối ảnh hẹp dưới 320 px", async () => {
    mockDownload.mockResolvedValue(downloaded(await imageBytes("jpeg", 200, 200)));

    await expect(validateInstagramImage(PATH, WORKSPACE)).rejects.toThrow(
      "Ảnh Instagram cần rộng từ 320 đến 1440 px."
    );
  });

  it("từ chối ảnh rộng quá 1440 px", async () => {
    mockDownload.mockResolvedValue(downloaded(await imageBytes("jpeg", 1600, 1000)));

    await expect(validateInstagramImage(PATH, WORKSPACE)).rejects.toThrow(
      "Ảnh Instagram cần rộng từ 320 đến 1440 px."
    );
  });

  it("từ chối tỷ lệ ngoài 4:5 – 1.91:1", async () => {
    mockDownload.mockResolvedValue(downloaded(await imageBytes("jpeg", 1440, 200)));

    await expect(validateInstagramImage(PATH, WORKSPACE)).rejects.toThrow(
      "Tỷ lệ ảnh Instagram cần từ 4:5 đến 1.91:1."
    );
  });

  it("từ chối ảnh quá 8 MB trước khi đọc metadata", async () => {
    mockDownload.mockResolvedValue(downloaded(Buffer.alloc(8 * 1024 * 1024 + 1)));

    await expect(validateInstagramImage(PATH, WORKSPACE)).rejects.toThrow(
      "Ảnh Instagram phải không quá 8 MB."
    );
  });

  it("từ chối đường dẫn ngoài thương hiệu mà không tải file", async () => {
    await expect(validateInstagramImage("w-khac/asset-1.jpg", WORKSPACE)).rejects.toThrow(
      "Ảnh không thuộc thương hiệu này."
    );
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it("báo lỗi khi không đọc được file trong kho riêng", async () => {
    mockDownload.mockResolvedValue({ data: null, error: { message: "not found" } });

    await expect(validateInstagramImage(PATH, WORKSPACE)).rejects.toThrow(
      "Không đọc được ảnh trong kho riêng."
    );
  });
});

describe("signedImageForPublish — URL ký mới và kiểm HEAD 200", () => {
  const SIGNED_URL = "https://example.supabase.co/storage/v1/object/sign/media/w-1/a.jpg?token=t";

  beforeEach(() => {
    mockDownload.mockReset();
    mockCreateSignedUrl.mockReset();
    mockStorageFrom.mockClear();
  });

  it("tạo URL hạn 2 giờ, HEAD trả 200 thì trả URL cho Meta", async () => {
    mockCreateSignedUrl.mockResolvedValue({ data: { signedUrl: SIGNED_URL }, error: null });
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));

    await expect(signedImageForPublish(PATH, WORKSPACE, request)).resolves.toBe(SIGNED_URL);

    expect(mockCreateSignedUrl).toHaveBeenCalledWith(PATH, 7200);
    expect(request).toHaveBeenCalledWith(SIGNED_URL, expect.objectContaining({ method: "HEAD" }));
  });

  it("chặn URL ký khi HEAD không trả 200", async () => {
    mockCreateSignedUrl.mockResolvedValue({ data: { signedUrl: SIGNED_URL }, error: null });
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 403 }));

    await expect(signedImageForPublish(PATH, WORKSPACE, request)).rejects.toBeInstanceOf(
      PublishImageError
    );
    await expect(signedImageForPublish(PATH, WORKSPACE, request)).rejects.toThrow(
      "Liên kết ảnh chưa mở được (cần HTTP 200)."
    );
  });

  it("báo lỗi thử lại khi không kiểm tra được URL (mất mạng/quá hạn)", async () => {
    mockCreateSignedUrl.mockResolvedValue({ data: { signedUrl: SIGNED_URL }, error: null });
    const request = vi.fn<typeof fetch>().mockRejectedValue(new Error("timeout"));

    await expect(signedImageForPublish(PATH, WORKSPACE, request)).rejects.toThrow(
      "Chưa kiểm tra được liên kết ảnh. Vui lòng thử lại."
    );
  });

  it("từ chối URL ký không phải https", async () => {
    mockCreateSignedUrl.mockResolvedValue({
      data: { signedUrl: "http://example.test/w-1/a.jpg" },
      error: null,
    });
    const request = vi.fn<typeof fetch>();

    await expect(signedImageForPublish(PATH, WORKSPACE, request)).rejects.toThrow(
      "Liên kết ảnh không an toàn."
    );
    expect(request).not.toHaveBeenCalled();
  });

  it("báo lỗi khi không tạo được URL ký", async () => {
    mockCreateSignedUrl.mockResolvedValue({ data: null, error: { message: "storage down" } });

    await expect(signedImageForPublish(PATH, WORKSPACE, vi.fn<typeof fetch>())).rejects.toThrow(
      "Không tạo được liên kết ảnh để đăng."
    );
  });

  it("từ chối đường dẫn ngoài thương hiệu trước khi ký URL", async () => {
    await expect(
      signedImageForPublish("w-khac/a.jpg", WORKSPACE, vi.fn<typeof fetch>())
    ).rejects.toThrow("Ảnh không thuộc thương hiệu này.");
    expect(mockCreateSignedUrl).not.toHaveBeenCalled();
  });
});
