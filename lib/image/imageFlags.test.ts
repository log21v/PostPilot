import { beforeEach, describe, expect, it, vi } from "vitest";

const { admin } = vi.hoisted(() => ({ admin: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: admin }));
import { MAX_STORED_IMAGE_FLAGS, saveAssetImageFlags, toStoredImageFlags } from "./imageFlags";

const workspace = "workspace-1";
const assetId = "ac41ba5d-faa6-4f76-979e-a51d81f94c7a";
type Flag = Parameters<typeof toStoredImageFlags>[0][number];

function flag(ruleId: string): Flag {
  return {
    rule_id: ruleId, category: "image", severity: "info",
    evidence: "ảnh hơi mờ", explanation: "Ảnh hơi mờ", suggestion: "Đổi ảnh khác",
    overridable: true, detected_by: "gemini",
  };
}

let updated: Record<string, unknown> | null;
let filters: [string, unknown][];
let dbError: { message: string } | null;
let matched: { id: string } | null;

beforeEach(() => {
  vi.clearAllMocks();
  updated = null;
  filters = [];
  dbError = null;
  matched = { id: assetId };
  admin.mockReturnValue({
    from(table: string) {
      expect(table).toBe("assets");
      const query = {
        update(row: Record<string, unknown>) {
          updated = row;
          return query;
        },
        eq(column: string, value: unknown) {
          filters.push([column, value]);
          return query;
        },
        select() {
          return query;
        },
        maybeSingle: async () => ({ data: dbError ? null : matched, error: dbError }),
      };
      return query;
    },
  });
});

describe("lưu cờ ảnh vào assets.image_flags", () => {
  it("giữ đúng cờ analyzeImage trả, tối đa 20 và không dùng chung tham chiếu", () => {
    const flags = Array.from({ length: 22 }, (_, index) => flag(`IMG-TEST-${index}`));
    const stored = toStoredImageFlags(flags);
    expect(stored).toHaveLength(MAX_STORED_IMAGE_FLAGS);
    expect(stored[0]).toEqual(flags[0]);
    expect(stored[0]).not.toBe(flags[0]);
    expect(stored[19].rule_id).toBe("IMG-TEST-19");
  });

  it("ghi cột image_flags, chỉ trong workspace và chỉ ảnh đã cắt", async () => {
    await expect(saveAssetImageFlags(workspace, assetId, [flag("IMG-LOW-QUALITY")])).resolves.toBe(true);
    expect(updated).toEqual({
      image_flags: [expect.objectContaining({ rule_id: "IMG-LOW-QUALITY", category: "image", detected_by: "gemini" })],
    });
    expect(filters).toEqual([["workspace_id", workspace], ["id", assetId], ["kind", "edited"]]);
  });

  it("ảnh đã kiểm nhưng không có vấn đề: lưu mảng rỗng, khác NULL", async () => {
    await expect(saveAssetImageFlags(workspace, assetId, [])).resolves.toBe(true);
    expect(updated).toEqual({ image_flags: [] });
  });

  it("cột chưa có migration 0008: trả false, không ném lỗi để luồng xử lý ảnh không hỏng", async () => {
    dbError = { message: "Could not find the 'image_flags' column of 'assets' in the schema cache" };
    await expect(saveAssetImageFlags(workspace, assetId, [flag("IMG-LOW-QUALITY")])).resolves.toBe(false);
  });

  it("không tìm thấy ảnh trong workspace: trả false", async () => {
    matched = null;
    await expect(saveAssetImageFlags(workspace, assetId, [flag("IMG-LOW-QUALITY")])).resolves.toBe(false);
  });

  it("lỗi kết nối DB: trả false, không ném lỗi", async () => {
    admin.mockImplementation(() => {
      throw new Error("network down");
    });
    await expect(saveAssetImageFlags(workspace, assetId, [flag("IMG-LOW-QUALITY")])).resolves.toBe(false);
  });
});
