import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Quản lý nội dung · PostPilot",
};
import { Notice } from "@/components/ui";
import { myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
import { readReview } from "@/lib/approval/read";
import { readDraftsList } from "@/lib/approval/readList";
import { canApprove } from "@/lib/approval/status";
import { DraftsBoard } from "./_components/DraftsBoard";

async function ApprovalBody({ params, searchParams }: PageProps<"/[workspace]/duyet">) {
  const [{ workspace }, resolvedSearch] = await Promise.all([params, searchParams]);
  const rawItem = resolvedSearch.item;
  const itemId =
    typeof rawItem === "string"
      ? rawItem
      : Array.isArray(rawItem)
        ? rawItem[0]
        : undefined;
  // Supabase Auth gọi Date.now() khi tải phiên; buộc render lúc request.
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

  const [workspaces, items, initialReview] = await Promise.all([
    myWorkspaces(),
    readDraftsList(membership),
    itemId ? readReview(membership, itemId).catch(() => null) : Promise.resolve(null),
  ]);
  const workspaceName =
    workspaces.find((item) => item.slug === workspace)?.name ?? "thương hiệu này";

  return (
    <DraftsBoard
      workspace={workspace}
      workspaceName={workspaceName}
      items={items}
      initialReview={initialReview}
      canApprove={canApprove(membership.role)}
    />
  );
}

export default function ApprovalPage(props: PageProps<"/[workspace]/duyet">) {
  return (
    <Suspense fallback={<p className="p-4 text-body text-muted-foreground">Đang tải Quản lý nội dung…</p>}>
      <ApprovalBody {...props} />
    </Suspense>
  );
}
