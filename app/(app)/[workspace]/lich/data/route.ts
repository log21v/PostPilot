import { NextResponse, type NextRequest } from "next/server";
import { ForbiddenError } from "@/lib/auth/membership";
import { myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
import { loadWorkspacePlanFeed } from "@/lib/platform-feed";
import {
  getCalendarRange,
  getTodayVnDate,
  parseCalendarDateParam,
  parseCalendarViewParam,
} from "@/lib/scheduler/calendar";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ workspace: string }> },
) {
  const { workspace } = await context.params;
  let membership;
  try {
    membership = await requireWorkspace(workspace);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return NextResponse.json(
        { message: "Bạn chưa có quyền xem kế hoạch của thương hiệu này." },
        { status: 403 },
      );
    }
    throw error;
  }

  const searchParams = request.nextUrl.searchParams;
  const todayVn = getTodayVnDate();
  const view = parseCalendarViewParam(searchParams.get("view") ?? undefined, "week");
  const anchorDate = parseCalendarDateParam(
    searchParams.get("date") ?? undefined,
    todayVn,
    searchParams.get("month") ?? undefined,
  );
  const bypassCache = searchParams.get("refresh") === "1";

  const range = getCalendarRange(view, anchorDate);
  const workspaceName =
    (await myWorkspaces()).find((item) => item.slug === workspace)?.name ?? "thương hiệu này";

  const feed = await loadWorkspacePlanFeed({
    workspaceId: membership.workspace_id,
    workspaceSlug: workspace,
    workspaceName,
    userId: membership.user_id,
    startUtcIso: range.startUtcIso,
    endUtcIso: range.endUtcIso,
    bypassCache,
  });

  return NextResponse.json(feed, {
    headers: { "Cache-Control": "no-store" },
  });
}
