import { Suspense } from "react";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { createAdminClient } from "@/lib/supabase/server";
import { SettingsTabs } from "./_components/SettingsTabs";

async function SettingsBody({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace: slug } = await params;
  const member = await requireWorkspace(slug);
  const db = createAdminClient();
  const [workspace, profile, segments, documents] = await Promise.all([
    db.from("workspaces").select("name").eq("id", member.workspace_id).single(),
    db.from("brand_profiles").select("tone_of_voice,personality,do_words,dont_words,footer_text,preferred_publish_times")
      .eq("workspace_id", member.workspace_id).maybeSingle(),
    db.from("audience_segments").select("code,name,description").eq("workspace_id", member.workspace_id).order("code"),
    db.from("knowledge_documents").select("id,type,title,engagement_score,reach,likes,comments,shares,saves,sentiment")
      .eq("workspace_id", member.workspace_id).order("created_at", { ascending: false }),
  ]);
  if (workspace.error || profile.error || segments.error || documents.error) {
    throw new Error("Không tải được cài đặt thương hiệu.");
  }
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">Cài đặt</h1>
        <p className="mt-2 text-body text-muted-foreground">
          Giọng văn, nhóm khách và kho tri thức của {workspace.data.name}.
        </p>
      </header>
      <SettingsTabs slug={slug} canEdit={member.role === "admin" || member.role === "reviewer"}
        profile={profile.data} segments={segments.data ?? []} documents={documents.data ?? []} />
    </div>
  );
}

export default function SettingsPage({ params }: PageProps<"/[workspace]/cai-dat">) {
  return (
    <Suspense fallback={<div className="min-h-[200px] rounded-card bg-surface" />}>
      <SettingsBody params={params} />
    </Suspense>
  );
}
