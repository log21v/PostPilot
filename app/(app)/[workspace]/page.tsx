import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { ForbiddenError } from "@/lib/auth/membership";

async function WorkspaceRedirect({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  // Supabase Auth gọi Date.now() khi tải phiên; buộc render lúc request.
  await connection();
  try {
    await requireWorkspace(workspace);
  } catch (error) {
    if (error instanceof ForbiddenError) return null;
    throw error;
  }

  return redirect(`/${workspace}/tao-noi-dung`);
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
