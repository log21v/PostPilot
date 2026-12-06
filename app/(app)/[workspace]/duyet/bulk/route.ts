import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  BULK_ACTION_MAX_ITEMS,
  BULK_DELETE_PUBLISHED_MAX_ITEMS,
  BulkActionError,
  runBulkDraftAction,
} from "@/lib/approval/bulk";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { createAdminClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ workspace: string }> };

const BulkRequestSchema = z
  .object({
    action: z.enum(["cancel", "delete", "delete_published"]),
    itemIds: z
      .array(z.uuid())
      .min(1, "Chưa chọn bài viết nào.")
      .max(
        BULK_ACTION_MAX_ITEMS,
        `Chỉ thao tác tối đa ${BULK_ACTION_MAX_ITEMS} bài viết mỗi lần.`,
      ),
    reason: z.string().trim().max(300, "Lý do hủy quá dài (tối đa 300 ký tự).").optional(),
  })
  .superRefine((val, ctx) => {
    if (val.action === "delete_published" && val.itemIds.length > BULK_DELETE_PUBLISHED_MAX_ITEMS) {
      ctx.addIssue({
        code: "too_big",
        maximum: BULK_DELETE_PUBLISHED_MAX_ITEMS,
        origin: "array",
        inclusive: true,
        message: `Chỉ thao tác tối đa ${BULK_DELETE_PUBLISHED_MAX_ITEMS} bài viết mỗi lần.`,
        path: ["itemIds"],
      });
    }
  });

function failure(message: string, status: number) {
  return Response.json({ message }, { status });
}

export async function POST(request: Request, context: Context) {
  const { workspace } = await context.params;
  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = BulkRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Dữ liệu yêu cầu không hợp lệ.";
    return failure(firstIssue, 400);
  }

  const allowedRoles =
    parsed.data.action === "delete" || parsed.data.action === "delete_published"
      ? (["reviewer", "admin"] as const)
      : (["editor", "reviewer", "admin"] as const);

  let member;
  try {
    member = await requireWorkspace(workspace, [...allowedRoles]);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return failure(
        parsed.data.action === "delete_published"
          ? "Chỉ người duyệt hoặc quản trị viên mới được xóa bài đã đăng."
          : parsed.data.action === "delete"
            ? "Chỉ người duyệt hoặc quản trị viên mới được xóa vĩnh viễn bài."
            : "Bạn không có quyền hủy bài viết này.",
        403,
      );
    }
    throw error;
  }

  try {
    const summary = await runBulkDraftAction(createAdminClient(), member, parsed.data);
    revalidatePath(`/${workspace}/duyet`);
    revalidatePath(`/${workspace}/lich`);
    return Response.json(summary);
  } catch (error) {
    if (error instanceof BulkActionError) {
      return failure(error.message, error.status);
    }
    console.error("[duyet/bulk]", {
      workspace,
      action: parsed.data.action,
      count: parsed.data.itemIds.length,
      detail: error instanceof Error ? error.message : "unknown",
    });
    return failure("Chưa thực hiện được thao tác hàng loạt. Vui lòng thử lại sau.", 500);
  }
}
