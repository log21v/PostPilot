// Người giữ: Ngân (C04).
import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import type { Membership, MembershipRole } from "@/lib/types/db";

export class ForbiddenError extends Error {
  readonly status = 403;

  constructor(message = "Bạn không có quyền truy cập thương hiệu này") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Kiểm tra người dùng có phải thành viên của workspace (và đủ vai trò nếu yêu cầu).
 * Mọi hàm server đọc/ghi dữ liệu workspace phải gọi hàm này trước khi dùng `createAdminClient()`.
 */
export async function requireMembership(
  userId: string,
  workspaceId: string,
  role?: MembershipRole | MembershipRole[]
): Promise<Membership> {
  if (!userId || !workspaceId) {
    throw new ForbiddenError();
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("memberships")
    .select("id, user_id, workspace_id, role, created_at")
    .eq("user_id", userId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error || !data) {
    throw new ForbiddenError();
  }

  const membership = data as Membership;

  if (role !== undefined) {
    const allowedRoles = Array.isArray(role) ? role : [role];
    if (!allowedRoles.includes(membership.role)) {
      throw new ForbiddenError("Vai trò của bạn không đủ quyền thực hiện thao tác này");
    }
  }

  return membership;
}
