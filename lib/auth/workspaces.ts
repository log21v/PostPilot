import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createAuthClient } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { ForbiddenError, requireMembership } from "./membership";
import type { MembershipRole } from "@/lib/types/db";

const currentUser = cache(async () => {
  await connection();
  const auth = await createAuthClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) redirect("/dang-nhap");
  return user;
});

export const myWorkspaces = cache(async () => {
  const user = await currentUser();
  const { data, error } = await createAdminClient().from("workspaces")
    .select("id, slug, name, memberships!inner(user_id)")
    .eq("memberships.user_id", user.id).order("name");
  if (error) throw new Error("Không tải được danh sách thương hiệu");
  return data.map(({ id, name, slug }) => ({ id, name, slug }));
});

export async function requireWorkspace(slug: string, roles?: MembershipRole[]) {
  const user = await currentUser();
  const workspace = (await myWorkspaces()).find(item => item.slug === slug);
  if (!workspace) throw new ForbiddenError();
  return requireMembership(user.id, workspace.id, roles);
}
