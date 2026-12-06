"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  combineCaptionWithHashtags,
  resolveFacebookPageName,
  resolveInstagramUsername,
} from "@/components/preview/captionLogic";
import { PreviewModeToggle, type PostViewMode } from "@/components/preview/PreviewModeToggle";
import { PreviewViewportFrame, type PreviewDevice } from "@/components/preview/PreviewViewportFrame";
import { Badge, Button, PlatformIcon, type SystemStatus } from "@/components/ui";
import type { Review } from "@/lib/approval/read";
import { isSelfResponsibilityReason } from "@/lib/checks/circumvention";

const FacebookPostPreview = dynamic(
  () => import("@/components/preview/FacebookPostPreview").then((m) => m.FacebookPostPreview),
  { ssr: false },
);

const InstagramPostPreview = dynamic(
  () => import("@/components/preview/InstagramPostPreview").then((m) => m.InstagramPostPreview),
  { ssr: false },
);

const CHANNEL_ORDER = ["facebook", "instagram", "email", "message"] as const;

const channels: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  email: "Email",
  message: "Tin nhắn",
};

// 8 trạng thái DB → nhãn của hệ thống thiết kế (GIC_11, bảng cuối app/globals.css).
const systemStatus: Record<string, SystemStatus> = {
  draft: "Nháp",
  pending_review: "Chờ duyệt",
  changes_requested: "Cần sửa",
  approved: "Đã duyệt",
  scheduled: "Đã lên lịch",
  publishing: "Đang đăng",
  published: "Đã đăng",
  error: "Lỗi – cần xử lý",
};

const actions: Record<string, string> = {
  submit: "gửi duyệt",
  approve: "duyệt",
  request_changes: "yêu cầu sửa",
  reject: "từ chối",
  override_check: "bỏ qua cảnh báo",
  reopen: "đưa về Chờ duyệt",
};

const severityLabels: Record<string, string> = {
  block: "Cảnh báo chặn",
  review: "Cần người duyệt xem",
  info: "Gợi ý",
};

type ChannelOutcome = {
  channel: string;
  status: string;
  postId?: string | null;
  message?: string | null;
  error?: string | null;
};

const TECHNICAL_ERROR_PATTERN =
  /\b(oauth|graphapi|graphmethod|exception|syntaxerror|typeerror|econn|etimedout|enotfound|fetch failed|http\s*[45]\d\d|status\s*[45]\d\d|subcode|fbtrace|error_code|json)\b|[{}\[\]]/i;
const VIETNAMESE_CHAR_PATTERN = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;

// publish_records lưu 'unknown' khi Meta có thể đã nhận bài: hiện lời thường, không lộ mã kỹ thuật.
export function outcomeMessage(result: ChannelOutcome): string {
  const raw = (result.message ?? result.error ?? "").trim();
  if (!raw) return "Chưa đăng được bài lên kênh này. Bạn kiểm tra kết nối kênh rồi thử lại.";
  if (raw === "unknown") {
    return "Chưa chắc bài đã lên Facebook/Instagram chưa. Hãy kiểm trên trang trước khi đăng lại.";
  }
  const lower = raw.toLowerCase();
  if (/token|oauth|permission|unauthorized|forbidden|expired|session/i.test(lower)) {
    return "Kết nối trang Facebook/Instagram đã hết hạn hoặc thiếu quyền. Hãy kết nối lại trong mục Cài đặt.";
  }
  if (/rate.?limit|too many|429|limit reached|spam/i.test(lower)) {
    return "Kênh đăng đang tạm giới hạn số lượt đăng. Bạn đợi vài phút rồi thử lại.";
  }
  if (/image|media|photo|aspect|dimension|pixel|format|file size/i.test(lower)) {
    return "Ảnh đính kèm chưa đạt yêu cầu của kênh đăng. Bạn kiểm tra lại ảnh rồi thử lại.";
  }
  if (/timeout|timed out|network|econn|fetch|502|503|504|temporarily unavailable/i.test(lower)) {
    return "Kết nối tới Facebook/Instagram tạm thời bị gián đoạn. Bạn thử lại sau ít phút.";
  }
  if (VIETNAMESE_CHAR_PATTERN.test(raw) && !TECHNICAL_ERROR_PATTERN.test(raw)) {
    return raw;
  }
  return "Chưa đăng được bài lên kênh này. Bạn kiểm tra kết nối kênh rồi thử lại.";
}

