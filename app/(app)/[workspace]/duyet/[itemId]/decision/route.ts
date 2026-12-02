import { z } from "zod";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
import { createAdminClient } from "@/lib/supabase/server";

type Context = RouteContext<"/[workspace]/duyet/[itemId]/decision">;
const hash = z.string().regex(/^[0-9a-f]{64}$/);
const approve = z.object({ expectedHashes: z.record(z.uuid(), hash) });
const footer = "Bài demo của đội Busi Buggers – GIC 2026, không phải kênh chính thức của Ecomdy.";
const edit = z.object({
  variantId: z.uuid(), expectedHash: hash, body: z.string().trim().min(1),
});

function failure(message: string, status: number) {
  return Response.json({ message }, { status });
}

async function decide(request: Request, context: Context, approving: boolean) {
  const { workspace, itemId } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, approving ? ["reviewer", "admin"] : ["editor", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) return failure("Bạn không có quyền thực hiện thao tác này.", 403);
    throw error;
  }
  if (!request.headers.get("content-type")?.startsWith("application/json") || !z.uuid().safeParse(itemId).success) {
    return failure("Yêu cầu không hợp lệ.", 400);
  }
  const payload: unknown = await request.json().catch(() => null);
  const db = createAdminClient();
  const scope = { p_actor_id: member.user_id, p_workspace_id: member.workspace_id, p_item_id: itemId };
  let result;
  if (approving) {
    const parsed = approve.safeParse(payload);
    if (!parsed.success) return failure("Thiếu phiên bản cần duyệt.", 400);
    result = await db.rpc("approve_content_item", { ...scope, p_expected_hashes: parsed.data.expectedHashes });
  } else {
    const parsed = edit.safeParse(payload);
    if (!parsed.success) return failure("Nội dung chỉnh sửa không hợp lệ.", 400);
    const { variantId, expectedHash, body } = parsed.data;
    if (!body.endsWith("\n" + footer)) return failure("Hãy giữ nguyên dòng ghi chú demo ở cuối bài.", 400);
    result = await db.rpc("edit_variant_caption", { ...scope, p_variant_id: variantId, p_expected_hash: expectedHash, p_body: body });
  }
  if (!result.error) return Response.json({ ok: true });
  switch (result.error.code) {
    case "40001": return failure("Bài đã thay đổi. Tải lại trang để xem phiên bản mới.", 409);
    case "42501": return failure("Bạn không có quyền thực hiện thao tác này.", 403);
    case "22023": return failure("Nội dung hoặc phiên bản gửi lên không hợp lệ.", 400);
    default: return failure("Chưa lưu được thay đổi. Vui lòng thử lại.", 500);
  }
}

export async function POST(request: Request, context: Context) {
  return decide(request, context, true);
}

export async function PATCH(request: Request, context: Context) {
  return decide(request, context, false);
}

