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
    .select("id,mime_type,kind,storage_path,duration_seconds,thumbnail_asset_id,created_at")
    .eq("workspace_id", member.workspace_id)
    .order("created_at", { ascending: false }).limit(30);
  if (error) {
    return (
      <Notice
        tone="action"
        title="Chưa tải được kho ảnh và video"
        description="Bạn tải lại trang hoặc thử lại sau ít phút."
      />
    );
  }
  const assetList = assets ?? [];
  const signIds = [
    ...new Set([
      ...assetList.map((asset) => asset.id),
      ...assetList
        .map((asset) => (typeof asset.thumbnail_asset_id === "string" ? asset.thumbnail_asset_id : null))
        .filter((id): id is string => Boolean(id)),
    ]),
  ];
  let signedUrls = new Map<string, string>();
  if (signIds.length > 0) {
    try {
      signedUrls = await getSignedMediaUrls(
        member.user_id,
        member.workspace_id,
        signIds,
        3600
      );
    } catch {
      signedUrls = new Map();
    }
  }
  const mediaItems = assetList.map((asset) => {
    const signedUrl = signedUrls.get(asset.id);
    if (!signedUrl) return null;
    const isVideo =
      asset.kind === "video" ||
      (typeof asset.mime_type === "string" && asset.mime_type.startsWith("video/"));
    const posterUrl =
      typeof asset.thumbnail_asset_id === "string"
        ? (signedUrls.get(asset.thumbnail_asset_id) ?? null)
        : null;
    return { ...asset, signedUrl, isVideo, posterUrl };
  });
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-page font-semibold text-foreground">Kho ảnh &amp; video</h1>
        <p className="mt-2 text-body text-muted-foreground">Ảnh và video gốc lưu riêng theo thương hiệu; chỉ thành viên mới xem được.</p>
      </header>
      <Card title="Tải ảnh lên"><ImageUpload slug={slug} /></Card>
      <Card title="Ảnh và video đã lưu">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {mediaItems.filter((p) => p !== null).map((p) => (
            <div key={p.id} className="overflow-hidden rounded-control border border-border">
              {p.isVideo ? (
                <video
                  src={p.signedUrl}
                  poster={p.posterUrl ?? undefined}
                  controls
                  playsInline
                  preload="metadata"
                  className="h-48 w-full bg-black object-contain"
                />
              ) : (
                <Image src={p.signedUrl} alt="Ảnh trong kho riêng" width={400} height={400}
                  unoptimized className="h-48 w-full object-cover" />
              )}
              <p className="px-4 py-3 text-caption text-muted-foreground">
                {p.isVideo
                  ? typeof p.duration_seconds === "number" && p.duration_seconds > 0
                    ? `Video (${Math.round(p.duration_seconds)} giây)`
                    : "Video"
                  : p.kind !== "edited"
                    ? "Ảnh gốc"
                    : String(p.storage_path ?? "").endsWith("-fb.jpg")
                      ? "Bản cho Facebook"
                      : "Bản cho Instagram"}
              </p>
            </div>
          ))}
          {mediaItems.every((p) => p === null) && (
            <p className="col-span-full text-body text-muted-foreground">Chưa có ảnh hay video nào.</p>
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
