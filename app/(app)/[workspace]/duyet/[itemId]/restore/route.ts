import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { createAdminClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ workspace: string; itemId: string }> };

function failure(message: string, status: number) {
  return Response.json({ message }, { status });
}

export async function POST(_request: Request, context: Context) {
  const { workspace, itemId } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return failure("Chỉ người duyệt hoặc quản trị viên mới được khôi phục bài.", 403);
    }
    throw error;
  }

  if (!z.uuid().safeParse(itemId).success) {
    return failure("Mã bài viết không hợp lệ.", 400);
  }

  const db = createAdminClient();
  const { error } = await db.rpc("restore_content_item", {
    p_workspace_id: member.workspace_id,
    p_item_id: itemId,
    p_actor_id: member.user_id,
  });

  if (!error) {
    revalidatePath(`/${workspace}/duyet`);
    return Response.json({ ok: true });
  }

  switch (error.code) {
    case "42501":
      return failure("Bạn không có quyền khôi phục bài viết này.", 403);
    case "40001":
      return failure(error.message || "Bài không còn ở mục Đã hủy.", 409);
    default:
      return failure("Chưa khôi phục được bài viết. Vui lòng thử lại sau.", 500);
  }
}
