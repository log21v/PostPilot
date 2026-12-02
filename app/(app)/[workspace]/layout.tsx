import type { ReactNode } from "react";
import { Suspense } from "react";
import { connection } from "next/server";
import { WorkspaceNav } from "./_components/WorkspaceNav";
import { myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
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
  try {
    await requireWorkspace(workspace);
  } catch (error) {
    if (error instanceof ForbiddenError) return <main>Bạn không có quyền truy cập thương hiệu này.</main>;
    throw error;
  }
  const workspaces = await myWorkspaces();
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <WorkspaceNav workspace={workspace} workspaces={workspaces} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 has-[[data-full-bleed-workspace]]:max-w-none has-[[data-full-bleed-workspace]]:p-0">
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
