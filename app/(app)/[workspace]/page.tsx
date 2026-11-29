import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DEMO_DEFAULT_WORKSPACE, isDemoWorkspace } from "./_demo/data";

async function WorkspaceRedirect({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const activeWorkspace = isDemoWorkspace(workspace)
    ? workspace
    : DEMO_DEFAULT_WORKSPACE;

  return redirect(`/${activeWorkspace}/tao-noi-dung`);
}

export default function WorkspaceIndexPage({
  params,
}: PageProps<"/[workspace]">) {
  return (
    <Suspense fallback={null}>
      <WorkspaceRedirect params={params} />
    </Suspense>
  );
}
