// Vercel: Server Function gọi Gemini của màn này có thể chạy tới ~190 giây (4 lần thử × 45 giây).
export const maxDuration = 300;

import { Suspense } from "react";
import { connection } from "next/server";
import { loadDraftForEdit, type EditableDraftPayload } from "@/lib/approval/editDraft";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { getCreateFlow } from "../_demo/data";
import { CreateContentFlow } from "./_components/CreateContentFlow";

async function CreateContentBody({
  params,
  searchParams,
}: PageProps<"/[workspace]/tao-noi-dung">) {
  const [{ workspace }, resolvedSearch] = await Promise.all([params, searchParams]);
  const data = getCreateFlow(workspace);

  const rawEdit = resolvedSearch.edit;
  const editItemId =
    typeof rawEdit === "string"
      ? rawEdit.trim()
      : Array.isArray(rawEdit)
        ? (rawEdit[0]?.trim() ?? "")
        : "";

  let initialEditDraft: EditableDraftPayload | null = null;
  let editLoadError: string | null = null;

  if (editItemId) {
    await connection();
    try {
      const membership = await requireWorkspace(workspace);
      const loaded = await loadDraftForEdit(membership, editItemId);
      if (loaded.ok) {
        initialEditDraft = loaded.draft;
      } else {
        editLoadError = loaded.error;
      }
    } catch (error) {
      if (error instanceof ForbiddenError) {
        editLoadError = "Bạn không có quyền sửa bài trong thương hiệu này.";
      } else {
        editLoadError = "Không tải được bài viết cần sửa. Vui lòng thử lại.";
      }
    }
  }

  return (
    <CreateContentFlow
      key={initialEditDraft ? `edit-${initialEditDraft.contentItemId}` : "create-new"}
      data={data}
      initialEditDraft={initialEditDraft}
      editLoadError={editLoadError}
    />
  );
}

export default function CreateContentPage(
  props: PageProps<"/[workspace]/tao-noi-dung">,
) {
  return (
    <Suspense
      fallback={<div className="min-h-[200px] bg-background" />}
    >
      <CreateContentBody {...props} />
    </Suspense>
  );
}
