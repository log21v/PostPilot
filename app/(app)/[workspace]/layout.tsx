import type { ReactNode } from "react";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Notice } from "@/components/ui";
import { countPendingApprovals } from "@/lib/approval/read";
import { WorkspaceNav } from "./_components/WorkspaceNav";
import { myUserDisplayName, myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";
async function WorkspaceShell({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  // Supabase Auth gọi Date.now() khi tải phiên; buộc render lúc request để
  // không bị Next chặn prerender (cacheComponents).
  await connection();
  let membership;
  try {
    membership = await requireWorkspace(workspace);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return (
        <main className="mx-auto w-full max-w-2xl px-4 py-8">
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
        </main>
      );
    }
    throw error;
  }
  const [workspaces, pendingApprovalCount, userName] = await Promise.all([
    myWorkspaces(),
    countPendingApprovals(membership),
    myUserDisplayName(),
  ]);
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <WorkspaceNav
        workspace={workspace}
        workspaces={workspaces}
        pendingApprovalCount={pendingApprovalCount}
        isAdmin={membership.role === "admin"}
        userName={userName}
        userRole={membership.role}
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-3 sm:px-5 has-[[data-full-bleed-workspace]]:max-w-none has-[[data-full-bleed-workspace]]:p-0">
        {children}
      </main>
    </div>
  );
}

export default function WorkspaceLayout({
  children,
  params,
}: LayoutProps<"/[workspace]">) {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-background text-foreground" />}
    >
      <WorkspaceShell params={params}>{children}</WorkspaceShell>
    </Suspense>
  );
}
