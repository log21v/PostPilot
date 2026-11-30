// Vercel: Server Function gọi Gemini của màn này có thể chạy tới ~190 giây (4 lần thử × 45 giây).
export const maxDuration = 300;

import { Suspense } from "react";
import { getCreateFlow } from "../_demo/data";
import { CreateContentFlow } from "./_components/CreateContentFlow";

async function CreateContentBody({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const data = getCreateFlow(workspace);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Tạo bài mới
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Soạn nội dung cho thương hiệu {data.workspaceName}.
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          Mẫu giao diện, chưa nối dữ liệu thật
        </p>
      </header>

      <CreateContentFlow data={data} />
    </div>
  );
}

export default function CreateContentPage({
  params,
}: PageProps<"/[workspace]/tao-noi-dung">) {
  return (
    <Suspense
      fallback={<div className="min-h-[200px] rounded-card bg-surface" />}
    >
      <CreateContentBody params={params} />
    </Suspense>
  );
}