export function approvalActionLabel(action: string): string {
  return actions[action] ?? "Thao tác khác";
}

type StoredPublishResult = { channel: string; status: string; postId: string | null; error: string | null };

const publishChannels = ["facebook", "instagram"];

function latestStoredResults(results: StoredPublishResult[]): StoredPublishResult[] {
  const byChannel = new Map<string, StoredPublishResult>();
  for (const result of results) {
    if (byChannel.get(result.channel)?.status !== "success") byChannel.set(result.channel, result);
  }
  return [...byChannel.values()];
}

function toPlatformName(channel: string): "facebook" | "instagram" | "email" | "message" {
  if (channel === "facebook" || channel === "instagram" || channel === "email" || channel === "message") {
    return channel;
  }
  return "message";
}

function getTabBrandClasses(channel: string, isActive: boolean): string {
  if (channel === "facebook") {
    return isActive
      ? "border-brand-facebook bg-brand-facebook text-white"
      : "border-input bg-surface text-foreground hover:border-brand-facebook/60 hover:bg-brand-facebook/5";
  }
  if (channel === "instagram") {
    return isActive
      ? "border-brand-instagram bg-brand-instagram text-white"
      : "border-input bg-surface text-foreground hover:border-brand-instagram/60 hover:bg-brand-instagram/5";
  }
  if (channel === "email") {
    return isActive
      ? "border-brand-email bg-brand-email text-white"
      : "border-input bg-surface text-foreground hover:border-brand-email/60 hover:bg-brand-email/5";
  }
  return isActive
    ? "border-primary bg-primary text-primary-foreground"
    : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft";
}

interface Props {
  workspace: string;
  workspaceName?: string;
  review: Review;
  canApprove: boolean;
}

