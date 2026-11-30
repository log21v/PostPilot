"use client";

import { useState } from "react";
import { Badge, Button, Card, Notice } from "@/components/ui";
import type { DemoApproval, DemoApprovalPreview } from "../../_demo/data";

interface ApprovalViewProps {
  data: DemoApproval;
  canApprove: boolean;
}

export function ApprovalView({ data, canApprove }: ApprovalViewProps) {
  const [isFixed, setIsFixed] = useState<boolean>(false);
  const [activeChannel, setActiveChannel] =
    useState<DemoApprovalPreview["channelKey"]>("facebook");
  const [actionFeedback, setActionFeedback] = useState<{
    tone: "ok" | "waiting";
    title: string;
    description: string;
  } | null>(null);

  const currentPreview =
    data.previews.find((item) => item.channelKey === activeChannel) ??
    data.previews[0];

  function handleAutoFix() {
    setIsFixed(true);
    setActionFeedback(null);
  }

  function handleSendForApproval() {
    setActionFeedback({
      tone: "ok",
      title: `Đã gửi cho ${data.approverName} duyệt`,
      description:
        "Trạng thái đã chuyển sang chờ duyệt trong mẫu giao diện (chưa lưu máy chủ).",
    });
  }

  function handleApproverApprove() {
    setActionFeedback({
      tone: "ok",
      title: `${data.approverName} đã duyệt, cho phép đăng`,
      description:
        "Bài viết đủ điều kiện chuyển sang bước hẹn giờ đăng trong Lịch đăng.",
    });
  }

  function handleApproverRequestEdit() {
    setActionFeedback({
      tone: "waiting",
      title: `Đã gửi yêu cầu nhờ ${data.writerName} sửa lại`,
      description:
        "Người viết sẽ nhận được ghi chú để chỉnh sửa trước khi gửi duyệt lại.",
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {!isFixed && (
        <Notice
          tone="action"
          title="Còn 1 việc phải sửa"
          description={data.issueSummary}
          action={
            <Button variant="secondary" onClick={handleAutoFix}>
              Sửa giúp tôi
            </Button>
          }
        />
      )}

      {actionFeedback && (
        <Notice
          tone={actionFeedback.tone}
          title={actionFeedback.title}
          description={actionFeedback.description}
        />
      )}

      <div
        role="tablist"
        aria-label="Chọn kênh xem trước"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {data.previews.map((preview) => {
          const isActive = preview.channelKey === activeChannel;
          return (
            <button
              key={preview.channelKey}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveChannel(preview.channelKey)}
              className={[
                "flex min-h-[52px] cursor-pointer items-center justify-center rounded-control border px-4 py-3 text-body font-semibold transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isActive
                  ? "border-primary bg-primary-soft text-brand-dark"
                  : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
              ].join(" ")}
            >
              {preview.channelLabel}
            </button>
          );
        })}
      </div>

      <Card
        title={data.postTitle}
        description={`Kênh đang xem: ${currentPreview.channelLabel}`}
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="draft" icon="✦" label="AI viết nháp" />
          {isFixed ? (
            <Badge tone="ok" icon="✓" label="Đã sửa câu lỗi" />
          ) : (
            <Badge tone="action" icon="!" label="Cần sửa trước khi gửi" />
          )}
        </div>

        <div className="whitespace-pre-line rounded-control border border-border bg-background p-4 text-body text-foreground">
          {isFixed
            ? currentPreview.contentFixed
            : currentPreview.contentWithIssue}
        </div>

        <div className="mt-6 flex justify-end">
          <Button
            variant="primary"
            disabled={!isFixed}
            onClick={handleSendForApproval}
          >
            {`Gửi cho ${data.approverName} duyệt`}
          </Button>
        </div>
      </Card>

      {canApprove && <Card
        title="Góc nhìn người duyệt"
        description={`Mô phỏng thao tác của ${data.approverName} khi kiểm tra bài của ${data.writerName}.`}
      >
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={handleApproverApprove}>
            ✓ Duyệt, cho phép đăng
          </Button>
          <Button variant="secondary" onClick={handleApproverRequestEdit}>
            {`Nhờ ${data.writerName} sửa`}
          </Button>
        </div>
      </Card>}
    </div>
  );
}
