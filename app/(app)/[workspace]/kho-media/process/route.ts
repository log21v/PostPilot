import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { MediaValidationError } from "@/lib/media/signed";
import { processOriginalImage } from "@/lib/image/process";
import { saveAssetImageFlags } from "@/lib/image/imageFlags";

export const maxDuration = 300;

const input = z.object({ assetId: z.uuid() });

export async function POST(request: Request, context: RouteContext<"/[workspace]/kho-media/process">) {
  const { workspace } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["editor", "reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) return Response.json({ message: "Không có quyền xử lý ảnh." }, { status: 403 });
    throw error;
  }
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Không tìm thấy ảnh cần xử lý." }, { status: 400 });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        const result = await processOriginalImage(member.user_id, member.workspace_id, parsed.data.assetId,
          step => send({ step, status: "done" }));
        // Q-AG-31: ảnh chưa kiểm được (AI bỏ qua/lỗi) hoặc không ghi được cờ thì không báo "xong" như ảnh dùng được.
        // Ảnh crop/gốc vẫn giữ nguyên trong kho; chỉ trạng thái là cảnh báo, không phải success.
        if (result.model === null) {
          send({
            status: "warning", reason: "ai_unchecked", result,
            message: `Ảnh đã lưu vào kho riêng. ${result.warning ?? "Chưa kiểm được nội dung ảnh; cần người kiểm lại trước khi đăng."}`,
          });
          return;
        }
        const flagsSaved = await saveAssetImageFlags(member.workspace_id, result.assetId, result.flags);
        if (!flagsSaved) {
          send({
            status: "warning", reason: "db_save_failed", result,
            message: "Ảnh đã cắt và lưu, nhưng chưa kiểm được nội dung ảnh (không ghi được kết quả kiểm). Chưa dùng ảnh này để đăng; bạn thử lại sau ít phút.",
          });
          return;
        }
        send({ status: "success", result });
      } catch (error) {
        send({
          status: "error",
          message: error instanceof MediaValidationError ? error.message : "Không xử lý được ảnh. Vui lòng thử lại.",
        });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform" },
  });
}
