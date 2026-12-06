import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { createAdminClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ workspace: string; itemId: string }> };

const CancelSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

function failure(message: string, status: number) {
  return Response.json({ message }, { status });
}

export async function POST(request: Request, context: Context) {
  const { workspace, itemId } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["editor", "reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return failure("Bạn không có quyền hủy bài viết này.", 403);
    }
    throw error;
  }

  if (!z.uuid().safeParse(itemId).success) {
    return failure("Mã bài viết không hợp lệ.", 400);
  }

  const rawBody: unknown = await request.json().catch(() => ({}));
  const parsed = CancelSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return failure("Lý do hủy quá dài (tối đa 300 ký tự).", 400);
  }

  const db = createAdminClient();
  const { error } = await db.rpc("cancel_content_item", {
    p_workspace_id: member.workspace_id,
    p_item_id: itemId,
    p_actor_id: member.user_id,
    p_reason: parsed.data.reason || null,
  });

  if (!error) {
    revalidatePath(`/${workspace}/duyet`);
    revalidatePath(`/${workspace}/lich`);
    return Response.json({ ok: true });
  }

  switch (error.code) {
    case "42501":
      return failure("Bạn không có quyền hủy bài viết này.", 403);
    case "40001":
      return failure(error.message || "Bài không thể hủy ở trạng thái hiện tại.", 409);
    default:
      return failure("Chưa hủy được bài viết. Vui lòng thử lại sau.", 500);
  }
}
