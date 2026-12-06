// Người giữ: Thùy (C16, tab Kết quả). Giao diện trực quan kiểu Meta Business Suite ("Thông tin chi tiết" &
// "Bài viết và thước phim"), dùng bảng màu tối giản của PostPilot. Tự làm mới mỗi 60 giây khi tab đang mở;
// backend tự đồng bộ mỗi 10 phút qua cron.
import Link from "next/link";
import { Suspense } from "react";
import { Card, Notice, PlatformIcon } from "@/components/ui";
import { ForbiddenError } from "@/lib/auth/membership";
import { myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { loadStoredResults } from "@/lib/metrics/loadResults";
import { formatSyncNoteForDisplay } from "@/lib/metrics/tiktokMetrics";
import {
  CHANNEL_LABELS,
  FEW_POSTS_THRESHOLD,
  RANGE_OPTIONS,
  buildResultsView,
  formatCount,
  formatVnDateTime,
  formatVnTime,
  parseChannelFilter,
  parseRangeDays,
  shortDay,
  type ChannelFilter,
  type PostResultRow,
  type RangeDays,
} from "@/lib/metrics/summary";
import { createAdminClient } from "@/lib/supabase/server";
import { AutoRefresh } from "./_components/AutoRefresh";
import { InsightsDashboard } from "./_components/InsightsDashboard";
import { RefreshMetricsButton } from "./_components/RefreshMetricsButton";

const CHANNEL_FILTERS: { value: ChannelFilter; label: string }[] = [
  { value: "all", label: "Tất cả kênh" },
  { value: "facebook", label: "Facebook" },
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
];

function hrefFor(workspace: string, channel: ChannelFilter, days: RangeDays): string {
  const q = new URLSearchParams();
  if (channel !== "all") q.set("kenh", channel);
  if (days !== 28) q.set("ngay", String(days));
  const s = q.toString();
  return `/${workspace}/so-lieu${s ? `?${s}` : ""}`;
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={[
        "inline-flex min-h-touch items-center gap-1.5 rounded-control border px-3 py-1 text-caption font-semibold transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
      ].join(" ")}
    >
      {children}
    </Link>
  );
}

