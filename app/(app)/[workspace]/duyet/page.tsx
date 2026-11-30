import { requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
import { Suspense } from "react";
import { getApproval } from "../_demo/data";
import { ApprovalView } from "./_components/ApprovalView";

async function ApprovalBody({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  let membership;
  try { membership = await requireWorkspace(workspace); } catch (error) {
    if (error instanceof ForbiddenError) return null;
    throw error;
  }
  const data = getApproval(workspace);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Chờ duyệt
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Xem lại bản nháp của {data.workspaceName} trước khi gửi duyệt.
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          Mẫu giao diện, chưa nối dữ liệu thật
        </p>
      </header>

      <ApprovalView data={data} canApprove={membership.role === "reviewer" || membership.role === "admin"} />
    </div>
  );
}

export default function ApprovalPage({
  params,
}: PageProps<"/[workspace]/duyet">) {
  return (
    <Suspense
      fallback={<div className="min-h-[200px] rounded-card bg-surface" />}
    >
      <ApprovalBody params={params} />
    </Suspense>
  );
}
