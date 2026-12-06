import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { isAllowedVideoMime, MediaValidationError } from "@/lib/media/signed";
import { completeImageUpload, completeVideoUpload } from "@/lib/media/upload";

const input = z.object({
  assetId: z.uuid(),
  mime: z.enum(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime"]),
  hasIdentifiablePeople: z.boolean(),
  rightsConfirmed: z.literal(true),
  durationSeconds: z.number().positive().optional(),
  thumbnailAssetId: z.uuid().nullable().optional(),
  width: z.number().int().positive().max(8192).optional(),
  height: z.number().int().positive().max(8192).optional(),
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
  if (!parsed.success) return Response.json({ message: "Thông tin tệp tải lên không hợp lệ." }, { status: 400 });
  try {
    const result = isAllowedVideoMime(parsed.data.mime)
      ? await completeVideoUpload({
          userId: member.user_id,
          workspaceId: member.workspace_id,
          assetId: parsed.data.assetId,
          mime: parsed.data.mime,
          hasIdentifiablePeople: parsed.data.hasIdentifiablePeople,
          durationSeconds: parsed.data.durationSeconds,
          thumbnailAssetId: parsed.data.thumbnailAssetId,
          width: parsed.data.width,
          height: parsed.data.height,
        })
      : await completeImageUpload(
          member.user_id,
          member.workspace_id,
          parsed.data.assetId,
          parsed.data.mime,
          parsed.data.hasIdentifiablePeople,
        );
    return Response.json(result);
  } catch (error) {
    if (error instanceof MediaValidationError) return Response.json({ message: error.message }, { status: 400 });
    return Response.json({ message: "Không lưu được tệp trong kho." }, { status: 500 });
  }
}
