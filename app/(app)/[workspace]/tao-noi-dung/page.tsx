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

  return <CreateContentFlow data={data} />;
}

export default function CreateContentPage({
  params,
}: PageProps<"/[workspace]/tao-noi-dung">) {
  return (
    <Suspense
      fallback={<div className="min-h-[200px] bg-background" />}
    >
      <CreateContentBody params={params} />
    </Suspense>
  );
}
