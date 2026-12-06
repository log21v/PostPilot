import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DeleteItemError, permanentlyDeleteContentItem } from "@/lib/approval/cleanup";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { createAdminClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ workspace: string; itemId: string }> };

function failure(message: string, status: number) {
  return Response.json({ message }, { status });
}

export async function DELETE(_request: Request, context: Context) {
  const { workspace, itemId } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return failure("Chỉ người duyệt hoặc quản trị viên mới được xóa vĩnh viễn bài.", 403);
    }
    throw error;
  }

  if (!z.uuid().safeParse(itemId).success) {
    return failure("Mã bài viết không hợp lệ.", 400);
  }

  try {
    const result = await permanentlyDeleteContentItem(createAdminClient(), member, itemId);
    revalidatePath(`/${workspace}/duyet`);
    revalidatePath(`/${workspace}/lich`);
    return Response.json({
      ok: true,
      deletedFiles: result.deletedPaths.length,
      ...(result.storageWarning ? { warning: result.storageWarning } : {}),
    });
  } catch (error) {
    if (error instanceof DeleteItemError) {
      return failure(error.message, error.status);
    }
    return failure("Chưa xóa được bài viết. Vui lòng thử lại sau.", 500);
  }
}
