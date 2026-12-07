import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getUserMock = vi.fn();
const createServerClientMock = vi.fn(() => ({
  auth: { getUser: getUserMock },
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: createServerClientMock,
}));

describe("proxy public legal routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
  });

  it("bỏ qua kiểm tra phiên Supabase cho /dieu-khoan và /chinh-sach-bao-mat", async () => {
    const { proxy } = await import("./proxy");

    for (const path of [
      "/dieu-khoan",
      "/dieu-khoan/",
      "/chinh-sach-bao-mat",
      "/chinh-sach-bao-mat/",
    ]) {
      const request = new NextRequest(`https://postpilot.example${path}`);
      const response = await proxy(request);

      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBeNull();
    }

    expect(createServerClientMock).not.toHaveBeenCalled();
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it("vẫn kiểm tra phiên và đặt Cache-Control cho đường dẫn app thông thường", async () => {
    const { proxy } = await import("./proxy");
    const request = new NextRequest("https://postpilot.example/thuong-hieu/tao-noi-dung");

    const response = await proxy(request);

    expect(createServerClientMock).toHaveBeenCalledTimes(1);
    expect(getUserMock).toHaveBeenCalledTimes(1);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("loại trừ /dieu-khoan và /chinh-sach-bao-mat khỏi matcher", async () => {
    const { config } = await import("./proxy");
    const pattern = new RegExp(`^${config.matcher[0]}$`);

    expect(pattern.test("/dieu-khoan")).toBe(false);
    expect(pattern.test("/chinh-sach-bao-mat")).toBe(false);
    expect(pattern.test("/api/tiktok-media/token.sig/0")).toBe(false);
    expect(pattern.test("/tiktokAbCdEf123456.txt")).toBe(false);
    expect(pattern.test("/dang-nhap")).toBe(true);
    expect(pattern.test("/thuong-hieu/tao-noi-dung")).toBe(true);
  });
});
