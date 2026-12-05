import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireWorkspace, processOriginalImage, saveAssetImageFlags } = vi.hoisted(() => ({
  requireWorkspace: vi.fn(),
  processOriginalImage: vi.fn(),
  saveAssetImageFlags: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/membership", () => ({ ForbiddenError: class ForbiddenError extends Error {} }));
vi.mock("@/lib/auth/workspaces", () => ({ requireWorkspace }));
vi.mock("@/lib/media/signed", () => ({ MediaValidationError: class MediaValidationError extends Error {} }));
vi.mock("@/lib/image/process", () => ({ processOriginalImage }));
vi.mock("@/lib/image/imageFlags", () => ({ saveAssetImageFlags }));
import { POST } from "./route";

const workspace = "brand";
const assetId = "ac41ba5d-faa6-4f76-979e-a51d81f94c7a";

function result(overrides: Record<string, unknown> = {}) {
  return {
    assetId: "edited-1", padded: false, warning: null, model: "mock-model", usedFallback: false, calls: 1,
    flags: [{
      rule_id: "IMG-LOW-QUALITY", category: "image", severity: "info", evidence: "ảnh hơi mờ",
      explanation: "Ảnh hơi mờ", suggestion: "Đổi ảnh khác", overridable: true, detected_by: "gemini",
    }],
    ...overrides,
  };
}

async function run() {
  const response = await POST(new Request("http://localhost/brand/kho-media/process", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ assetId }),
  }), { params: Promise.resolve({ workspace }) } as never);
  const lines = (await response.text()).trim().split("\n").filter(Boolean);
  return lines.map(line => JSON.parse(line) as {
    step?: string; status: string; reason?: string; message?: string;
    result?: { assetId: string; flags: unknown[] };
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  requireWorkspace.mockResolvedValue({ user_id: "user-1", workspace_id: "workspace-1" });
  processOriginalImage.mockResolvedValue(result());
  saveAssetImageFlags.mockResolvedValue(true);
});

describe("route xử lý ảnh: trạng thái theo kết quả kiểm và lưu cờ", () => {
  it("AI kiểm xong và lưu cờ được: phát tiến độ rồi success kèm kết quả", async () => {
    processOriginalImage.mockImplementation(async (_user, _workspace, _asset, onProgress: (step: string) => void) => {
      onProgress("check");
      onProgress("resize");
      onProgress("crop");
      return result();
    });
    const events = await run();
    expect(events.map(event => event.status)).toEqual(["done", "done", "done", "success"]);
    expect(events.slice(0, 3).map(event => event.step)).toEqual(["check", "resize", "crop"]);
    expect(events.at(-1)).toMatchObject({ status: "success", result: { assetId: "edited-1" } });
    expect(saveAssetImageFlags).toHaveBeenCalledWith("workspace-1", "edited-1", expect.any(Array));
  });

  it("lưu image_flags lỗi: không phát success, cảnh báo chưa kiểm được và vẫn giữ ảnh đã cắt", async () => {
    saveAssetImageFlags.mockResolvedValue(false);
    const events = await run();
    expect(events.some(event => event.status === "success")).toBe(false);
    const last = events.at(-1)!;
    expect(last).toMatchObject({ status: "warning", reason: "db_save_failed" });
    expect(last.message).toMatch(/chưa kiểm được nội dung ảnh/i);
    expect(last.message).toMatch(/đã cắt và lưu/i);
    expect(last.result?.assetId).toBe("edited-1");
    expect(last.result?.flags).toHaveLength(1);
  });

  it("AI chưa kiểm (model = null): cảnh báo ai_unchecked, không ghi cờ, không success", async () => {
    processOriginalImage.mockResolvedValue(result({
      model: null, calls: 0, flags: [],
      warning: "Chưa kiểm được nội dung ảnh; cần người kiểm lại trước khi đăng.",
    }));
    const events = await run();
    expect(saveAssetImageFlags).not.toHaveBeenCalled();
    expect(events.some(event => event.status === "success")).toBe(false);
    expect(events.at(-1)).toMatchObject({ status: "warning", reason: "ai_unchecked" });
    expect(events.at(-1)!.message).toMatch(/chưa kiểm được nội dung ảnh/i);
    expect(events.at(-1)!.result?.assetId).toBe("edited-1");
  });

  it("xử lý ảnh lỗi: phát error như cũ", async () => {
    processOriginalImage.mockRejectedValue(new Error("boom"));
    const events = await run();
    expect(events.at(-1)).toMatchObject({ status: "error" });
    expect(events.some(event => event.status === "success")).toBe(false);
  });
});
