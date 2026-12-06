import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Notice } from "@/components/ui";
import { canApprove } from "@/lib/approval/status";
import { ForbiddenError } from "@/lib/auth/membership";
import { myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
import { listWorkspaceScheduleByMonth } from "@/lib/scheduler/schedule";
import { getCurrentVnYearMonth } from "@/lib/scheduler/time";
import { ScheduleView } from "./_components/ScheduleView";

const MONTH_PARAM_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

function parseMonthParam(
  raw: string | string[] | undefined,
  fallback: { year: number; month: number },
): { year: number; month: number } {
  const value = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : "";
  const match = MONTH_PARAM_RE.exec(value.trim());
  if (!match) return fallback;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 2020 || year > 2100) return fallback;
  return { year, month };
}

async function ScheduleBody({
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

  const todayVn = getCurrentVnYearMonth();
  const { year, month } = parseMonthParam(resolvedSearch.month, todayVn);
  const data = await listWorkspaceScheduleByMonth(
    membership.workspace_id,
    workspace,
    workspaceName,
    year,
    month,
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-page font-semibold text-foreground">Lịch đăng</h1>
          <p className="mt-1 text-body text-muted-foreground">
            Theo dõi và quản lý các bài đã hẹn giờ đăng của {data.workspaceName} (giờ Việt Nam).
          </p>
        </div>
        <Link
          href={`/${encodeURIComponent(workspace)}/duyet`}
          className="inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-4 text-body font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Đi tới màn Duyệt để hẹn bài mới
        </Link>
      </header>

      <ScheduleView
        key={`${data.year}-${data.month}`}
        data={data}
        todayVn={todayVn}
        canManage={canApprove(membership.role)}
      />
    </div>
  );
}

export default function SchedulePage(props: PageProps<"/[workspace]/lich">) {
  return (
    <Suspense
      fallback={<div className="min-h-[240px] rounded-card border border-border bg-surface p-5 text-body text-muted-foreground">Đang tải lịch đăng…</div>}
    >
      <ScheduleBody {...props} />
    </Suspense>
  );
}
