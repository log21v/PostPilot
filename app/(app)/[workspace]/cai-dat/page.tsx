import Link from "next/link";
import { Suspense } from "react";
import { Notice } from "@/components/ui";
import { ForbiddenError } from "@/lib/auth/membership";
import { myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { loadStoredBusinessProfile, type StoredBusinessProfile } from "@/lib/pipeline/workspaceBrand";
import { createAdminClient } from "@/lib/supabase/server";
import { getSettings } from "../_demo/data";
import { BusinessProfilePanel } from "./_components/BusinessProfilePanel";
import { ChannelsPanel, type ChannelStatusView } from "./_components/ChannelsPanel";
import { MembersPanel, type MemberView } from "./_components/MembersPanel";
import { SettingsTabs } from "./_components/SettingsTabs";
import { loadChannelStatuses, loadMembers } from "./members";

async function SettingsBody({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  const data = getSettings(workspace);
  // Long 07/12: chỉ Admin vào Cài đặt (Biên tập viên chỉ viết bài và xem kế hoạch).
  let member;
  try {
    member = await requireWorkspace(workspace, ["admin"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <div data-full-bleed-workspace className="w-full px-4 py-4 sm:px-6 lg:px-8">
          <Notice
            tone="action"
            title="Bạn không có quyền xem trang này"
            description="Chỉ quản trị viên mới vào được mục Cài đặt. Cần đổi hồ sơ, kênh đăng hay thành viên thì nhờ quản trị viên của thương hiệu."
            action={
              <Link
                href={`/${workspace}/duyet`}
                className="inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-3.5 py-1.5 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Về Quản lý nội dung
              </Link>
            }
          />
        </div>
      );
    }
    throw err;
  }

  // Tên thật của thương hiệu (thương hiệu mới tạo không có trong dữ liệu mẫu).
  const workspaceName = (await myWorkspaces()).find((w) => w.slug === workspace)?.name ?? data.workspaceName;

  // Hồ sơ doanh nghiệp: đọc theo workspace_id của Membership. Lỗi đọc (vd chưa chạy migration 0014) → hồ sơ rỗng.
  // Link xem logo (ký tạm).
  let stored: StoredBusinessProfile = {
    input: null,
    ai: null,
    status: "none",
    model: null,
    generatedAt: null,
    confirmedAt: null,
  };
  let imageUrls: Record<string, string> = {};
  // Kết nối nền tảng: trạng thái thật từ channel_connections (Facebook, Instagram, TikTok).
  let channels: ChannelStatusView[] = (["facebook", "instagram", "tiktok"] as const).map((channel) => ({
    channel,
    connected: false,
    accountName: null,
    expired: false,
    shared: false,
    sourceWorkspaceName: null,
  }));
  try {
    channels = await loadChannelStatuses(createAdminClient(), member.workspace_id);
  } catch {
    // Không đọc được thì hiện "Chưa kết nối".
  }
  let members: MemberView[] = [];
  try {
    members = (await loadMembers(createAdminClient(), member.workspace_id, member.user_id)).map(
      ({ membershipId, email, role, isSelf }) => ({ membershipId, email, role, isSelf }),
    );
  } catch {
    // Không đọc được thì hiện danh sách rỗng; vẫn thêm được thành viên.
  }
  try {
    stored = await loadStoredBusinessProfile(createAdminClient(), member.workspace_id);
    const ids = stored.input?.logoAssetId ? [stored.input.logoAssetId] : [];
    if (ids.length > 0) {
      imageUrls = Object.fromEntries(await getSignedMediaUrls(member.user_id, member.workspace_id, ids));
    }
  } catch {
    // Giữ hồ sơ rỗng; người dùng vẫn nhập được.
  }

  return (
    <div
      data-full-bleed-workspace
      className="flex w-full flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8"
    >
      <header className="min-w-0">
        <h1 className="text-page font-semibold text-foreground">
          Cài đặt
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">
          Hồ sơ doanh nghiệp, kênh đăng và thành viên cho{" "}
          {workspaceName}.
        </p>
      </header>

      <SettingsTabs
        channelsContent={<ChannelsPanel workspace={workspace} channels={channels} />}
        membersContent={<MembersPanel workspace={workspace} members={members} />}
        profileContent={
          <BusinessProfilePanel
            workspace={workspace}
            workspaceName={workspaceName}
            canEdit={member.role === "admin"}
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
      fallback={
        <div data-full-bleed-workspace className="w-full px-4 py-4 sm:px-6 lg:px-8">
          <div className="min-h-[200px] rounded-card border border-border bg-surface p-5 text-body text-muted-foreground">
            Đang tải cài đặt…
          </div>
        </div>
      }
    >
      <SettingsBody params={params} />
    </Suspense>
  );
}
