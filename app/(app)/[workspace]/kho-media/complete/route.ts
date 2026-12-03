import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { MediaValidationError } from "@/lib/media/signed";
import { completeImageUpload } from "@/lib/media/upload";

const input = z.object({
  assetId: z.uuid(),
  mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
  hasIdentifiablePeople: z.boolean(),
  rightsConfirmed: z.literal(true),
});

export async function POST(request: Request, context: RouteContext<"/[workspace]/kho-media/complete">) {
  const { workspace } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["editor", "reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) return Response.json({ message: "Không có quyền lưu ảnh." }, { status: 403 });
    throw error;
  }
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Thông tin ảnh không hợp lệ." }, { status: 400 });
  try {
    const result = await completeImageUpload(member.user_id, member.workspace_id,
      parsed.data.assetId, parsed.data.mime, parsed.data.hasIdentifiablePeople);
    return Response.json(result);
  } catch (error) {
    if (error instanceof MediaValidationError) return Response.json({ message: error.message }, { status: 400 });
    return Response.json({ message: "Không lưu được ảnh trong kho." }, { status: 500 });
  }
}
