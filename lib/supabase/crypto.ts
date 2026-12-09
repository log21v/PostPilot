// Người giữ: Ngân (C04).
import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { serverEnv } from "../env.ts";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_BYTES = 32;
const PAYLOAD_VERSION = "v1";

function resolveKey(keyBase64?: string): Buffer {
  const raw = keyBase64 ?? serverEnv().TOKEN_ENCRYPTION_KEY;
  const key = Buffer.from(raw, "base64");
  if (key.length !== KEY_BYTES) {
    throw new Error(
      `TOKEN_ENCRYPTION_KEY phải là chuỗi base64 đúng ${KEY_BYTES} byte (hiện tại ${key.length} byte)`
    );
  }
  return key;
}

/**
 * Mã hóa token (AES-256-GCM) trước khi lưu vào `channel_connections.token_encrypted`.
 * Định dạng: `v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>`.
 */
export function encryptToken(plainText: string, keyBase64?: string): string {
  if (!plainText) {
    throw new Error("Token cần mã hóa không được rỗng");
  }
  const key = resolveKey(keyBase64);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    PAYLOAD_VERSION,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

/**
 * Giải mã token từ `channel_connections.token_encrypted` ở server.
 */
export function decryptToken(payload: string, keyBase64?: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== PAYLOAD_VERSION) {
    throw new Error("Định dạng token đã mã hóa không hợp lệ");
  }

  const [, ivB64, tagB64, cipherB64] = parts;
  const key = resolveKey(keyBase64);
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(cipherB64, "base64");

  if (iv.length !== IV_BYTES) {
    throw new Error("IV của token đã mã hóa không hợp lệ");
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString("utf8");
}