function PostTableRow({ row, imageUrl }: { row: PostResultRow; imageUrl: string | null }) {
  return (
    <tr className="border-b border-border last:border-b-0 hover:bg-background/60">
      <td className="min-w-[20rem] max-w-[30rem] px-4 py-3 align-top">
        <div className="flex items-start gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-control border border-border bg-background">
            {imageUrl ? (
              // Link ký tạm từ kho riêng (1 giờ), không qua tối ưu ảnh của Next.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="" className="size-full object-cover" />
            ) : (
              <PlatformIcon platform={row.channel} size={20} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-body font-semibold text-foreground" title={row.excerpt}>
              {row.excerpt}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-semibold text-foreground/80">
                <PlatformIcon platform={row.channel} size={13} />
                {CHANNEL_LABELS[row.channel]}
              </span>
              {row.isVideo && <span>· Video</span>}
              <span>· {formatVnDateTime(row.publishedAt)}</span>
            </div>
          </div>
        </div>
      </td>
      <td className="whitespace-nowrap px-3.5 py-3 text-right align-middle text-body font-semibold text-foreground">
        {formatCount(row.views)}
      </td>
      <td className="whitespace-nowrap px-3.5 py-3 text-right align-middle text-body text-foreground">
        {formatCount(row.reach)}
      </td>
      <td className="whitespace-nowrap px-3.5 py-3 text-right align-middle text-body font-semibold text-foreground">
        {formatCount(row.interactions)}
      </td>
      <td className="whitespace-nowrap px-3.5 py-3 text-right align-middle text-body text-foreground">
        {formatCount(row.comments)}
      </td>
      <td className="whitespace-nowrap px-3.5 py-3 text-right align-middle text-body text-foreground">
        {formatCount(row.shares)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right align-middle text-caption">
        {row.permalink ? (
          <a
            href={row.permalink}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            Xem bài ↗
          </a>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
    </tr>
  );
}

async function ResultsBody({ params, searchParams }: PageProps<"/[workspace]/so-lieu">) {
  const [{ workspace }, search] = await Promise.all([params, searchParams]);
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
            description="Chỉ quản trị viên mới xem được mục Kết quả. Liên hệ quản trị viên của thương hiệu nếu cần xem số liệu."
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

  const workspaceName = (await myWorkspaces()).find((w) => w.slug === workspace)?.name ?? "thương hiệu này";
  const channel = parseChannelFilter(search.kenh);
  const days = parseRangeDays(search.ngay);

  let stored;
  try {
    stored = await loadStoredResults(createAdminClient(), member.workspace_id);
  } catch {
    return (
      <div data-full-bleed-workspace className="w-full px-4 py-4 sm:px-6 lg:px-8">
        <Notice tone="action" title="Chưa tải được số liệu" description="Hãy tải lại trang sau ít phút." />
      </div>
    );
  }

  const view = buildResultsView({
    posts: stored.posts,
    snapshots: stored.snapshots,
    accountDaily: stored.accountDaily,
    channel,
    days,
    now: new Date(),
    tiktokStatsMissing: stored.tiktokStatsMissing,
  });

  // Ảnh đại diện từ kho riêng (chỉ ảnh; video hiện biểu tượng kênh).
  let imageUrls = new Map<string, string>();
  const assetIds = [
    ...new Set(view.posts.filter((p) => !p.isVideo && p.assetId).map((p) => p.assetId as string)),
  ];
  if (assetIds.length > 0) {
    try {
      imageUrls = await getSignedMediaUrls(member.user_id, member.workspace_id, assetIds);
    } catch {
      // Không có ảnh thì hiện biểu tượng kênh.
    }
  }

  const hasAnyContent = stored.posts.length > 0 || stored.accountDaily.length > 0;
  const latestSyncIso = stored.syncInfo.lastSyncedAt ?? view.lastCapturedAt;

  // Chỉ hiện banner thiếu quyền khi server thật sự nhận lỗi quyền (10, 200, 403)
  const deniedChannels = stored.syncInfo.permissionDeniedChannels.filter(
    (c) => channel === "all" || c === channel,
  );
  const rawSyncNote = formatSyncNoteForDisplay(stored.syncInfo.lastError);
  const isTikTokOnlyNote = Boolean(rawSyncNote && /^tiktok:/i.test(rawSyncNote));
  const displaySyncNote =
    rawSyncNote &&
    (!isTikTokOnlyNote || channel === "all" || channel === "tiktok") &&
    (deniedChannels.length === 0 || isTikTokOnlyNote)
      ? rawSyncNote
      : null;
  const rangeLabel = `${shortDay(view.rangeStartKey)} – ${shortDay(view.rangeEndKey)}`;

  return (
    <div data-full-bleed-workspace className="flex w-full flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8">
      <AutoRefresh intervalMs={60_000} />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-page font-semibold text-foreground">Kết quả</h1>
          <p className="mt-0.5 text-body text-muted-foreground">
            Thông tin chi tiết và hiệu quả bài đăng của {workspaceName}.
          </p>
          <p className="mt-1 text-caption text-muted-foreground">
            {latestSyncIso
              ? `Cập nhật lúc ${formatVnTime(latestSyncIso)} (tự cập nhật mỗi 10 phút)`
              : hasAnyContent
                ? "Chưa đồng bộ lần nào (tự cập nhật mỗi 10 phút)."
                : "Chưa có bài nào được đăng."}
          </p>
        </div>
        {hasAnyContent && <RefreshMetricsButton workspace={workspace} primary={!latestSyncIso} />}
      </header>

      {!hasAnyContent ? (
        <Notice
          tone="draft"
          title="Chưa có bài đã đăng"
          description="Đăng bài đầu tiên hoặc kết nối kênh để xem số liệu ở đây."
          action={
            <Link
              href={`/${workspace}/tao-noi-dung`}
              className="inline-flex min-h-touch items-center justify-center rounded-control bg-primary px-3.5 py-1.5 text-body font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              ＋ Tạo bài mới
            </Link>
          }
        />
      ) : (
        <>
          <nav aria-label="Lọc số liệu" className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {CHANNEL_FILTERS.map((f) => (
                <Chip key={f.value} href={hrefFor(workspace, f.value, days)} active={channel === f.value}>
                  {f.value !== "all" && (
                    <PlatformIcon platform={f.value} size={14} tone={channel === f.value ? "inverse" : "brand"} />
                  )}
                  {f.label}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {RANGE_OPTIONS.map((d) => (
                <Chip key={d} href={hrefFor(workspace, channel, d)} active={days === d}>
                  {d} ngày qua
                </Chip>
              ))}
            </div>
          </nav>

          {stored.schemaOutdated && (
            <Notice
              tone="waiting"
              title="Chưa lưu được số liệu mới"
              description="Hệ thống đang chờ cập nhật cấu trúc dữ liệu. Báo quản trị kiểm tra; số liệu cũ vẫn hiện bên dưới."
            />
          )}

          {deniedChannels.length > 0 && (
            <Notice
              tone="waiting"
              title="Cần cấp quyền read_insights / instagram_manage_insights"
              description={`Meta đang từ chối quyền đọc số liệu chuyên sâu cho ${deniedChannels
                .map((c) => CHANNEL_LABELS[c])
                .join(", ")}. Quản trị cần kết nối lại kênh và bật đủ quyền để xem lượt xem, tiếp cận và biểu đồ trang.`}
            />
          )}

          {displaySyncNote && (
            <p className="text-caption text-state-waiting">
              Ghi chú lần đồng bộ gần nhất: {displaySyncNote}
            </p>
          )}

          <section aria-labelledby="thong-tin-chi-tiet" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="thong-tin-chi-tiet" className="text-section font-semibold text-foreground">
                Thông tin chi tiết
              </h2>
              <span className="text-caption text-muted-foreground">{rangeLabel} · Bấm thẻ để xem biểu đồ</span>
            </div>

            <InsightsDashboard kpis={view.kpis} rangeLabel={rangeLabel} />

            {view.fewPosts && view.totals.posts > 0 && (
              <p className="text-caption text-muted-foreground">
                Mới có {view.totals.posts} bài trong khoảng này (dưới {FEW_POSTS_THRESHOLD} bài): số liệu chỉ để theo dõi, chưa đủ để so sánh hay kết luận.
              </p>
            )}
          </section>

          {channel === "all" && view.byChannel.length > 1 && (
            <section aria-labelledby="theo-kenh" className="flex flex-col gap-3">
              <h2 id="theo-kenh" className="text-section font-semibold text-foreground">
                Theo kênh
              </h2>
              <Card padding="none" className="overflow-x-auto">
                <table className="w-full min-w-[36rem] text-left text-caption">
                  <thead className="bg-background/60 text-muted-foreground">
                    <tr className="border-b border-border">
                      <th scope="col" className="px-4 py-2.5 font-semibold">Kênh</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Bài</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Lượt xem</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Tiếp cận</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Tương tác</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Bình luận</th>
                      <th scope="col" className="px-4 py-2.5 text-right font-semibold">Chia sẻ</th>
                    </tr>
                  </thead>
                  <tbody className="text-foreground">
                    {view.byChannel.map((c) => (
                      <tr key={c.channel} className="border-b border-border last:border-b-0">
                        <th scope="row" className="px-4 py-2.5 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <PlatformIcon platform={c.channel} size={14} />
                            {CHANNEL_LABELS[c.channel]}
                          </span>
                        </th>
                        <td className="px-3.5 py-2.5 text-right">{formatCount(c.posts)}</td>
                        <td className="px-3.5 py-2.5 text-right">{formatCount(c.views)}</td>
                        <td className="px-3.5 py-2.5 text-right">{formatCount(c.reach)}</td>
                        <td className="px-3.5 py-2.5 text-right">{formatCount(c.interactions)}</td>
                        <td className="px-3.5 py-2.5 text-right">{formatCount(c.comments)}</td>
                        <td className="px-4 py-2.5 text-right">{formatCount(c.shares)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </section>
          )}

          <section aria-labelledby="bai-viet-va-thuoc-phim" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="bai-viet-va-thuoc-phim" className="text-section font-semibold text-foreground">
                Bài viết và thước phim
              </h2>
              <span className="text-caption text-muted-foreground">
                Dấu — nghĩa là chưa đọc được số này, không phải bằng 0.
              </span>
            </div>

            {view.posts.length === 0 ? (
              <Notice
                tone="draft"
                title="Không có bài trong khoảng này"
                description="Chọn khoảng ngày dài hơn hoặc kênh khác."
              />
            ) : (
              <Card padding="none" className="overflow-x-auto">
                <table className="w-full min-w-[52rem] border-collapse text-left">
                  <thead className="bg-background/60 text-caption text-muted-foreground">
                    <tr className="border-b border-border">
                      <th scope="col" className="px-4 py-2.5 font-semibold">Bài viết</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Lượt xem</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Tiếp cận</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Tương tác</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Bình luận</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Chia sẻ</th>
                      <th scope="col" className="px-4 py-2.5 text-right font-semibold">Link</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.posts.map((row) => (
                      <PostTableRow
                        key={row.recordId}
                        row={row}
                        imageUrl={row.assetId && !row.isVideo ? imageUrls.get(row.assetId) ?? null : null}
                      />
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function ResultsPage(props: PageProps<"/[workspace]/so-lieu">) {
  return (
    <Suspense fallback={<div className="min-h-[200px] w-full rounded-card bg-surface" />}>
      <ResultsBody {...props} />
    </Suspense>
  );
}
