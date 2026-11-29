import { Suspense } from "react";
import { getSettings } from "../_demo/data";
import { SettingsTabs } from "./_components/SettingsTabs";

async function SettingsBody({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const data = getSettings(workspace);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Cài đặt
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Thiết lập giọng văn, nhóm khách, kênh đăng và thành viên cho{" "}
          {data.workspaceName}.
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          Mẫu giao diện, chưa nối dữ liệu thật
        </p>
      </header>

      <SettingsTabs data={data} />
    </div>
  );
}

export default function SettingsPage({
  params,
}: PageProps<"/[workspace]/cai-dat">) {
  return (
    <Suspense
      fallback={<div className="min-h-[200px] rounded-card bg-surface" />}
    >
      <SettingsBody params={params} />
    </Suspense>
  );
}
