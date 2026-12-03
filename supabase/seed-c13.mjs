// Run after the C05 seed: node --env-file=.env.local supabase/seed-c13.mjs
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { contentHash } from "../lib/approval/hash.ts";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) throw new Error("Thiếu cấu hình Supabase cho seed C13.");
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function requireResult(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

const workspace = await requireResult(client.from("workspaces").select("id").eq("slug", "ecomdy-demo").single());
let mai;
for (let page = 1; ; page++) {
  const { users } = await requireResult(client.auth.admin.listUsers({ page, perPage: 100 }));
  mai = users.find(user => user.email === "mai@postpilot.example.com");
  if (mai || users.length < 100) break;
}
if (!mai) throw new Error("Thiếu tài khoản Mai. Hãy chạy seed C05 trước.");
await requireResult(client.from("memberships").select("id")
  .eq("workspace_id", workspace.id).eq("user_id", mai.id).eq("role", "editor").single());

const bucket = await requireResult(client.storage.getBucket("media"));
if (bucket.public) throw new Error("Bucket media cần đặt riêng tư trước khi chạy seed C13.");

const jpeg = await readFile(new URL("./fixtures/c13-demo.jpg", import.meta.url));
const itemId = "05988da8-b6a5-4680-b937-a4fb00d932fa";
const assetId = "ac41ba5d-faa6-4f76-979e-a51d81f94c7a";
const path = `${workspace.id}/${assetId}.jpg`;
const media = client.storage.from("media");
const upload = await media.upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
if (upload.error) {
  // A concurrent run may already have uploaded this immutable object.
  const existing = await media.download(path);
  if (existing.error || !Buffer.from(await existing.data.arrayBuffer()).equals(jpeg)) throw upload.error;
}

const insertOnly = { onConflict: "id", ignoreDuplicates: true };
await requireResult(client.from("assets").upsert({
  id: assetId, workspace_id: workspace.id, storage_path: path, mime_type: "image/jpeg",
  width: 1080, height: 1350, size_bytes: jpeg.length, created_by: mai.id,
}, insertOnly));
await requireResult(client.from("content_items").upsert({
  id: itemId, workspace_id: workspace.id, created_by: mai.id, status: "pending_review",
  title: "Một buổi chiều bên biển",
}, insertOnly));

const footer = "Bài demo của đội Busi Buggers – GIC 2026, không phải kênh chính thức của Ecomdy.";
const variants = [
  ["d5c128c3-e91a-4c99-a9e5-85dc36bbea27", "facebook", "Một buổi chiều bên biển qua những mảng màu của đội Busi Buggers."],
  ["f7680940-06f1-499d-b384-dc3981f80008", "instagram", "Biển xanh và nắng chiều trong bức tranh nhỏ của đội Busi Buggers."],
].map(([id, channel, caption]) => {
  const body = `${caption}\n\n${footer}`;
  return {
    id, workspace_id: workspace.id, content_item_id: itemId, channel, body,
    asset_ids: [assetId], status: "pending_review", content_hash: contentHash(body, [assetId]),
  };
});
await requireResult(client.from("variants").upsert(variants, insertOnly));
const savedVariants = await requireResult(client.from("variants")
  .select("id, channel, content_item_id").eq("content_item_id", itemId));
for (const expected of variants) {
  if (!savedVariants?.some(row => row.id === expected.id
    && row.channel === expected.channel && row.content_item_id === itemId)) {
    throw new Error(`Seed C13 thiếu phiên bản ${expected.channel}; không thể xác nhận bài demo đã đủ hai kênh.`);
  }
}
console.log("Đã chuẩn bị bài demo C13 với hai phiên bản và một ảnh riêng tư.");
