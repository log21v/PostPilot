"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { createAdminClient } from "@/lib/supabase/server";

const slugSchema = z.string().min(1).max(120);
const timesSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const countSchema = z.union([z.literal(""), z.coerce.number().int().min(0).max(1_000_000_000)]).transform(v => v === "" ? null : v);
const profileSchema = z.object({
  tone: z.string().trim().min(1).max(2000),
  forbidden: z.string().max(2000),
  times: z.string().max(200),
});
const segmentSchema = z.object({
  code: z.string().regex(/^S[1-9]\d*$/),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000),
});
const docSchema = z.object({
  type: z.enum(["brand_guide", "brief", "sample_post", "faq"]),
  title: z.string().trim().min(1).max(150),
  text: z.string().trim().min(1).max(15000),
  effectiveUntil: z.union([z.literal(""), z.iso.date()]),
  rightsConfirmed: z.literal("yes"),
  reach: countSchema, likes: countSchema, comments: countSchema,
  shares: countSchema, saves: countSchema,
  sentiment: z.string().trim().max(120),
});

function input(form: FormData, name: string): string {
  const value = form.get(name);
  if (typeof value !== "string") throw new Error("Dữ liệu nhập không hợp lệ.");
  return value;
}

function refresh(slug: string) {
  revalidatePath(`/${slug}/cai-dat`);
}

export async function saveProfile(slug: string, form: FormData) {
  slug = slugSchema.parse(slug);
  const membership = await requireWorkspace(slug, ["admin", "reviewer"]);
  const value = profileSchema.parse({
    tone: input(form, "tone"), forbidden: input(form, "forbidden"), times: input(form, "times"),
  });
  const times = value.times.split(",").map(t => t.trim()).filter(Boolean);
  if (times.length > 8 || !times.every(t => timesSchema.safeParse(t).success)) {
    throw new Error("Nhập tối đa 8 giờ theo dạng HH:mm, ngăn cách bằng dấu phẩy.");
  }
  const { error } = await createAdminClient().from("brand_profiles").upsert({
    workspace_id: membership.workspace_id,
    tone_of_voice: value.tone,
    dont_words: value.forbidden.split(",").map(w => w.trim()).filter(Boolean),
    preferred_publish_times: [...new Set(times)],
    updated_at: new Date().toISOString(),
  }, { onConflict: "workspace_id" });
  if (error) throw new Error("Không lưu được hồ sơ thương hiệu.");
  refresh(slug);
}

export async function saveSegment(slug: string, form: FormData) {
  slug = slugSchema.parse(slug);
  const membership = await requireWorkspace(slug, ["admin", "reviewer"]);
  const value = segmentSchema.parse({
    code: input(form, "code"), name: input(form, "name"), description: input(form, "description"),
  });
  const db = createAdminClient();
  const { data, error: lookupError } = await db.from("audience_segments").select("id")
    .eq("workspace_id", membership.workspace_id).eq("code", value.code).maybeSingle();
  if (lookupError) throw new Error("Không tìm được nhóm khách.");
  const result = data
    ? await db.from("audience_segments").update({ name: value.name, description: value.description })
        .eq("id", data.id).eq("workspace_id", membership.workspace_id)
    : await db.from("audience_segments").insert({ ...value, workspace_id: membership.workspace_id });
  if (result.error) throw new Error("Không lưu được nhóm khách.");
  refresh(slug);
}

export async function addKnowledge(slug: string, form: FormData) {
  slug = slugSchema.parse(slug);
  const membership = await requireWorkspace(slug, ["admin", "reviewer"]);
  const value = docSchema.parse(Object.fromEntries(
    ["type", "title", "text", "effectiveUntil", "rightsConfirmed", "reach", "likes", "comments", "shares", "saves", "sentiment"]
      .map(name => [name, input(form, name)])
  ));
  const { type, title, text, effectiveUntil, reach, likes, comments, shares, saves, sentiment } = value;
  const db = createAdminClient();
  const hash = createHash("sha256").update(text).digest("hex");
  const { data: document, error } = await db.from("knowledge_documents").insert({
    workspace_id: membership.workspace_id, type, title, status: "approved",
    rights_status: "user_confirmed", content_hash: hash,
    effective_until: effectiveUntil ? new Date(`${effectiveUntil}T23:59:59+07:00`).toISOString() : null,
    ...(type === "sample_post" ? {
      reach, likes, comments, shares, saves, sentiment: sentiment || null,
      engagement_score: (likes ?? 0) + (comments ?? 0) + (shares ?? 0) + (saves ?? 0),
    } : {}),
  }).select("id").single();
  if (error || !document) throw new Error("Không lưu được tài liệu.");
  const chunk = await db.from("knowledge_chunks").insert({
    document_id: document.id, workspace_id: membership.workspace_id,
    section: title, text,
  });
  if (chunk.error) throw new Error("Đã tạo tài liệu nhưng chưa lưu được nội dung; cần người quản trị kiểm tra.");
  refresh(slug);
}
