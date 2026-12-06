// Người giữ: Thùy. Hồ sơ doanh nghiệp: phần chạy ở server (đọc ảnh/bài mẫu, gọi AI, lưu DB).
// Mọi truy vấn lọc theo workspace_id của Membership; không tin workspace hay đường dẫn từ trình duyệt.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { isGeminiPaidKey } from "@/lib/env";
import { MEDIA_BUCKET } from "@/lib/media/signed";
import { fetchSource } from "@/lib/sources/fetchSource";
import {
  AiProfileSchema,
  BusinessInputSchema,
  generateBusinessProfile,
  normalizeAiProfile,
  type AiProfile,
  type BusinessInput,
} from "./businessProfile";
import type { GeminiDeps, GeminiImage } from "./gemini";

export interface ProfileMaterials {
  sampleTexts: string[];
  images: GeminiImage[];
  hasLogo: boolean;
  /** Ghi chú cho người dùng: bài mẫu không đọc được, ảnh bỏ qua… (không chứa mã kỹ thuật). */
  notes: string[];
}

const MAX_SAMPLE_CHARS = 3000;

/** Đọc ảnh trong kho của workspace, giảm còn ≤768px JPEG. Ảnh có người chỉ gửi AI khi dùng key trả phí (D36). */
export async function loadProfileImages(
  db: SupabaseClient,
  workspaceId: string,
  assetIds: readonly string[],
  options: { paidKey?: boolean } = {},
): Promise<{ images: GeminiImage[]; loadedIds: string[]; skippedPeople: number; failed: number }> {
  const ids = [...new Set(assetIds)].slice(0, 7);
  const out = { images: [] as GeminiImage[], loadedIds: [] as string[], skippedPeople: 0, failed: 0 };
  if (ids.length === 0) return out;
  const paidKey = options.paidKey ?? isGeminiPaidKey();
  const { data, error } = await db
    .from("assets")
    .select("id,storage_path,mime_type,has_identifiable_people")
    .eq("workspace_id", workspaceId)
    .in("id", ids);
  if (error || !data) return { ...out, failed: ids.length };
  const byId = new Map((data as Array<Record<string, unknown>>).map((r) => [String(r.id), r]));
  const storage = db.storage.from(MEDIA_BUCKET);
  for (const id of ids) {
    const row = byId.get(id);
    const path = row ? String(row.storage_path ?? "") : "";
    if (!row || !path.startsWith(`${workspaceId}/`) || !String(row.mime_type ?? "").startsWith("image/")) {
      out.failed++;
      continue;
    }
    if (row.has_identifiable_people === true && !paidKey) {
      out.skippedPeople++;
      continue;
    }
    try {
      const { data: file, error: dlErr } = await storage.download(path);
      if (dlErr || !file) {
        out.failed++;
        continue;
      }
      const jpeg = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 768, height: 768, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 78 })
        .toBuffer();
      out.images.push({ mimeType: "image/jpeg", data: jpeg.toString("base64") });
      out.loadedIds.push(id);
    } catch {
      out.failed++;
    }
  }
  return out;
}

/** Đọc nội dung bài mẫu từ link (bỏ qua link lỗi, ghi chú lại). */
export async function loadSampleTexts(
  urls: readonly string[],
  deps: { fetchOne?: typeof fetchSource } = {},
): Promise<{ texts: string[]; failedUrls: string[] }> {
  const fetchOne = deps.fetchOne ?? fetchSource;
  const texts: string[] = [];
  const failedUrls: string[] = [];
  for (const url of urls.slice(0, 5)) {
    try {
      const res = await fetchOne(url);
      if (res.ok && res.source.text.trim()) texts.push(res.source.text.slice(0, MAX_SAMPLE_CHARS));
      else failedUrls.push(url);
    } catch {
      failedUrls.push(url);
    }
  }
  return { texts, failedUrls };
}

