import { Suspense } from "react";
import { connection } from "next/server";
import { myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
import { readReview } from "@/lib/approval/read";
import { canApprove } from "@/lib/approval/status";
import { ApprovalView } from "./_components/ApprovalView";

async function ApprovalBody({ params, searchParams }: PageProps<"/[workspace]/duyet">) {
  const [{ workspace }, resolvedSearch] = await Promise.all([params, searchParams]);
  const rawItem = resolvedSearch.item;
  const itemId = typeof rawItem === "string" ? rawItem : Array.isArray(rawItem) ? rawItem[0] : undefined;
  // Supabase Auth gọi Date.now() khi tải phiên; buộc render lúc request.
  await connection();
  let membership;
  try {
    membership = await requireWorkspace(workspace);
  } catch (error) {
    if (error instanceof ForbiddenError) return <p>Bạn không có quyền xem bài của thương hiệu này.</p>;
    throw error;
  }
  const workspaceName = (await myWorkspaces()).find((item) => item.slug === workspace)?.name ?? "thương hiệu này";
  const review = await readReview(membership, itemId);

  if (!review) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-border bg-surface p-5">
        <header className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-page font-semibold text-foreground">Chờ duyệt</h1>
          <span className="text-caption text-muted-foreground">{workspaceName}</span>
        </header>
        <p className="text-body text-muted-foreground">Thương hiệu này chưa có bài để duyệt.</p>
      </section>
    );
  }

  return (
    <ApprovalView
      key={review.id}
      workspace={workspace}
      workspaceName={workspaceName}
      review={review}
      canApprove={canApprove(membership.role)}
    />
  );
}

export default function ApprovalPage(props: PageProps<"/[workspace]/duyet">) {
  return (
    <Suspense fallback={<p className="p-4 text-body text-muted-foreground">Đang tải bài…</p>}>
      <ApprovalBody {...props} />
    </Suspense>
  );
}
