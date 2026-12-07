"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { PreviewViewportFrame, type PreviewDevice } from "@/components/preview/PreviewViewportFrame";
import { Badge, Button, PlatformIcon, type SystemStatus } from "@/components/ui";
import type { Review } from "@/lib/approval/read";
import { isSelfResponsibilityReason } from "@/lib/checks/circumvention";
import {
  formatVnDateTime,
  getDefaultScheduleInput,
  getMinScheduleInput,
  validateScheduleTime,
} from "@/lib/scheduler/time";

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

const channels: Record<string, string> = {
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
  edited: "sửa bài và gửi duyệt lại",
  cancel: "hủy bài",
  restore: "khôi phục bài",
  deleted_remote: "xóa bài trên nền tảng",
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
  publishId?: string | null;
  privacyLevel?: string | null;
  message?: string | null;
  error?: string | null;
};

const TECHNICAL_ERROR_PATTERN =
  /\b(oauth|graphapi|graphmethod|exception|syntaxerror|typeerror|econn|etimedout|enotfound|fetch failed|http\s*[45]\d\d|status\s*[45]\d\d|subcode|fbtrace|error_code|json)\b|[{}\[\]]/i;
const VIETNAMESE_CHAR_PATTERN = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;

// publish_records lưu 'unknown' khi nền tảng có thể đã nhận bài: hiện lời thường, không lộ mã kỹ thuật.
export function outcomeMessage(result: ChannelOutcome): string {
  const isTikTok = result.channel === "tiktok";
  const raw = (result.message ?? result.error ?? "").trim();
  if (!raw) return "Chưa đăng được bài lên kênh này. Bạn kiểm tra kết nối kênh rồi thử lại.";
  if (raw === "unknown") {
    return isTikTok
      ? "Chưa chắc video đã lên TikTok chưa. Hãy kiểm tra trong ứng dụng TikTok trước khi đăng lại."
      : "Chưa chắc bài đã lên Facebook/Instagram chưa. Hãy kiểm trên trang trước khi đăng lại.";
  }
  const lower = raw.toLowerCase();
  // Với lỗi TikTok đã có mã lỗi gốc từ server ("Mã lỗi TikTok: ...") thì giữ nguyên để người duyệt/quản trị chẩn đoán được.
  if (isTikTok && raw.includes("Mã lỗi TikTok:")) {
    return raw;
  }
  // Nếu server đã trả câu tiếng Việt thân thiện (không chứa mã kỹ thuật) thì giữ nguyên để không làm mất chi tiết lỗi theo từng kênh.
  if (VIETNAMESE_CHAR_PATTERN.test(raw) && !TECHNICAL_ERROR_PATTERN.test(raw)) {
    return raw;
  }
  if (/scope_not_authorized/i.test(lower) && isTikTok) {
    return "Tài khoản TikTok thiếu quyền đăng video. Hãy bấm Kết nối TikTok và cấp đủ quyền.";
  }
  if (/sandbox|unaudited|target_user/i.test(lower) && isTikTok) {
    return "App TikTok đang ở chế độ Sandbox hoặc tài khoản chưa thuộc danh sách Target Users. Hãy kiểm tra cấu hình app hoặc bấm Kết nối TikTok bằng tài khoản phù hợp.";
  }
  if (
    /token|oauth|permission|unauthorized|forbidden|expired|session|access_token_invalid/i.test(
      lower,
    )
  ) {
    return isTikTok
      ? "Kết nối TikTok đã hết hạn hoặc thiếu quyền. Hãy bấm Kết nối TikTok để kết nối lại."
      : "Kết nối trang Facebook/Instagram đã hết hạn hoặc thiếu quyền. Hãy kết nối lại trong mục Cài đặt.";
  }
  if (/rate.?limit|too many|429|limit reached|spam/i.test(lower)) {
    return "Kênh đăng đang tạm giới hạn số lượt đăng. Bạn đợi vài phút rồi thử lại.";
  }
  if (/image|media|photo|aspect|dimension|pixel|format|file size|video/i.test(lower)) {
    return isTikTok
      ? "Video đính kèm chưa đạt yêu cầu của TikTok. Bạn kiểm tra lại định dạng, thời lượng rồi thử lại."
      : "Ảnh đính kèm chưa đạt yêu cầu của kênh đăng. Bạn kiểm tra lại ảnh rồi thử lại.";
  }
  if (/timeout|timed out|network|econn|fetch|502|503|504|temporarily unavailable/i.test(lower)) {
    return isTikTok
      ? "Kết nối tới TikTok tạm thời bị gián đoạn. Bạn thử lại sau ít phút."
      : "Kết nối tới Facebook/Instagram tạm thời bị gián đoạn. Bạn thử lại sau ít phút.";
  }
  return "Chưa đăng được bài lên kênh này. Bạn kiểm tra kết nối kênh rồi thử lại.";
}

