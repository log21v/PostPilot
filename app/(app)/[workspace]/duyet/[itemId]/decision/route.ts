import { z } from "zod";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
import { IG_LIMITS } from "@/lib/checks/platform";
import { countChars } from "@/lib/checks/text";
import { createAdminClient } from "@/lib/supabase/server";

type Context = RouteContext<"/[workspace]/duyet/[itemId]/decision">;
const hash = z.string().regex(/^[0-9a-f]{64}$/);
const approve = z.object({ expectedHashes: z.record(z.uuid(), hash) });
const MAX_BODY_CHARS = 63_206;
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
  const { data: itemState } = await db
    .from("content_items")
    .select("status")
    .eq("id", itemId)
    .eq("workspace_id", member.workspace_id)
    .maybeSingle();
  if (itemState?.status === "published") {
    return failure(
      approving
        ? "Bài đã được đăng, không thể duyệt lại."
        : "Bài đã được đăng, không thể chỉnh sửa.",
      409,
    );
  }
  const { data: itemVariantsForGuard } = await db
    .from("variants")
    .select("id")
    .eq("workspace_id", member.workspace_id)
    .eq("content_item_id", itemId);
  const guardVariantIds = ((itemVariantsForGuard ?? []) as { id: string }[]).map((v) => v.id);
  if (guardVariantIds.length > 0) {
    const { data: publishedGuardRows } = await db
      .from("publish_records")
      .select("id")
      .eq("workspace_id", member.workspace_id)
      .in("variant_id", guardVariantIds)
      .eq("status", "success")
      .limit(1);
    if (Array.isArray(publishedGuardRows) && publishedGuardRows.length > 0) {
      return failure(
        approving
          ? "Bài đã được đăng, không thể duyệt lại."
          : "Bài đã được đăng, không thể chỉnh sửa.",
        409,
      );
    }
  }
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
    const { data: variant, error: variantError } = await db
      .from("variants")
      .select("channel")
      .eq("id", variantId)
      .eq("content_item_id", itemId)
      .eq("workspace_id", member.workspace_id)
      .maybeSingle();
    if (variantError) return failure("Chưa lưu được thay đổi. Vui lòng thử lại.", 500);
    if (!variant) return failure("Nội dung hoặc phiên bản gửi lên không hợp lệ.", 400);
    const maxChars = variant.channel === "instagram" ? IG_LIMITS.captionChars : MAX_BODY_CHARS;
    if (countChars(body) > maxChars) {
      return failure(
        variant.channel === "instagram"
          ? `Caption Instagram tối đa ${IG_LIMITS.captionChars} ký tự.`
          : `Nội dung quá dài (tối đa ${MAX_BODY_CHARS} ký tự).`,
        400,
      );
    }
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

