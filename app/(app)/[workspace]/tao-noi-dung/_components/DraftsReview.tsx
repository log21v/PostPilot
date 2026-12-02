"use client";
// Người giữ: Thùy (C11, C12 — T13). Điểm dừng 2: hiện 2 thẻ bài (Facebook, Instagram) và 1 nút lớn "Gửi duyệt".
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
      className="flex flex-col justify-between rounded-card border border-border bg-surface p-5"
      aria-label={ref}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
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
          <p className="mt-3 text-body font-semibold text-foreground">{draft.subject}</p>
        )}
        <p className="mt-3 whitespace-pre-line text-body text-foreground">{draft.text}</p>
        {draft.hashtags.length > 0 && (
          <p className="mt-2 text-caption text-brand-dark">{draft.hashtags.join(" ")}</p>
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
  facts = [],
  knowledgeUsed = [],
  knowledgeSource = "demo",
  model = "",
  reviewModel = "",
  reviewUsedFallback = false,
  topic = "",
}: DraftsReviewProps) {
  const names = new Map(DEMO_SEGMENTS.map((s) => [s.id, s.name]));
  const reviewByRef = new Map((reviews ?? []).map((r) => [r.ref, r]));
  const blockingCount = (reviews ?? []).filter((r) => r.blocking).length;

  if (isWriting) return null;

  if (writeError) {
    return (
      <div className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5">
        <Notice tone="action" title="Chưa viết được bài" description={writeError.error} />
        <div className="flex flex-wrap gap-3">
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

  const socialDrafts = drafts.filter((d) => d.channel === "facebook" || d.channel === "instagram");
  const primaryDrafts = socialDrafts.length > 0 ? socialDrafts : drafts;
  const extraDrafts = socialDrafts.length > 0
    ? drafts.filter((d) => d.channel !== "facebook" && d.channel !== "instagram")
    : [];

  const canSubmit = !isChecking && !!reviews && blockingCount === 0 && !submittedForApproval;

  return (
    <section aria-label="Bản nháp bài viết" className="flex flex-col gap-5">
      {!isChecking && reviewError && (
        <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-5">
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {primaryDrafts.map((d) => (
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

      {extraDrafts.length > 0 && (
        <details className="rounded-card border border-border bg-surface px-5 py-3">
          <summary className="flex min-h-[3.25rem] cursor-pointer items-center justify-between gap-2 text-body font-semibold text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <span>Xem thêm {extraDrafts.length} bản gửi riêng</span>
          </summary>
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-border pt-4 lg:grid-cols-2">
            {extraDrafts.map((d) => (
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
        </details>
      )}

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
    </section>
  );
}