export async function collectProfileMaterials(
  db: SupabaseClient,
  workspaceId: string,
  input: BusinessInput,
): Promise<ProfileMaterials> {
  // Chỉ logo (Thùy 06/12: bỏ ảnh tham chiếu).
  const imageIds = input.logoAssetId ? [input.logoAssetId] : [];
  const [imgs, samples] = await Promise.all([
    loadProfileImages(db, workspaceId, imageIds),
    loadSampleTexts(input.sampleUrls),
  ]);
  const notes: string[] = [];
  if (samples.failedUrls.length) notes.push(`Chưa đọc được ${samples.failedUrls.length} link bài mẫu; AI lập hồ sơ không có các bài này.`);
  if (imgs.skippedPeople) notes.push("Logo có người nên chưa gửi cho AI (cần key trả phí).");
  if (imgs.failed) notes.push("Chưa đọc được logo trong kho.");
  return {
    sampleTexts: samples.texts,
    images: imgs.images,
    hasLogo: Boolean(input.logoAssetId && imgs.loadedIds[0] === input.logoAssetId),
    notes,
  };
}

async function upsertProfileRow(db: SupabaseClient, workspaceId: string, patch: Record<string, unknown>): Promise<void> {
  const { error } = await db
    .from("brand_profiles")
    .upsert({ workspace_id: workspaceId, ...patch, updated_at: new Date().toISOString() }, { onConflict: "workspace_id" });
  if (error) throw new Error("Không lưu được hồ sơ doanh nghiệp.");
}

/** Lưu riêng phần doanh nghiệp tự nhập (không đổi hồ sơ AI). */
export async function saveBusinessInput(db: SupabaseClient, workspaceId: string, input: unknown): Promise<BusinessInput> {
  const parsed = BusinessInputSchema.parse(input);
  await upsertProfileRow(db, workspaceId, { business_input: parsed });
  return parsed;
}

/** Tạo hồ sơ bằng AI và lưu ở trạng thái "draft" (chờ người dùng xem, sửa, xác nhận). */
export async function generateAndSaveBusinessProfile(
  db: SupabaseClient,
  workspaceId: string,
  input: unknown,
  deps: GeminiDeps = {},
): Promise<{ input: BusinessInput; profile: AiProfile; model: string; usedFallback: boolean; notes: string[] }> {
  const parsed = BusinessInputSchema.parse(input);
  await upsertProfileRow(db, workspaceId, { business_input: parsed });
  const materials = await collectProfileMaterials(db, workspaceId, parsed);
  const result = await generateBusinessProfile(
    parsed,
    { sampleTexts: materials.sampleTexts, images: materials.images, hasLogo: materials.hasLogo },
    deps,
  );
  await upsertProfileRow(db, workspaceId, {
    ai_profile: result.profile,
    profile_status: "draft",
    profile_model: result.model,
    generated_at: new Date().toISOString(),
    confirmed_at: null,
    confirmed_by: null,
  });
  return { input: parsed, ...result, notes: materials.notes };
}

/** Người dùng xác nhận hồ sơ (đã sửa nếu muốn) → pipeline viết bài dùng từ lần sau. */
export async function confirmBusinessProfile(
  db: SupabaseClient,
  workspaceId: string,
  userId: string,
  input: unknown,
  ai: unknown,
): Promise<{ input: BusinessInput; profile: AiProfile }> {
  const parsedInput = BusinessInputSchema.parse(input);
  const profile = normalizeAiProfile(AiProfileSchema.parse(ai));
  await upsertProfileRow(db, workspaceId, {
    business_input: parsedInput,
    ai_profile: profile,
    profile_status: "confirmed",
    confirmed_at: new Date().toISOString(),
    confirmed_by: userId,
    // Giữ cột cũ đồng bộ cho phần khác của app còn đọc (giọng văn, từ không dùng).
    tone_of_voice: profile.voice.style.join(" "),
    personality: profile.personality.join(", "),
    dont_words: profile.bannedTerms,
    footer_text: parsedInput.postFooter,
  });
  return { input: parsedInput, profile };
}
