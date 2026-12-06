import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { cancelItemSchedule, ScheduleError, scheduleItem } from "@/lib/scheduler/schedule";

type Context = RouteContext<"/[workspace]/duyet/[itemId]/schedule">;

const SchedulePayloadSchema = z.object({
  scheduledAt: z.string().trim().min(1, "Vui lòng chọn ngày giờ đăng."),
  tiktokPrivacyLevel: z.string().trim().min(1).optional(),
});

function isValidOrigin(request: Request): boolean {
  return request.headers.get("origin") === new URL(request.url).origin;
}

export async function POST(request: Request, context: Context) {
  const { workspace, itemId } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return Response.json(
        { message: "Chỉ người duyệt hoặc quản trị mới có thể hẹn giờ đăng bài." },
        { status: 403 },
      );
    }
    throw error;
  }

  if (
    !z.uuid().safeParse(itemId).success ||
    !isValidOrigin(request) ||
    !request.headers.get("content-type")?.startsWith("application/json")
  ) {
    return Response.json({ message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "Dữ liệu hẹn giờ không hợp lệ." }, { status: 400 });
  }

  const parsed = SchedulePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { message: parsed.error.issues[0]?.message ?? "Vui lòng chọn ngày giờ đăng hợp lệ." },
      { status: 400 },
    );
  }

  try {
    const result = await scheduleItem(member.workspace_id, itemId, member.user_id, {
      scheduledAt: parsed.data.scheduledAt,
      tiktokPrivacyLevel: parsed.data.tiktokPrivacyLevel,
    });
    return Response.json(
      {
        ok: true,
        scheduledAt: result.scheduledAt,
        scheduledAtLabel: result.scheduledAtLabel,
        vnInputValue: result.vnInputValue,
        count: result.count,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ScheduleError) {
      return Response.json(
        { message: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    return Response.json(
      { message: "Chưa lưu được lịch đăng. Vui lòng thử lại sau." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function DELETE(request: Request, context: Context) {
  const { workspace, itemId } = await context.params;
  let member;
  try {
    member = await requireWorkspace(workspace, ["reviewer", "admin"]);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return Response.json(
        { message: "Chỉ người duyệt hoặc quản trị mới có thể hủy lịch đăng." },
        { status: 403 },
      );
    }
    throw error;
  }

  if (!z.uuid().safeParse(itemId).success || !isValidOrigin(request)) {
    return Response.json({ message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  try {
    const result = await cancelItemSchedule(member.workspace_id, itemId, member.user_id);
    return Response.json(
      { ok: true, cancelledCount: result.cancelledCount },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ScheduleError) {
      return Response.json(
        { message: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    return Response.json(
      { message: "Chưa hủy được lịch đăng. Vui lòng thử lại sau." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