export function ApprovalView({ workspace, workspaceName = "", review, canApprove }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<"approve" | "save" | "publish" | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [message, setMessage] = useState("");
  const [publishStatus, setPublishStatus] = useState("");
  const [publishChannelsResult, setPublishChannelsResult] = useState<ChannelOutcome[] | null>(null);
  const [publishError, setPublishError] = useState("");
  const [activeVariantId, setActiveVariantId] = useState(review.variants[0]?.id ?? "");
  const [viewMode, setViewMode] = useState<PostViewMode>("text");
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("desktop");

  const label = (channel: string) => channels[channel] ?? channel;
  const status = (value: string): SystemStatus => systemStatus[value] ?? "Nháp";

  // Gom phiên bản theo từng kênh để thanh tab gọn (Facebook, Instagram, Email, Tin nhắn) thay vì trải 5 nút to.
  const variantsByChannel = new Map<string, Review["variants"]>();
  for (const variant of review.variants) {
    const list = variantsByChannel.get(variant.channel) ?? [];
    list.push(variant);
    variantsByChannel.set(variant.channel, list);
  }
  const channelTabs = [
    ...CHANNEL_ORDER.filter((ch) => variantsByChannel.has(ch)),
    ...[...variantsByChannel.keys()].filter(
      (ch) => !CHANNEL_ORDER.includes(ch as (typeof CHANNEL_ORDER)[number]),
    ),
  ];

  const current = review.variants.find((variant) => variant.id === activeVariantId) ?? review.variants[0];
  const activeChannel = current?.channel ?? channelTabs[0] ?? "";
  const activeChannelVariants = variantsByChannel.get(activeChannel) ?? [];

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase("vi");
  const filteredItems = normalizedQuery
    ? review.items.filter((item) => item.title.toLocaleLowerCase("vi").includes(normalizedQuery))
    : review.items;

  // Khi chưa bấm Đăng ngay trong phiên này, hiện kết quả đã lưu từ lần đăng trước.
  const storedResults = latestStoredResults(review.publishResults);
  const channelResults: ChannelOutcome[] =
    publishChannelsResult ?? storedResults.map((result) => ({ ...result, message: result.error }));
  const overallStatus =
    publishStatus ||
    (channelResults.length
      ? channelResults.every((result) => result.status === "success")
        ? "success"
        : channelResults.some((result) => result.status === "success")
          ? "partial"
          : "failed"
      : publishError
        ? "failed"
        : "");
  const overallBadge: { tone: "ok" | "waiting" | "action"; icon: string; label: string } | null =
    overallStatus === "success"
      ? { tone: "ok", icon: "✓", label: "Đã đăng" }
      : overallStatus === "partial"
        ? { tone: "waiting", icon: "!", label: "Đăng một phần" }
        : overallStatus === "failed"
          ? { tone: "action", icon: "!", label: "Chưa đăng được" }
          : null;

  async function publishNow() {
    setPendingAction("publish");
    setMessage("");
    setPublishStatus("");
    setPublishChannelsResult(null);
    setPublishError("");
    try {
      const response = await fetch(`/${encodeURIComponent(workspace)}/duyet/${review.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
        credentials: "same-origin",
      });
      const result = (await response.json().catch(() => null)) as {
        status?: string;
        channels?: ChannelOutcome[];
        message?: string;
      } | null;
      if (!response.ok) {
        setPublishError(result?.message ?? "Chưa đăng được bài. Bạn thử lại sau ít phút.");
        return;
      }
      setPublishStatus(result?.status ?? "");
      setPublishChannelsResult(Array.isArray(result?.channels) ? result.channels : []);
      if (result?.status === "success") router.refresh();
    } catch {
      setPublishError("Không kết nối được. Hãy tải lại bài để kiểm tra trạng thái.");
    } finally {
      setPendingAction(null);
    }
  }

  function submit(method: "POST" | "PATCH", payload: object) {
    setMessage("");
    setPendingAction(method === "POST" ? "approve" : "save");
    startTransition(async () => {
      try {
        const response = await fetch(`/${encodeURIComponent(workspace)}/duyet/${review.id}/decision`, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (response.redirected) {
          router.refresh();
          return;
        }
        const result = (await response.json().catch(() => null)) as { message?: string } | null;
        setMessage(
          response.ok
            ? method === "POST"
              ? "Đã duyệt bài."
              : "Đã lưu nội dung."
            : result?.message || "Chưa thực hiện được. Bạn thử lại sau ít phút.",
        );
        if (response.ok) router.refresh();
      } catch {
        setMessage("Không kết nối được. Hãy tải lại bài để kiểm tra trạng thái.");
      } finally {
        setPendingAction(null);
      }
    });
  }

  const showApprove = canApprove && review.variants.some((variant) => variant.status === "pending_review");
  // Chỉ đăng khi bài đã duyệt và có ít nhất một phiên bản Facebook/Instagram đã duyệt (server kiểm lại).
  const showPublish =
    canApprove &&
    review.status === "approved" &&
    review.variants.some((variant) => variant.status === "approved" && publishChannels.includes(variant.channel));

  return (
    <div
      data-full-bleed-workspace=""
      className="flex flex-col lg:grid lg:h-[calc(100vh-3.5625rem)] lg:grid-cols-[minmax(17rem,32%)_1fr] lg:overflow-hidden"
    >
      {/* KHUNG TRÁI: Danh sách bài chờ duyệt gọn + tìm nhanh */}
      <aside
        aria-label="Danh sách bài chờ duyệt"
        className="flex flex-col border-b border-border bg-surface lg:h-full lg:overflow-hidden lg:border-b-0 lg:border-r"
      >
        <div className="flex flex-col gap-2 border-b border-border p-3">
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="text-page font-semibold text-foreground">Chờ duyệt</h1>
            <span className="text-caption text-muted-foreground">
              {workspaceName ? `${workspaceName} · ` : ""}
              {review.items.length} bài
            </span>
          </div>

          {review.items.length > 1 && (
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Tìm nhanh theo tiêu đề…"
              aria-label="Tìm nhanh bài chờ duyệt"
              className="w-full min-h-touch rounded-control border border-input bg-background px-2.5 py-2 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
          )}
        </div>

        <nav
          aria-label="Chọn bài để duyệt"
          className="flex max-h-56 flex-col gap-1 overflow-y-auto p-2 lg:max-h-none lg:flex-1"
        >
          {filteredItems.length === 0 ? (
            <p className="px-2 py-3 text-caption text-muted-foreground">Không tìm thấy bài phù hợp.</p>
          ) : (
            filteredItems.map((item) => {
              const selected = item.id === review.id;
              return (
                <Link
                  key={item.id}
                  href={`/${encodeURIComponent(workspace)}/duyet?item=${encodeURIComponent(item.id)}`}
                  aria-current={selected ? "page" : undefined}
                  className={[
                    "flex flex-col gap-1 rounded-control border px-2.5 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    selected
                      ? "border-primary bg-primary-soft text-brand-dark"
                      : "border-transparent bg-transparent text-foreground hover:border-border hover:bg-background",
                  ].join(" ")}
                >
                  <span className="truncate text-body font-semibold" title={item.title}>
                    {item.title}
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <Badge status={status(item.status)} />
                    {selected && channelTabs.length > 0 && (
                      <span className="inline-flex items-center gap-1" aria-label="Các kênh của bài">
                        {channelTabs.map((ch) => (
                          <PlatformIcon key={ch} platform={toPlatformName(ch)} tone="brand" size={14} />
                        ))}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })
          )}
        </nav>
      </aside>

      {/* KHUNG PHẢI: Nội dung bài đang chọn + thanh thao tác dính đáy */}
      <section
        aria-label="Chi tiết bài chờ duyệt"
        className="relative flex flex-col bg-background lg:h-full lg:overflow-hidden"
      >
        <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4 lg:overflow-y-auto">
          {/* 1 hàng tiêu đề gọn duy nhất (không lặp tiêu đề) */}
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-section font-semibold text-foreground" title={review.title}>
                {review.title}
              </h2>
              <p className="mt-0.5 text-caption text-muted-foreground">Người viết: {review.author}</p>
            </div>
            <Badge status={status(review.status)} />
          </header>

          {/* Điểm cần người duyệt xem trước khi duyệt (tone vàng, không hiện mã kỹ thuật) */}
          {review.openReviewChecks.length > 0 && (
            <section
              aria-label="Điểm cần xem trước khi duyệt"
              className="rounded-control border border-state-waiting-border/80 bg-state-waiting-bg/70 px-3 py-2.5"
            >
              <p className="text-body font-semibold text-state-waiting">
                Có {review.openReviewChecks.length} điểm cần xem trước khi duyệt
              </p>
              <ul className="mt-2 flex flex-col gap-1.5 border-t border-state-waiting-border/60 pt-2">
                {review.openReviewChecks.map((check) => (
                  <li
                    key={check.id}
                    className="rounded-control border border-state-waiting-border/60 bg-surface px-2.5 py-2"
                  >
                    {check.channel && (
                      <p className="text-caption font-semibold text-state-waiting">{label(check.channel)}</p>
                    )}
                    <p className="text-body text-foreground">{check.message}</p>
                    {check.evidence && (
                      <p className="mt-1 rounded bg-background px-2 py-1 text-caption text-muted-foreground">
                        &ldquo;{check.evidence}&rdquo;
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Cảnh báo người viết đã bỏ qua: thu gọn thành 1 dòng nhỏ có mở rộng */}
          {review.dismissedCount > 0 && (
            <details
              className="rounded-control border border-state-waiting-border/80 bg-state-waiting-bg/70 px-3 py-1.5 text-caption text-state-waiting"
              aria-live="polite"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-control font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span>Người viết đã bỏ qua {review.dismissedCount} cảnh báo</span>
                <span className="text-caption font-medium underline underline-offset-2">Xem thêm</span>
              </summary>
              <ul className="mt-2 flex flex-col gap-1.5 border-t border-state-waiting-border/60 pt-2">
                {review.dismissedChecks.map((check) => {
                  const isSelfResponsibility = isSelfResponsibilityReason(check.reason);
                  return (
                    <li
                      key={check.id}
                      className={
                        isSelfResponsibility
                          ? "rounded-control border border-state-action-border border-l-4 bg-state-action-bg/35 px-2.5 py-2 text-foreground"
                          : "rounded-control border border-border bg-surface px-2.5 py-2 text-foreground"
                      }
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-caption">
                        <span className="font-semibold text-state-waiting">
                          {severityLabels[check.severity] ?? "Cảnh báo"}
                        </span>
                        {check.channel && <span className="text-muted-foreground">· {label(check.channel)}</span>}
                        <span className="text-muted-foreground">
                          · {check.actor} bỏ qua lúc {check.time}
                        </span>
                      </div>
                      {isSelfResponsibility && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-caption">
                          <span className="inline-flex items-center rounded-full border border-state-action-border bg-state-action-bg px-2 py-0.5 font-semibold text-state-action">
                            Người viết đã xác nhận tự chịu trách nhiệm
                          </span>
                        </div>
                      )}
                      {check.explanation && <p className="mt-0.5 text-caption text-foreground">{check.explanation}</p>}
                      {check.evidence && (
                        <p className="mt-1 rounded bg-background px-2 py-1 text-caption text-muted-foreground">
                          &ldquo;{check.evidence}&rdquo;
                        </p>
                      )}
                      {check.reason && !isSelfResponsibility && (
                        <p className="mt-1 text-caption text-muted-foreground">Ghi chú: {check.reason}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </details>
          )}

          {!current ? (
            <p className="text-body text-muted-foreground">Bài này chưa có phiên bản nào.</p>
          ) : (
            <>
              {/* Thanh tab kênh có logo + màu thương hiệu giống màn Tạo bài mới; kênh nhiều bản dùng dropdown gọn */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Chọn kênh xem trước"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {channelTabs.map((ch) => {
                    const list = variantsByChannel.get(ch) ?? [];
                    const isActive = ch === activeChannel;
                    return (
                      <button
                        key={ch}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => {
                          if (list[0]) setActiveVariantId(list[0].id);
                        }}
                        className={[
                          "inline-flex min-h-touch cursor-pointer items-center gap-1.5 rounded-control border px-2.5 py-1 text-caption font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          getTabBrandClasses(ch, isActive),
                        ].join(" ")}
                      >
                        <PlatformIcon
                          platform={toPlatformName(ch)}
                          tone={isActive ? "inverse" : "brand"}
                          size={16}
                        />
                        <span>{label(ch)}</span>
                        {list.length > 1 && (
                          <span
                            className={[
                              "rounded-full px-1.5 py-0.5 text-caption font-semibold leading-none",
                              isActive ? "bg-white/20 text-white" : "bg-background text-muted-foreground",
                            ].join(" ")}
                          >
                            {list.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {activeChannelVariants.length > 1 && (
                  <label className="inline-flex items-center gap-1.5 text-caption text-muted-foreground">
                    <span>Phiên bản:</span>
                    <select
                      aria-label={`Chọn phiên bản ${label(activeChannel)}`}
                      value={current.id}
                      onChange={(event) => setActiveVariantId(event.target.value)}
                      className="min-h-touch rounded-control border border-input bg-surface px-2.5 py-1 text-caption font-semibold text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {activeChannelVariants.map((variant, idx) => (
                        <option key={variant.id} value={variant.id}>
                          {label(activeChannel)} {idx + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {/* Khung xem trước bài viết giống bài thật */}
              <article className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-caption font-semibold text-foreground">
                    <PlatformIcon platform={toPlatformName(current.channel)} tone="brand" size={16} />
                    <span>
                      {label(current.channel)}
                      {activeChannelVariants.length > 1
                        ? ` ${activeChannelVariants.findIndex((v) => v.id === current.id) + 1}/${activeChannelVariants.length}`
                        : ""}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(current.channel === "facebook" || current.channel === "instagram") && (
                      <PreviewModeToggle value={viewMode} onChange={setViewMode} />
                    )}
                    <Badge status={status(current.status)} context={{ channelName: label(current.channel) }} />
                  </div>
                </div>

                {viewMode === "preview" &&
                (current.channel === "facebook" || current.channel === "instagram") ? (
                  <PreviewViewportFrame
                    device={previewDevice}
                    onDeviceChange={setPreviewDevice}
                    title={`${label(current.channel)} · Hiển thị trên nền tảng`}
                    scrollMaxHeightClass="max-h-[calc(100vh-260px)]"
                  >
                    {current.channel === "facebook" ? (
                      <FacebookPostPreview
                        pageName={resolveFacebookPageName(workspaceName)}
                        caption={combineCaptionWithHashtags(current.body, current.hashtags)}
                        imageUrl={current.images[0] ?? null}
                        device={previewDevice}
                      />
                    ) : (
                      <InstagramPostPreview
                        username={resolveInstagramUsername(workspaceName)}
                        caption={combineCaptionWithHashtags(current.body, current.hashtags)}
                        imageUrl={current.images[0] ?? null}
                        device={previewDevice}
                      />
                    )}
                  </PreviewViewportFrame>
                ) : (
                  <>
                    {current.images.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {current.images.map((src) => (
                          <Image
                            key={src}
                            src={src}
                            unoptimized
                            width={324}
                            height={405}
                            className="max-h-72 w-auto max-w-full rounded-control border border-border object-contain"
                            alt={`Ảnh đính kèm bài ${label(current.channel)}`}
                          />
                        ))}
                      </div>
                    )}

                    <div className="whitespace-pre-line break-words text-body leading-relaxed text-foreground">
                      {current.body}
                    </div>

                    {current.hashtags.length > 0 && (
                      <p className="break-words text-caption text-brand-dark">{current.hashtags.join(" ")}</p>
                    )}
                  </>
                )}

                {review.canEdit && ["approved", "pending_review"].includes(current.status) && (
                  <details className="border-t border-border pt-2.5">
                    <summary className="cursor-pointer rounded-control text-caption font-semibold text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                      Chỉnh sửa nội dung
                    </summary>
                    <form
                      key={current.hash}
                      className="mt-2.5 flex flex-col gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        submit("PATCH", {
                          variantId: current.id,
                          expectedHash: current.hash,
                          body: new FormData(event.currentTarget).get("body"),
                        });
                      }}
                    >
                      <label htmlFor={current.id} className="text-caption font-medium text-muted-foreground">
                        Nội dung {label(current.channel)}
                      </label>
                      <textarea
                        id={current.id}
                        name="body"
                        defaultValue={current.body}
                        rows={5}
                        required
                        className="rounded-control border border-input bg-background p-2.5 text-body text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      />
                      <div className="flex justify-end">
                        <Button variant="secondary" disabled={pending} type="submit">
                          {pending && pendingAction === "save" ? "Đang lưu…" : "Lưu nội dung"}
                        </Button>
                      </div>
                    </form>
                  </details>
                )}
              </article>
            </>
          )}

          {/* Kết quả đăng bài (nếu có) */}
          {(channelResults.length > 0 || publishError) && (
            <section
              aria-label="Kết quả đăng bài"
              aria-live="polite"
              className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-caption font-semibold text-foreground">Kết quả đăng bài</h3>
                {overallBadge && <Badge {...overallBadge} />}
              </div>
              <ul className="flex flex-col gap-2">
                {channelResults.map((result) => {
                  const channelName = label(result.channel);
                  if (result.status === "success") {
                    return (
                      <li
                        key={`${result.channel}-ok`}
                        className="rounded-control border border-border bg-state-ok-bg px-3 py-2 text-caption font-semibold text-state-ok"
                      >
                        ✓ Đã đăng lên {channelName}
                      </li>
                    );
                  }
                  if (result.status === "busy" || result.status === "publishing") {
                    return (
                      <li
                        key={`${result.channel}-busy`}
                        className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-3 py-2 text-caption text-state-waiting"
                      >
                        <p className="font-semibold">⏳ {channelName} đang được đăng</p>
                        <p className="mt-0.5">
                          {result.message ?? "Bài đang được đăng. Hãy kiểm trên trang trước khi thử lại."}
                        </p>
                      </li>
                    );
                  }
                  return (
                    <li
                      key={`${result.channel}-fail`}
                      className="rounded-control border border-state-action-border bg-state-action-bg px-3 py-2 text-caption text-state-action"
                    >
                      <details>
                        <summary className="cursor-pointer rounded-control font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                          ! {channelName}: chưa đăng được, bấm để xem cách sửa
                        </summary>
                        <p className="mt-1 text-foreground">{outcomeMessage(result)}</p>
                      </details>
                    </li>
                  );
                })}
                {publishError && (
                  <li className="rounded-control border border-state-action-border bg-state-action-bg px-3 py-2 text-caption text-state-action">
                    <details open>
                      <summary className="cursor-pointer rounded-control font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                        ! Chưa đăng được, bấm để xem cách sửa
                      </summary>
                      <p className="mt-1 text-foreground">{publishError}</p>
                    </details>
                  </li>
                )}
              </ul>
            </section>
          )}

          {/* Lịch sử duyệt thu gọn */}
          <details className="rounded-control border border-border bg-surface px-3 py-2 text-caption">
            <summary className="cursor-pointer rounded-control font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Lịch sử duyệt ({review.history.length})
            </summary>
            {review.history.length ? (
              <ul className="mt-2 flex flex-col gap-1.5 border-t border-border pt-2 text-muted-foreground">
                {review.history.map((event) => (
                  <li key={event.id}>
                    <span className="tabular-nums">{event.time}</span> ·{" "}
                    <span className="font-medium text-foreground">{event.actor}</span>{" "}
                    {approvalActionLabel(event.action)}
                    {event.channel ? ` ${label(event.channel)}` : ""}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-muted-foreground">Chưa có lượt duyệt.</p>
            )}
          </details>
        </div>

        {/* Thanh thao tác dính đáy khung phải */}
        <div className="sticky bottom-0 z-10 shrink-0 border-t border-border bg-surface px-3 py-2.5 sm:px-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {showApprove && (
                <Button
                  variant="primary"
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    submit("POST", {
                      expectedHashes: Object.fromEntries(review.variants.map((variant) => [variant.id, variant.hash])),
                    })
                  }
                >
                  {pending && pendingAction === "approve" ? "Đang xử lý…" : "Duyệt bài này"}
                </Button>
              )}

              {showPublish && (
                <Button
                  variant={showApprove ? "secondary" : "primary"}
                  type="button"
                  disabled={pending}
                  onClick={() => startTransition(publishNow)}
                >
                  {pending && pendingAction === "publish" ? "Đang đăng…" : "Đăng ngay"}
                </Button>
              )}

              {review.status === "approved" && (
                <Link
                  href={`/${encodeURIComponent(workspace)}/lich`}
                  className="inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-3.5 text-body font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Chọn giờ đăng
                </Link>
              )}

              {!showApprove && !showPublish && review.status !== "approved" && (
                <p className="text-caption text-muted-foreground">
                  {canApprove
                    ? "Bài hiện không ở trạng thái chờ duyệt hoặc sẵn sàng đăng."
                    : "Chỉ người duyệt hoặc quản trị mới có thể duyệt và đăng bài."}
                </p>
              )}
            </div>

            {showApprove && review.openReviewChecks.length > 0 && (
              <p className="text-caption text-state-waiting">
                Bấm Duyệt nghĩa là bạn đã xem các điểm này.
              </p>
            )}

            {message && (
              <p role="status" aria-live="polite" className="text-caption font-medium text-foreground">
                {message}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
