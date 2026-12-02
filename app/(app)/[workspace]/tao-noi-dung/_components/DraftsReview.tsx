"use client";
// Người giữ: Thùy (C11, C12 — T13). Điểm dừng 2: tab theo nền tảng (khi > 1 kênh) + thẻ bản nháp + báo cáo cách làm.
import { useState } from "react";
import Link from "next/link";
import { Badge, Button, Notice } from "@/components/ui";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { StepError } from "@/lib/pipeline/errors";
import type { Fact } from "@/lib/pipeline/extractFacts";
import type { VariantDraft, VariantFlag } from "@/lib/pipeline/generateVariants";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import type { VariantMatrix } from "@/lib/pipeline/variantMatrix";
import type { KnowledgeReference } from "../actions";
import { DraftReport } from "./DraftReport";
import { summarizeDraftStatus } from "./draftSummary";
import {
  buildDraftPlatformTabs,
  resolveActivePlatformTab,
  shouldShowPlatformTabs,
} from "./draftTabsLogic";

const CHANNEL_LABELS: Record<VariantDraft["channel"], string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  email: "Email gửi riêng",
  message: "Tin nhắn gửi riêng",
};

export function refOf(v: Pick<VariantDraft, "channel" | "segment_id">): string {
  return `${v.channel}:${v.segment_id ?? "public"}`;
}

export interface DraftsReviewProps {
  workspace: string;
  drafts: readonly VariantDraft[] | null;
  draftFlags: readonly VariantFlag[];
  matrix: VariantMatrix | null;
  isWriting: boolean;
  writeError: StepError | null;
  onRetryWrite: () => void;
  reviews: readonly DraftReview[] | null;
  isChecking: boolean;
  reviewError: StepError | null;
  onRetryReview: () => void;
  onShowManual: () => void;
  showManual: boolean;
  submittedForApproval: boolean;
  onSubmitForApproval: () => void;
  /** Ẩn khối nút Gửi duyệt bên trong khi bố cục 2 khung đã ghim nút ở đáy khung phải. */
  hideSubmitFooter?: boolean;
  /** MT-P1: dữ liệu cho Báo cáo cách làm bài dưới mỗi bản nháp. */
  facts?: readonly Fact[];
  knowledgeUsed?: readonly KnowledgeReference[];
  knowledgeSource?: "demo";
  model?: string;
  reviewModel?: string;
  reviewUsedFallback?: boolean;
  topic?: string;
}

function DraftCard({
  draft,
  review,
  segmentName,
  facts,
  knowledgeUsed,
  knowledgeSource,
  model,
  reviewModel,
  reviewUsedFallback,
  topic,
}: {
  draft: VariantDraft;
  review?: DraftReview;
  segmentName?: string;
  facts: readonly Fact[];
  knowledgeUsed: readonly KnowledgeReference[];
  knowledgeSource: "demo";
  model: string;
  reviewModel: string;
  reviewUsedFallback: boolean;
  topic: string;
}) {
  const ref = refOf(draft);
  const status = summarizeDraftStatus(review);

  return (
    <article
      className="flex flex-col justify-between rounded-card border border-border bg-surface p-3.5"
      aria-label={ref}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <h3 className="text-section font-semibold text-foreground">
            {CHANNEL_LABELS[draft.channel]}
            {segmentName ? ` · ${segmentName}` : ""}
          </h3>
          <Badge
            tone={status.tone}
            icon={status.tone === "ok" ? "✓" : status.tone === "action" ? "!" : "•"}
            label={status.label}
          />
        </div>

        {draft.subject && (
          <p className="mt-2 text-body font-semibold text-foreground">{draft.subject}</p>
        )}
        <p className="mt-2 whitespace-pre-line text-body text-foreground">{draft.text}</p>
        {draft.hashtags.length > 0 && (
          <p className="mt-1.5 text-caption text-brand-dark">{draft.hashtags.join(" ")}</p>
        )}
      </div>

      <DraftReport
        draft={draft}
        facts={facts}
        knowledgeUsed={knowledgeUsed}
        knowledgeSource={knowledgeSource}
        review={review}
        model={model}
        reviewModel={reviewModel}
        reviewUsedFallback={reviewUsedFallback}
        topic={topic}
      />
    </article>
  );
}

