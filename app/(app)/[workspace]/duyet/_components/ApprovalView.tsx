"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge, Button, Card, type SystemStatus } from "@/components/ui";
import type { Review } from "@/lib/approval/read";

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
  override_check: "bỏ qua cờ kiểm",
  reopen: "đưa về Chờ duyệt",
};

const severityLabels: Record<string, string> = {
  block: "Cảnh báo chặn",
  review: "Cần người duyệt xem",
  info: "Gợi ý",
};

// Kết quả đăng theo kênh (lib/publish trả về sau khi bấm Đăng ngay).
type ChannelOutcome = {
  channel: string;
  status: string;
  postId?: string | null;
  message?: string | null;
  error?: string | null;
};

// publish_records lưu 'unknown' khi Meta có thể đã nhận bài: hiện lời thường, không lộ mã kỹ thuật.
function outcomeMessage(result: ChannelOutcome): string {
  const message = result.message ?? result.error;
  if (!message) return "Kiểm tra kết nối kênh đăng rồi thử lại.";
  if (message === "unknown") return "Chưa rõ Meta đã nhận bài chưa. Cần đối soát trước khi thử lại.";
  return message;
}
// read.ts đọc thêm publish_records để giữ kết quả sau khi tải lại trang.
type StoredPublishResult = { channel: string; status: string; postId: string | null; error: string | null };

const publishChannels = ["facebook", "instagram"];

// Một kênh có thể có nhiều lượt đăng khi thử lại: chỉ hiện kết quả cuối, ưu tiên lượt thành công.
function latestStoredResults(results: StoredPublishResult[]): StoredPublishResult[] {
  const byChannel = new Map<string, StoredPublishResult>();
  for (const result of results) {
    if (byChannel.get(result.channel)?.status !== "success") byChannel.set(result.channel, result);
  }
  return [...byChannel.values()];
}

interface Props {
  workspace: string;
  review: Review;
  canApprove: boolean;
}

