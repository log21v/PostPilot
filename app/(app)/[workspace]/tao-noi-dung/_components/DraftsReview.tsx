"use client";
// Người giữ: Thùy (C11, C12 — T13). Điểm dừng 2: tab theo nền tảng (màu thương hiệu) + sửa caption + báo cáo cách làm.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Badge, Button, Notice, type StatusTone } from "@/components/ui";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { StepError } from "@/lib/pipeline/errors";
import type { Fact } from "@/lib/pipeline/extractFacts";
import type { VariantDraft, VariantFlag } from "@/lib/pipeline/generateVariants";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import type { VariantMatrix } from "@/lib/pipeline/variantMatrix";
import type { KnowledgeReference } from "../actions";
import { DraftReport } from "./DraftReport";
import { formatDraftForEditing } from "./draftEditLogic";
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

function getTabBrandClasses(channel: VariantDraft["channel"], isActive: boolean): string {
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

function getTabDotClass(channel: VariantDraft["channel"]): string {
  if (channel === "facebook") return "bg-brand-facebook";
  if (channel === "instagram") return "pp-brand-instagram-dot";
  if (channel === "email") return "bg-brand-email";
  return "bg-primary";
}

function getStatusPillClass(tone: StatusTone): string {
  if (tone === "ok") return "bg-state-ok-bg text-state-ok";
  if (tone === "action") return "bg-state-action-bg text-state-action";
  if (tone === "waiting") return "bg-state-waiting-bg text-state-waiting";
  return "bg-state-draft-bg text-state-draft";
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
  /** Chỉnh sửa tay từng bản nháp. */
  editedRefs?: ReadonlySet<string>;
  onSaveEdit?: (ref: string, rawText: string) => void;
  onRevertEdit?: (ref: string) => void;
  /** Nút mở drawer tóm tắt bài gốc đặt cùng hàng với các tab nền tảng, căn phải. */
  onOpenSummary?: () => void;
}

function AutoGrowTextarea({
  value,
  onChange,
  ariaLabel,
}: {
  value: string;
  onChange: (next: string) => void;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 120)}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label={ariaLabel}
      rows={5}
      className="mt-2 w-full resize-none overflow-hidden rounded-control border border-primary bg-background px-3 py-2 text-body leading-relaxed text-foreground focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    />
  );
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
  isEdited,
  canEdit,
  onSaveEdit,
  onRevertEdit,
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
  isEdited: boolean;
  canEdit: boolean;
  onSaveEdit?: (ref: string, rawText: string) => void;
  onRevertEdit?: (ref: string) => void;
}) {
  const ref = refOf(draft);
  const status = summarizeDraftStatus(review);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");

  function startEditing() {
    setEditValue(formatDraftForEditing(draft));
    setEditing(true);
  }

  function handleDone() {
    onSaveEdit?.(ref, editValue);
    setEditing(false);
  }

  function handleRevert() {
    onRevertEdit?.(ref);
    setEditing(false);
  }

  return (
    <article
      className="flex flex-col justify-between rounded-card border border-border bg-surface p-3.5"
      aria-label={ref}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-section font-semibold text-foreground">
              {CHANNEL_LABELS[draft.channel]}
              {segmentName ? ` · ${segmentName}` : ""}
            </h3>
            {isEdited && (
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold leading-none text-primary">
                Đã sửa tay
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              tone={status.tone}
              icon={status.tone === "ok" ? "✓" : status.tone === "action" ? "!" : "•"}
              label={status.label}
            />
            {canEdit && onSaveEdit && !editing && (
              <button
                type="button"
                onClick={startEditing}
                className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-0.5 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Sửa
              </button>
            )}
          </div>
        </div>

        {draft.subject && (
          <p className="mt-2 text-body font-semibold text-foreground">{draft.subject}</p>
        )}

        {editing ? (
          <div className="flex flex-col gap-2">
            <AutoGrowTextarea
              value={editValue}
              onChange={setEditValue}
              ariaLabel={`Sửa nội dung ${CHANNEL_LABELS[draft.channel]}`}
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              {onRevertEdit && (
                <button
                  type="button"
                  onClick={handleRevert}
                  className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1 text-caption font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Hoàn tác về bản AI
                </button>
              )}
              <button
                type="button"
                onClick={handleDone}
                className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control bg-primary px-3 py-1 text-caption font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Xong
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-2 whitespace-pre-line text-body text-foreground">{draft.text}</p>
            {draft.hashtags.length > 0 && (
              <p className="mt-1.5 text-caption text-brand-dark">{draft.hashtags.join(" ")}</p>
            )}
          </>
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
  editedRefs,
  onSaveEdit,
  onRevertEdit,
  onOpenSummary,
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

      {(showTabs || onOpenSummary) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {showTabs && (
            <div
              role="tablist"
              aria-label="Chọn nền tảng xem bản nháp"
              className="flex flex-wrap items-center gap-1.5"
            >
              {tabs.map((tab) => {
                const isActive = tab.channel === activeTab?.channel;
                const statusPillClass = getStatusPillClass(tab.status.tone);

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
                      getTabBrandClasses(tab.channel, isActive),
                    ].join(" ")}
                  >
                    {!isActive && (
                      <span
                        aria-hidden="true"
                        className={["h-2 w-2 shrink-0 rounded-full", getTabDotClass(tab.channel)].join(" ")}
                      />
                    )}
                    <span>{tab.label}</span>
                    <span
                      className={[
                        "rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none",
                        statusPillClass,
                      ].join(" ")}
                    >
                      {tab.status.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {onOpenSummary && (
            <button
              type="button"
              onClick={onOpenSummary}
              className="ml-auto inline-flex min-h-[2.25rem] shrink-0 cursor-pointer items-center gap-1.5 rounded-control border border-input bg-surface px-3 py-1 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Xem tóm tắt bài gốc
            </button>
          )}
        </div>
      )}

      <div role="tabpanel" className="flex flex-col gap-3">
        {visibleDrafts.map((d) => {
          const ref = refOf(d);
          return (
            <DraftCard
              key={ref}
              draft={d}
              review={reviewByRef.get(ref)}
              segmentName={d.segment_id ? names.get(d.segment_id) : undefined}
              facts={facts}
              knowledgeUsed={knowledgeUsed}
              knowledgeSource={knowledgeSource}
              model={model}
              reviewModel={reviewModel}
              reviewUsedFallback={reviewUsedFallback}
              topic={topic}
              isEdited={Boolean(editedRefs?.has(ref))}
              canEdit={!submittedForApproval}
              onSaveEdit={onSaveEdit}
              onRevertEdit={onRevertEdit}
            />
          );
        })}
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
