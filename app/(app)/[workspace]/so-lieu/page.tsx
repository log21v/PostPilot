// Người giữ: Thùy (C16, tab Kết quả, 06/12/2026). Bố cục tham khảo trang Thông tin chi tiết của Meta
// (lọc kênh + khoảng ngày, thẻ số tổng, biểu đồ theo ngày, danh sách bài mới đăng), dùng thành phần giao diện riêng
// của PostPilot. Số liệu đọc từ metric_snapshots; nút "Cập nhật số liệu" lấy số mới từ Meta.
// A10: luôn ghi thời điểm cập nhật; không kết luận khi mới có vài bài.
import Link from "next/link";
import { Suspense } from "react";
import { Card, Notice, PlatformIcon } from "@/components/ui";
import { ForbiddenError } from "@/lib/auth/membership";
import { myWorkspaces, requireWorkspace } from "@/lib/auth/workspaces";
import { getSignedMediaUrls } from "@/lib/media/signed";
import { loadStoredResults } from "@/lib/metrics/loadResults";
import {
  CHANNEL_LABELS,
  FEW_POSTS_THRESHOLD,
  RANGE_OPTIONS,
  buildResultsView,
  formatCount,
  formatVnDateTime,
  parseChannelFilter,
  parseRangeDays,
  shortDay,
  type ChannelFilter,
  type MetricTotals,
  type PostResultRow,
  type RangeDays,
  type ResultChannel,
} from "@/lib/metrics/summary";
import { createAdminClient } from "@/lib/supabase/server";
import { DailyBars } from "./_components/DailyBars";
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

function StatCard({ label, value, hint, children }: { label: string; value: string; hint?: string; children?: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-1">
      <p className="text-caption font-semibold text-muted-foreground">{label}</p>
      <p className="text-page font-semibold text-foreground">{value}</p>
      {hint && <p className="text-caption text-muted-foreground">{hint}</p>}
      {children}
    </Card>
  );
}

function interactionHint(t: MetricTotals): string {
  const parts: string[] = [];
  if (t.likes !== null) parts.push(`${formatCount(t.likes)} cảm xúc/thích`);
  if (t.comments !== null) parts.push(`${formatCount(t.comments)} bình luận`);
  if (t.shares !== null) parts.push(`${formatCount(t.shares)} chia sẻ`);
  return parts.length ? parts.join(" · ") : "Chưa có số liệu";
}

function Num({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex min-w-[4.5rem] flex-col">
      <span className="text-body font-semibold text-foreground">{formatCount(value)}</span>
      <span className="text-caption text-muted-foreground">{label}</span>
    </div>
  );
}

