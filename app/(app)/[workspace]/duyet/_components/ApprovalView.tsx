"use client";

import Image from "next/image";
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

interface Props {
  workspace: string;
  review: Review;
  canApprove: boolean;
}

export function ApprovalView({ workspace, review, canApprove }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [activeChannel, setActiveChannel] = useState(review.variants[0]?.channel ?? "facebook");
  const current = review.variants.find(variant => variant.channel === activeChannel) ?? review.variants[0];
  const label = (channel: string) => channels[channel] ?? channel;
  const status = (value: string): SystemStatus => systemStatus[value] ?? "Nháp";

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

  return <div className="flex flex-col gap-6">
    <header className="flex flex-col gap-2">
      <h2 className="text-section font-semibold">{review.title}</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Badge status={status(review.status)} />
        <span className="text-caption text-muted-foreground">Người viết: {review.author}</span>
      </div>
    </header>

    <div role="tablist" aria-label="Chọn kênh xem trước" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {review.variants.map(variant => {
        const active = variant.channel === current.channel;
        return <button key={variant.id} type="button" role="tab" aria-selected={active}
          onClick={() => setActiveChannel(variant.channel)}
          className={[
            "flex min-h-[52px] cursor-pointer items-center justify-center rounded-control border px-4 py-3 text-body font-semibold transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            active
              ? "border-primary bg-primary-soft text-brand-dark"
              : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
          ].join(" ")}>
          {label(variant.channel)}
        </button>;
      })}
    </div>

    <Card title={review.title} description={`Kênh đang xem: ${label(current.channel)}`}>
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

    {canApprove && review.variants.some(variant => variant.status === "pending_review") &&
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
