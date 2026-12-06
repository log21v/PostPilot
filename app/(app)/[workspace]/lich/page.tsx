import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Notice } from "@/components/ui";
import { canApprove } from "@/lib/approval/status";
import { ForbiddenError } from "@/lib/auth/membership";
import { myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
import {
  loadWorkspacePlanFeed,
  parseContentTypeFilterParam,
  parsePlatformFilterParam,
} from "@/lib/platform-feed";
import {
  getCalendarRange,
  getTodayVnDate,
  parseCalendarDateParam,
  parseCalendarViewParam,
} from "@/lib/scheduler/calendar";
import { ScheduleView } from "./_components/ScheduleView";

export const metadata: Metadata = {
  title: "Kế hoạch — PostPilot",
};

async function PlanBody({
  params,
  searchParams,
}: PageProps<"/[workspace]/lich">) {
  const [{ workspace }, resolvedSearch] = await Promise.all([params, searchParams]);
  await connection();

  let membership;
  try {
    membership = await requireWorkspace(workspace);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return (
        <Notice
          tone="action"
          title="Bạn chưa có quyền vào thương hiệu này"
          description="Hãy chọn thương hiệu khác hoặc liên hệ quản trị viên để được cấp quyền."
          action={
            <Link
              href="/dang-nhap"
              className="inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-3.5 py-1.5 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Về trang chủ
            </Link>
          }
        />
      );
    }
    throw error;
  }

  const workspaceName =
    (await myWorkspaces()).find((item) => item.slug === workspace)?.name ?? "thương hiệu này";

  const todayVn = getTodayVnDate();
  // Tương thích ngược nếu đường dẫn cũ dùng ?month=YYYY-MM
  const hasMonthOnly = !resolvedSearch.date && Boolean(resolvedSearch.month);
  const view = parseCalendarViewParam(resolvedSearch.view, hasMonthOnly ? "month" : "week");
  const anchorDate = parseCalendarDateParam(
    resolvedSearch.date,
    todayVn,
    resolvedSearch.month,
  );
  const platform = parsePlatformFilterParam(resolvedSearch.platform);
  const contentType = parseContentTypeFilterParam(resolvedSearch.type);

  const range = getCalendarRange(view, anchorDate);
  const initialFeed = await loadWorkspacePlanFeed({
    workspaceId: membership.workspace_id,
    workspaceSlug: workspace,
    workspaceName,
    userId: membership.user_id,
    startUtcIso: range.startUtcIso,
    endUtcIso: range.endUtcIso,
  });

  return (
    <div
      data-full-bleed-workspace
      className="flex w-full max-w-none flex-col gap-3 px-4 py-4 sm:px-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-page font-semibold text-foreground">Kế hoạch</h1>
          <p className="mt-0.5 text-caption text-muted-foreground">
            Xem trước các bài đã lên lịch và đã đăng của {workspaceName} trên Facebook, Instagram và TikTok.
          </p>
        </div>
        <Link
          href={`/${encodeURIComponent(workspace)}/duyet`}
          className="inline-flex min-h-touch shrink-0 items-center justify-center rounded-control border border-input bg-surface px-3.5 text-body font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Mở Quản lý nội dung để hẹn giờ bài mới
        </Link>
      </header>

      <ScheduleView
        initialFeed={initialFeed}
        initialView={view}
        initialDate={anchorDate}
        initialPlatform={platform}
        initialContentType={contentType}
        todayVn={todayVn}
        canManage={canApprove(membership.role)}
      />
    </div>
  );
}

export default function PlanPage(props: PageProps<"/[workspace]/lich">) {
  return (
    <Suspense
      fallback={
        <div
          data-full-bleed-workspace
          className="w-full max-w-none px-4 py-4 sm:px-6"
        >
          <div className="min-h-[240px] rounded-card border border-border bg-surface p-5 text-body text-muted-foreground">
            Đang tải kế hoạch…
          </div>
        </div>
      }
    >
      <PlanBody {...props} />
    </Suspense>
  );
}
