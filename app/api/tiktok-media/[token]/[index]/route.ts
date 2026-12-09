import type { NextRequest } from "next/server";
import sharp from "sharp";
import { MEDIA_BUCKET } from "@/lib/media/signed";
import { MAX_TIKTOK_IMAGES } from "@/lib/publish/limits";
import { verifyTikTokMediaToken } from "@/lib/publish/tiktokMediaToken";
import { createAdminClient } from "@/lib/supabase/server";

const MAX_CONVERT_DIMENSION = 2048;

function notFoundResponse(): Response {
  return new Response(null, {
    status: 404,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

function parseImageIndex(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const idx = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(idx) || idx < 0 || idx >= MAX_TIKTOK_IMAGES) {
    return null;
  }
  return idx;
}

async function normalizeImageForTikTok(
  rawBytes: Buffer,
): Promise<{ bytes: Buffer; contentType: "image/jpeg" | "image/webp" } | null> {
  if (rawBytes.byteLength === 0) return null;
  try {
    const meta = await sharp(rawBytes).metadata();
    if (meta.format === "jpeg") {
      return { bytes: rawBytes, contentType: "image/jpeg" };
    }
    if (meta.format === "webp") {
      return { bytes: rawBytes, contentType: "image/webp" };
    }
    const converted = await sharp(rawBytes)
      .rotate()
      .resize({
        width: MAX_CONVERT_DIMENSION,
        height: MAX_CONVERT_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 90 })
      .toBuffer();
    if (converted.byteLength === 0) return null;
    return { bytes: converted, contentType: "image/jpeg" };
  } catch {
    return null;
  }
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string; index: string }> },
): Promise<Response> {
  const { token, index } = await context.params;
  const imageIndex = parseImageIndex(index);
  if (imageIndex === null) {
    return notFoundResponse();
  }

  const payload = verifyTikTokMediaToken(token);
  if (!payload) {
    return notFoundResponse();
  }

  const db = createAdminClient();

  const { data: pubRecord, error: pubError } = await db
    .from("publish_records")
    .select("variant_id")
    .eq("id", payload.publishRecordId)
    .eq("workspace_id", payload.workspaceId)
    .maybeSingle();

  const variantId =
    typeof pubRecord?.variant_id === "string" ? pubRecord.variant_id.trim() : "";
  if (pubError || !variantId) {
    return notFoundResponse();
  }

  const { data: variant, error: variantError } = await db
    .from("variants")
    .select("asset_ids")
    .eq("id", variantId)
    .eq("workspace_id", payload.workspaceId)
    .maybeSingle();

  const assetIds = Array.isArray(variant?.asset_ids) ? variant.asset_ids : [];
  const targetAssetId =
    typeof assetIds[imageIndex] === "string" ? assetIds[imageIndex].trim() : "";
  if (variantError || !targetAssetId) {
    return notFoundResponse();
  }

  const { data: asset, error: assetError } = await db
    .from("assets")
    .select("storage_path,kind,mime_type")
    .eq("id", targetAssetId)
    .eq("workspace_id", payload.workspaceId)
    .maybeSingle();

  if (assetError || !asset || typeof asset.storage_path !== "string") {
    return notFoundResponse();
  }
  if (!asset.storage_path.startsWith(`${payload.workspaceId}/`)) {
    return notFoundResponse();
  }
  if (
    asset.kind === "video" ||
    (typeof asset.mime_type === "string" && asset.mime_type.startsWith("video/"))
  ) {
    return notFoundResponse();
  }

  const { data: downloaded, error: downloadError } = await db.storage
    .from(MEDIA_BUCKET)
    .download(asset.storage_path);
  if (downloadError || !downloaded) {
    return notFoundResponse();
  }

  let rawBytes: Buffer;
  try {
    rawBytes = Buffer.from(await downloaded.arrayBuffer());
  } catch {
    return notFoundResponse();
  }

  const prepared = await normalizeImageForTikTok(rawBytes);
  if (!prepared) {
    return notFoundResponse();
  }

  return new Response(new Uint8Array(prepared.bytes), {
    status: 200,
    headers: {
      "Content-Type": prepared.contentType,
      "Content-Length": String(prepared.bytes.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
