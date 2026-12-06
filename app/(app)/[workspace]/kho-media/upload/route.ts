import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { MediaValidationError } from "@/lib/media/signed";
import { requestMediaUpload } from "@/lib/media/upload";

const input = z.object({
  fileName: z.string().trim().min(1).max(255),
  mime: z.enum(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime"]),
  size: z.number().int().positive(),
  rightsConfirmed: z.literal(true),
});

export async function POST(request: Request, context: RouteContext<"/[workspace]/kho-media/upload">) {
  const { workspace } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["editor", "reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) return Response.json({ message: "Không có quyền tải ảnh lên." }, { status: 403 });
    throw error;
  }
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: "Chỉ nhận ảnh (JPEG, PNG, WebP) hoặc video (MP4, MOV) có quyền sử dụng." },
      { status: 400 }
    );
  }
  try {
    const data = await requestMediaUpload(member.user_id, member.workspace_id,
      parsed.data.fileName, parsed.data.mime, parsed.data.size);
    return Response.json(data);
  } catch (error) {
    if (error instanceof MediaValidationError) return Response.json({ message: error.message }, { status: 400 });
    return Response.json({ message: "Không tạo được liên kết tải tệp lên." }, { status: 500 });
  }
}
