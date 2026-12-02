import "server-only";
import type { Membership } from "@/lib/types/db";
import { getSignedMediaUrl } from "@/lib/media/signed";
import { createAdminClient } from "@/lib/supabase/server";
import { canEdit } from "./status";

// N3 seeds one item. The workspace predicate also applies to every child query.
const demoItemId = "05988da8-b6a5-4680-b937-a4fb00d932fa";

export async function readReview(membership: Membership) {
  const db = createAdminClient();
  const { workspace_id, user_id } = membership;
  const { data: item, error } = await db.from("content_items")
    .select("id,title,status,created_by").eq("workspace_id", workspace_id).eq("id", demoItemId).maybeSingle();
  if (error) throw new Error("Không tải được bài cần duyệt.");
  if (!item) return null;
  const [versions, history] = await Promise.all([
    db.from("variants").select("id,channel,body,status,content_hash,asset_ids,hashtags")
      .eq("workspace_id", workspace_id).eq("content_item_id", item.id).order("channel"),
    db.from("approval_events").select("id,actor_id,variant_id,created_at,action")
      .eq("workspace_id", workspace_id).eq("content_item_id", item.id).order("created_at", { ascending: false }),
  ]);
  if (versions.error || history.error) throw new Error("Không tải được phiên bản hoặc lịch sử duyệt.");
  const publications = versions.data.length
    ? await db.from("publish_records").select("variant_id,channel,status,platform_post_id,error")
        .eq("workspace_id", workspace_id).in("variant_id", versions.data.map(row => row.id))
    : { data: [], error: null };
  if (publications.error) throw new Error("Không tải được kết quả đăng.");
  const assetIds = [...new Set(versions.data.flatMap(row => row.asset_ids as string[]))];
  const links = new Map<string, string>();
  if (assetIds.length) {
    const assets = await db.from("assets").select("id").eq("workspace_id", workspace_id).in("id", assetIds);
    if (assets.error || assets.data.length !== assetIds.length) throw new Error("Không đọc được ảnh của bài.");
    await Promise.all(assets.data.map(async asset => {
      links.set(asset.id, (await getSignedMediaUrl(user_id, asset.id)).signedUrl);
    }));
  }
  const names = new Map<string, string>();
  const actors = new Set<string>(history.data.map(event => event.actor_id));
  if (item.created_by) actors.add(item.created_by);
  await Promise.all([...actors].map(async id => {
    const { data } = await db.auth.admin.getUserById(id);
    names.set(id, String(data.user?.user_metadata?.name ?? "Thành viên"));
  }));
  return {
    id: String(item.id), title: String(item.title), status: String(item.status),
    author: names.get(item.created_by) ?? "Thành viên",
    canEdit: canEdit(membership.role),
    variants: versions.data.map(row => ({
      id: String(row.id), channel: String(row.channel), body: String(row.body), hash: String(row.content_hash),
      status: String(row.status), hashtags: row.hashtags as string[],
      images: (row.asset_ids as string[]).map(id => links.get(id)!),
    })),
    publishResults: publications.data.map(row => ({
      channel: String(row.channel), status: String(row.status),
      postId: row.platform_post_id ? String(row.platform_post_id) : null,
      error: row.error ? String(row.error) : null,
    })),
    history: history.data.map(row => ({
      id: String(row.id), actor: names.get(row.actor_id), action: String(row.action),
      channel: versions.data.find(v => v.id === row.variant_id)?.channel as string | undefined,
      time: new Date(row.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
    })),
  };
}
export type Review = NonNullable<Awaited<ReturnType<typeof readReview>>>;

