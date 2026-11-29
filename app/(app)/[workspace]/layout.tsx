import type { ReactNode } from "react";
import { Suspense } from "react";
import { WorkspaceNav } from "./_components/WorkspaceNav";
import {
  DEMO_DEFAULT_WORKSPACE,
  DEMO_WORKSPACES,
  isDemoWorkspace,
} from "./_demo/data";

export function generateStaticParams() {
  return DEMO_WORKSPACES.map((item) => ({ workspace: item.slug }));
}

async function WorkspaceShell({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const activeWorkspace = isDemoWorkspace(workspace)
    ? workspace
    : DEMO_DEFAULT_WORKSPACE;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <WorkspaceNav workspace={activeWorkspace} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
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
