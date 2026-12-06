import { z } from "zod";
import { readReview } from "@/lib/approval/read";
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
      return Response.json({ message: "Bạn không có quyền xem thương hiệu này." }, { status: 403 });
    }
    throw error;
  }

  if (!z.uuid().safeParse(itemId).success) {
    return Response.json({ message: "Mã bài viết không hợp lệ." }, { status: 400 });
  }

  try {
    const review = await readReview(member, itemId);
    if (!review) {
      return Response.json({ message: "Không tìm thấy bài viết." }, { status: 404 });
    }
    return Response.json(review, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ message: "Không tải được chi tiết bài viết." }, { status: 500 });
  }
}