function PostRow({ row, imageUrl }: { row: PostResultRow; imageUrl: string | null }) {
  const tiktok = row.channel === "tiktok";
  return (
    <li className="flex flex-col gap-3 border-t border-border py-3 first:border-t-0 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-control border border-border bg-background">
          {imageUrl ? (
            // Link ký tạm từ kho riêng (1 giờ), không qua tối ưu ảnh của Next.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="" className="size-full object-cover" />
          ) : (
            <PlatformIcon platform={row.channel} size={22} />
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-body font-semibold text-foreground" title={row.label}>
            {row.label}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-caption text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <PlatformIcon platform={row.channel} size={14} />
              {CHANNEL_LABELS[row.channel]}
            </span>
            <span>Đăng {formatVnDateTime(row.publishedAt)}</span>
            {row.permalink && (
              <a
                href={row.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary underline-offset-2 hover:underline"
              >
                Xem bài gốc ↗
              </a>
            )}
          </p>
        </div>
      </div>
      {tiktok ? (
        <p className="text-caption text-muted-foreground sm:w-[18rem] sm:text-right">Chưa có số liệu TikTok</p>
      ) : row.capturedAt === null ? (
        <p className="text-caption text-muted-foreground sm:w-[18rem] sm:text-right">Chưa lấy số liệu</p>
      ) : (
        <div className="grid grid-cols-4 gap-2 sm:w-[18rem]">
          <Num label="Lượt xem" value={row.views} />
          <Num label={row.channel === "facebook" ? "Cảm xúc" : "Thích"} value={row.likes} />
          <Num label="Bình luận" value={row.comments} />
          <Num label="Chia sẻ" value={row.shares} />
        </div>
      )}
    </li>
  );
}

async function ResultsBody({ params, searchParams }: PageProps<"/[workspace]/so-lieu">) {
  const [{ workspace }, search] = await Promise.all([params, searchParams]);
  let member;
  try {
    member = await requireWorkspace(workspace);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return <Notice tone="action" title="Không xem được số liệu" description="Bạn không có quyền xem số liệu của thương hiệu này." />;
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
    return <Notice tone="action" title="Chưa tải được số liệu" description="Hãy tải lại trang sau ít phút." />;
  }

  const view = buildResultsView({ posts: stored.posts, snapshots: stored.snapshots, channel, days, now: new Date() });

  // Ảnh đại diện từ kho riêng (chỉ ảnh; video hiện biểu tượng kênh).
  let imageUrls = new Map<string, string>();
  const assetIds = [...new Set(view.posts.map((p) => p.assetId).filter((id): id is string => Boolean(id)))];
  if (assetIds.length > 0) {
    try {
      const { data: assets } = await createAdminClient()
        .from("assets")
        .select("id,kind,mime_type")
        .eq("workspace_id", member.workspace_id)
        .in("id", assetIds);
      const imageIds = ((assets ?? []) as { id: string; kind: string | null; mime_type: string | null }[])
        .filter((a) => a.kind !== "video" && !(a.mime_type ?? "").startsWith("video/"))
        .map((a) => a.id);
      imageUrls = await getSignedMediaUrls(member.user_id, member.workspace_id, imageIds);
    } catch {
      // Không có ảnh thì hiện biểu tượng kênh.
    }
  }

  const hasAnyPost = stored.posts.length > 0;
  const showInteractionsChart = view.daily.some((d) => d.interactions > 0);
  const metaViewsMissing = view.viewsUnavailable.filter((c): c is Exclude<ResultChannel, "tiktok"> => c !== "tiktok");

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-page font-semibold text-foreground">Kết quả</h1>
          <p className="mt-1 text-body text-muted-foreground">Số liệu các bài đã đăng của {workspaceName}.</p>
          <p className="mt-1 text-caption text-muted-foreground">
            {view.lastCapturedAt
              ? `Số liệu cập nhật lúc ${formatVnDateTime(view.lastCapturedAt)}`
              : hasAnyPost
                ? "Chưa lấy số liệu lần nào. Bấm Cập nhật số liệu để lấy từ Facebook, Instagram."
                : "Chưa có bài nào được đăng."}
          </p>
        </div>
        {hasAnyPost && <RefreshMetricsButton workspace={workspace} primary={!view.lastCapturedAt} />}
      </header>

      {!hasAnyPost ? (
        <Notice
          tone="draft"
          title="Chưa có bài đã đăng"
          description="Đăng bài đầu tiên để xem số liệu ở đây."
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
                  {f.value !== "all" && <PlatformIcon platform={f.value} size={14} tone={channel === f.value ? "inverse" : "brand"} />}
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
              description="Hệ thống đang chờ cập nhật để lưu số liệu mới. Báo quản trị kiểm tra; số liệu cũ vẫn hiện bên dưới."
            />
          )}
          {metaViewsMissing.length > 0 && (
            <Notice
              tone="waiting"
              title="Chưa đọc được lượt xem"
              description={`Meta chưa cho PostPilot đọc lượt xem của ${metaViewsMissing
                .map((c) => CHANNEL_LABELS[c])
                .join(", ")}. Quản trị cần kết nối lại kênh và cấp thêm quyền xem số liệu. Cảm xúc, bình luận, chia sẻ vẫn hiện bình thường.`}
            />
          )}

          <section aria-labelledby="tong-quan" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="tong-quan" className="text-section font-semibold text-foreground">
                Tổng quan
              </h2>
              <span className="text-caption text-muted-foreground">
                {shortDay(view.rangeStartKey)} – {shortDay(view.rangeEndKey)}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatCard
                label="Bài đã đăng"
                value={formatCount(view.totals.posts)}
                hint={`${view.totals.measured}/${view.totals.posts} bài đã có số liệu`}
              />
              <StatCard
                label="Lượt xem"
                value={formatCount(view.totals.views)}
                hint={view.totals.views === null ? "Chưa đọc được" : undefined}
              />
              <StatCard label="Lượt tương tác" value={formatCount(view.totals.interactions)} hint={interactionHint(view.totals)} />
            </div>
            {view.fewPosts && view.totals.posts > 0 && (
              <p className="text-caption text-muted-foreground">
                Mới có {view.totals.posts} bài trong khoảng này (dưới {FEW_POSTS_THRESHOLD} bài): số liệu chỉ để theo dõi, chưa đủ để so sánh hay kết luận.
              </p>
            )}
            {view.totals.posts > 0 && (
              <Card className={showInteractionsChart ? "grid grid-cols-1 gap-5 md:grid-cols-2" : ""}>
                <DailyBars title="Số bài đăng theo ngày" points={view.daily} value={(p) => p.posts} unit="bài" />
                {showInteractionsChart && (
                  <DailyBars
                    title="Lượt tương tác theo ngày đăng bài"
                    points={view.daily}
                    value={(p) => p.interactions}
                    unit="lượt"
                  />
                )}
              </Card>
            )}
          </section>

          {channel === "all" && view.byChannel.length > 1 && (
            <section aria-labelledby="theo-kenh" className="flex flex-col gap-3">
              <h2 id="theo-kenh" className="text-section font-semibold text-foreground">
                Theo kênh
              </h2>
              <Card className="overflow-x-auto p-0">
                <table className="w-full min-w-[32rem] text-left text-caption">
                  <thead className="text-muted-foreground">
                    <tr className="border-b border-border">
                      <th scope="col" className="px-3.5 py-2 font-semibold">Kênh</th>
                      <th scope="col" className="px-3.5 py-2 text-right font-semibold">Bài</th>
                      <th scope="col" className="px-3.5 py-2 text-right font-semibold">Lượt xem</th>
                      <th scope="col" className="px-3.5 py-2 text-right font-semibold">Cảm xúc/Thích</th>
                      <th scope="col" className="px-3.5 py-2 text-right font-semibold">Bình luận</th>
                      <th scope="col" className="px-3.5 py-2 text-right font-semibold">Chia sẻ</th>
                    </tr>
                  </thead>
                  <tbody className="text-foreground">
                    {view.byChannel.map((c) => (
                      <tr key={c.channel} className="border-b border-border last:border-b-0">
                        <th scope="row" className="px-3.5 py-2 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <PlatformIcon platform={c.channel} size={14} />
                            {CHANNEL_LABELS[c.channel]}
                          </span>
                        </th>
                        <td className="px-3.5 py-2 text-right">{formatCount(c.posts)}</td>
                        <td className="px-3.5 py-2 text-right">{formatCount(c.views)}</td>
                        <td className="px-3.5 py-2 text-right">{formatCount(c.likes)}</td>
                        <td className="px-3.5 py-2 text-right">{formatCount(c.comments)}</td>
                        <td className="px-3.5 py-2 text-right">{formatCount(c.shares)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
              <p className="text-caption text-muted-foreground">Dấu – nghĩa là chưa đọc được số này, không phải bằng 0.</p>
            </section>
          )}

          <section aria-labelledby="bai-da-dang" className="flex flex-col gap-3">
            <h2 id="bai-da-dang" className="text-section font-semibold text-foreground">
              Bài đã đăng
            </h2>
            {view.posts.length === 0 ? (
              <Notice tone="draft" title="Không có bài trong khoảng này" description="Chọn khoảng ngày dài hơn hoặc kênh khác." />
            ) : (
              <Card className="py-0">
                <ul>
                  {view.posts.map((row) => (
                    <PostRow key={row.recordId} row={row} imageUrl={row.assetId ? imageUrls.get(row.assetId) ?? null : null} />
                  ))}
                </ul>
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
    <Suspense fallback={<div className="min-h-[200px] rounded-card bg-surface" />}>
      <ResultsBody {...props} />
    </Suspense>
  );
}
