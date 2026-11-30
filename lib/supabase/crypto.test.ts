import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

const TEST_KEY = randomBytes(32).toString("base64");
const OTHER_KEY = randomBytes(32).toString("base64");

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  serverEnv: () => ({
    TOKEN_ENCRYPTION_KEY: TEST_KEY,
  }),
}));

import { decryptToken, encryptToken } from "./crypto";

describe("crypto (AES-256-GCM)", () => {
  it("mã hóa và giải mã đúng token gốc", () => {
    const raw = "EAA_demo_token_khong_phai_that_123456";
    const encrypted = encryptToken(raw);
    expect(encrypted).not.toContain(raw);
    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(decryptToken(encrypted)).toBe(raw);
  });

  it("tạo ciphertext khác nhau mỗi lần mã hóa cùng một token (IV ngẫu nhiên)", () => {
    const raw = "same-token";
    const first = encryptToken(raw);
    const second = encryptToken(raw);
    expect(first).not.toBe(second);
    expect(decryptToken(first)).toBe(raw);
    expect(decryptToken(second)).toBe(raw);
  });

  it("từ chối giải mã khi sai khóa hoặc dữ liệu bị sửa", () => {
    const encrypted = encryptToken("secret-token");
    expect(() => decryptToken(encrypted, OTHER_KEY)).toThrow();

    const parts = encrypted.split(":");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(() => decryptToken(parts.join(":"))).toThrow();
  });

  it("từ chối khóa không đủ 32 byte hoặc token rỗng", () => {
    const shortKey = randomBytes(16).toString("base64");
    expect(() => encryptToken("abc", shortKey)).toThrow();
    expect(() => encryptToken("")).toThrow();
    expect(() => decryptToken("invalid-format")).toThrow();
  });
});
