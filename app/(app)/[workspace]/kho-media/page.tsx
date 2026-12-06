import { Suspense } from "react";
import Image from "next/image";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { createAdminClient } from "@/lib/supabase/server";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { Card, Notice } from "@/components/ui";
import { ImageUpload } from "./_components/ImageUpload";

async function MediaBody({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace: slug } = await params;
  const member = await requireWorkspace(slug);
  const db = createAdminClient();
  const { data: assets, error } = await db.from("assets")
    .select("id,mime_type,kind,storage_path,created_at")
    .eq("workspace_id", member.workspace_id)
    .order("created_at", { ascending: false }).limit(30);
  if (error) {
    return (
      <Notice
        tone="action"
        title="Chưa tải được kho ảnh"
        description="Bạn tải lại trang hoặc thử lại sau ít phút."
      />
    );
  }
  const assetList = assets ?? [];
  let signedUrls = new Map<string, string>();
  if (assetList.length > 0) {
    try {
      signedUrls = await getSignedMediaUrls(
        member.user_id,
        member.workspace_id,
        assetList.map((asset) => asset.id),
        3600
      );
    } catch {
      signedUrls = new Map();
    }
  }
  const pictures = assetList.map((asset) => {
    const signedUrl = signedUrls.get(asset.id);
    return signedUrl ? { ...asset, signedUrl } : null;
  });
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">Kho ảnh</h1>
        <p className="mt-2 text-body text-muted-foreground">Ảnh gốc lưu riêng theo thương hiệu; chỉ thành viên mới xem được.</p>
      </header>
      <Card title="Tải ảnh lên"><ImageUpload slug={slug} /></Card>
      <Card title="Ảnh đã lưu">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pictures.filter(p => p !== null).map(p => (
            <div key={p.id} className="overflow-hidden rounded-control border border-border">
              <Image src={p.signedUrl} alt="Ảnh trong kho riêng" width={400} height={400}
                unoptimized className="h-48 w-full object-cover" />
              <p className="px-4 py-3 text-caption text-muted-foreground">
                {p.kind !== "edited"
                  ? "Ảnh gốc"
                  : String(p.storage_path ?? "").endsWith("-fb.jpg")
                    ? "Bản cho Facebook"
                    : "Bản cho Instagram"}
              </p>
            </div>
          ))}
          {pictures.every(p => p === null) && (
            <p className="col-span-full text-body text-muted-foreground">Chưa có ảnh nào.</p>
          )}
        </div>
      </Card>
    </div>
  );
}

export default function MediaPage({ params }: PageProps<"/[workspace]/kho-media">) {
  return <Suspense fallback={<div className="min-h-[200px] rounded-card bg-surface" />}>
    <MediaBody params={params} />
  </Suspense>;
}
