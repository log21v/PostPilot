import { Suspense } from "react";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { loadStoredBusinessProfile, type StoredBusinessProfile } from "@/lib/pipeline/workspaceBrand";
import { createAdminClient } from "@/lib/supabase/server";
import { getSettings } from "../_demo/data";
import { BusinessProfilePanel } from "./_components/BusinessProfilePanel";
import { SettingsTabs } from "./_components/SettingsTabs";

async function SettingsBody({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const data = getSettings(workspace);
  const member = await requireWorkspace(workspace);

  // Hồ sơ doanh nghiệp: đọc theo workspace_id của Membership. Lỗi đọc (vd chưa chạy migration 0011) → hồ sơ rỗng.
  let stored: StoredBusinessProfile = {
    input: null,
    ai: null,
    status: "none",
    model: null,
    generatedAt: null,
    confirmedAt: null,
  };
  let imageUrls: Record<string, string> = {};
  try {
    stored = await loadStoredBusinessProfile(createAdminClient(), member.workspace_id);
    const ids = [
      ...(stored.input?.logoAssetId ? [stored.input.logoAssetId] : []),
      ...(stored.input?.referenceAssetIds ?? []),
    ];
    if (ids.length > 0) {
      imageUrls = Object.fromEntries(await getSignedMediaUrls(member.user_id, member.workspace_id, ids));
    }
  } catch {
    // Giữ hồ sơ rỗng; người dùng vẫn nhập được.
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">
          Cài đặt
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Hồ sơ doanh nghiệp, kênh đăng và thành viên cho{" "}
          {data.workspaceName}.
        </p>
      </header>

      <SettingsTabs
        data={data}
        profileContent={
          <BusinessProfilePanel
            workspace={workspace}
            workspaceName={data.workspaceName}
            canEdit={member.role === "admin" || member.role === "editor"}
            initialInput={stored.input}
            initialProfile={stored.ai}
            initialStatus={stored.status}
            confirmedAt={stored.confirmedAt}
            imageUrls={imageUrls}
          />
        }
      />
    </div>
  );
}

export default function SettingsPage({
  params,
}: PageProps<"/[workspace]/cai-dat">) {
  return (
    <Suspense
      fallback={<div className="min-h-[200px] rounded-card bg-surface" />}
    >
      <SettingsBody params={params} />
    </Suspense>
  );
}
