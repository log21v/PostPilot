import { z } from "zod";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
import { publishApprovedItem, PublishGateError } from "@/lib/publish/publish";

/**
 * Ngân sách thời gian serverless (giây): đăng bài nhiều ảnh (tối đa 20 ảnh IG carousel kèm poll
 * trạng thái container + tối đa 30 ảnh FB) có thể mất 30–90 giây; đặt 120s tránh timeout mặc định 10–15s.
 */
export const maxDuration = 120;

type Context = RouteContext<"/[workspace]/duyet/[itemId]/publish">;

export async function POST(request: Request, context: Context) {
  const { workspace, itemId } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return Response.json({ message: "Bạn không có quyền đăng bài." }, { status: 403 });
    }
    throw error;
  }
  if (!z.uuid().safeParse(itemId).success ||
    request.headers.get("origin") !== new URL(request.url).origin ||
    !request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
  let tiktokPrivacyLevel: string | undefined;
  try {
    const body = (await request.json()) as { tiktokPrivacyLevel?: unknown } | null;
    if (body && typeof body.tiktokPrivacyLevel === "string" && body.tiktokPrivacyLevel.trim()) {
      tiktokPrivacyLevel = body.tiktokPrivacyLevel.trim();
    }
  } catch {
    // Empty or non-JSON body still rejected above if content-type missing; empty JSON {} is fine.
  }
  try {
    const result = tiktokPrivacyLevel
      ? await publishApprovedItem(member.workspace_id, itemId, member.user_id, { tiktokPrivacyLevel })
      : await publishApprovedItem(member.workspace_id, itemId, member.user_id);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof PublishGateError) {
      return Response.json({ message: error.message, overridable: false }, { status: error.status });
    }
    return Response.json({ message: "Chưa đăng được bài. Vui lòng thử lại sau." }, { status: 500 });
  }
}
