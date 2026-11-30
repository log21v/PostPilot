// Run with: node --env-file=.env.local supabase/seed-c05.mjs
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, SEED_PASSWORD: password } = process.env;
if (!url || !key || !password) throw new Error("Thiếu URL Supabase, service role hoặc SEED_PASSWORD.");
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const accounts = new Map();
for (let page = 1; ; page++) {
  const { data, error } = await client.auth.admin.listUsers({ page, perPage: 100 });
  if (error) throw error;
  for (const user of data.users) accounts.set(user.email, user.id);
  if (data.users.length < 100) break;
}

const brands = [
  { slug: "ecomdy-demo", name: "Ecomdy (demo)", members: [["Mai", "editor"], ["Tuấn", "reviewer"], ["Huy", "specialist"]] },
  { slug: "nang-san-truong-studio", name: "Nắng Sân Trường Studio", members: [["Vy", "editor"], ["Hạnh", "admin"]] },
];
for (const { members, ...brand } of brands) {
  const { data: workspace, error } = await client.from("workspaces")
    .upsert(brand, { onConflict: "slug" }).select("id").single();
  if (error) throw error;
  for (const [name, role] of members) {
    const handle = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const email = `${handle}@postpilot.example.com`;
    let userId = accounts.get(email);
    if (!userId) {
      const result = await client.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
      if (result.error) throw result.error;
      userId = result.data.user.id;
    }
    const result = await client.from("memberships").upsert({
      workspace_id: workspace.id, user_id: userId, role,
    }, { onConflict: "user_id,workspace_id" });
    if (result.error) throw result.error;
  }
}
console.log("Đã đồng bộ 2 thương hiệu và 5 thành viên demo.");

