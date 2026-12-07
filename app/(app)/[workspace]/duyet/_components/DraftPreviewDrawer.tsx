"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  combineCaptionWithHashtags,
  resolveFacebookPageName,
  resolveInstagramUsername,
} from "@/components/preview/captionLogic";
import { ImageLightbox } from "@/components/preview/ImageLightbox";
import {
  closeLightboxState,
  createClosedLightboxState,
  openLightboxGalleryState,
  type ImageLightboxState,
} from "@/components/preview/imageLightboxLogic";
import {
  PreviewViewportFrame,
  type PreviewDevice,
} from "@/components/preview/PreviewViewportFrame";
import { Badge, Button, PlatformIcon } from "@/components/ui";
import {
  buildDraftScheduleStatus,
  classifyDraftTab,
  computeDaysUntilAutoDelete,
  singleDraftStatusBadge,
} from "@/lib/approval/draftsListLogic";
import type { Review } from "@/lib/approval/read";
import { isSelfResponsibilityReason } from "@/lib/checks/circumvention";
import {
  formatVnDateTime,
  getDefaultScheduleInput,
  getMinScheduleInput,
  validateScheduleTime,
} from "@/lib/scheduler/time";
import type { PublishDeleteStatus } from "@/lib/types/db";
import {
  approvalActionLabel,
  needsTikTokReconnect,
  outcomeMessage,
} from "./ApprovalView";
import { ScheduleClockIcon } from "./ScheduleStatusChip";

const FacebookPostPreview = dynamic(
  () => import("@/components/preview/FacebookPostPreview").then((m) => m.FacebookPostPreview),
  { ssr: false },
);

const InstagramPostPreview = dynamic(
  () => import("@/components/preview/InstagramPostPreview").then((m) => m.InstagramPostPreview),
  { ssr: false },
);

const TikTokPostPreview = dynamic(
  () => import("@/components/preview/TikTokPostPreview").then((m) => m.TikTokPostPreview),
  { ssr: false },
);

const CHANNEL_ORDER = ["facebook", "instagram", "tiktok", "email", "message"] as const;

const CHANNELS: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  email: "Email",
  message: "Tin nhắn",
};

const TIKTOK_PRIVACY_LABELS: Record<string, string> = {
  SELF_ONLY: "Riêng tư (chỉ mình tôi)",
  PUBLIC_TO_EVERYONE: "Công khai",
  MUTUAL_FOLLOW_FRIENDS: "Bạn bè",
  FOLLOWER_OF_CREATOR: "Người theo dõi",
};

const SEVERITY_LABELS: Record<string, string> = {
  block: "Cảnh báo chặn",
  review: "Cần người duyệt xem",
  info: "Gợi ý",
};

const PUBLISH_CHANNELS = ["facebook", "instagram", "tiktok"];

type ChannelOutcome = {
  channel: string;
  status: string;
  postId?: string | null;
  publishId?: string | null;
  privacyLevel?: string | null;
  message?: string | null;
  error?: string | null;
  permalink?: string | null;
  deleteStatus?: PublishDeleteStatus | null;
  deletedAt?: string | null;
  deleteError?: string | null;
};

type StoredPublishResult = {
  channel: string;
  status: string;
  postId: string | null;
  publishId?: string | null;
  privacyLevel?: string | null;
  error: string | null;
  publishedAt?: string | null;
  permalink?: string | null;
  deleteStatus?: PublishDeleteStatus | null;
  deletedAt?: string | null;
  deleteError?: string | null;
};

function latestStoredResults(results: StoredPublishResult[]): StoredPublishResult[] {
  const byChannel = new Map<string, StoredPublishResult>();
  for (const result of results) {
    if (byChannel.get(result.channel)?.status !== "success") {
      byChannel.set(result.channel, result);
    }
  }
  return [...byChannel.values()];
}

