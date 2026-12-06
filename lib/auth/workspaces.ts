import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createAuthClient } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { ForbiddenError, requireMembership } from "./membership";
import type { Membership, MembershipRole } from "@/lib/types/db";

interface WorkspaceMembershipRow {
  id: string;
  slug: string;
  name: string;
  memberships?: Membership | Membership[] | null;
}

const currentUser = cache(async () => {
  await connection();
  const auth = await createAuthClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) redirect("/dang-nhap");
  return user;
});

/** Tên hiển thị gọn trên header: ưu tiên metadata (full_name/name/display_name), không có thì lấy phần trước @ của email. */
export function resolveUserDisplayName(user: {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): string {
  const meta = user.user_metadata;
  if (meta && typeof meta === "object") {
    for (const key of ["full_name", "name", "display_name"] as const) {
      const value = meta[key];
      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }
    }
  }
  const email = typeof user.email === "string" ? user.email.trim() : "";
  if (email) {
    const localPart = email.split("@")[0]?.trim();
    if (localPart) return localPart;
  }
  return "Tài khoản";
}

export const myUserDisplayName = cache(async (): Promise<string> => {
  const user = await currentUser();
  return resolveUserDisplayName(user);
});

const myWorkspaceMemberships = cache(async () => {
  const user = await currentUser();
  const { data, error } = await createAdminClient().from("workspaces")
    .select("id, slug, name, memberships!inner(id, user_id, workspace_id, role, created_at)")
    .eq("memberships.user_id", user.id).order("name");
  if (error) throw new Error("Không tải được danh sách thương hiệu");
  return (data as WorkspaceMembershipRow[]).map(({ id, name, slug, memberships }) => {
    const list = Array.isArray(memberships) ? memberships : memberships ? [memberships] : [];
    const membership = list.find(m => m.user_id === user.id) ?? list[0] ?? null;
    return { id, name, slug, membership };
  });
});

export const myWorkspaces = cache(async () => {
  const items = await myWorkspaceMemberships();
  return items.map(({ id, name, slug }) => ({ id, name, slug }));
});

const cachedRequireMembership = cache(
  async (userId: string, workspaceId: string, rolesKey: string): Promise<Membership> => {
    const roles = rolesKey ? (rolesKey.split(",") as MembershipRole[]) : undefined;
    return requireMembership(userId, workspaceId, roles);
  }
);

const cachedRequireWorkspace = cache(
  async (slug: string, rolesKey: string): Promise<Membership> => {
    const user = await currentUser();
    const workspace = (await myWorkspaceMemberships()).find(item => item.slug === slug);
    if (!workspace) throw new ForbiddenError();

    const roles = rolesKey ? (rolesKey.split(",") as MembershipRole[]) : undefined;
    const embedded = workspace.membership;
    if (embedded && embedded.user_id === user.id && embedded.workspace_id === workspace.id) {
      if (roles !== undefined && !roles.includes(embedded.role)) {
        throw new ForbiddenError("Vai trò của bạn không đủ quyền thực hiện thao tác này");
      }
      return embedded;
    }

    return cachedRequireMembership(user.id, workspace.id, rolesKey);
  }
);

export function requireWorkspace(slug: string, roles?: MembershipRole[]): Promise<Membership> {
  const rolesKey = roles ? roles.join(",") : "";
  return cachedRequireWorkspace(slug, rolesKey);
}
