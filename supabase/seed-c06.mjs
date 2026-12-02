// Run after migrations 0001–0007 and seed-c05:
// node --env-file=.env.local supabase/seed-c06.mjs
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { WORKSPACE_SEEDS, engagementScore } from "./seed-c06-data.mjs";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) throw new Error("Thiếu URL Supabase hoặc service role.");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

function check(result, step) {
  if (result.error) throw new Error(`${step}: ${result.error.code ?? "database error"}`);
  return result.data;
}

for (const seed of WORKSPACE_SEEDS) {
  const workspace = check(await db.from("workspaces").select("id").eq("slug", seed.slug).single(), "Tìm thương hiệu");
  const workspaceId = workspace.id;
  const profile = check(await db.from("brand_profiles").select("id").eq("workspace_id", workspaceId).maybeSingle(), "Đọc hồ sơ");
  if (!profile) check(await db.from("brand_profiles").insert({ workspace_id: workspaceId, ...seed.profile }), "Tạo hồ sơ");
  for (const [code, name, description] of seed.segments) {
    const existing = check(await db.from("audience_segments").select("id").eq("workspace_id", workspaceId).eq("code", code).maybeSingle(), "Đọc nhóm khách");
    if (!existing) check(await db.from("audience_segments").insert({ workspace_id: workspaceId, code, name, description }), "Tạo nhóm khách");
  }
  for (const document of seed.documents) {
    const existing = check(await db.from("knowledge_documents").select("id").eq("workspace_id", workspaceId)
      .eq("type", document.type).eq("title", document.title).maybeSingle(), "Đọc tài liệu");
    if (existing) {
      const chunks = check(await db.from("knowledge_chunks").select("id").eq("workspace_id", workspaceId)
        .eq("document_id", existing.id).limit(1), "Đọc đoạn tri thức");
      if (!chunks.length) {
        check(await db.from("knowledge_chunks").insert({
          workspace_id: workspaceId, document_id: existing.id, section: document.title, text: document.text,
        }), "Khôi phục đoạn tri thức");
      }
      continue; // không ghi đè tài liệu đã sửa khi chạy lại
    }
    const hash = createHash("sha256").update(document.text).digest("hex");
    const row = {
      workspace_id: workspaceId, type: document.type, title: document.title,
      status: "approved", content_hash: hash, rights_status: "demo_approved",
      effective_until: document.effective_until ?? null,
      source_url_or_path: document.source_url_or_path ?? null,
      ...(document.type === "sample_post" ? {
        reach: null, likes: document.likes, comments: document.comments,
        shares: document.shares, saves: null,
        engagement_score: engagementScore(document),
      } : {}),
    };
    const created = check(await db.from("knowledge_documents").insert(row).select("id").single(), "Tạo tài liệu");
    check(await db.from("knowledge_chunks").insert({
      workspace_id: workspaceId, document_id: created.id, section: document.title, text: document.text,
    }), "Tạo đoạn tri thức");
  }
}
console.log("Đã đồng bộ hồ sơ, 5 nhóm khách và kho tài liệu/bài mẫu demo; giữ dữ liệu đã sửa.");