export function needsTikTokReconnect(result: ChannelOutcome): boolean {
  if (result.channel !== "tiktok" || result.status !== "failed") return false;
  const raw = (result.message ?? result.error ?? "").toLowerCase();
  if (!raw) return false;
  return /kết nối|chưa kết nối|hết hạn|thiếu quyền|target user|direct post|video\.publish|scope_not_authorized|access_token_invalid|access_token_expired|token_expired|invalid_token|user_has_no_permission|access_denied/i.test(
    raw,
  );
}

export function approvalActionLabel(action: string): string {
  return actions[action] ?? "Thao tác khác";
}

type StoredPublishResult = {
  channel: string;
  status: string;
  postId: string | null;
  publishId?: string | null;
  privacyLevel?: string | null;
  error: string | null;
};

const publishChannels = ["facebook", "instagram", "tiktok"];

function latestStoredResults(results: StoredPublishResult[]): StoredPublishResult[] {
  const byChannel = new Map<string, StoredPublishResult>();
  for (const result of results) {
    if (byChannel.get(result.channel)?.status !== "success") byChannel.set(result.channel, result);
  }
  return [...byChannel.values()];
}

function toPlatformName(channel: string): "facebook" | "instagram" | "tiktok" | "email" | "message" {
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

interface Props {
  workspace: string;
  workspaceName?: string;
  review: Review;
  canApprove: boolean;
}

export function ApprovalView({ workspace, workspaceName = "", review, canApprove }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<
    "approve" | "save" | "publish" | "schedule" | "cancel_schedule" | null
  >(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [message, setMessage] = useState("");
  const [publishStatus, setPublishStatus] = useState("");
  const [publishChannelsResult, setPublishChannelsResult] = useState<ChannelOutcome[] | null>(null);
  const [publishError, setPublishError] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleInput, setScheduleInput] = useState<string>(
    () => review.schedule?.vnInputValue || getDefaultScheduleInput(),
  );
  const [scheduleError, setScheduleError] = useState("");
  const [confirmPublishScheduled, setConfirmPublishScheduled] = useState(false);
  const [activeVariantId, setActiveVariantId] = useState(review.variants[0]?.id ?? "");
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("desktop");
  const [editingContent, setEditingContent] = useState(false);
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
  const scheduledTikTokPrivacy = review.schedule?.tiktokPrivacyLevel ?? null;
  const [tiktokPrivacyLevel, setTiktokPrivacyLevel] = useState<string>(
    scheduledTikTokPrivacy || "SELF_ONLY",
  );

  const hasTikTokVariant = review.variants.some((variant) => variant.channel === "tiktok");

  useEffect(() => {
    if (!hasTikTokVariant) return;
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
  }, [hasTikTokVariant, workspace, scheduledTikTokPrivacy]);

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

  // Khi chưa bấm Đăng ngay trong phiên này, hiện kết quả đã lưu từ lần đăng trước (kể cả khi cron chạy).
  const storedResults = latestStoredResults(review.publishResults);
  const channelResults: ChannelOutcome[] =
    publishChannelsResult ?? storedResults.map((result) => ({ ...result, message: result.error }));
  const scheduleFailureMessage =
    !publishError &&
    channelResults.length === 0 &&
    review.schedule &&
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

  const activeSchedule =
    review.status === "scheduled" &&
    review.schedule &&
    (review.schedule.status === "pending" || review.schedule.status === "running")
      ? review.schedule
      : null;

  const schedulePreviewValidation = scheduleOpen ? validateScheduleTime(scheduleInput) : null;

  function openScheduleDialog() {
    setScheduleError("");
    setConfirmPublishScheduled(false);
    setScheduleInput(activeSchedule?.vnInputValue || getDefaultScheduleInput());
    setScheduleOpen(true);
  }

  async function saveSchedule() {
    const check = validateScheduleTime(scheduleInput);
    if (!check.ok) {
      setScheduleError(check.message);
      return;
    }
    setScheduleError("");
    setMessage("");
    setPendingAction("schedule");
    try {
      const response = await fetch(`/${encodeURIComponent(workspace)}/duyet/${review.id}/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledAt: scheduleInput,
          ...(hasTikTokVariant ? { tiktokPrivacyLevel } : {}),
        }),
        credentials: "same-origin",
      });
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
      router.refresh();
    } catch {
      setScheduleError("Không kết nối được. Hãy thử lại sau ít phút.");
    } finally {
      setPendingAction(null);
    }
  }

  async function cancelSchedule() {
    setMessage("");
    setScheduleError("");
    setConfirmPublishScheduled(false);
    setPendingAction("cancel_schedule");
    try {
      const response = await fetch(`/${encodeURIComponent(workspace)}/duyet/${review.id}/schedule`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const result = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        setMessage(result?.message ?? "Chưa hủy được lịch hẹn. Bạn thử lại sau.");
        return;
      }
      setScheduleOpen(false);
      setMessage("Đã hủy lịch hẹn đăng. Bài đã quay về trạng thái Đã duyệt.");
      router.refresh();
    } catch {
      setMessage("Không kết nối được. Hãy tải lại bài để kiểm tra trạng thái.");
    } finally {
      setPendingAction(null);
    }
  }

  async function publishNow() {
    setConfirmPublishScheduled(false);
    setScheduleOpen(false);
    setPendingAction("publish");
    setMessage("");
    setPublishStatus("");
    setPublishChannelsResult(null);
    setPublishError("");
    try {
      const response = await fetch(`/${encodeURIComponent(workspace)}/duyet/${review.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(hasTikTokVariant ? { tiktokPrivacyLevel } : {}),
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
      router.refresh();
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
        if (response.ok) {
          if (method === "PATCH") setEditingContent(false);
          router.refresh();
        }
      } catch {
        setMessage("Không kết nối được. Hãy tải lại bài để kiểm tra trạng thái.");
      } finally {
        setPendingAction(null);
      }
    });
  }

  const showApprove = canApprove && review.variants.some((variant) => variant.status === "pending_review");
  const hasPublishableVariant = review.variants.some(
    (variant) =>
      (variant.status === "approved" || variant.status === "scheduled") &&
      publishChannels.includes(variant.channel),
  );
  // Chỉ đăng khi bài đã duyệt (hoặc đã hẹn giờ) và có ít nhất một phiên bản FB/IG/TikTok (server kiểm lại).
  const showPublish =
    canApprove &&
    (review.status === "approved" || review.status === "scheduled") &&
    hasPublishableVariant;
  const showScheduleAction =
    canApprove && review.status === "approved" && hasPublishableVariant;

  const canEditCurrent = Boolean(
    current && review.canEdit && ["approved", "pending_review"].includes(current.status),
  );

  function selectVariant(id: string) {
    setActiveVariantId(id);
    setEditingContent(false);
  }

  return (
    <div
      data-full-bleed-workspace=""
      className="flex flex-col lg:grid lg:h-[calc(100vh-3.5625rem)] lg:grid-cols-[minmax(16rem,28%)_1fr] lg:overflow-hidden"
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

      {/* KHUNG PHẢI: Gọn trong một màn 1920x1080, khung xem trước dùng chiều cao còn lại (flex-1 min-h-0) */}
      <section
        aria-label="Chi tiết bài chờ duyệt"
        className="relative flex min-h-0 flex-col bg-background lg:h-full lg:overflow-hidden"
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-2.5 sm:px-4 sm:py-2.5 lg:overflow-hidden">
          {/* Thanh tiêu đề + tab kênh gọn một hàng (tự xuống dòng khi màn hẹp) */}
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border pb-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <h2 className="truncate text-section font-semibold text-foreground" title={review.title}>
                {review.title}
              </h2>
              <span className="hidden shrink-0 text-caption text-muted-foreground sm:inline">
                · {review.author}
              </span>
              <div className="shrink-0">
                <Badge
                  status={status(review.status)}
                  context={
                    activeSchedule ? { scheduledAtLabel: activeSchedule.scheduledAtLabel } : undefined
                  }
                />
              </div>
            </div>

            {current && (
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
                          if (list[0]) selectVariant(list[0].id);
                        }}
                        className={[
                          "inline-flex min-h-[2rem] cursor-pointer items-center gap-1.5 rounded-control border px-2.5 py-0.5 text-caption font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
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
                  <select
                    aria-label={`Chọn phiên bản ${label(activeChannel)}`}
                    value={current.id}
                    onChange={(event) => selectVariant(event.target.value)}
                    className="min-h-[2rem] rounded-control border border-input bg-surface px-2 py-0.5 text-caption font-semibold text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
          </header>

          {/* Cảnh báo vàng gọn: thu gọn thành thanh 1 dòng mở rộng khi cần để không đẩy khung xem trước */}
          {(review.openReviewChecks.length > 0 || review.dismissedCount > 0) && (
            <div className="flex shrink-0 flex-col gap-1.5">
              {review.openReviewChecks.length > 0 && (
                <details
                  aria-label="Điểm cần xem trước khi duyệt"
                  className="rounded-control border border-state-waiting-border/80 bg-state-waiting-bg/70 px-2.5 py-1.5 text-caption text-state-waiting"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-control font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    <span className="truncate">
                      Có {review.openReviewChecks.length} điểm cần xem trước khi duyệt
                      {review.openReviewChecks[0]?.message
                        ? ` · ${review.openReviewChecks[0].message}`
                        : ""}
                    </span>
                    <span className="shrink-0 font-medium underline underline-offset-2">Xem chi tiết</span>
                  </summary>
                  <ul className="mt-1.5 flex max-h-28 flex-col gap-1.5 overflow-y-auto border-t border-state-waiting-border/60 pt-1.5">
                    {review.openReviewChecks.map((check) => (
                      <li
                        key={check.id}
                        className="rounded-control border border-state-waiting-border/60 bg-surface px-2.5 py-1.5"
                      >
                        {check.channel && (
                          <p className="text-caption font-semibold text-state-waiting">{label(check.channel)}</p>
                        )}
                        <p className="text-caption text-foreground">{check.message}</p>
                        {check.evidence && (
                          <p className="mt-1 rounded bg-background px-2 py-0.5 text-caption text-muted-foreground">
                            &ldquo;{check.evidence}&rdquo;
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {review.dismissedCount > 0 && (
                <details
                  className="rounded-control border border-state-waiting-border/80 bg-state-waiting-bg/70 px-2.5 py-1.5 text-caption text-state-waiting"
                  aria-live="polite"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-control font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    <span>Người viết đã bỏ qua {review.dismissedCount} cảnh báo</span>
                    <span className="shrink-0 font-medium underline underline-offset-2">Xem thêm</span>
                  </summary>
                  <ul className="mt-1.5 flex max-h-28 flex-col gap-1.5 overflow-y-auto border-t border-state-waiting-border/60 pt-1.5">
                    {review.dismissedChecks.map((check) => {
                      const isSelfResponsibility = isSelfResponsibilityReason(check.reason);
                      return (
                        <li
                          key={check.id}
                          className={
                            isSelfResponsibility
                              ? "rounded-control border border-state-action-border border-l-4 bg-state-action-bg/35 px-2.5 py-1.5 text-foreground"
                              : "rounded-control border border-border bg-surface px-2.5 py-1.5 text-foreground"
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
                            <p className="mt-1 rounded bg-background px-2 py-0.5 text-caption text-muted-foreground">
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
            </div>
          )}

          {!current ? (
            <p className="text-body text-muted-foreground">Bài này chưa có phiên bản nào.</p>
          ) : editingContent && canEditCurrent ? (
            <article className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-card border border-border bg-surface">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5">
                <div className="flex items-center gap-1.5 text-caption font-semibold text-foreground">
                  <PlatformIcon platform={toPlatformName(current.channel)} tone="brand" size={16} />
                  <span>Chỉnh sửa nội dung · {label(current.channel)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingContent(false)}
                  className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-0.5 text-caption font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Quay lại xem trước
                </button>
              </div>
              <form
                key={current.hash}
                className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3"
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
                  rows={8}
                  required
                  className="min-h-[10rem] flex-1 rounded-control border border-input bg-background p-2.5 text-body text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
                <div className="flex shrink-0 justify-end gap-2">
                  <Button
                    variant="secondary"
                    disabled={pending}
                    type="button"
                    onClick={() => setEditingContent(false)}
                  >
                    Hủy
                  </Button>
                  <Button variant="primary" disabled={pending} type="submit">
                    {pending && pendingAction === "save" ? "Đang lưu…" : "Lưu nội dung"}
                  </Button>
                </div>
              </form>
            </article>
          ) : current.channel === "facebook" || current.channel === "instagram" || current.channel === "tiktok" ? (
            <PreviewViewportFrame
              fillHeight
              device={previewDevice}
              onDeviceChange={setPreviewDevice}
              title={`${label(current.channel)}${
                activeChannelVariants.length > 1
                  ? ` ${activeChannelVariants.findIndex((v) => v.id === current.id) + 1}/${activeChannelVariants.length}`
                  : ""
              } · Hiển thị trên nền tảng`}
              headerActions={
                <>
                  {current.channel === "tiktok" && tiktokPrivacyLevel === "SELF_ONLY" && (
                    <span className="inline-flex items-center rounded-full border border-state-waiting-border bg-state-waiting-bg px-2 py-0.5 text-[12px] font-semibold text-state-waiting">
                      Riêng tư
                    </span>
                  )}
                  <Badge status={status(current.status)} context={{ channelName: label(current.channel) }} />
                  {canEditCurrent && (
                    <button
                      type="button"
                      onClick={() => setEditingContent(true)}
                      className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-0.5 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Chỉnh sửa nội dung
                    </button>
                  )}
                </>
              }
            >
              {current.channel === "facebook" ? (
                <FacebookPostPreview
                  pageName={resolveFacebookPageName(workspaceName)}
                  caption={combineCaptionWithHashtags(current.body, current.hashtags)}
                  imageUrls={current.images}
                  videoUrl={current.video?.url ?? null}
                  videoPosterUrl={current.video?.posterUrl ?? null}
                  device={previewDevice}
                  imageMaxHeightClass="max-h-[34vh]"
                />
              ) : current.channel === "tiktok" ? (
                <TikTokPostPreview
                  accountName={tiktokInfo.accountName || resolveInstagramUsername(workspaceName)}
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
                  imageMaxHeightClass="max-h-[34vh]"
                />
              )}
            </PreviewViewportFrame>
          ) : (
            <article className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-card border border-border bg-surface">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5">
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
                  <Badge status={status(current.status)} context={{ channelName: label(current.channel) }} />
                  {canEditCurrent && (
                    <button
                      type="button"
                      onClick={() => setEditingContent(true)}
                      className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-0.5 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Chỉnh sửa nội dung
                    </button>
                  )}
                </div>
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3.5">
                {current.images.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {current.images.map((src, idx) => {
                      const imgAlt = `Ảnh đính kèm bài ${label(current.channel)}`;
                      return (
                        <button
                          key={`${idx}-${src}`}
                          type="button"
                          aria-label={
                            current.images.length > 1
                              ? `Xem ảnh ${idx + 1} trên ${current.images.length}`
                              : "Xem ảnh lớn"
                          }
                          onClick={() => setLightbox(openLightboxGalleryState(current.images, idx, imgAlt))}
                          className="group cursor-zoom-in overflow-hidden rounded-control border border-border bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <Image
                            src={src}
                            unoptimized
                            width={324}
                            height={405}
                            className="max-h-[34vh] w-auto max-w-full object-contain transition-opacity group-hover:opacity-95"
                            alt={imgAlt}
                          />
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="whitespace-pre-line break-words text-body leading-relaxed text-foreground">
                  {current.body}
                </div>

                {current.hashtags.length > 0 && (
                  <p className="break-words text-caption text-brand-dark">{current.hashtags.join(" ")}</p>
                )}
              </div>
            </article>
          )}

          {/* Kết quả đăng bài (nếu có) */}
          {(channelResults.length > 0 || effectivePublishError) && (
            <section
              aria-label="Kết quả đăng bài"
              aria-live="polite"
              className="flex shrink-0 flex-col gap-1.5 rounded-card border border-border bg-surface p-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-caption font-semibold text-foreground">Kết quả đăng bài</h3>
                {overallBadge && <Badge {...overallBadge} />}
              </div>
              <ul className="flex max-h-24 flex-col gap-1.5 overflow-y-auto">
                {channelResults.map((result) => {
                  const channelName = label(result.channel);
                  if (result.status === "success") {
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
                        <summary className="cursor-pointer rounded-control font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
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
                    <details open>
                      <summary className="cursor-pointer rounded-control font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                        ! Chưa đăng được, bấm để xem cách sửa
                      </summary>
                      <p className="mt-1 text-foreground">{effectivePublishError}</p>
                    </details>
                  </li>
                )}
              </ul>
            </section>
          )}

          {/* Lịch sử duyệt thu gọn */}
          <details className="shrink-0 rounded-control border border-border bg-surface px-2.5 py-1.5 text-caption">
            <summary className="cursor-pointer rounded-control font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Lịch sử duyệt ({review.history.length})
            </summary>
            {review.history.length ? (
              <ul className="mt-1.5 flex max-h-24 flex-col gap-1 overflow-y-auto border-t border-border pt-1.5 text-muted-foreground">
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
              <p className="mt-1.5 text-muted-foreground">Chưa có lượt duyệt.</p>
            )}
          </details>
        </div>

        {/* Thanh thao tác dính đáy khung phải */}
        <div className="sticky bottom-0 z-10 shrink-0 border-t border-border bg-surface px-3 py-2 sm:px-4">
          {activeSchedule && (
            <div
              role="status"
              className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-state-ok-bg px-3 py-2 text-caption text-state-ok"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">
                  {activeSchedule.status === "running"
                    ? `⏳ Đang tự động đăng (lịch ${activeSchedule.scheduledAtLabel} · giờ Việt Nam)`
                    : `✓ Đã hẹn đăng lúc ${activeSchedule.scheduledAtLabel} (giờ Việt Nam)`}
                </span>
                <Link
                  href={`/${encodeURIComponent(workspace)}/lich`}
                  className="font-semibold underline underline-offset-2 hover:opacity-80"
                >
                  Xem Kế hoạch
                </Link>
              </div>
              {canApprove && activeSchedule.canCancelOrReschedule && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={openScheduleDialog}
                    className="inline-flex min-h-[2.25rem] cursor-pointer items-center rounded-control border border-input bg-surface px-3 py-1 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                  >
                    Đổi giờ
                  </button>
                  <button
                    type="button"
                    disabled={pending || pendingAction !== null}
                    onClick={() => startTransition(cancelSchedule)}
                    className="inline-flex min-h-[2.25rem] cursor-pointer items-center rounded-control border border-state-action-border bg-surface px-3 py-1 text-caption font-semibold text-state-action transition-colors hover:bg-state-action-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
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
              className="mb-2 rounded-card border border-primary/50 bg-background p-3 shadow-sm"
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-1 flex-col gap-1.5">
                  <label
                    htmlFor="inline-schedule-datetime"
                    className="text-caption font-semibold text-foreground"
                  >
                    {activeSchedule ? "Chọn giờ đăng mới (giờ Việt Nam)" : "Chọn ngày giờ đăng (giờ Việt Nam)"}
                  </label>
                  <input
                    id="inline-schedule-datetime"
                    type="datetime-local"
                    value={scheduleInput}
                    min={getMinScheduleInput()}
                    onChange={(event) => {
                      setScheduleInput(event.target.value);
                      setScheduleError("");
                    }}
                    className="min-h-touch w-full max-w-xs rounded-control border border-input bg-surface px-3 py-2 text-body text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                  {scheduleError ? (
                    <p role="alert" className="text-caption font-medium text-state-action">
                      {scheduleError}
                    </p>
                  ) : schedulePreviewValidation?.ok ? (
                    <p className="text-caption font-medium text-state-ok">
                      Sẽ đăng lúc {schedulePreviewValidation.vnLabel} (giờ Việt Nam)
                    </p>
                  ) : (
                    <p className="text-caption text-state-waiting">
                      {schedulePreviewValidation?.message ||
                        `Chọn thời điểm sau hiện tại ít nhất 2 phút (${formatVnDateTime(new Date())}).`}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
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
                        : "Xác nhận hẹn giờ"}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {confirmPublishScheduled && activeSchedule && (
            <div
              role="alertdialog"
              aria-label="Xác nhận hủy lịch và đăng ngay"
              className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-control border border-state-waiting-border bg-state-waiting-bg px-3 py-2 text-caption text-state-waiting"
            >
              <p className="font-medium">
                Bài đang hẹn đăng lúc {activeSchedule.scheduledAtLabel} (giờ Việt Nam). Bạn muốn hủy lịch này và đăng ngay bây giờ?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pending || pendingAction !== null}
                  onClick={() => setConfirmPublishScheduled(false)}
                  className="inline-flex min-h-[2.25rem] cursor-pointer items-center rounded-control border border-input bg-surface px-3 py-1 font-semibold text-foreground hover:border-primary"
                >
                  Giữ lịch hẹn
                </button>
                <button
                  type="button"
                  disabled={pending || pendingAction !== null}
                  onClick={() => startTransition(publishNow)}
                  className="inline-flex min-h-[2.25rem] cursor-pointer items-center rounded-control bg-primary px-3 py-1 font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  Hủy lịch & Đăng ngay
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {showApprove && (
                <Button
                  variant="primary"
                  type="button"
                  disabled={pending || pendingAction !== null}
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
                  variant={showApprove || Boolean(activeSchedule) ? "secondary" : "primary"}
                  type="button"
                  disabled={pending || pendingAction !== null || activeSchedule?.status === "running"}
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

              {showPublish && hasTikTokVariant && tiktokInfo.loaded && (
                <div className="flex flex-wrap items-center gap-2 text-caption">
                  {tiktokInfo.connected && tiktokInfo.missingPublishScope ? (
                    <>
                      <span className="rounded-control border border-state-action-border bg-state-action-bg px-2.5 py-1 font-medium text-state-action">
                        Kết nối TikTok chưa có quyền đăng video
                      </span>
                      <a
                        href={`/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/duyet?item=${review.id}`)}`}
                        className="inline-flex min-h-[2rem] items-center rounded-control border border-primary bg-primary-soft px-2.5 py-1 font-semibold text-brand-dark hover:bg-primary hover:text-primary-foreground"
                      >
                        Kết nối lại
                      </a>
                    </>
                  ) : !tiktokInfo.connected || tiktokInfo.needsReconnect ? (
                    <a
                      href={`/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/duyet?item=${review.id}`)}`}
                      className="inline-flex min-h-[2rem] items-center rounded-control border border-primary bg-primary-soft px-2.5 py-1 font-semibold text-brand-dark hover:bg-primary hover:text-primary-foreground"
                    >
                      {tiktokInfo.needsReconnect ? "Kết nối lại TikTok" : "Kết nối TikTok"}
                    </a>
                  ) : tiktokInfo.sandboxOnly ? (
                    <span className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1 font-medium text-state-waiting">
                      Đăng ở chế độ riêng tư (app TikTok chưa được duyệt công khai)
                    </span>
                  ) : (
                    <label className="inline-flex items-center gap-1.5">
                      <span className="font-medium text-muted-foreground">TikTok:</span>
                      <select
                        aria-label="Chế độ hiển thị TikTok"
                        value={tiktokPrivacyLevel}
                        onChange={(event) => setTiktokPrivacyLevel(event.target.value)}
                        className="min-h-[2rem] rounded-control border border-input bg-surface px-2 py-0.5 text-caption font-semibold text-foreground focus:border-primary focus:outline-none"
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

              {showScheduleAction && (
                <button
                  type="button"
                  disabled={pending || pendingAction !== null}
                  onClick={openScheduleDialog}
                  className="inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control border border-input bg-surface px-3.5 text-body font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                >
                  Chọn giờ đăng
                </button>
              )}

              {!showApprove && !showPublish && review.status !== "approved" && review.status !== "scheduled" && (
                <p className="text-caption text-muted-foreground">
                  {canApprove
                    ? "Bài hiện không ở trạng thái chờ duyệt hoặc sẵn sàng đăng."
                    : "Chỉ người duyệt hoặc quản trị mới có thể duyệt và đăng bài."}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
        </div>
      </section>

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