export function ApprovalView({ workspace, review, canApprove }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [publishStatus, setPublishStatus] = useState("");
  const [publishChannelsResult, setPublishChannelsResult] = useState<ChannelOutcome[] | null>(null);
  const [publishError, setPublishError] = useState("");
  const [activeVariantId, setActiveVariantId] = useState(review.variants[0]?.id ?? "");
  const current = review.variants.find(variant => variant.id === activeVariantId) ?? review.variants[0];
  const label = (channel: string) => channels[channel] ?? channel;
  const status = (value: string): SystemStatus => systemStatus[value] ?? "Nháp";

  // Đánh số nếu một bài có nhiều phiên bản cùng kênh (ví dụ nhiều email theo nhóm khách).
  const channelCounts = new Map<string, number>();
  for (const variant of review.variants) {
    channelCounts.set(variant.channel, (channelCounts.get(variant.channel) ?? 0) + 1);
  }
  const channelSeen = new Map<string, number>();
  const variantTabLabel = new Map<string, string>();
  for (const variant of review.variants) {
    const base = label(variant.channel);
    const total = channelCounts.get(variant.channel) ?? 1;
    if (total > 1) {
      const idx = (channelSeen.get(variant.channel) ?? 0) + 1;
      channelSeen.set(variant.channel, idx);
      variantTabLabel.set(variant.id, `${base} ${idx}`);
    } else {
      variantTabLabel.set(variant.id, base);
    }
  }

  // Khi chưa bấm Đăng ngay trong phiên này, hiện kết quả đã lưu từ lần đăng trước.
  const storedResults = latestStoredResults(review.publishResults);
  const channelResults: ChannelOutcome[] = publishChannelsResult ??
    storedResults.map(result => ({ ...result, message: result.error }));
  const overallStatus = publishStatus || (channelResults.length
    ? channelResults.every(result => result.status === "success") ? "success"
      : channelResults.some(result => result.status === "success") ? "partial" : "failed"
    : publishError ? "failed" : "");
  const overallBadge: { tone: "ok" | "waiting" | "action"; icon: string; label: string } | null =
    overallStatus === "success" ? { tone: "ok", icon: "✓", label: "Đã đăng" }
      : overallStatus === "partial" ? { tone: "waiting", icon: "!", label: "Đăng một phần" }
        : overallStatus === "failed" ? { tone: "action", icon: "!", label: "Chưa đăng được" } : null;

  async function publishNow() {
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
      const result = await response.json().catch(() => null) as
        { status?: string; channels?: ChannelOutcome[]; message?: string } | null;
      if (!response.ok) {
        setPublishError(result?.message ?? "Chưa đăng được bài. Vui lòng thử lại sau.");
        return;
      }
      setPublishStatus(result?.status ?? "");
      setPublishChannelsResult(Array.isArray(result?.channels) ? result.channels : []);
      if (result?.status === "success") router.refresh();
    } catch {
      setPublishError("Không kết nối được. Hãy tải lại bài để kiểm tra trạng thái.");
    }
  }

  function submit(method: "POST" | "PATCH", payload: object) {
    setMessage("");
    startTransition(async () => {
      try {
        const response = await fetch(`/${encodeURIComponent(workspace)}/duyet/${review.id}/decision`, {
          method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
        });
        if (response.redirected) { router.refresh(); return; }
        const result = await response.json();
        setMessage(response.ok ? (method === "POST" ? "Đã duyệt bài." : "Đã lưu nội dung.") : result.message);
        if (response.ok) router.refresh();
      } catch {
        setMessage("Không kết nối được. Hãy tải lại bài để kiểm tra trạng thái.");
      }
    });
  }

  if (!current) return <p>Bài này chưa có phiên bản nào.</p>;

  const showApprove = canApprove && review.variants.some(variant => variant.status === "pending_review");
  // Chỉ đăng khi bài đã duyệt và có ít nhất một phiên bản Facebook/Instagram đã duyệt (server kiểm lại).
  const showPublish = canApprove && review.status === "approved" &&
    review.variants.some(variant => variant.status === "approved" && publishChannels.includes(variant.channel));

  return <div className="flex flex-col gap-6">
    {review.items.length > 1 && <nav aria-label="Danh sách bài chờ duyệt" className="flex flex-wrap gap-2">
      {review.items.map(item => {
        const selected = item.id === review.id;
        return <Link key={item.id} href={`/${encodeURIComponent(workspace)}/duyet?item=${encodeURIComponent(item.id)}`}
          aria-current={selected ? "page" : undefined}
          className={[
            "inline-flex min-h-[2.5rem] items-center gap-2 rounded-control border px-3 py-1.5 text-caption font-semibold transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            selected
              ? "border-primary bg-primary-soft text-brand-dark"
              : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
          ].join(" ")}>
          <span className="max-w-[16rem] truncate">{item.title}</span>
          <Badge status={status(item.status)} />
        </Link>;
      })}
    </nav>}

    <header className="flex flex-col gap-2">
      <h2 className="text-section font-semibold">{review.title}</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Badge status={status(review.status)} />
        <span className="text-caption text-muted-foreground">Người viết: {review.author}</span>
      </div>
    </header>

    {review.dismissedCount > 0 && <div
      className="rounded-card border border-state-waiting-border bg-state-waiting-bg p-4 text-state-waiting"
      aria-live="polite">
      <p className="text-body font-semibold">
        Người viết đã bỏ qua {review.dismissedCount} cảnh báo
      </p>
      <details className="mt-2">
        <summary className="cursor-pointer text-caption font-semibold underline underline-offset-4">
          Xem danh sách cảnh báo đã bỏ qua
        </summary>
        <ul className="mt-3 flex flex-col gap-2.5">
          {review.dismissedChecks.map(check => <li key={check.id}
            className="rounded-control border border-border bg-surface p-3 text-foreground">
            <div className="flex flex-wrap items-center gap-2 text-caption">
              <span className="font-semibold text-state-waiting">
                {severityLabels[check.severity] ?? "Cảnh báo"}
              </span>
              {check.channel && <span className="text-muted-foreground">· {label(check.channel)}</span>}
              <span className="text-muted-foreground">· {check.actor} bỏ qua lúc {check.time}</span>
            </div>
            {check.explanation && <p className="mt-1 text-body">{check.explanation}</p>}
            {check.evidence && <p className="mt-1 rounded bg-background px-2.5 py-1.5 text-caption text-muted-foreground">
              &ldquo;{check.evidence}&rdquo;
            </p>}
            {check.reason && <p className="mt-1 text-caption text-muted-foreground">
              Ghi chú: {check.reason}
            </p>}
          </li>)}
        </ul>
      </details>
    </div>}

    <div role="tablist" aria-label="Chọn kênh xem trước" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {review.variants.map(variant => {
        const active = variant.id === current.id;
        return <button key={variant.id} type="button" role="tab" aria-selected={active}
          onClick={() => setActiveVariantId(variant.id)}
          className={[
            "flex min-h-[52px] cursor-pointer items-center justify-center rounded-control border px-4 py-3 text-body font-semibold transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            active
              ? "border-primary bg-primary-soft text-brand-dark"
              : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
          ].join(" ")}>
          {variantTabLabel.get(variant.id) ?? label(variant.channel)}
        </button>;
      })}
    </div>

    <Card title={review.title} description={`Kênh đang xem: ${variantTabLabel.get(current.id) ?? label(current.channel)}`}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge status={status(current.status)} context={{ channelName: label(current.channel) }} />
      </div>
      <div className="flex flex-col gap-4">
        {current.images.map(src => <Image key={src} src={src} unoptimized width={324} height={405}
          className="max-w-full rounded-control object-contain"
          alt={`Ảnh đính kèm bài ${label(current.channel)}`} />)}
        <div className="whitespace-pre-line rounded-control border border-border bg-background p-4 text-body text-foreground">
          {current.body}
        </div>
        {current.hashtags.length > 0 && <p className="text-caption text-muted-foreground">{current.hashtags.join(" ")}</p>}
      </div>
      {review.canEdit && ["approved", "pending_review"].includes(current.status) && <details className="mt-4">
        <summary className="cursor-pointer text-body font-semibold">Chỉnh sửa nội dung</summary>
        <form key={current.hash} className="mt-4 flex flex-col gap-3" onSubmit={event => {
          event.preventDefault();
          submit("PATCH", {
            variantId: current.id, expectedHash: current.hash,
            body: new FormData(event.currentTarget).get("body"),
          });
        }}>
          <label htmlFor={current.id}>Nội dung {label(current.channel)}</label>
          <textarea id={current.id} name="body" defaultValue={current.body} rows={6} required
            className="rounded-control border border-input p-3" />
          <Button variant="secondary" disabled={pending} type="submit">Lưu nội dung</Button>
        </form>
      </details>}
    </Card>

    {(channelResults.length > 0 || publishError) && <Card title="Kết quả đăng bài" aria-live="polite">
      {overallBadge && <div className="mb-4"><Badge {...overallBadge} /></div>}
      <ul className="flex flex-col gap-3">
        {channelResults.map(result => {
          const channelName = label(result.channel);
          if (result.status === "success") return <li key={`${result.channel}-ok`}
            className="rounded-control border border-border bg-state-ok-bg p-4 text-state-ok">
            <p className="text-body font-semibold">✓ Đã đăng lên {channelName}</p>
          </li>;
          if (result.status === "busy" || result.status === "publishing") return <li key={`${result.channel}-busy`}
            className="rounded-control border border-state-waiting-border bg-state-waiting-bg p-4 text-state-waiting">
            <p className="text-body font-semibold">⏳ {channelName} đang được đăng</p>
            <p className="mt-1 text-caption">
              {result.message ?? "Bài đang được đăng hoặc cần đối soát trước khi thử lại."}
            </p>
          </li>;
          return <li key={`${result.channel}-fail`}
            className="rounded-control border border-state-action-border bg-state-action-bg p-4 text-state-action">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge tone="action" icon="!" label="Lỗi – cần xử lý" />
              <span className="text-body font-semibold">{channelName}</span>
            </div>
            <details>
              <summary className="cursor-pointer text-body font-semibold">
                ! Chưa đăng được, bấm để xem cách sửa
              </summary>
              <p className="mt-2 text-body">{outcomeMessage(result)}</p>
            </details>
          </li>;
        })}
        {publishError && <li className="rounded-control border border-state-action-border bg-state-action-bg p-4 text-state-action">
          <details>
            <summary className="cursor-pointer text-body font-semibold">
              ! Chưa đăng được, bấm để xem cách sửa
            </summary>
            <p className="mt-2 text-body">{publishError}</p>
          </details>
        </li>}
      </ul>
    </Card>}

    {showPublish && <div className="flex flex-col gap-2">
      <Button variant={showApprove ? "secondary" : "primary"} type="button" disabled={pending}
        onClick={() => startTransition(publishNow)}>
        Đăng ngay
      </Button>
      <p className="text-caption text-muted-foreground">
        Bài đã duyệt. Bấm Đăng ngay để đăng lên các kênh đã duyệt.
      </p>
    </div>}
    {showApprove &&
      <Button variant="primary" type="button" disabled={pending}
        onClick={() => submit("POST", {
          expectedHashes: Object.fromEntries(review.variants.map(variant => [variant.id, variant.hash])),
        })}>
        Duyệt bài này
      </Button>}
    <p role="status" aria-live="polite" className="text-body">{message}</p>

    <Card title="Lịch sử duyệt">
      {review.history.length ? <ul className="flex flex-col gap-2">{review.history.map(event => <li key={event.id}>
        {event.time} · {event.actor} {actions[event.action] ?? event.action}
        {event.channel ? ` ${label(event.channel)}` : ""}
      </li>)}</ul> : <p>Chưa có lượt duyệt.</p>}
    </Card>
  </div>;
}