export function DraftsReview({
  workspace,
  drafts,
  isWriting,
  writeError,
  onRetryWrite,
  reviews,
  isChecking,
  reviewError,
  onRetryReview,
  onShowManual,
  showManual,
  submittedForApproval,
  onSubmitForApproval,
  hideSubmitFooter = false,
  facts = [],
  knowledgeUsed = [],
  knowledgeSource = "demo",
  model = "",
  reviewModel = "",
  reviewUsedFallback = false,
  topic = "",
}: DraftsReviewProps) {
  const [selectedChannel, setSelectedChannel] = useState<VariantDraft["channel"] | null>(null);

  const names = new Map(DEMO_SEGMENTS.map((s) => [s.id, s.name]));
  const reviewByRef = new Map((reviews ?? []).map((r) => [r.ref, r]));
  const blockingCount = (reviews ?? []).filter((r) => r.blocking).length;

  if (isWriting) return null;

  if (writeError) {
    return (
      <div className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-3.5">
        <Notice tone="action" title="Chưa viết được bài" description={writeError.error} />
        <div className="flex flex-wrap gap-2">
          {writeError.retryable && (
            <Button variant="primary" onClick={onRetryWrite}>
              Thử lại
            </Button>
          )}
          {!showManual && (
            <Button variant="secondary" onClick={onShowManual}>
              Tự soạn tay
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (!drafts || drafts.length === 0) return null;

  const tabs = buildDraftPlatformTabs(drafts, reviews);
  const showTabs = shouldShowPlatformTabs(tabs);
  const activeChannel = resolveActivePlatformTab(tabs, selectedChannel);
  const activeTab = tabs.find((t) => t.channel === activeChannel) ?? tabs[0];
  const visibleDrafts = activeTab ? activeTab.drafts : drafts;
  const canSubmit = !isChecking && !!reviews && blockingCount === 0 && !submittedForApproval;

  return (
    <section aria-label="Bản nháp bài viết" className="flex flex-col gap-3">
      {!isChecking && reviewError && (
        <div className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-3.5">
          <Notice tone="action" title="Chưa kiểm tra được bản nháp" description={reviewError.error} />
          {reviewError.retryable && (
            <div>
              <Button variant="primary" onClick={onRetryReview}>
                Kiểm tra lại
              </Button>
            </div>
          )}
        </div>
      )}

      {showTabs && (
        <div
          role="tablist"
          aria-label="Chọn nền tảng xem bản nháp"
          className="flex flex-wrap items-center gap-1.5"
        >
          {tabs.map((tab) => {
            const isActive = tab.channel === activeTab?.channel;
            const statusPillClass = isActive
              ? "bg-surface/20 text-primary-foreground"
              : tab.status.tone === "ok"
                ? "bg-state-ok-bg text-state-ok"
                : tab.status.tone === "action"
                  ? "bg-state-action-bg text-state-action"
                  : tab.status.tone === "waiting"
                    ? "bg-state-waiting-bg text-state-waiting"
                    : "bg-state-draft-bg text-state-draft";

            return (
              <button
                key={tab.channel}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedChannel(tab.channel)}
                className={[
                  "inline-flex min-h-[2.25rem] cursor-pointer items-center gap-1.5 rounded-control border px-3 py-1 text-caption font-semibold transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
                ].join(" ")}
              >
                <span>{tab.label}</span>
                <span className={["rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none", statusPillClass].join(" ")}>
                  {tab.status.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div role="tabpanel" className="flex flex-col gap-3">
        {visibleDrafts.map((d) => (
          <DraftCard
            key={refOf(d)}
            draft={d}
            review={reviewByRef.get(refOf(d))}
            segmentName={d.segment_id ? names.get(d.segment_id) : undefined}
            facts={facts}
            knowledgeUsed={knowledgeUsed}
            knowledgeSource={knowledgeSource}
            model={model}
            reviewModel={reviewModel}
            reviewUsedFallback={reviewUsedFallback}
            topic={topic}
          />
        ))}
      </div>

      {!hideSubmitFooter && (
        <div className="flex flex-col gap-3">
          <Button variant="primary" fullWidth onClick={onSubmitForApproval} disabled={!canSubmit}>
            {submittedForApproval ? "Đã gửi duyệt" : "Gửi duyệt"}
          </Button>

          {!isChecking && reviews && blockingCount > 0 && (
            <p role="status" className="text-caption text-state-action">
              Còn {blockingCount} bài cần sửa trước khi gửi duyệt. Bấm &ldquo;Xem chi tiết&rdquo; trên thẻ bài để xem chỗ cần sửa.
            </p>
          )}

          {submittedForApproval && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-state-ok-bg px-4 py-3 text-caption font-semibold text-state-ok">
              <span>Đã chuyển bản nháp sang mục Chờ duyệt.</span>
              {workspace && (
                <Link
                  href={`/${workspace}/duyet`}
                  className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Mở mục Chờ duyệt
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
