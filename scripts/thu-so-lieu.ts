// Người giữ: Thùy (C16). Script chạy tay, KHÔNG nằm trong npm test.
// Dò tên metric Graph API còn dùng được cho bài đã đăng (FB + IG) của 1 workspace.
// Chỉ ĐỌC: đọc DB (publish_records, channel_connections) và gọi GET Graph. Không ghi DB, không in token.
//
// Chạy (từ thư mục repo):
//   npx tsx --conditions=react-server --env-file=.env.local scripts/thu-so-lieu.ts ecomdy-demo
import { serverEnv } from "@/lib/env";
import { decryptToken } from "@/lib/supabase/crypto";
import { createAdminClient } from "@/lib/supabase/server";

const slug = process.argv[2] ?? "ecomdy-demo";

async function get(path: string, token: string): Promise<{ status: number; body: unknown }> {
  const url = `https://graph.facebook.com/${serverEnv().META_GRAPH_VERSION}/${path}`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = "(không đọc được)";
  }
  return { status: res.status, body };
}

function short(body: unknown): string {
  const text = JSON.stringify(body);
  return text.length > 600 ? `${text.slice(0, 600)}…` : text;
}

async function main() {
  const db = createAdminClient();
  const { data: ws } = await db.from("workspaces").select("id").eq("slug", slug).single();
  if (!ws) throw new Error("Không thấy workspace");
  const { data: conns } = await db
    .from("channel_connections")
    .select("channel,page_id,ig_id,token_encrypted")
    .eq("workspace_id", ws.id)
    .eq("status", "active");
  const { data: recs } = await db
    .from("publish_records")
    .select("channel,platform_post_id,published_at")
    .eq("workspace_id", ws.id)
    .eq("status", "success")
    .order("published_at", { ascending: false });

  if (process.argv[3] === "paths" && process.argv[4]) {
    // Dò thêm: mỗi dòng trong tệp là một đường dẫn Graph (không kèm token).
    const { readFileSync } = await import("node:fs");
    const conn = conns?.find((c) => c.channel === (process.argv[5] ?? "facebook"));
    if (!conn) return;
    const token = decryptToken(conn.token_encrypted);
    for (const p of readFileSync(process.argv[4], "utf8").split(/\r?\n/).filter(Boolean)) {
      const res = await get(p, token);
      console.log(`\n[${res.status}] ${p}\n${short(res.body)}`);
    }
    return;
  }

  if (process.argv[3] === "fb-all") {
    const conn = conns?.find((c) => c.channel === "facebook");
    if (!conn) return;
    const token = decryptToken(conn.token_encrypted);
    const now = Math.floor(Date.now() / 1000);
    const since = now - 27 * 86400;
    const probes = [
      `${conn.page_id}/insights?metric=page_media_view,page_post_engagements,page_follows,page_daily_follows_unique,page_daily_unfollows_unique,page_views_total&period=day&since=${since}&until=${now}`,
    ];
    for (const r of recs?.filter((x) => x.channel === "facebook") ?? []) {
      const id = r.platform_post_id as string;
      if (id.includes("_")) {
        probes.push(`${id}?fields=created_time,permalink_url,message,full_picture,reactions.summary(true).limit(0),comments.summary(true).limit(0),shares`);
        probes.push(`${id}/insights?metric=post_media_view,post_total_media_view_unique,post_reactions_by_type_total,post_clicks`);
      } else {
        probes.push(`${id}?fields=created_time,permalink_url,description,picture,post_id,likes.summary(true).limit(0),comments.summary(true).limit(0)`);
        probes.push(`${id}/video_insights?metric=total_video_views,total_video_views_unique,total_video_impressions_unique`);
      }
    }
    for (const p of probes) {
      const res = await get(p, token);
      const label = p.startsWith("debug_token") ? "debug_token" : p.replace(String(conn.page_id), "{page}");
      let body = res.body;
      if (label === "debug_token") {
        const d = (body as { data?: { scopes?: string[]; type?: string; expires_at?: number } })?.data;
        body = { type: d?.type, scopes: d?.scopes, expires_at: d?.expires_at };
      }
      console.log(`\n[${res.status}] ${label}\n${short(body)}`);
    }
    return;
  }

  for (const channel of ["facebook", "instagram"] as const) {
    const conn = conns?.find((c) => c.channel === channel);
    const rec = recs?.find((r) => r.channel === channel && r.platform_post_id);
    if (!conn || !rec) {
      console.log(channel, "thiếu kết nối hoặc bài");
      continue;
    }
    const token = decryptToken(conn.token_encrypted);
    const id = rec.platform_post_id as string;
    console.log(`\n=== ${channel} bài ${id} (${rec.published_at})`);
    const probes =
      channel === "facebook"
        ? [
            `${id}?fields=created_time,permalink_url,message,full_picture,reactions.summary(true).limit(0),comments.summary(true).limit(0),shares`,
            `${id}/insights?metric=post_impressions_unique`,
            `${id}/insights?metric=post_media_view`,
            `${id}/insights?metric=post_total_media_view_unique`,
            `${id}/insights?metric=post_clicks`,
            `${conn.page_id}/insights?metric=page_media_view&period=day`,
            `${conn.page_id}/insights?metric=page_follows&period=day`,
            `${conn.page_id}/insights?metric=page_post_engagements&period=day`,
            `${conn.page_id}?fields=followers_count,fan_count`,
          ]
        : [
            `${id}?fields=timestamp,permalink,caption,media_type,media_url,thumbnail_url,like_count,comments_count`,
            `${id}/insights?metric=reach,likes,comments,saved,shares`,
            `${id}/insights?metric=views`,
            `${id}/insights?metric=total_interactions`,
            `${conn.ig_id}/insights?metric=reach&period=day`,
            `${conn.ig_id}/insights?metric=views&period=day&metric_type=total_value`,
            `${conn.ig_id}?fields=followers_count,media_count`,
          ];
    for (const p of probes) {
      const r = await get(p, token);
      console.log(`\n[${r.status}] ${p.replace(id, "{post}").replace(String(conn.page_id ?? conn.ig_id), "{owner}")}\n${short(r.body)}`);
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
