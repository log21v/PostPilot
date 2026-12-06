import { z } from "zod";
import { ReadReviewError, readReview } from "@/lib/approval/read";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";

type Context = { params: Promise<{ workspace: string; itemId: string }> };

export async function GET(_request: Request, context: Context) {
  const { workspace, itemId } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return Response.json(
        { code: "DETAIL_FORBIDDEN", message: "Bạn không có quyền xem thương hiệu này." },
        { status: 403 },
      );
    }
    throw error;
  }

  if (!z.uuid().safeParse(itemId).success) {
    return Response.json(
      { code: "DETAIL_INVALID_ID", message: "Mã bài viết không hợp lệ." },
      { status: 400 },
    );
  }

  try {
    const review = await readReview(member, itemId);
    if (!review) {
      return Response.json(
        { code: "DETAIL_NOT_FOUND", message: "Không tìm thấy bài viết." },
        { status: 404 },
      );
    }
    return Response.json(review, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ReadReviewError) {
      console.error("[duyet/detail]", {
        code: error.code,
        workspace,
        itemId,
        detail: error.detail ?? error.message,
      });
      return Response.json(
        { code: error.code, message: error.message },
        { status: 500 },
      );
    }
    console.error("[duyet/detail]", {
      code: "DETAIL_UNEXPECTED_ERROR",
      workspace,
      itemId,
      detail: error instanceof Error ? error.message : "unknown",
    });
    return Response.json(
      { code: "DETAIL_UNEXPECTED_ERROR", message: "Không tải được chi tiết bài viết." },
      { status: 500 },
    );
  }
}
