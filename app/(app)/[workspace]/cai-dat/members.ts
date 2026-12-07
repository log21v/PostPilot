// Người giữ: Thùy. Long 07/12/2026 (mục #8, #5): tab "Người trong nhóm" làm thật + tạo thương hiệu mới.
// Chỉ còn 2 vai trò dùng trên màn hình: Admin (làm được mọi việc) và Biên tập viên (viết bài, xem kế hoạch).
// Hàm gọi (Server Function) phải kiểm Membership Admin trước. Mọi ghi DB đi qua client service role ở server.
// Thêm thành viên chỉ với tài khoản ĐÃ có (theo email); tạo tài khoản mới vẫn làm ở Supabase Auth.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveAllChannelConnections } from "@/lib/connections/sharedConnections";
import type { MembershipRole } from "@/lib/types/db";

export type ManagedRole = "admin" | "editor";

export const ROLE_LABELS: Record<MembershipRole, string> = {
  admin: "Quản trị viên",
  editor: "Biên tập viên",
  reviewer: "Người duyệt (cũ)",
  specialist: "Chuyên gia (cũ)",
};

export interface MemberRow {
  membershipId: string;
  userId: string;
  email: string;
  role: MembershipRole;
  isSelf: boolean;
}

export class MemberActionError extends Error {}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Tên thương hiệu → slug URL: bỏ dấu tiếng Việt, chữ thường, gạch nối; tối đa 60 ký tự. */
export function slugifyBrandName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Có còn ít nhất 1 Admin sau khi đổi/gỡ thành viên `membershipId` không. */
export function keepsAnAdmin(
  members: readonly { membershipId: string; role: MembershipRole }[],
  membershipId: string,
  nextRole: MembershipRole | null,
): boolean {
  return members.some((m) => (m.membershipId === membershipId ? nextRole === "admin" : m.role === "admin"));
}

async function emailsByUserId(db: SupabaseClient, userIds: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  await Promise.all(
    userIds.map(async (id) => {
      const { data } = await db.auth.admin.getUserById(id);
      if (data?.user?.email) out.set(id, data.user.email);
    }),
  );
  return out;
}

export async function loadMembers(db: SupabaseClient, workspaceId: string, selfUserId: string): Promise<MemberRow[]> {
  const { data, error } = await db
    .from("memberships")
    .select("id,user_id,role,created_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true });
  if (error) throw new MemberActionError("Không đọc được danh sách thành viên.");
  const rows = (data ?? []) as { id: string; user_id: string; role: MembershipRole }[];
  const emails = await emailsByUserId(
    db,
    rows.map((r) => r.user_id),
  );
  return rows.map((r) => ({
    membershipId: r.id,
    userId: r.user_id,
    email: emails.get(r.user_id) ?? "(không rõ email)",
    role: r.role,
    isSelf: r.user_id === selfUserId,
  }));
}

/** Tìm tài khoản theo email (dự án nhỏ: duyệt danh sách người dùng theo trang). */
async function findUserIdByEmail(db: SupabaseClient, email: string): Promise<string | null> {
  const target = email.trim().toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new MemberActionError("Không tra được tài khoản. Hãy thử lại.");
    const users = data?.users ?? [];
    const hit = users.find((u) => (u.email ?? "").toLowerCase() === target);
    if (hit) return hit.id;
    if (users.length < 200) return null;
  }
  return null;
}

export async function addMember(
  db: SupabaseClient,
  workspaceId: string,
  email: string,
  role: ManagedRole,
): Promise<void> {
  if (!EMAIL_RE.test(email.trim())) throw new MemberActionError("Email chưa đúng định dạng.");
  const userId = await findUserIdByEmail(db, email);
  if (!userId) {
    throw new MemberActionError("Chưa có tài khoản với email này. Nhờ quản trị hệ thống tạo tài khoản trước rồi thêm lại.");
  }
  const { data: existing } = await db
    .from("memberships")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) throw new MemberActionError("Tài khoản này đã ở trong thương hiệu.");
  const { error } = await db.from("memberships").insert({ workspace_id: workspaceId, user_id: userId, role });
  if (error) throw new MemberActionError("Chưa thêm được thành viên. Hãy thử lại.");
}

