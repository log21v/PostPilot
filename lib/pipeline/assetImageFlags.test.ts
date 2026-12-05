import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CheckFlag } from "@/lib/checks/types";
import { loadAssetImageFlags, parseStoredImageFlags, resolveImageFlagsByRef } from "./assetImageFlags";

const STORED = {
  rule_id: "IMG-SENSITIVE",
  category: "image",
  severity: "block",
  overridable: true,
  evidence: "ảnh",
  explanation: "Ảnh nhạy cảm.",
  suggestion: "Đổi ảnh.",
};

function fakeDb(result: { data: unknown; error: unknown }) {
  const calls: Array<[string, unknown]> = [];
  const q = {
    select: vi.fn(() => q),
    eq: vi.fn((col: string, val: unknown) => {
      calls.push([col, val]);
      return q;
    }),
    maybeSingle: vi.fn(async () => result),
  };
  const db = { from: vi.fn(() => q) } as unknown as SupabaseClient;
  return { db, calls };
}

describe("parseStoredImageFlags (định dạng image_flags)", () => {
  it("mảng CheckFlag → cờ ảnh, gắn detected_by image", () => {
    expect(parseStoredImageFlags([STORED])).toEqual([{ ...STORED, detected_by: "image" }]);
  });
  it("[] = đã kiểm, không có vấn đề", () => {
    expect(parseStoredImageFlags([])).toEqual([]);
  });
  it("NULL hoặc sai định dạng → null (chưa có dữ liệu)", () => {
    expect(parseStoredImageFlags(null)).toBeNull();
    expect(parseStoredImageFlags({ flags: [] })).toBeNull();
    expect(parseStoredImageFlags([{ rule_id: "IMG-X" }])).toBeNull();
  });
});

describe("loadAssetImageFlags", () => {
  it("lọc theo mã ảnh VÀ workspace của Membership", async () => {
    const { db, calls } = fakeDb({ data: { image_flags: [STORED] }, error: null });
    const flags = await loadAssetImageFlags(db, "ws-1", "a-1");
    expect(flags?.[0].rule_id).toBe("IMG-SENSITIVE");
    expect(calls).toEqual([["id", "a-1"], ["workspace_id", "ws-1"]]);
  });
  it("ảnh không thuộc workspace / lỗi / NULL → null", async () => {
    expect(await loadAssetImageFlags(fakeDb({ data: null, error: null }).db, "ws-1", "a-1")).toBeNull();
    expect(await loadAssetImageFlags(fakeDb({ data: null, error: { message: "x" } }).db, "ws-1", "a-1")).toBeNull();
    expect(await loadAssetImageFlags(fakeDb({ data: { image_flags: null }, error: null }).db, "ws-1", "a-1")).toBeNull();
  });
});

describe("resolveImageFlagsByRef", () => {
  const refs = [
    { ref: "facebook:public", channel: "facebook" },
    { ref: "instagram:public", channel: "instagram" },
    { ref: "email:S1", channel: "email" },
  ];
  const client: Record<string, CheckFlag[]> = {
    "facebook:public": [{ ...(STORED as CheckFlag), rule_id: "IMG-UNCHECKED", severity: "review" }],
  };

  it("server có cờ → dùng cờ server cho FB/IG, bỏ cờ trình duyệt, không gắn email", () => {
    const server = parseStoredImageFlags([STORED])!;
    const map = resolveImageFlagsByRef(refs, server, client)!;
    expect(Object.keys(map).sort()).toEqual(["facebook:public", "instagram:public"]);
    expect(map["facebook:public"].map((f) => f.rule_id)).toEqual(["IMG-SENSITIVE"]);
  });
  it("server [] (đã kiểm, không vấn đề) → không còn cờ, kể cả khi trình duyệt gửi cờ", () => {
    expect(resolveImageFlagsByRef(refs, [], client)).toEqual({});
  });
  it("server chưa có dữ liệu (null) → giữ cờ trình duyệt như trước", () => {
    expect(resolveImageFlagsByRef(refs, null, client)).toBe(client);
    expect(resolveImageFlagsByRef(refs, null, undefined)).toBeUndefined();
  });
});
