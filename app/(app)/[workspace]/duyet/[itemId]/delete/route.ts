import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DeleteItemError } from "@/lib/approval/cleanup";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import {
  confirmManualDeleteChannel,
  deletePublishedContentItem,
} from "@/lib/publish/deletePublished";
import { createAdminClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ workspace: string; itemId: string }> };

const ConfirmManualSchema = z.object({
  action: z.literal("confirm_manual"),
  channel: z.enum(["instagram", "tiktok"]),
});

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
      return failure("Chỉ người duyệt hoặc quản trị viên mới được xóa bài.", 403);
    }
    throw error;
  }

  if (!z.uuid().safeParse(itemId).success) {
    return failure("Mã bài viết không hợp lệ.", 400);
  }

  try {
    const result = await deletePublishedContentItem(createAdminClient(), member, itemId);
    revalidatePath(`/${workspace}/duyet`);
    revalidatePath(`/${workspace}/lich`);
    return Response.json({
      ok: true,
      fullyDeleted: result.fullyDeleted,
      channels: result.channels,
      deletedFiles: result.deletedFiles,
      ...(result.warning ? { warning: result.warning } : {}),
    });
  } catch (error) {
    if (error instanceof DeleteItemError) {
      return failure(error.message, error.status);
    }
    return failure("Chưa xóa được bài viết. Vui lòng thử lại sau.", 500);
  }
}

export async function POST(request: Request, context: Context) {
  const { workspace, itemId } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return failure("Chỉ người duyệt hoặc quản trị viên mới được xác nhận xóa bài.", 403);
    }
    throw error;
  }

  if (!z.uuid().safeParse(itemId).success) {
    return failure("Mã bài viết không hợp lệ.", 400);
  }

  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = ConfirmManualSchema.safeParse(rawBody);
  if (!parsed.success) {
    return failure("Yêu cầu xác nhận xóa thủ công không hợp lệ.", 400);
  }

  try {
    const result = await confirmManualDeleteChannel(
      createAdminClient(),
      member,
      itemId,
      parsed.data.channel,
    );
    revalidatePath(`/${workspace}/duyet`);
    revalidatePath(`/${workspace}/lich`);
    return Response.json({
      ok: true,
      fullyDeleted: result.fullyDeleted,
      deletedFiles: result.deletedFiles,
      ...(result.warning ? { warning: result.warning } : {}),
    });
  } catch (error) {
    if (error instanceof DeleteItemError) {
      return failure(error.message, error.status);
    }
    return failure("Chưa cập nhật được trạng thái xóa. Vui lòng thử lại sau.", 500);
  }
}