function toPlatformName(
  channel: string,
): "facebook" | "instagram" | "tiktok" | "email" | "message" {
  if (
    channel === "facebook" ||
    channel === "instagram" ||
    channel === "tiktok" ||
    channel === "email" ||
    channel === "message"
  ) {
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
  if (channel === "tiktok") {
    return isActive
      ? "border-foreground bg-foreground text-surface"
      : "border-input bg-surface text-foreground hover:border-foreground/60 hover:bg-background";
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

export interface DraftPreviewDrawerProps {
  open: boolean;
  loading: boolean;
  loadError: string | null;
  workspace: string;
  workspaceName: string;
  review: Review | null;
  canApprove: boolean;
  onClose: () => void;
  onRetry?: () => void;
  onChanged: (itemId: string) => void;
  onRequestEdit: (item: { id: string; title: string; status: string; scheduledAtLabel?: string | null }) => void;
  onRequestCancel: (item: { id: string; title: string }) => void;
  onRequestRestore: (item: { id: string; title: string }) => void;
  onRequestDelete: (item: {
    id: string;
    title: string;
    isPublished?: boolean;
    publishedChannels?: string[];
  }) => void;
  onConfirmManualDelete?: (itemId: string, channel: "instagram" | "tiktok") => Promise<void>;
}

export function DraftPreviewDrawer({
  open,
  loading,
  loadError,
  workspace,
  workspaceName,
  review,
  canApprove,
  onClose,
  onRetry,
  onChanged,
  onRequestEdit,
  onRequestCancel,
  onRequestRestore,
  onRequestDelete,
  onConfirmManualDelete,
}: DraftPreviewDrawerProps) {
  const [pending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<
    "approve" | "publish" | "schedule" | "cancel_schedule" | "manual_delete" | null
  >(null);
  const [message, setMessage] = useState("");
  const [publishStatus, setPublishStatus] = useState("");
  const [publishChannelsResult, setPublishChannelsResult] = useState<ChannelOutcome[] | null>(null);
  const [publishError, setPublishError] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleInput, setScheduleInput] = useState<string>(
    () => review?.schedule?.vnInputValue || getDefaultScheduleInput(),
  );
  const [scheduleError, setScheduleError] = useState("");
  const [confirmPublishScheduled, setConfirmPublishScheduled] = useState(false);
  const [activeVariantId, setActiveVariantId] = useState(
    () => review?.variants[0]?.id ?? "",
  );
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("desktop");
  const [lightbox, setLightbox] = useState<ImageLightboxState>(createClosedLightboxState);
  const [tiktokInfo, setTiktokInfo] = useState<{
    loaded: boolean;
    connected: boolean;
    needsReconnect: boolean;
    missingPublishScope: boolean;
    grantedScopes: string[];
    accountName: string | null;
    privacyOptions: string[];
    sandboxOnly: boolean;
  }>({
    loaded: false,
    connected: false,
    needsReconnect: false,
    missingPublishScope: false,
    grantedScopes: [],
    accountName: null,
    privacyOptions: ["SELF_ONLY"],
    sandboxOnly: true,
  });
  const [tiktokPrivacyLevel, setTiktokPrivacyLevel] = useState<string>(
    () => review?.schedule?.tiktokPrivacyLevel || "SELF_ONLY",
  );

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !lightbox.open) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, lightbox.open, onClose]);

  const hasTikTokVariant = Boolean(
    review?.variants.some((variant) => variant.channel === "tiktok"),
  );
  const isReviewPublished = Boolean(
    review &&
      (review.isPublished ||
        review.status === "published" ||
        review.publishResults.some((r) => r.status === "success")),
  );
  const scheduledTikTokPrivacy = review?.schedule?.tiktokPrivacyLevel ?? null;

  useEffect(() => {
    if (!open || !hasTikTokVariant || isReviewPublished) return;
    let cancelled = false;
    fetch(`/api/tiktok/status?workspace=${encodeURIComponent(workspace)}&creatorInfo=1`, {
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            connected?: boolean;
            needsReconnect?: boolean;
            missingPublishScope?: boolean;
            grantedScopes?: string[];
            accountName?: string | null;
            privacyOptions?: string[];
            defaultPrivacyLevel?: string;
            sandboxOnly?: boolean;
          } | null,
        ) => {
          if (cancelled || !payload) return;
          const options =
            Array.isArray(payload.privacyOptions) && payload.privacyOptions.length > 0
              ? payload.privacyOptions
              : ["SELF_ONLY"];
          setTiktokInfo({
            loaded: true,
            connected: Boolean(payload.connected),
            needsReconnect: Boolean(payload.needsReconnect),
            missingPublishScope: Boolean(payload.missingPublishScope),
            grantedScopes: Array.isArray(payload.grantedScopes) ? payload.grantedScopes : [],
            accountName: payload.accountName ?? null,
            privacyOptions: options,
            sandboxOnly: payload.sandboxOnly !== false,
          });
          setTiktokPrivacyLevel(
            scheduledTikTokPrivacy || payload.defaultPrivacyLevel || "SELF_ONLY",
          );
        },
      )
      .catch(() => {
        if (!cancelled) {
          setTiktokInfo((prev) => ({ ...prev, loaded: true }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, hasTikTokVariant, isReviewPublished, workspace, scheduledTikTokPrivacy]);

  if (!open) return null;

  const label = (channel: string) => CHANNELS[channel] ?? channel;

  const variantsByChannel = new Map<string, Review["variants"]>();
  for (const variant of review?.variants ?? []) {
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

  const current =
    review?.variants.find((variant) => variant.id === activeVariantId) ??
    review?.variants[0] ??
    null;
  const activeChannel = current?.channel ?? channelTabs[0] ?? "";
  const activeChannelVariants = variantsByChannel.get(activeChannel) ?? [];

  const activeSchedule =
    review &&
    review.status === "scheduled" &&
    review.schedule &&
    (review.schedule.status === "pending" || review.schedule.status === "running")
      ? review.schedule
      : null;

  const statusBadge = review
    ? singleDraftStatusBadge({
        status: review.status,
        scheduledAtLabel: activeSchedule?.scheduledAtLabel ?? null,
      })
    : null;

  const storedResults = latestStoredResults(review?.publishResults ?? []);
  const isPublishedItem = Boolean(
    review &&
      (review.isPublished ||
        review.status === "published" ||
        storedResults.some((r) => r.status === "success")),
  );
  const isApprovedTabItem = Boolean(
    review && classifyDraftTab(review.status, isPublishedItem) === "approved",
  );
  const drawerScheduleStatus = isApprovedTabItem
    ? buildDraftScheduleStatus(
        review?.schedule?.jobs && review.schedule.jobs.length > 0
          ? review.schedule.jobs
          : review?.schedule
            ? [
                {
                  scheduledAt: review.schedule.scheduledAt,
                  status: review.schedule.status,
                  channel: review.schedule.channels[0] ?? null,
                },
              ]
            : [],
      )
    : null;
  const publishedChannels = storedResults
    .filter((r) => r.status === "success")
    .map((r) => r.channel);
  const viewOnPlatformLinks = storedResults.filter(
    (r) => r.status === "success" && r.deleteStatus !== "deleted" && Boolean(r.permalink),
  );
  const channelResults: ChannelOutcome[] =
    publishChannelsResult ?? storedResults.map((result) => ({ ...result, message: result.error }));
  const scheduleFailureMessage =
    !publishError &&
    channelResults.length === 0 &&
    review?.schedule &&
    (review.schedule.status === "failed" || review.schedule.status === "needs_review") &&
    review.schedule.lastError
      ? review.schedule.lastError
      : "";
  const effectivePublishError = publishError || scheduleFailureMessage;
  const overallStatus =
    publishStatus ||
    (channelResults.length
      ? channelResults.every((result) => result.status === "success")
        ? "success"
        : channelResults.some((result) => result.status === "success")
          ? "partial"
          : "failed"
      : effectivePublishError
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

  const showApprove = Boolean(
    review &&
      !isPublishedItem &&
      canApprove &&
      review.variants.some((variant) => variant.status === "pending_review"),
  );
  const hasPublishableVariant = Boolean(
    review?.variants.some(
      (variant) =>
        (variant.status === "approved" || variant.status === "scheduled") &&
        PUBLISH_CHANNELS.includes(variant.channel),
    ),
  );
  const showPublish = Boolean(
    review &&
      !isPublishedItem &&
      canApprove &&
      (review.status === "approved" || review.status === "scheduled") &&
      hasPublishableVariant,
  );
  const showScheduleAction = Boolean(
    review && !isPublishedItem && canApprove && review.status === "approved" && hasPublishableVariant,
  );

  const schedulePreviewValidation = scheduleOpen ? validateScheduleTime(scheduleInput) : null;
  const daysLeft = review?.status === "cancelled"
    ? computeDaysUntilAutoDelete(review.canceledAt)
    : null;

  function openScheduleDialog() {
    setScheduleError("");
    setConfirmPublishScheduled(false);
    setScheduleInput(activeSchedule?.vnInputValue || getDefaultScheduleInput());
    setScheduleOpen(true);
  }

  async function saveSchedule() {
    if (!review) return;
    const check = validateScheduleTime(scheduleInput);
    if (!check.ok) {
      setScheduleError(check.message);
      return;
    }
    setScheduleError("");
    setMessage("");
    setPendingAction("schedule");
    try {
      const response = await fetch(
        `/${encodeURIComponent(workspace)}/duyet/${review.id}/schedule`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scheduledAt: scheduleInput,
            ...(hasTikTokVariant ? { tiktokPrivacyLevel } : {}),
          }),
          credentials: "same-origin",
        },
      );
      const result = (await response.json().catch(() => null)) as {
        scheduledAtLabel?: string;
        message?: string;
      } | null;
      if (!response.ok) {
        setScheduleError(result?.message ?? "Chưa lưu được giờ hẹn đăng. Bạn thử lại sau.");
        return;
      }
      setScheduleOpen(false);
      setMessage(
        result?.scheduledAtLabel
          ? `Đã hẹn đăng lúc ${result.scheduledAtLabel} (giờ Việt Nam).`
          : "Đã lưu lịch hẹn đăng bài.",
      );
      onChanged(review.id);
    } catch {
      setScheduleError("Không kết nối được. Hãy thử lại sau ít phút.");
    } finally {
      setPendingAction(null);
    }
  }

  async function cancelSchedule() {
    if (!review) return;
    setMessage("");
    setScheduleError("");
    setConfirmPublishScheduled(false);
    setPendingAction("cancel_schedule");
    try {
      const response = await fetch(
        `/${encodeURIComponent(workspace)}/duyet/${review.id}/schedule`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );
      const result = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        setMessage(result?.message ?? "Chưa hủy được lịch hẹn. Bạn thử lại sau.");
        return;
      }
      setScheduleOpen(false);
      setMessage("Đã hủy lịch hẹn đăng. Bài đã quay về trạng thái Đã duyệt.");
      onChanged(review.id);
    } catch {
      setMessage("Không kết nối được. Hãy tải lại bài để kiểm tra trạng thái.");
    } finally {
      setPendingAction(null);
    }
  }

  async function publishNow() {
    if (!review) return;
    setConfirmPublishScheduled(false);
    setScheduleOpen(false);
    setPendingAction("publish");
    setMessage("");
    setPublishStatus("");
    setPublishChannelsResult(null);
    setPublishError("");
    try {
      const response = await fetch(
        `/${encodeURIComponent(workspace)}/duyet/${review.id}/publish`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(hasTikTokVariant ? { tiktokPrivacyLevel } : {}),
          credentials: "same-origin",
        },
      );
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
      onChanged(review.id);
    } catch {
      setPublishError("Không kết nối được. Hãy tải lại bài để kiểm tra trạng thái.");
    } finally {
      setPendingAction(null);
    }
  }

  function approveItem() {
    if (!review) return;
    setMessage("");
    setPendingAction("approve");
    startTransition(async () => {
      try {
        const response = await fetch(
          `/${encodeURIComponent(workspace)}/duyet/${review.id}/decision`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              expectedHashes: Object.fromEntries(
                review.variants.map((variant) => [variant.id, variant.hash]),
              ),
            }),
          },
        );
        const result = (await response.json().catch(() => null)) as { message?: string } | null;
        if (!response.ok) {
          setMessage(result?.message || "Chưa duyệt được bài. Bạn thử lại sau ít phút.");
          return;
        }
        setMessage("Đã duyệt bài.");
        onChanged(review.id);
      } catch {
        setMessage("Không kết nối được. Hãy tải lại bài để kiểm tra trạng thái.");
      } finally {
        setPendingAction(null);
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước bài viết"
    >
      {/* Nền mờ bấm ngoài để đóng */}
      <button
        type="button"
        aria-label="Đóng khung xem trước"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/35 transition-opacity"
      />

      {/* Khung trượt bên phải ~55% màn hình (tối thiểu 600px, tối đa 960px, toàn màn trên điện thoại) */}
      <aside className="relative z-10 flex h-full w-full flex-col border-l border-border bg-background shadow-2xl sm:w-[clamp(600px,55vw,960px)] sm:max-w-[94vw]">
        {/* Đầu drawer */}
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-surface px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className="truncate text-section font-semibold text-foreground"
                title={review?.title}
              >
                {review?.title ?? (loading ? "Đang tải bài viết…" : "Chi tiết bài viết")}
              </h2>
              {statusBadge && (
                <Badge tone={statusBadge.tone} icon={statusBadge.icon} label={statusBadge.label} />
              )}
            </div>
            {review && (
              <p className="mt-0.5 text-caption text-muted-foreground">
                Người soạn: {review.author}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng khung xem trước"
            className="inline-flex min-h-[2.5rem] min-w-[2.5rem] shrink-0 cursor-pointer items-center justify-center rounded-control border border-input bg-surface text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            ✕
          </button>
        </header>

        {/* Nội dung cuộn giữa */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {loading && !review && (
            <p className="py-8 text-center text-body text-muted-foreground">
              Đang tải bản xem trước…
            </p>
          )}

          {loadError && !review && (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-card border border-state-action-border bg-state-action-bg p-4 text-body text-state-action"
            >
              <p className="font-semibold">Không tải được chi tiết bài viết</p>
              <p className="text-caption text-foreground">{loadError}</p>
              {onRetry && (
                <Button variant="secondary" type="button" onClick={onRetry}>
                  Thử lại
                </Button>
              )}
            </div>
          )}

          {review && (
            <>
              {/* Thông tin bài đã hủy */}
              {review.status === "cancelled" && (
                <div className="rounded-card border border-border bg-surface p-3 text-caption text-foreground">
                  <p className="font-semibold">Bài đang ở mục Đã hủy</p>
                  {review.cancelReason && (
                    <p className="mt-1 text-muted-foreground">
                      Lý do: {review.cancelReason}
                    </p>
                  )}
                  {daysLeft !== null && (
                    <p className="mt-1 text-muted-foreground">
                      {daysLeft > 0
                        ? `Tự động xóa vĩnh viễn sau ${daysLeft} ngày nữa.`
                        : "Đã quá 20 ngày, bài sẽ được hệ thống tự động xóa trong lượt dọn kế tiếp."}
                    </p>
                  )}
                </div>
              )}

              {/* Tab kênh */}
              {channelTabs.length > 0 && current && (
                <div className="flex flex-wrap items-center gap-1.5">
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
                            "inline-flex min-h-[2.25rem] cursor-pointer items-center gap-1.5 rounded-control border px-2.5 py-1 text-caption font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                            getTabBrandClasses(ch, isActive),
                          ].join(" ")}
                        >
                          <PlatformIcon
                            platform={toPlatformName(ch)}
                            tone={isActive ? "inverse" : "brand"}
                            size={15}
                          />
                          <span>{label(ch)}</span>
                          {list.length > 1 && (
                            <span
                              className={[
                                "rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none",
                                isActive
                                  ? "bg-white/20 text-white"
                                  : "bg-background text-muted-foreground",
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
                    <select
                      aria-label={`Chọn phiên bản ${label(activeChannel)}`}
                      value={current.id}
                      onChange={(event) => setActiveVariantId(event.target.value)}
                      className="min-h-[2.25rem] rounded-control border border-input bg-surface px-2 py-1 text-caption font-semibold text-foreground"
                    >
                      {activeChannelVariants.map((variant, idx) => (
                        <option key={variant.id} value={variant.id}>
                          {label(activeChannel)} {idx + 1}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Cảnh báo kiểm tra (thu gọn) */}
              {(review.openReviewChecks.length > 0 || review.dismissedCount > 0) && (
                <div className="flex flex-col gap-1.5">
                  {review.openReviewChecks.length > 0 && (
                    <details
                      aria-label="Điểm cần xem trước khi duyệt"
                      className="rounded-control border border-state-waiting-border/80 bg-state-waiting-bg/70 px-3 py-2 text-caption text-state-waiting"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">
                        <span className="truncate">
                          Có {review.openReviewChecks.length} điểm cần xem trước khi duyệt
                        </span>
                        <span className="shrink-0 underline underline-offset-2">Xem chi tiết</span>
                      </summary>
                      <ul className="mt-2 flex max-h-36 flex-col gap-1.5 overflow-y-auto border-t border-state-waiting-border/60 pt-2">
                        {review.openReviewChecks.map((check) => (
                          <li
                            key={check.id}
                            className="rounded-control border border-state-waiting-border/60 bg-surface px-2.5 py-1.5"
                          >
                            {check.channel && (
                              <p className="font-semibold text-state-waiting">
                                {label(check.channel)}
                              </p>
                            )}
                            <p className="text-foreground">{check.message}</p>
                            {check.evidence && (
                              <p className="mt-1 rounded bg-background px-2 py-0.5 text-muted-foreground">
                                &ldquo;{check.evidence}&rdquo;
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  {review.dismissedCount > 0 && (
                    <details className="rounded-control border border-state-waiting-border/80 bg-state-waiting-bg/70 px-3 py-2 text-caption text-state-waiting">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">
                        <span>Người viết đã bỏ qua {review.dismissedCount} cảnh báo</span>
                        <span className="shrink-0 underline underline-offset-2">Xem thêm</span>
                      </summary>
                      <ul className="mt-2 flex max-h-36 flex-col gap-1.5 overflow-y-auto border-t border-state-waiting-border/60 pt-2">
                        {review.dismissedChecks.map((check) => {
                          const isSelfResp = isSelfResponsibilityReason(check.reason);
                          return (
                            <li
                              key={check.id}
                              className={
                                isSelfResp
                                  ? "rounded-control border border-state-action-border border-l-4 bg-state-action-bg/35 px-2.5 py-1.5 text-foreground"
                                  : "rounded-control border border-border bg-surface px-2.5 py-1.5 text-foreground"
                              }
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-state-waiting">
                                  {SEVERITY_LABELS[check.severity] ?? "Cảnh báo"}
                                </span>
                                {check.channel && (
                                  <span className="text-muted-foreground">
                                    · {label(check.channel)}
                                  </span>
                                )}
                                <span className="text-muted-foreground">
                                  · {check.actor} lúc {check.time}
                                </span>
                              </div>
                              {isSelfResp && (
                                <span className="mt-1 inline-flex items-center rounded-full border border-state-action-border bg-state-action-bg px-2 py-0.5 font-semibold text-state-action">
                                  Người viết đã xác nhận tự chịu trách nhiệm
                                </span>
                              )}
                              {check.explanation && <p className="mt-0.5">{check.explanation}</p>}
                              {check.evidence && (
                                <p className="mt-1 rounded bg-background px-2 py-0.5 text-muted-foreground">
                                  &ldquo;{check.evidence}&rdquo;
                                </p>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                  )}
                </div>
              )}

              {/* Bản xem trước vừa phải */}
              {!current ? (
                <p className="text-body text-muted-foreground">Bài này chưa có phiên bản nào.</p>
              ) : current.channel === "facebook" ||
                current.channel === "instagram" ||
                current.channel === "tiktok" ? (
                <div className="max-h-[54vh] overflow-y-auto rounded-card border border-border bg-surface">
                  <PreviewViewportFrame
                    device={previewDevice}
                    onDeviceChange={setPreviewDevice}
                    title={`${label(current.channel)} · Xem trước`}
                  >
                    {current.channel === "facebook" ? (
                      <FacebookPostPreview
                        pageName={resolveFacebookPageName(workspaceName)}
                        caption={combineCaptionWithHashtags(current.body, current.hashtags)}
                        imageUrls={current.images}
                        videoUrl={current.video?.url ?? null}
                        videoPosterUrl={current.video?.posterUrl ?? null}
                        device={previewDevice}
                        imageMaxHeightClass="max-h-[28vh]"
                      />
                    ) : current.channel === "tiktok" ? (
                      <TikTokPostPreview
                        accountName={
                          tiktokInfo.accountName || resolveInstagramUsername(workspaceName)
                        }
                        caption={combineCaptionWithHashtags(current.body, current.hashtags)}
                        imageUrls={current.images}
                        videoUrl={current.video?.url ?? null}
                        videoPosterUrl={current.video?.posterUrl ?? null}
                        videoWidth={current.video?.width ?? null}
                        videoHeight={current.video?.height ?? null}
                        privacyLevel={tiktokPrivacyLevel}
                        device={previewDevice}
                      />
                    ) : (
                      <InstagramPostPreview
                        username={resolveInstagramUsername(workspaceName)}
                        caption={combineCaptionWithHashtags(current.body, current.hashtags)}
                        imageUrls={current.images}
                        videoUrl={current.video?.url ?? null}
                        videoPosterUrl={current.video?.posterUrl ?? null}
                        device={previewDevice}
                        imageMaxHeightClass="max-h-[28vh]"
                      />
                    )}
                  </PreviewViewportFrame>
                </div>
              ) : (
                <article className="rounded-card border border-border bg-surface p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-caption font-semibold text-foreground">
                    <PlatformIcon
                      platform={toPlatformName(current.channel)}
                      tone="brand"
                      size={16}
                    />
                    <span>{label(current.channel)}</span>
                  </div>
                  {current.images.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-2">
                      {current.images.map((src, idx) => (
                        <button
                          key={`${idx}-${src}`}
                          type="button"
                          onClick={() =>
                            setLightbox(
                              openLightboxGalleryState(
                                current.images,
                                idx,
                                `Ảnh bài ${label(current.channel)}`,
                              ),
                            )
                          }
                          className="cursor-zoom-in overflow-hidden rounded-control border border-border bg-background"
                        >
                          <Image
                            src={src}
                            unoptimized
                            width={240}
                            height={300}
                            className="max-h-[26vh] w-auto object-contain"
                            alt={`Ảnh bài ${label(current.channel)}`}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="whitespace-pre-line break-words text-body leading-relaxed text-foreground">
                    {current.body}
                  </div>
                  {current.hashtags.length > 0 && (
                    <p className="mt-2 break-words text-caption text-brand-dark">
                      {current.hashtags.join(" ")}
                    </p>
                  )}
                </article>
              )}

              {/* Kết quả đăng bài */}
              {(channelResults.length > 0 || effectivePublishError) && (
                <section
                  aria-label="Kết quả đăng bài"
                  aria-live="polite"
                  className="flex flex-col gap-1.5 rounded-card border border-border bg-surface p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-caption font-semibold text-foreground">Kết quả đăng bài</h3>
                    {overallBadge && <Badge {...overallBadge} />}
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {channelResults.map((result) => {
                      const channelName = label(result.channel);
                      if (result.status === "success") {
                        if (result.deleteStatus === "deleted") {
                          return (
                            <li
                              key={`${result.channel}-deleted`}
                              className="rounded-control border border-border bg-background px-2.5 py-1.5 text-caption font-medium text-muted-foreground"
                            >
                              ✓ Đã xóa trên {channelName}
                            </li>
                          );
                        }
                        if (result.deleteStatus === "manual_required") {
                          const manualChannel =
                            result.channel === "instagram" || result.channel === "tiktok"
                              ? result.channel
                              : null;
                          return (
                            <li
                              key={`${result.channel}-manual-del`}
                              className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-2 text-caption text-state-waiting"
                            >
                              <p className="font-semibold">
                                ! {channelName}: Cần xóa thủ công
                              </p>
                              <p className="mt-0.5 text-foreground">
                                {result.channel === "instagram"
                                  ? "Instagram không hỗ trợ xóa bài qua API. Hãy mở bài trên Instagram và xóa, sau đó bấm nút bên dưới."
                                  : "TikTok không hỗ trợ xóa video qua API. Hãy mở ứng dụng TikTok → Hồ sơ → chọn video → ⋯ → Xóa, sau đó bấm nút bên dưới."}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                {result.permalink && (
                                  <a
                                    href={result.permalink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[2rem] items-center rounded-control border border-input bg-surface px-2.5 py-1 font-semibold text-foreground hover:border-primary hover:bg-primary-soft"
                                  >
                                    Mở bài trên {channelName}
                                  </a>
                                )}
                                {manualChannel &&
                                  review.canDeletePublishedItem &&
                                  onConfirmManualDelete && (
                                    <button
                                      type="button"
                                      disabled={pending || pendingAction !== null}
                                      onClick={() => {
                                        setPendingAction("manual_delete");
                                        void onConfirmManualDelete(review.id, manualChannel).finally(
                                          () => setPendingAction(null),
                                        );
                                      }}
                                      className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control bg-primary px-2.5 py-1 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
                                    >
                                      {pendingAction === "manual_delete"
                                        ? "Đang cập nhật…"
                                        : "Tôi đã xóa tay"}
                                    </button>
                                  )}
                              </div>
                            </li>
                          );
                        }
                        if (result.deleteStatus === "failed") {
                          return (
                            <li
                              key={`${result.channel}-del-fail`}
                              className="rounded-control border border-state-action-border bg-state-action-bg px-2.5 py-1.5 text-caption text-state-action"
                            >
                              <p className="font-semibold">
                                ! {channelName}: Chưa xóa được trên nền tảng
                              </p>
                              {result.deleteError && (
                                <p className="mt-0.5 text-foreground">{result.deleteError}</p>
                              )}
                            </li>
                          );
                        }
                        const tiktokSuccessText =
                          result.channel === "tiktok"
                            ? !result.privacyLevel || result.privacyLevel === "SELF_ONLY"
                              ? "✓ Đã đăng lên TikTok (riêng tư), xem trong ứng dụng TikTok"
                              : "✓ Đã đăng lên TikTok, xem trong ứng dụng TikTok"
                            : `✓ Đã đăng lên ${channelName}`;
                        return (
                          <li
                            key={`${result.channel}-ok`}
                            className="rounded-control border border-border bg-state-ok-bg px-2.5 py-1.5 text-caption font-semibold text-state-ok"
                          >
                            {tiktokSuccessText}
                          </li>
                        );
                      }
                      if (result.status === "busy" || result.status === "publishing") {
                        return (
                          <li
                            key={`${result.channel}-busy`}
                            className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1.5 text-caption text-state-waiting"
                          >
                            <p className="font-semibold">
                              ⏳{" "}
                              {result.channel === "tiktok"
                                ? "TikTok đang xử lý video"
                                : `${channelName} đang được đăng`}
                            </p>
                            <p className="mt-0.5">
                              {result.message ??
                                (result.channel === "tiktok"
                                  ? "TikTok đang xử lý video. Hãy kiểm tra trong ứng dụng TikTok trước khi thử lại."
                                  : "Bài đang được đăng. Hãy kiểm trên trang trước khi thử lại.")}
                            </p>
                          </li>
                        );
                      }
                      const showTikTokReconnect = canApprove && needsTikTokReconnect(result);
                      return (
                        <li
                          key={`${result.channel}-fail`}
                          className="rounded-control border border-state-action-border bg-state-action-bg px-2.5 py-1.5 text-caption text-state-action"
                        >
                          <details open={showTikTokReconnect || undefined}>
                            <summary className="cursor-pointer font-semibold">
                              ! {channelName}: chưa đăng được, bấm để xem cách sửa
                            </summary>
                            <p className="mt-1 text-foreground">{outcomeMessage(result)}</p>
                            {showTikTokReconnect && (
                              <div className="mt-2">
                                <a
                                  href={`/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/duyet?item=${review.id}`)}`}
                                  className="inline-flex min-h-[2rem] items-center rounded-control border border-primary bg-primary-soft px-2.5 py-1 font-semibold text-brand-dark hover:bg-primary hover:text-primary-foreground"
                                >
                                  Kết nối TikTok
                                </a>
                              </div>
                            )}
                          </details>
                        </li>
                      );
                    })}
                    {effectivePublishError && (
                      <li className="rounded-control border border-state-action-border bg-state-action-bg px-2.5 py-1.5 text-caption text-state-action">
                        <p className="font-semibold">! Chưa đăng được</p>
                        <p className="mt-0.5 text-foreground">{effectivePublishError}</p>
                      </li>
                    )}
                  </ul>
                </section>
              )}

              {/* Lịch sử duyệt thu gọn */}
              <details className="rounded-control border border-border bg-surface px-3 py-2 text-caption">
                <summary className="cursor-pointer font-semibold text-foreground">
                  Lịch sử duyệt ({review.history.length})
                </summary>
                {review.history.length ? (
                  <ul className="mt-2 flex max-h-36 flex-col gap-1.5 overflow-y-auto border-t border-border pt-2 text-muted-foreground">
                    {review.history.map((event) => (
                      <li key={event.id}>
                        <span className="tabular-nums">{event.time}</span> ·{" "}
                        <span className="font-medium text-foreground">{event.actor}</span>{" "}
                        {approvalActionLabel(event.action)}
                        {event.channel ? ` (${label(event.channel)})` : ""}
                        {event.comment ? (
                          <span className="block text-muted-foreground">
                            Ghi chú: {event.comment}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-muted-foreground">Chưa có lượt duyệt.</p>
                )}
              </details>
            </>
          )}
        </div>

        {/* Thanh thao tác dính đáy drawer */}
        {review && (
          <footer className="shrink-0 border-t border-border bg-surface px-4 py-3">
            {drawerScheduleStatus && (
              <div
                role="status"
                className={[
                  "mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-control border px-3 py-2 text-caption",
                  drawerScheduleStatus.tone === "waiting"
                    ? "border-state-waiting-border bg-state-waiting-bg text-state-waiting"
                    : drawerScheduleStatus.tone === "action"
                      ? "border-state-action-border bg-state-action-bg text-state-action"
                      : "border-border bg-state-draft-bg text-state-draft",
                ].join(" ")}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {(drawerScheduleStatus.kind === "scheduled" ||
                      drawerScheduleStatus.kind === "due") && <ScheduleClockIcon />}
                    {drawerScheduleStatus.kind === "failed" && (
                      <span aria-hidden="true" className="font-bold leading-none">
                        !
                      </span>
                    )}
                    <span>{drawerScheduleStatus.label}</span>
                  </span>
                  {drawerScheduleStatus.kind !== "unscheduled" && (
                    <Link
                      href={`/${encodeURIComponent(workspace)}/lich`}
                      className="font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                      Xem Kế hoạch
                    </Link>
                  )}
                </div>
                {canApprove && activeSchedule?.canCancelOrReschedule && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pending || pendingAction !== null}
                      onClick={openScheduleDialog}
                      className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1 text-caption font-semibold text-brand-dark hover:border-primary hover:bg-primary-soft disabled:opacity-50"
                    >
                      Đổi giờ
                    </button>
                    <button
                      type="button"
                      disabled={pending || pendingAction !== null}
                      onClick={() => startTransition(cancelSchedule)}
                      className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control border border-state-action-border bg-surface px-2.5 py-1 text-caption font-semibold text-state-action hover:bg-state-action-bg disabled:opacity-50"
                    >
                      {pendingAction === "cancel_schedule" ? "Đang hủy…" : "Hủy hẹn"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {scheduleOpen && (
              <div
                role="dialog"
                aria-label="Chọn giờ đăng bài"
                className="mb-2.5 rounded-card border border-primary/50 bg-background p-3"
              >
                <label
                  htmlFor="drawer-schedule-datetime"
                  className="block text-caption font-semibold text-foreground"
                >
                  {activeSchedule
                    ? "Chọn giờ đăng mới (giờ Việt Nam)"
                    : "Chọn ngày giờ đăng (giờ Việt Nam)"}
                </label>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <input
                    id="drawer-schedule-datetime"
                    type="datetime-local"
                    value={scheduleInput}
                    min={getMinScheduleInput()}
                    onChange={(event) => {
                      setScheduleInput(event.target.value);
                      setScheduleError("");
                    }}
                    className="min-h-touch flex-1 rounded-control border border-input bg-surface px-3 py-1.5 text-body text-foreground"
                  />
                  <Button
                    variant="secondary"
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={() => {
                      setScheduleOpen(false);
                      setScheduleError("");
                    }}
                  >
                    Đóng
                  </Button>
                  <Button
                    variant="primary"
                    type="button"
                    disabled={pending || pendingAction !== null || !schedulePreviewValidation?.ok}
                    onClick={() => startTransition(saveSchedule)}
                  >
                    {pendingAction === "schedule"
                      ? "Đang lưu…"
                      : activeSchedule
                        ? "Lưu giờ mới"
                        : "Xác nhận"}
                  </Button>
                </div>
                {scheduleError ? (
                  <p role="alert" className="mt-1 text-caption font-medium text-state-action">
                    {scheduleError}
                  </p>
                ) : schedulePreviewValidation?.ok ? (
                  <p className="mt-1 text-caption font-medium text-state-ok">
                    Sẽ đăng lúc {schedulePreviewValidation.vnLabel} (giờ Việt Nam)
                  </p>
                ) : (
                  <p className="mt-1 text-caption text-state-waiting">
                    {schedulePreviewValidation?.message ||
                      `Chọn thời điểm sau hiện tại ít nhất 2 phút (${formatVnDateTime(new Date())}).`}
                  </p>
                )}
              </div>
            )}

            {confirmPublishScheduled && activeSchedule && (
              <div
                role="alertdialog"
                aria-label="Xác nhận hủy lịch và đăng ngay"
                className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-control border border-state-waiting-border bg-state-waiting-bg px-3 py-2 text-caption text-state-waiting"
              >
                <p className="font-medium">
                  Bài đang hẹn đăng lúc {activeSchedule.scheduledAtLabel}. Hủy lịch này và đăng ngay?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmPublishScheduled(false)}
                    className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1 font-semibold text-foreground"
                  >
                    Giữ lịch
                  </button>
                  <button
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={() => startTransition(publishNow)}
                    className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control bg-primary px-2.5 py-1 font-semibold text-primary-foreground"
                  >
                    Hủy lịch &amp; Đăng ngay
                  </button>
                </div>
              </div>
            )}

            {/* TikTok privacy / reconnect row when applicable */}
            {showPublish && hasTikTokVariant && tiktokInfo.loaded && (
              <div className="mb-2 flex flex-wrap items-center gap-2 text-caption">
                {tiktokInfo.connected && tiktokInfo.missingPublishScope ? (
                  <>
                    <span className="rounded-control border border-state-action-border bg-state-action-bg px-2.5 py-1 font-medium text-state-action">
                      Kết nối TikTok chưa có quyền đăng video
                    </span>
                    <a
                      href={`/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/duyet?item=${review.id}`)}`}
                      className="inline-flex min-h-[2rem] items-center rounded-control border border-primary bg-primary-soft px-2.5 py-1 font-semibold text-brand-dark"
                    >
                      Kết nối lại
                    </a>
                  </>
                ) : !tiktokInfo.connected || tiktokInfo.needsReconnect ? (
                  <a
                    href={`/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/duyet?item=${review.id}`)}`}
                    className="inline-flex min-h-[2rem] items-center rounded-control border border-primary bg-primary-soft px-2.5 py-1 font-semibold text-brand-dark"
                  >
                    {tiktokInfo.needsReconnect ? "Kết nối lại TikTok" : "Kết nối TikTok"}
                  </a>
                ) : tiktokInfo.sandboxOnly ? (
                  <span className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1 font-medium text-state-waiting">
                    TikTok: đăng ở chế độ riêng tư (app chưa duyệt công khai)
                  </span>
                ) : (
                  <label className="inline-flex items-center gap-1.5">
                    <span className="font-medium text-muted-foreground">TikTok:</span>
                    <select
                      aria-label="Chế độ hiển thị TikTok"
                      value={tiktokPrivacyLevel}
                      onChange={(event) => setTiktokPrivacyLevel(event.target.value)}
                      className="min-h-[2rem] rounded-control border border-input bg-surface px-2 py-0.5 text-caption font-semibold text-foreground"
                    >
                      {tiktokInfo.privacyOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {TIKTOK_PRIVACY_LABELS[opt] ?? opt}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {showApprove && (
                  <Button
                    variant="primary"
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={approveItem}
                  >
                    {pending && pendingAction === "approve" ? "Đang xử lý…" : "Duyệt bài này"}
                  </Button>
                )}

                {showPublish && (
                  <Button
                    variant={showApprove || Boolean(activeSchedule) ? "secondary" : "primary"}
                    type="button"
                    disabled={
                      pending || pendingAction !== null || activeSchedule?.status === "running"
                    }
                    onClick={() => {
                      if (activeSchedule) {
                        setConfirmPublishScheduled(true);
                      } else {
                        startTransition(publishNow);
                      }
                    }}
                  >
                    {pending && pendingAction === "publish" ? "Đang đăng…" : "Đăng ngay"}
                  </Button>
                )}

                {showScheduleAction && (
                  <Button
                    variant="secondary"
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={openScheduleDialog}
                  >
                    Chọn giờ đăng
                  </Button>
                )}

                {!isPublishedItem && review.canEditItem && (
                  <Button
                    variant="secondary"
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={() =>
                      onRequestEdit({
                        id: review.id,
                        title: review.title,
                        status: review.status,
                        scheduledAtLabel: activeSchedule?.scheduledAtLabel ?? null,
                      })
                    }
                  >
                    Sửa bài
                  </Button>
                )}

                {!isPublishedItem && review.canCancelItem && (
                  <button
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={() => onRequestCancel({ id: review.id, title: review.title })}
                    className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control border border-state-action-border bg-surface px-3.5 text-body font-semibold text-state-action transition-colors hover:bg-state-action-bg disabled:opacity-50"
                  >
                    Hủy bài
                  </button>
                )}

                {isPublishedItem &&
                  viewOnPlatformLinks.map((entry) => (
                    <a
                      key={`view-${entry.channel}`}
                      href={entry.permalink as string}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-input bg-surface px-3.5 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <PlatformIcon
                        platform={toPlatformName(entry.channel)}
                        tone="brand"
                        size={16}
                      />
                      <span>Xem bài trên {label(entry.channel)}</span>
                    </a>
                  ))}

                {isPublishedItem && review.canDeletePublishedItem && (
                  <button
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={() =>
                      onRequestDelete({
                        id: review.id,
                        title: review.title,
                        isPublished: true,
                        publishedChannels,
                      })
                    }
                    className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control border border-state-action-border bg-surface px-3.5 text-body font-semibold text-state-action transition-colors hover:bg-state-action-bg disabled:opacity-50"
                  >
                    Xóa bài
                  </button>
                )}

                {review.canRestoreItem && (
                  <Button
                    variant="primary"
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={() => onRequestRestore({ id: review.id, title: review.title })}
                  >
                    Khôi phục
                  </Button>
                )}

                {review.status === "cancelled" && review.canDeleteItem && (
                  <button
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={() => onRequestDelete({ id: review.id, title: review.title })}
                    className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control border border-state-action-border bg-surface px-3.5 text-body font-semibold text-state-action transition-colors hover:bg-state-action-bg disabled:opacity-50"
                  >
                    Xóa vĩnh viễn
                  </button>
                )}
              </div>
            </div>

            {message && (
              <p
                role="status"
                aria-live="polite"
                className="mt-2 text-caption font-medium text-foreground"
              >
                {message}
              </p>
            )}
          </footer>
        )}
      </aside>

      <ImageLightbox
        open={lightbox.open}
        src={lightbox.src}
        urls={lightbox.urls}
        initialIndex={lightbox.initialIndex}
        alt={lightbox.alt}
        caption={lightbox.caption}
        onClose={() => setLightbox(closeLightboxState)}
      />
    </div>
  );
}
