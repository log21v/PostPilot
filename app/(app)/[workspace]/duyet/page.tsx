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
  const workspaceName = (await myWorkspaces()).find(item => item.slug === workspace)?.name ?? "thương hiệu này";
  const review = await readReview(membership, itemId);
  return <section className="flex flex-col gap-6">
    <header>
      <h1 className="text-page font-semibold">Chờ duyệt</h1>
      <p className="mt-2 text-body text-muted-foreground">
        Xem lại bản nháp của {workspaceName} trước khi duyệt.
      </p>
    </header>
    {review ? <ApprovalView key={review.id} workspace={workspace} review={review}
      canApprove={canApprove(membership.role)} />
      : <p>Thương hiệu này chưa có bài để duyệt.</p>}
  </section>;
}

export default function ApprovalPage(props: PageProps<"/[workspace]/duyet">) {
  return <Suspense fallback={<p>Đang tải bài…</p>}><ApprovalBody {...props} /></Suspense>;
}
