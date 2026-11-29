import { Suspense } from "react";
import { getSchedule } from "../_demo/data";
import { ScheduleView } from "./_components/ScheduleView";

async function ScheduleBody({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const data = getSchedule(workspace);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Lịch đăng
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Hẹn giờ đăng bài và theo dõi lịch tháng của {data.workspaceName}.
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          Mẫu giao diện, chưa nối dữ liệu thật
        </p>
      </header>

      <ScheduleView data={data} />
    </div>
  );
}

export default function SchedulePage({
  params,
}: PageProps<"/[workspace]/lich">) {
  return (
    <Suspense
      fallback={<div className="min-h-[200px] rounded-card bg-surface" />}
    >
      <ScheduleBody params={params} />
    </Suspense>
  );
}
