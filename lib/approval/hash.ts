import { createHash } from "node:crypto";

/** Ordered publication inputs. Keep serialization aligned with migration 0005. */
export function contentHash(body: string, assetIds: string[], hashtags: string[] = []): string {
  const payload = JSON.stringify([body, assetIds, hashtags]);
  return createHash("sha256").update(payload, "utf8").digest("hex");
}