export async function changeMemberRole(
  db: SupabaseClient,
  workspaceId: string,
  membershipId: string,
  role: ManagedRole,
  selfUserId: string,
): Promise<void> {
  const members = await loadMembers(db, workspaceId, selfUserId);
  if (!members.some((m) => m.membershipId === membershipId)) throw new MemberActionError("Không tìm thấy thành viên.");
  if (!keepsAnAdmin(members, membershipId, role)) {
    throw new MemberActionError("Thương hiệu cần ít nhất 1 quản trị viên.");
  }
  const { error } = await db.from("memberships").update({ role }).eq("id", membershipId).eq("workspace_id", workspaceId);
  if (error) throw new MemberActionError("Chưa đổi được vai trò. Hãy thử lại.");
}

export async function removeMember(
  db: SupabaseClient,
  workspaceId: string,
  membershipId: string,
  selfUserId: string,
): Promise<void> {
  const members = await loadMembers(db, workspaceId, selfUserId);
  if (!members.some((m) => m.membershipId === membershipId)) throw new MemberActionError("Không tìm thấy thành viên.");
  if (!keepsAnAdmin(members, membershipId, null)) {
    throw new MemberActionError("Thương hiệu cần ít nhất 1 quản trị viên.");
  }
  const { error } = await db.from("memberships").delete().eq("id", membershipId).eq("workspace_id", workspaceId);
  if (error) throw new MemberActionError("Chưa gỡ được thành viên. Hãy thử lại.");
}

/** Tạo thương hiệu mới; người tạo là Admin. Slug trùng thì thêm số (-2, -3…). Trả slug mới. */
export async function createWorkspace(db: SupabaseClient, name: string, creatorUserId: string): Promise<string> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2 || clean.length > 80) throw new MemberActionError("Tên thương hiệu cần từ 2 đến 80 ký tự.");
  const base = slugifyBrandName(clean);
  if (!base) throw new MemberActionError("Tên thương hiệu cần có chữ hoặc số.");
  const { data: taken } = await db.from("workspaces").select("slug").like("slug", `${base}%`);
  const used = new Set(((taken ?? []) as { slug: string }[]).map((r) => r.slug));
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;

  const { data: ws, error } = await db.from("workspaces").insert({ name: clean, slug }).select("id").single();
  if (error || !ws) throw new MemberActionError("Chưa tạo được thương hiệu. Hãy thử lại.");
  const { error: memberError } = await db
    .from("memberships")
    .insert({ workspace_id: (ws as { id: string }).id, user_id: creatorUserId, role: "admin" });
  if (memberError) {
    await db.from("workspaces").delete().eq("id", (ws as { id: string }).id);
    throw new MemberActionError("Chưa tạo được thương hiệu. Hãy thử lại.");
  }
  return slug;
}

export interface ChannelStatus {
  channel: "facebook" | "instagram" | "tiktok";
  connected: boolean;
  accountName: string | null;
  expired: boolean;
  /** True nếu thương hiệu đang dùng kết nối dùng chung của hệ thống thay vì kết nối riêng. */
  shared: boolean;
  /** Tên thương hiệu sở hữu kết nối dùng chung (nếu shared=true). */
  sourceWorkspaceName: string | null;
}

/** Tab "Kết nối nền tảng": trạng thái thật của Facebook, Instagram, TikTok (không trả token). */
export async function loadChannelStatuses(
  db: SupabaseClient,
  workspaceId: string,
  now: number = Date.now(),
): Promise<ChannelStatus[]> {
  let resolvedMap;
  try {
    resolvedMap = await resolveAllChannelConnections(db, workspaceId);
  } catch {
    throw new MemberActionError("Không đọc được kết nối nền tảng.");
  }
  return (["facebook", "instagram", "tiktok"] as const).map((channel) => {
    const resolved = resolvedMap.get(channel);
    const row = resolved?.connection;
    // TikTok tự làm mới token bằng refresh token: chỉ coi là hết hạn khi refresh token hết hạn.
    const expiry = channel === "tiktok" ? row?.refresh_token_expires_at : row?.token_expires_at;
    const expired = Boolean(row && expiry && Date.parse(expiry) <= now);
    return {
      channel,
      connected: Boolean(row),
      accountName: row?.account_name ?? null,
      expired,
      shared: Boolean(resolved?.shared),
      sourceWorkspaceName: resolved?.sourceWorkspaceName ?? null,
    };
  });
}
