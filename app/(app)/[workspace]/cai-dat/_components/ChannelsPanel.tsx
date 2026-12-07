// Người giữ: Thùy. Tab "Kết nối nền tảng" (đổi tên từ "Facebook & Instagram", thêm TikTok — 07/12/2026).
// Đọc trạng thái thật từ channel_connections (thay dữ liệu mẫu). TikTok kết nối/kết nối lại qua /api/tiktok/connect.
// Facebook, Instagram chưa có nút tự kết nối (token Meta do quản trị hệ thống nạp), nên chỉ hiện trạng thái.
import { Card, PlatformIcon } from "@/components/ui";

export type ChannelKey = "facebook" | "instagram" | "tiktok";

export interface ChannelStatusView {
  channel: ChannelKey;
  connected: boolean;
  /** Tên trang / tài khoản nếu có. */
  accountName: string | null;
  /** Kết nối đã hết hạn (cần kết nối lại). */
  expired: boolean;
  /** True nếu thương hiệu đang dùng kết nối dùng chung của hệ thống. */
  shared?: boolean;
  /** Tên thương hiệu sở hữu kết nối dùng chung (nếu có). */
  sourceWorkspaceName?: string | null;
}

const LABELS: Record<ChannelKey, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
};

const linkClass =
  "inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-3.5 py-1.5 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function ChannelsPanel({ workspace, channels }: { workspace: string; channels: readonly ChannelStatusView[] }) {
  const tiktokHref = `/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/cai-dat`)}`;
  return (
    <Card padding="default" title="Kết nối nền tảng" description="Các nền tảng thương hiệu dùng để đăng bài và xem số liệu.">
      <ul className="flex flex-col gap-3">
        {channels.map((c) => {
          const ok = c.connected && !c.expired;
          const isShared = Boolean(c.shared);
          return (
            <li
              key={c.channel}
              className="flex flex-col gap-3 rounded-control border border-border bg-background p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <PlatformIcon platform={c.channel} size={22} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-body font-semibold text-foreground">{LABELS[c.channel]}</p>
                    {isShared && (
                      <span className="rounded-full bg-state-draft-bg px-2.5 py-0.5 text-caption font-semibold text-state-draft">
                        Dùng chung kết nối của hệ thống
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-caption text-muted-foreground">
                    {ok
                      ? c.accountName
                        ? `Đã kết nối: ${c.accountName}`
                        : "Đã kết nối"
                      : c.expired
                        ? isShared
                          ? "Kết nối dùng chung đã hết hạn. Nhờ quản trị hệ thống kết nối lại."
                          : "Kết nối đã hết hạn, cần kết nối lại để đăng bài."
                        : "Chưa kết nối."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={[
                    "rounded-full px-2.5 py-0.5 text-caption font-semibold",
                    ok ? "bg-state-ok-bg text-state-ok" : "bg-state-waiting-bg text-state-waiting",
                  ].join(" ")}
                >
                  {ok ? "✓ Đã kết nối" : c.expired ? "Hết hạn" : "Chưa kết nối"}
                </span>
                {isShared ? (
                  <span className="text-caption text-muted-foreground">
                    Chỉ quản lý tại thương hiệu nguồn
                  </span>
                ) : c.channel === "tiktok" ? (
                  <a href={tiktokHref} className={linkClass}>
                    {ok ? "Kết nối lại" : "Kết nối TikTok"}
                  </a>
                ) : (
                  !ok && <span className="text-caption text-muted-foreground">Nhờ quản trị hệ thống kết nối</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
