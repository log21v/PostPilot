"use client";
// Người giữ: Thùy (C11, C12 — T13). Điểm dừng 2: tab theo nền tảng (màu thương hiệu) + sửa caption + báo cáo cách làm.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Badge, Button, Notice, PlatformIcon, type StatusTone } from "@/components/ui";
import type { SelfResponsibilityKind } from "@/lib/checks/circumvention";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import type { AiEditFlagIssue } from "@/lib/pipeline/aiEditDraft";
import type { StepError } from "@/lib/pipeline/errors";
import type { Fact } from "@/lib/pipeline/extractFacts";
import type { VariantDraft, VariantFlag } from "@/lib/pipeline/generateVariants";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import type { VariantMatrix } from "@/lib/pipeline/variantMatrix";
import type { AiEditDraftActionResult, KnowledgeReference } from "../actions";
import {
  cancelFixQueue,
  clearFixQueue,
  completeRunningJob,
  createEmptyFixQueue,
  enqueueBatchFlagFix,
  enqueueLocalFlagFix,
  enqueueSingleFlagFix,
  executeFixQueueJob,
  failRunningJob,
  getCompletedQueueFlags,
  getFixQueueProgress,
  getFlagQueueStatus,
  hasFixQueuePreview,
  removeFlagFromQueue,
  startNextPendingJob,
  type AiFixQueueState,
} from "./aiFixQueue";
import type { SensitiveFixChoice } from "./SensitiveFixModal";
import {
  applyLocalSensitiveFix,
  buildTier1AiFixInstruction,
  shouldShowSensitiveFixChoice,
} from "./sensitiveFixLogic";
import {
  createVersionHistory,
  formatDraftForEditing,
  parseEditedDraftContent,
  pushDraftVersion,
  recheckEditedDraftClient,
  stepDraftVersion,
  type DraftVersionHistory,
} from "./draftEditLogic";
import { summarizeDraftStatus } from "./draftSummary";
import {
  buildDraftPlatformTabs,
  resolveActivePlatformTab,
  shouldShowPlatformTabs,
  type DraftPlatformTab,
} from "./draftTabsLogic";
import {
  flagKeyOf,
  requiresSelfResponsibilityConfirmation,
  type MarkFlagDismissedOptions,
} from "./flagActionsLogic";
import { FlagCard } from "./FlagCard";
import { HighlightedText } from "./HighlightedText";
import {
  locateFlags,
  sortFlagsBySeverity,
  type HighlightMark,
} from "./flagHighlightLogic";
import {
  assembleDiffWithDecisions,
  buildSelectionDiffSegments,
  computeInlineDiff,
  countAcceptedHunks,
  groupDiffHunks,
  hasMeaningfulTextChange,
  type DiffSegment,
  type HunkDecision,
} from "./inlineDiffLogic";
import {
  DEFAULT_SELECTION_REWRITE_INSTRUCTION,
  classifyTextareaKeyAction,
  copyTextareaMirrorStyles,
  formatSelectionExcerpt,
  splitTextForHighlight,
  useTextareaSelectionRect,
} from "./useTextareaSelectionRect";
import { WritingPenAnimation } from "./WritingPenAnimation";
import { AttachImagePanel } from "./AttachImagePanel";
import type { AttachedImageController } from "./useAttachedImageUpload";
import { MAX_INSTAGRAM_IMAGES, instagramAllowedForImageCount } from "@/lib/publish/limits";
import {
  countActiveAttachedImages,
  isImageFlag,
  previewDimensionsForChannel,
  previewUrlsForChannel,
  videoPreviewForChannel,
  type AttachedImageState,
} from "./attachImageLogic";
import { ImageLightbox } from "@/components/preview/ImageLightbox";
import {
  combineCaptionWithHashtags,
  resolveFacebookPageName,
  resolveInstagramUsername,
} from "@/components/preview/captionLogic";
import {
  PreviewModeToggle,
  type PostViewMode,
} from "@/components/preview/PreviewModeToggle";
import {
  PreviewViewportFrame,
  type PreviewDevice,
} from "@/components/preview/PreviewViewportFrame";

const FacebookPostPreview = dynamic(
  () => import("@/components/preview/FacebookPostPreview").then((m) => m.FacebookPostPreview),
  { ssr: false }
);

const InstagramPostPreview = dynamic(
  () => import("@/components/preview/InstagramPostPreview").then((m) => m.InstagramPostPreview),
  { ssr: false }
);

const TikTokPostPreview = dynamic(
  () => import("@/components/preview/TikTokPostPreview").then((m) => m.TikTokPostPreview),
  { ssr: false }
);

const SensitiveFixModal = dynamic(
  () => import("./SensitiveFixModal").then((m) => m.SensitiveFixModal),
  { ssr: false }
);

const SensitiveKeepConfirmModal = dynamic(
  () => import("./SensitiveKeepConfirmModal").then((m) => m.SensitiveKeepConfirmModal),
  { ssr: false }
);

const DraftReport = dynamic(
  () => import("./DraftReport").then((m) => m.DraftReport),
  { ssr: false }
);

const CHANNEL_LABELS: Record<VariantDraft["channel"], string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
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

function getStatusPillClass(tone: StatusTone): string {
  if (tone === "ok") return "bg-state-ok-bg text-state-ok";
  if (tone === "action") return "bg-state-action-bg text-state-action";
  if (tone === "waiting") return "bg-state-waiting-bg text-state-waiting";
  return "bg-state-draft-bg text-state-draft";
}

export interface AiEditRequestPayload {
  ref: string;
  draft: VariantDraft;
  mode: "selection" | "full";
  currentText: string;
  currentHashtags: string[];
  selection?: string;
  selectionStart?: number;
  selectionEnd?: number;
  instruction?: string;
  /** Danh sách cảnh báo cần xử lý trong 1 lượt gọi AI ("Đồng ý sửa tất cả theo đề xuất"). */
  flagIssues?: readonly AiEditFlagIssue[];
}

export interface LivePreviewSnapshot {
  ref: string;
  channel: VariantDraft["channel"];
  caption: string;
  imageUrl: string | null;
  imageUrls: readonly string[];
  imageDimensions?: readonly ({ width: number; height: number } | null)[];
  videoUrl?: string | null;
  videoPosterUrl?: string | null;
  segmentName?: string;
}

export interface DraftsReviewProps {
  workspace: string;
  /** Hồ sơ doanh nghiệp: chân bài (gỡ ra khi kiểm lại phía trình duyệt). */
  postFooter?: string;
  emailSignature?: string;
  /** Hồ sơ doanh nghiệp: tên nhóm khách theo hồ sơ của workspace (mặc định bộ mẫu). */
  segmentNames?: ReadonlyMap<string, string>;
  workspaceName?: string;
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
  knowledgeSource?: "db" | "demo";
  model?: string;
  reviewModel?: string;
  reviewUsedFallback?: boolean;
  topic?: string;
  /** Chỉnh sửa tay / AI từng bản nháp. */
  editedRefs?: ReadonlySet<string>;
  onSaveEdit?: (ref: string, rawText: string) => void;
  onRevertEdit?: (ref: string) => void;
  /** Đợt B1: gọi AI sửa đoạn đã chọn hoặc viết lại toàn bài. */
  onAiEdit?: (req: AiEditRequestPayload) => Promise<AiEditDraftActionResult>;
  /** Đợt B2: đồng ý sửa theo cờ, bỏ qua cờ, khôi phục cờ và kiểm tra lại 1 bài. */
  onApplyFlagFix?: (ref: string, nextRawText: string, flag: CheckFlag | readonly CheckFlag[]) => void;
  onDismissFlag?: (ref: string, flag: CheckFlag, options?: MarkFlagDismissedOptions) => void;
  onRestoreDismissed?: (ref: string) => void;
  dismissedCountByRef?: Readonly<Record<string, number>>;
  recheckingRefs?: ReadonlySet<string>;
  failedRecheckRefs?: ReadonlySet<string>;
  recheckErrorsByRef?: Readonly<Record<string, string>>;
  onRecheckDraft?: (ref: string) => void;
  /** Báo cho màn cha biết thẻ bản nháp đang ở chế độ Sửa / xem trước diff / AI đang sửa (để khóa nút Gửi duyệt). */
  onEditingStateChange?: (ref: string, active: boolean) => void;
  /** Nút mở drawer tóm tắt bài gốc đặt cùng hàng với các tab nền tảng, căn phải. */
  onOpenSummary?: () => void;
  /** Danh sách nhiều ảnh đính kèm theo thứ tự (FB tỷ lệ gốc, IG bản đã xử lý) cho thẻ bài và xem trước. */
  attachedImages?: readonly AttachedImageState[];
  /** Controller ảnh dùng chung để gộp khối ảnh (Thêm / Đổi / Gỡ từng ảnh) ngay trong khung bài. */
  imageController?: AttachedImageController;
  /** Kênh Instagram đang được chọn (để hiện bộ đếm N/20 cho Instagram). */
  instagramSelected?: boolean;
  /** Nhắc thiếu ảnh cho bài FB/IG khi chưa đính ảnh. */
  missingImageHint?: string | null;
  /** Khi bố cục Trái sửa – Phải xem đang bật trên màn rộng (lg+): ẩn công tắc ở lg+, chỉ giữ trên màn hẹp. */
  splitPreviewLayout?: boolean;
  /** Thiết bị xem trước dùng chung giữa các tab Facebook/Instagram. */
  previewDevice?: PreviewDevice;
  onPreviewDeviceChange?: (device: PreviewDevice) => void;
  /** Báo bản nháp đang hoạt động (gồm cả chữ đang gõ theo thời gian thực) cho khung xem trước bên phải. */
  onActivePreviewChange?: (snapshot: LivePreviewSnapshot | null) => void;
}

function SparkleSendIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      <path d="M10 3l1.4 3.6L15 8l-3.6 1.4L10 13l-1.4-3.6L5 8l3.6-1.4L10 3Z" />
      <path d="M15.5 13.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z" />
    </svg>
  );
}

type TextareaHighlightRange = {
  start: number;
  end: number;
  tone: "selection" | "applied";
};

function AutoGrowTextarea({
  textareaRef,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  onSelectionGesture,
  onHideSelectionPopover,
  highlight = null,
}: {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (next: string) => void;
  ariaLabel: string;
  disabled?: boolean;
  onSelectionGesture?: (options?: { focusTrigger?: boolean }) => void;
  onHideSelectionPopover?: () => void;
  highlight?: TextareaHighlightRange | null;
}) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const highlightParts = splitTextForHighlight(value, highlight);
  const needsTrailingZeroWidth =
    highlightParts !== null &&
    (highlightParts.after.endsWith("\n") ||
      (highlightParts.after === "" && highlightParts.highlighted.endsWith("\n")));

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 120)}px`;
    const backdrop = backdropRef.current;
    if (backdrop) {
      backdrop.scrollTop = el.scrollTop;
      backdrop.scrollLeft = el.scrollLeft;
    }
  }, [value, textareaRef]);

  useEffect(() => {
    const el = textareaRef.current;
    const backdrop = backdropRef.current;
    if (!el || !backdrop) return;

    function syncBackdrop() {
      const textarea = textareaRef.current;
      const overlay = backdropRef.current;
      if (!textarea || !overlay) return;
      copyTextareaMirrorStyles(textarea, overlay);
      overlay.style.borderColor = "transparent";
      overlay.style.color = "transparent";
      overlay.scrollTop = textarea.scrollTop;
      overlay.scrollLeft = textarea.scrollLeft;
    }

    syncBackdrop();
    window.addEventListener("resize", syncBackdrop);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(syncBackdrop);
      observer.observe(el);
    }

    return () => {
      window.removeEventListener("resize", syncBackdrop);
      observer?.disconnect();
    };
  }, [textareaRef, value, highlight]);

  function handleScroll() {
    const el = textareaRef.current;
    const backdrop = backdropRef.current;
    if (!el || !backdrop) return;
    backdrop.scrollTop = el.scrollTop;
    backdrop.scrollLeft = el.scrollLeft;
  }

  return (
    <div className="relative mt-2 w-full rounded-control bg-background">
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-control border border-transparent bg-transparent text-transparent select-none"
      >
        {highlightParts ? (
          <>
            {highlightParts.before}
            <mark
              className={
                highlight?.tone === "applied"
                  ? "rounded-[2px] border-b-2 border-state-ok/50 bg-state-ok-bg text-transparent [box-decoration-break:clone]"
                  : "rounded-[2px] border-b-2 border-primary/65 bg-primary/25 text-transparent [box-decoration-break:clone]"
              }
            >
              {highlightParts.highlighted}
            </mark>
            {highlightParts.after}
            {needsTrailingZeroWidth ? "\u200b" : null}
          </>
        ) : null}
      </div>
      <textarea
        ref={textareaRef}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onScroll={handleScroll}
        onCut={() => onHideSelectionPopover?.()}
        onPaste={() => onHideSelectionPopover?.()}
        onKeyDown={(event) => {
          if (classifyTextareaKeyAction(event) === "hide") {
            onHideSelectionPopover?.();
          }
        }}
        onDoubleClick={() => onSelectionGesture?.({ focusTrigger: false })}
        onKeyUp={(event) => {
          if (classifyTextareaKeyAction(event) === "sync") {
            onSelectionGesture?.({ focusTrigger: false });
          }
        }}
        aria-label={ariaLabel}
        rows={5}
        className="relative z-10 block w-full resize-none overflow-hidden rounded-control border border-primary bg-transparent px-3 py-2 text-body leading-relaxed text-foreground disabled:opacity-60 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
    </div>
  );
}

type EditPreviewState =
  | {
      mode: "selection";
      start: number;
      end: number;
      oldText: string;
      replacement: string;
    }
  | {
      mode: "full";
      oldText: string;
      newText: string;
    };

function InlineDiffCaptionBox({
  segments,
  label,
  onDiscard,
  onApply,
  hashtags,
  applyDisabled = false,
}: {
  segments: readonly DiffSegment[];
  label: string;
  onDiscard: () => void;
  onApply: (finalText: string) => void;
  hashtags?: readonly string[];
  applyDisabled?: boolean;
}) {
  const items = groupDiffHunks(segments);
  const [decisions, setDecisions] = useState<Record<string, HunkDecision>>({});
  const [activeHunkId, setActiveHunkId] = useState<string | null>(null);
  const { accepted, total } = countAcceptedHunks(items, decisions);

  function setAllDecisions(decision: HunkDecision) {
    const next: Record<string, HunkDecision> = {};
    for (const item of items) {
      if (item.kind === "change") next[item.id] = decision;
    }
    setDecisions(next);
  }

  return (
    <div
      role="region"
      aria-label={label}
      className="mt-2 overflow-hidden rounded-control border border-primary bg-background"
    >
      <div className="min-h-[7.5rem] whitespace-pre-wrap break-words px-3 py-2 text-body leading-relaxed text-foreground">
        {items.map((item, idx) => {
          if (item.kind === "equal") {
            return <span key={`eq-${idx}`}>{item.text}</span>;
          }
          const isAccepted = (decisions[item.id] ?? "accept") === "accept";
          const isPinned = activeHunkId === item.id;
          return (
            <span
              key={item.id}
              onClick={() => setActiveHunkId((prev) => (prev === item.id ? null : item.id))}
              className="group/hunk relative inline cursor-pointer rounded-[3px] align-baseline"
            >
              {isAccepted ? (
                <>
                  {item.oldText && (
                    <del className="rounded-[2px] bg-state-action-bg/45 px-0.5 text-muted-foreground line-through decoration-state-action/70">
                      {item.oldText}
                    </del>
                  )}
                  {item.newText && (
                    <ins className="rounded-[2px] bg-state-ok-bg px-0.5 text-foreground no-underline">
                      {item.newText}
                    </ins>
                  )}
                </>
              ) : (
                <>
                  {item.oldText && <span className="text-foreground">{item.oldText}</span>}
                  {item.newText && (
                    <span className="ml-0.5 rounded-[2px] bg-state-draft-bg/70 px-0.5 text-muted-foreground/55 line-through">
                      {item.newText}
                    </span>
                  )}
                </>
              )}
              <span
                className={[
                  "ml-1 inline-flex items-center gap-0.5 rounded-control border border-border bg-surface px-0.5 py-0.5 align-middle shadow-xs",
                  isPinned
                    ? "inline-flex"
                    : "hidden group-hover/hunk:inline-flex group-focus-within/hunk:inline-flex [@media(hover:none)]:inline-flex",
                ].join(" ")}
              >
                <button
                  type="button"
                  aria-label="Đồng ý thay đổi này"
                  aria-pressed={isAccepted}
                  title="Đồng ý thay đổi này"
                  onClick={(event) => {
                    event.stopPropagation();
                    setDecisions((prev) => ({ ...prev, [item.id]: "accept" }));
                  }}
                  className={[
                    "inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                    isAccepted
                      ? "bg-state-ok-bg text-state-ok"
                      : "text-muted-foreground hover:bg-state-ok-bg/60 hover:text-state-ok",
                  ].join(" ")}
                >
                  ✓
                </button>
                <button
                  type="button"
                  aria-label="Không đồng ý thay đổi này"
                  aria-pressed={!isAccepted}
                  title="Không đồng ý thay đổi này"
                  onClick={(event) => {
                    event.stopPropagation();
                    setDecisions((prev) => ({ ...prev, [item.id]: "reject" }));
                  }}
                  className={[
                    "inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                    !isAccepted
                      ? "bg-state-action-bg text-state-action"
                      : "text-muted-foreground hover:bg-state-action-bg/60 hover:text-state-action",
                  ].join(" ")}
                >
                  ✕
                </button>
              </span>
            </span>
          );
        })}
        {hashtags && hashtags.length > 0 && (
          <p className="mt-1.5 text-caption text-brand-dark">{hashtags.join(" ")}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary/25 bg-surface px-3 py-1.5">
        <span
          role={applyDisabled ? "status" : undefined}
          aria-label={applyDisabled ? "AI đang sửa bài" : undefined}
          className="inline-flex items-center gap-1.5 text-caption font-medium text-muted-foreground"
        >
          {applyDisabled && <WritingPenAnimation size="xs" />}
          <span>
            {label}
            {total > 1 ? ` · chọn ${accepted}/${total}` : ""}
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {total > 0 && (
            <>
              <button
                type="button"
                onClick={() => setAllDecisions("accept")}
                className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2 py-0.5 text-caption font-medium text-foreground hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Đồng ý tất cả
              </button>
              <button
                type="button"
                onClick={() => setAllDecisions("reject")}
                className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2 py-0.5 text-caption font-medium text-muted-foreground hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Bỏ tất cả
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onDiscard}
            className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-0.5 text-caption font-medium text-muted-foreground hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Bỏ
          </button>
          <button
            type="button"
            disabled={applyDisabled}
            onClick={() => onApply(assembleDiffWithDecisions(items, decisions))}
            className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control bg-primary px-3 py-0.5 text-caption font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {applyDisabled ? "Đang sửa…" : "Dùng"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DraftCard({
  draft,
  workspaceName,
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
  isChecking,
  isRechecking,
  recheckFailed,
  recheckError,
  dismissedCount,
  warningsOpen,
  onToggleWarnings,
  onSaveEdit,
  onRevertEdit,
  onAiEdit,
  onApplyFlagFix,
  onDismissFlag,
  onRestoreDismissed,
  onRecheckDraft,
  onEditingStateChange,
  attachedImages = [],
  imageController,
  instagramSelected = false,
  missingImageHint = null,
  splitPreviewLayout = false,
  previewDevice = "desktop",
  onPreviewDeviceChange,
  onLiveCaptionChange,
  onFocusPreview,
  postFooter,
  emailSignature,
}: {
  postFooter?: string;
  emailSignature?: string;
  draft: VariantDraft;
  workspaceName?: string;
  review?: DraftReview;
  segmentName?: string;
  facts: readonly Fact[];
  knowledgeUsed: readonly KnowledgeReference[];
  knowledgeSource: "db" | "demo";
  model: string;
  reviewModel: string;
  reviewUsedFallback: boolean;
  topic: string;
  isEdited: boolean;
  canEdit: boolean;
  isChecking: boolean;
  isRechecking: boolean;
  recheckFailed: boolean;
  recheckError?: string;
  dismissedCount: number;
  warningsOpen: boolean;
  onToggleWarnings: () => void;
  onSaveEdit?: (ref: string, rawText: string) => void;
  onRevertEdit?: (ref: string) => void;
  onAiEdit?: (req: AiEditRequestPayload) => Promise<AiEditDraftActionResult>;
  onApplyFlagFix?: (ref: string, nextRawText: string, flag: CheckFlag | readonly CheckFlag[]) => void;
  onDismissFlag?: (ref: string, flag: CheckFlag, options?: MarkFlagDismissedOptions) => void;
  onRestoreDismissed?: (ref: string) => void;
  onRecheckDraft?: (ref: string) => void;
  onEditingStateChange?: (ref: string, active: boolean) => void;
  attachedImages?: readonly AttachedImageState[];
  imageController?: AttachedImageController;
  instagramSelected?: boolean;
  missingImageHint?: string | null;
  splitPreviewLayout?: boolean;
  previewDevice?: PreviewDevice;
  onPreviewDeviceChange?: (device: PreviewDevice) => void;
  onLiveCaptionChange?: (ref: string, rawText: string | null) => void;
  onFocusPreview?: (ref: string) => void;
}) {
  const ref = refOf(draft);
  const status = summarizeDraftStatus(review);
  const [editing, setEditing] = useState(false);
  const [viewMode, setViewMode] = useState<PostViewMode>("text");
  const [editValue, setEditValue] = useState("");
  const [aiInstruction, setAiInstruction] = useState("");
  const [popoverInstruction, setPopoverInstruction] = useState("");
  const [aiBusyMode, setAiBusyMode] = useState<null | "selection" | "full">(null);
  const [aiError, setAiError] = useState("");
  const [aiNotice, setAiNotice] = useState("");
  const [editPreview, setEditPreview] = useState<EditPreviewState | null>(null);
  const [pendingConfirmDismiss, setPendingConfirmDismiss] = useState<{
    flag: CheckFlag;
    kind: SelfResponsibilityKind;
  } | null>(null);
  const [pendingSensitiveFixFlag, setPendingSensitiveFixFlag] = useState<CheckFlag | null>(null);
  const [fixQueue, setFixQueue] = useState<AiFixQueueState>(() => createEmptyFixQueue());
  const fixQueueRef = useRef<AiFixQueueState>(fixQueue);
  const isProcessingQueueRef = useRef(false);
  const onAiEditRef = useRef(onAiEdit);
  const draftRef = useRef(draft);
  const [versionHistory, setVersionHistory] = useState<DraftVersionHistory>(() =>
    createVersionHistory(formatDraftForEditing(draft)),
  );
  const [flashNumber, setFlashNumber] = useState<number | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [appliedFlashRange, setAppliedFlashRange] = useState<{ start: number; end: number } | null>(
    null,
  );
  const appliedFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const selectionPopoverRef = useRef<HTMLDivElement | null>(null);
  const popoverInputRef = useRef<HTMLInputElement | null>(null);
  const thumbButtonRef = useRef<HTMLButtonElement | null>(null);
  const [lightboxState, setLightboxState] = useState<{ open: boolean; index: number }>({
    open: false,
    index: 0,
  });
  const rawId = useId();
  const idPrefix = rawId.replace(/:/g, "");
  const warningsListId = `${idPrefix}-warnings`;
  const aiBusy = aiBusyMode !== null;
  const queueProgress = getFixQueueProgress(fixQueue);
  const hasQueuePreview = hasFixQueuePreview(fixQueue);
  const isEditingOrPreviewing =
    editing || editPreview !== null || hasQueuePreview || queueProgress.active || aiBusy;

  useEffect(() => {
    fixQueueRef.current = fixQueue;
  }, [fixQueue]);

  useEffect(() => {
    onAiEditRef.current = onAiEdit;
  }, [onAiEdit]);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    onEditingStateChange?.(ref, isEditingOrPreviewing);
    return () => {
      onEditingStateChange?.(ref, false);
    };
  }, [ref, isEditingOrPreviewing, onEditingStateChange]);

  const liveRawForPreview = editing
    ? editValue
    : hasQueuePreview && fixQueue.latestRawText
      ? fixQueue.latestRawText
      : null;

  useEffect(() => {
    if (!onLiveCaptionChange) return;
    onLiveCaptionChange(ref, liveRawForPreview);
  }, [ref, liveRawForPreview, onLiveCaptionChange]);

  useEffect(() => {
    return () => {
      onLiveCaptionChange?.(ref, null);
    };
  }, [ref, onLiveCaptionChange]);

  const selectionPopover = useTextareaSelectionRect({
    textareaRef: editTextareaRef,
    popoverRef: selectionPopoverRef,
    value: editValue,
    enabled: editing && Boolean(onAiEdit) && !editPreview,
    onSelectionTriggered: () => {
      clearAppliedFlash();
      setPopoverInstruction("");
      setAiNotice("");
    },
  });

  // Hàng đợi sửa cảnh báo chạy nền tuần tự (AI và thay thế cục bộ theo đúng thứ tự bấm):
  // tuyệt đối không có 2 lời gọi AI chạy cùng lúc trên 1 bản.
  useEffect(() => {
    if (isProcessingQueueRef.current) return;
    if (fixQueue.jobs.some((j) => j.status === "running")) return;
    const nextPending = fixQueue.jobs.find((j) => j.status === "pending");
    if (!nextPending) return;
    const aiEditFn = onAiEditRef.current;
    if (nextPending.kind !== "local" && !aiEditFn) return;

    const { state: startedState, job } = startNextPendingJob(fixQueueRef.current);
    if (!job) return;

    const jobGeneration = startedState.generation;
    const baseRawForJob = startedState.latestRawText ?? formatDraftForEditing(draftRef.current);
    fixQueueRef.current = startedState;
    isProcessingQueueRef.current = true;
    setFixQueue(startedState);
    setAiError("");
    setAiNotice("");

    if (job.kind === "local" && job.localTransform) {
      const localRes = job.localTransform(baseRawForJob);
      const alreadyResolved =
        !localRes.applied || !hasMeaningfulTextChange(baseRawForJob, localRes.nextText);
      setFixQueue((prev) =>
        completeRunningJob(
          prev,
          job.id,
          alreadyResolved ? baseRawForJob : localRes.nextText,
          { alreadyResolved },
        ),
      );
      if (alreadyResolved) {
        setAiNotice("Đã xử lý ở lần sửa trước.");
      }
      isProcessingQueueRef.current = false;
      return;
    }

    if (!aiEditFn) {
      isProcessingQueueRef.current = false;
      return;
    }

    void (async () => {
      try {
        const result = await executeFixQueueJob({
          job,
          baseRawForJob,
          ref,
          draft: draftRef.current,
          aiEditFn,
        });
        if (fixQueueRef.current.generation !== jobGeneration) return;
        if (!result.ok) {
          setFixQueue((prev) => failRunningJob(prev, job.id, result.error));
          return;
        }
        setFixQueue((prev) =>
          completeRunningJob(prev, job.id, result.nextRawText, {
            alreadyResolved: result.alreadyResolved,
          }),
        );
        if (result.notice) {
          setAiNotice(result.notice);
        }
      } catch {
        if (fixQueueRef.current.generation !== jobGeneration) return;
        setFixQueue((prev) =>
          failRunningJob(prev, job.id, "Không thể nhờ AI sửa lúc này. Bạn hãy thử lại hoặc tự sửa tay."),
        );
      } finally {
        isProcessingQueueRef.current = false;
      }
    })();
  }, [fixQueue, ref]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (appliedFlashTimerRef.current) clearTimeout(appliedFlashTimerRef.current);
    };
  }, []);

  function clearAppliedFlash() {
    if (appliedFlashTimerRef.current) {
      clearTimeout(appliedFlashTimerRef.current);
      appliedFlashTimerRef.current = null;
    }
    setAppliedFlashRange(null);
  }

  // Kiểm lại phía client trên bản xem trước mới nhất của hàng đợi: thẻ nào evidence đã biến mất sẽ tự ẩn/đóng.
  const previewRecheckedReview: DraftReview | undefined =
    review && hasQueuePreview && fixQueue.latestRawText
      ? (() => {
          const parsedPreview = parseEditedDraftContent(fixQueue.latestRawText);
          const previewDraft: VariantDraft = {
            ...draft,
            text: parsedPreview.text || fixQueue.latestRawText.trim(),
            hashtags: parsedPreview.hashtags,
          };
          const prevCombined = [draft.subject, draft.text, draft.hashtags.join(" ")].filter(Boolean).join("\n");
          return recheckEditedDraftClient(previewDraft, review, prevCombined, postFooter, emailSignature);
        })()
      : review;

  const activeReview = previewRecheckedReview;
  const hasFlags = (activeReview?.flags.length ?? 0) > 0;
  const showWarnings = warningsOpen && !editing && hasFlags && !!activeReview;
  const sortedFlags = showWarnings ? sortFlagsBySeverity(activeReview.flags) : [];
  const textLocated = showWarnings ? locateFlags(draft.text, sortedFlags) : null;
  const hashtagLine = draft.hashtags.join(" ");
  const hashtagLocated =
    showWarnings && hashtagLine ? locateFlags(hashtagLine, sortedFlags) : null;

  const textMarks: HighlightMark[] = textLocated
    ? textLocated.items.flatMap((item) =>
        item.ranges.map((r) => ({
          number: item.number,
          severity: item.flag.severity,
          start: r.start,
          end: r.end,
        })),
      )
    : [];
  const hashtagMarks: HighlightMark[] = hashtagLocated
    ? hashtagLocated.items.flatMap((item) =>
        item.ranges.map((r) => ({
          number: item.number,
          severity: item.flag.severity,
          start: r.start,
          end: r.end,
        })),
      )
    : [];
  const textAnchorNumbers = new Set(
    (textLocated?.items ?? [])
      .filter((item) => item.ranges.length > 0)
      .map((item) => item.number),
  );
  const hashtagAnchorNumbers = new Set(
    (hashtagLocated?.items ?? [])
      .filter((item) => item.ranges.length > 0 && !textAnchorNumbers.has(item.number))
      .map((item) => item.number),
  );

  function handleSelectFlag(num: number) {
    const target = document.getElementById(`${idPrefix}-hl-${num}`);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlashNumber(num);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashNumber(null), 1500);
  }

  function startEditing() {
    const formatted = formatDraftForEditing(draft);
    setEditValue(formatted);
    setPopoverInstruction("");
    selectionPopover.close();
    clearAppliedFlash();
    setEditPreview(null);
    setFixQueue(clearFixQueue);
    setAiError("");
    setAiNotice("");
    setVersionHistory((prev) =>
      prev.versions.length > 1 ? pushDraftVersion(prev, formatted) : createVersionHistory(formatted),
    );
    setViewMode("text");
    setEditing(true);
    onFocusPreview?.(ref);
  }

  function handleDone() {
    if (aiBusy) return;
    selectionPopover.close();
    clearAppliedFlash();
    setEditPreview(null);
    setAiError("");
    setAiNotice("");
    onSaveEdit?.(ref, editValue);
    setEditing(false);
  }

  function handleRevert() {
    if (aiBusy) return;
    selectionPopover.close();
    clearAppliedFlash();
    setEditPreview(null);
    setFixQueue(clearFixQueue);
    setAiError("");
    setAiNotice("");
    setAiInstruction("");
    setPopoverInstruction("");
    onRevertEdit?.(ref);
    setEditing(false);
  }

  async function handleAiEditSelection() {
    const activeSelection = selectionPopover.selection;
    if (!onAiEdit || aiBusy || !activeSelection) return;
    const selected = activeSelection.text;
    const parsed = parseEditedDraftContent(editValue);
    const instruction = popoverInstruction.trim() || DEFAULT_SELECTION_REWRITE_INSTRUCTION;
    setAiError("");
    setAiNotice("");
    setEditPreview(null);
    setAiBusyMode("selection");
    try {
      const res = await onAiEdit({
        ref,
        draft,
        mode: "selection",
        currentText: parsed.text || editValue.trim(),
        currentHashtags: parsed.hashtags,
        selection: selected,
        selectionStart: activeSelection.start,
        selectionEnd: activeSelection.end,
        instruction,
      });
      if (!res.ok) {
        setAiError(res.error);
        return;
      }
      if (res.mode === "selection") {
        selectionPopover.close();
        setPopoverInstruction("");
        if (!hasMeaningfulTextChange(selected, res.replacement)) {
          setAiNotice("AI giữ nguyên nội dung, chưa có thay đổi mới.");
          return;
        }
        setEditPreview({
          mode: "selection",
          start: activeSelection.start,
          end: activeSelection.end,
          oldText: selected,
          replacement: res.replacement,
        });
      }
    } catch {
      setAiError("Không thể kết nối AI lúc này. Nội dung bạn đang sửa vẫn được giữ nguyên.");
    } finally {
      setAiBusyMode(null);
    }
  }

  async function handleAiRewriteFull() {
    if (!onAiEdit || aiBusy) return;
    const parsed = parseEditedDraftContent(editValue);
    selectionPopover.close();
    clearAppliedFlash();
    setAiError("");
    setAiNotice("");
    setEditPreview(null);
    setAiBusyMode("full");
    try {
      const res = await onAiEdit({
        ref,
        draft,
        mode: "full",
        currentText: parsed.text || editValue.trim(),
        currentHashtags: parsed.hashtags,
        instruction: aiInstruction.trim() || undefined,
      });
      if (!res.ok) {
        setAiError(res.error);
        return;
      }
      if (res.mode === "full") {
        const nextFormatted = formatDraftForEditing({ text: res.text, hashtags: res.hashtags });
        if (!hasMeaningfulTextChange(editValue, nextFormatted)) {
          setAiNotice("AI giữ nguyên nội dung, chưa có thay đổi mới.");
          return;
        }
        setEditPreview({
          mode: "full",
          oldText: editValue,
          newText: nextFormatted,
        });
      }
    } catch {
      setAiError("Không thể kết nối AI lúc này. Nội dung bạn đang sửa vẫn được giữ nguyên.");
    } finally {
      setAiBusyMode(null);
    }
  }

  function handleApplyEditPreview(finalText: string) {
    if (!editPreview) return;
    const changed = hasMeaningfulTextChange(editValue, finalText);
    let flashStart = 0;
    let flashEnd = 0;

    if (changed) {
      if (editPreview.mode === "selection") {
        flashStart = editPreview.start;
        flashEnd = Math.min(finalText.length, flashStart + editPreview.replacement.length);
      } else {
        flashStart = 0;
        flashEnd = finalText.length;
        setAiInstruction("");
      }
      setVersionHistory((prev) => pushDraftVersion(pushDraftVersion(prev, editValue), finalText));
      setEditValue(finalText);
    }

    setEditPreview(null);
    setAiNotice("");
    selectionPopover.close();
    clearAppliedFlash();
    if (changed && flashEnd > flashStart) {
      setAppliedFlashRange({ start: flashStart, end: flashEnd });
      appliedFlashTimerRef.current = setTimeout(() => {
        setAppliedFlashRange(null);
        appliedFlashTimerRef.current = null;
      }, 1000);
    }
  }

  function handleStepVersion(delta: -1 | 1) {
    if (aiBusy) return;
    selectionPopover.close();
    clearAppliedFlash();
    setEditPreview(null);
    setAiNotice("");
    setVersionHistory((prev) => {
      const next = stepDraftVersion(prev, delta);
      const text = next.versions[next.index];
      if (typeof text === "string") setEditValue(text);
      return next;
    });
  }

  function handleAcceptFlagFix(flag: CheckFlag) {
    if (!canEdit || editing) return;
    if (shouldShowSensitiveFixChoice(flag)) {
      setAiError("");
      setAiNotice("");
      setPendingSensitiveFixFlag(flag);
      return;
    }
    if (!onAiEdit) return;
    setAiError("");
    setAiNotice("");
    const currentRaw = formatDraftForEditing(draft);
    setFixQueue((prev) => enqueueSingleFlagFix(prev, flag, currentRaw));
  }

  function handleApplySensitiveFix(choice: SensitiveFixChoice) {
    if (!pendingSensitiveFixFlag) return;
    const targetFlag = pendingSensitiveFixFlag;
    setPendingSensitiveFixFlag(null);
    setAiError("");
    setAiNotice("");
    const currentRaw = formatDraftForEditing(draft);

    if (choice.mode === "ai_euphemism") {
      if (!onAiEdit) return;
      const instruction = buildTier1AiFixInstruction(targetFlag);
      setFixQueue((prev) => enqueueSingleFlagFix(prev, targetFlag, currentRaw, instruction));
      return;
    }

    setFixQueue((prev) =>
      enqueueLocalFlagFix(prev, targetFlag, currentRaw, (rawText) =>
        applyLocalSensitiveFix(rawText, targetFlag, choice.action),
      ),
    );
  }

  function handleAcceptAllFlagFixes() {
    const textFixableFlags = sortedFlags.filter((f) => !isImageFlag(f));
    if (!onAiEdit || !canEdit || editing || textFixableFlags.length === 0) return;
    setAiError("");
    setAiNotice("");
    const currentRaw = formatDraftForEditing(draft);
    setFixQueue((prev) => enqueueBatchFlagFix(prev, textFixableFlags, currentRaw));
  }

  function handleDismissFlagCard(flag: CheckFlag) {
    if (!onDismissFlag) return;
    const selfRespKind = requiresSelfResponsibilityConfirmation(flag);
    if (selfRespKind !== null) {
      setPendingConfirmDismiss({ flag, kind: selfRespKind });
      return;
    }
    setFixQueue((prev) => removeFlagFromQueue(prev, flagKeyOf(flag)));
    onDismissFlag(ref, flag);
  }

  function handleConfirmSelfResponsibilityDismiss() {
    if (!onDismissFlag || !pendingConfirmDismiss) return;
    const target = pendingConfirmDismiss;
    setPendingConfirmDismiss(null);
    setFixQueue((prev) => removeFlagFromQueue(prev, flagKeyOf(target.flag)));
    onDismissFlag(ref, target.flag, {
      selfResponsibilityAcknowledged: true,
      ...(target.kind === "circumvention" ? { circumventionAcknowledged: true } : {}),
    });
  }

  function handleApplyFlagFixPreview(finalText: string) {
    if (!hasQueuePreview || !onApplyFlagFix || queueProgress.active) return;
    const resolvedFlags = getCompletedQueueFlags(fixQueue);
    onApplyFlagFix(ref, finalText, resolvedFlags);
    setFixQueue(clearFixQueue);
    setAiNotice("");
    setAiError("");
  }

  function handleDiscardFlagFixPreview() {
    setFixQueue(clearFixQueue);
    setAiNotice("");
    setAiError("");
  }

  const canUseFlagActions = canEdit && !editing;
  const remainingBatchFlagsCount = sortedFlags.filter((f) => {
    if (isImageFlag(f)) return false;
    const st = getFlagQueueStatus(fixQueue, flagKeyOf(f));
    return st === null || st.kind === "error";
  }).length;
  const activeTextareaHighlight: TextareaHighlightRange | null =
    selectionPopover.isOpen && selectionPopover.selection
      ? {
          start: selectionPopover.selection.start,
          end: selectionPopover.selection.end,
          tone: "selection",
        }
      : appliedFlashRange
        ? { start: appliedFlashRange.start, end: appliedFlashRange.end, tone: "applied" }
        : null;

  const editPreviewSegments: DiffSegment[] | null = editPreview
    ? editPreview.mode === "selection"
      ? buildSelectionDiffSegments(
          editValue,
          editPreview.start,
          editPreview.end,
          editPreview.replacement,
        )
      : computeInlineDiff(editPreview.oldText, editPreview.newText)
    : null;

  const flagFixPreviewSegments: DiffSegment[] | null =
    hasQueuePreview && fixQueue.baseRawText !== null && fixQueue.latestRawText !== null
      ? computeInlineDiff(fixQueue.baseRawText, fixQueue.latestRawText)
      : null;

  const supportsPostPreview =
    draft.channel === "facebook" || draft.channel === "instagram" || draft.channel === "tiktok";
  const showPostPreview = supportsPostPreview && viewMode === "preview" && !editing && !hasQueuePreview;
  const channelPreviewUrls = useMemo(
    () => previewUrlsForChannel(draft.channel, attachedImages),
    [draft.channel, attachedImages],
  );
  const channelPreviewDimensions = useMemo(
    () => previewDimensionsForChannel(draft.channel, attachedImages),
    [draft.channel, attachedImages],
  );
  const channelVideoPreview = useMemo(
    () => videoPreviewForChannel(draft.channel, attachedImages),
    [draft.channel, attachedImages],
  );

  return (
    <article
      onClick={() => onFocusPreview?.(ref)}
      className="flex flex-col justify-between rounded-card border border-border bg-surface p-3.5"
      aria-label={`Bài ${CHANNEL_LABELS[draft.channel]}${segmentName ? ` · ${segmentName}` : ""}`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="flex items-center gap-1.5 text-section font-semibold text-foreground">
              <PlatformIcon platform={draft.channel} tone="brand" size={16} />
              <span>
                {CHANNEL_LABELS[draft.channel]}
                {segmentName ? ` · ${segmentName}` : ""}
              </span>
            </h3>
            {isEdited && (
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold leading-none text-primary">
                Đã sửa
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {supportsPostPreview && !editing && !hasQueuePreview && (
              <div className={splitPreviewLayout ? "lg:hidden" : undefined}>
                <PreviewModeToggle
                  value={viewMode}
                  onChange={setViewMode}
                  disabled={aiBusy || queueProgress.active}
                />
              </div>
            )}
            {isRechecking ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex min-h-[2rem] items-center gap-1.5 rounded-full bg-state-waiting-bg px-2.5 py-0.5 text-caption font-semibold text-state-waiting"
              >
                <span className="h-2 w-2 animate-pulse rounded-full bg-state-waiting" aria-hidden="true" />
                <span>Đang kiểm tra lại…</span>
              </span>
            ) : hasFlags ? (
              <button
                type="button"
                aria-expanded={warningsOpen}
                aria-controls={warningsListId}
                onClick={onToggleWarnings}
                className={[
                  "inline-flex min-h-[2rem] cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 text-caption font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  getStatusPillClass(status.tone),
                ].join(" ")}
              >
                <span aria-hidden="true">
                  {status.tone === "ok" ? "✓" : status.tone === "action" ? "!" : "•"}
                </span>
                <span>{status.label}</span>
                <span aria-hidden="true" className="text-[11px]">
                  {warningsOpen ? "▴" : "▾"}
                </span>
              </button>
            ) : (
              <Badge
                tone={status.tone}
                icon={status.tone === "ok" ? "✓" : status.tone === "action" ? "!" : "•"}
                label={status.label}
              />
            )}
            {!isRechecking && recheckFailed && onRecheckDraft && !editing && (
              <button
                type="button"
                disabled={isChecking || aiBusy || queueProgress.active}
                onClick={() => onRecheckDraft(ref)}
                className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control bg-primary px-2.5 py-0.5 text-caption font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Kiểm tra lại
              </button>
            )}
            {canEdit && onSaveEdit && !editing && (
              <button
                type="button"
                disabled={aiBusy || queueProgress.active}
                onClick={startEditing}
                className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-0.5 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Sửa
              </button>
            )}
          </div>
        </div>

        {draft.subject && (
          <p className="mt-2 text-body font-semibold text-foreground">{draft.subject}</p>
        )}

        {draft.channel === "instagram" &&
          !instagramAllowedForImageCount(countActiveAttachedImages(attachedImages)) && (
            <p
              role="status"
              className="mt-2 rounded-control border border-state-waiting-border bg-state-waiting-bg px-2.5 py-1.5 text-[12px] leading-snug text-state-waiting"
            >
              Bài có {countActiveAttachedImages(attachedImages)} ảnh, Instagram chỉ nhận tối đa{" "}
              {MAX_INSTAGRAM_IMAGES} ảnh. Bản Instagram tạm không được gửi duyệt. Bớt xuống{" "}
              {MAX_INSTAGRAM_IMAGES} ảnh để gửi cả hai kênh.
            </p>
          )}

        {(() => {
          if (!supportsPostPreview || showPostPreview) return null;
          const previewChannel = draft.channel === "facebook" ? "facebook" : "instagram";

          if (imageController) {
            return (
              <div className="mt-2.5">
                <AttachImagePanel
                  controller={imageController}
                  disabled={!canEdit}
                  missingHint={missingImageHint}
                  embedded
                  previewChannel={previewChannel}
                  instagramSelected={previewChannel === "instagram" || instagramSelected}
                />
              </div>
            );
          }

          if (channelPreviewUrls.length === 0) return null;

          return (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-control border border-border bg-background/60 p-2">
              {channelPreviewUrls.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  ref={idx === 0 ? thumbButtonRef : undefined}
                  type="button"
                  aria-label={`Xem ảnh ${idx + 1} lớn`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setLightboxState({ open: true, index: idx });
                  }}
                  className="group relative h-[68px] w-[68px] shrink-0 cursor-zoom-in overflow-hidden rounded-control border border-border bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Image
                    src={url}
                    alt={`Ảnh ${idx + 1} bài ${CHANNEL_LABELS[draft.channel]}`}
                    width={68}
                    height={68}
                    unoptimized
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded bg-black/65 px-1 text-[10px] font-semibold leading-none tabular-nums text-white"
                  >
                    {idx + 1}
                  </span>
                </button>
              ))}
            </div>
          );
        })()}

        {editing ? (
          <div className="flex flex-col gap-2">
            {editPreview && editPreviewSegments ? (
              <InlineDiffCaptionBox
                segments={editPreviewSegments}
                label={
                  editPreview.mode === "selection"
                    ? "So sánh đoạn AI gợi ý sửa"
                    : "So sánh bản AI gợi ý sửa"
                }
                onDiscard={() => setEditPreview(null)}
                onApply={handleApplyEditPreview}
              />
            ) : (
              <AutoGrowTextarea
                textareaRef={editTextareaRef}
                value={editValue}
                onChange={(next) => {
                  setEditValue(next);
                  setEditPreview(null);
                  setAiNotice("");
                  selectionPopover.close();
                  clearAppliedFlash();
                }}
                disabled={aiBusy}
                highlight={activeTextareaHighlight}
                onSelectionGesture={(opts) => {
                  clearAppliedFlash();
                  if (opts?.focusTrigger) setPopoverInstruction("");
                  selectionPopover.syncFromTextarea(opts);
                }}
                onHideSelectionPopover={selectionPopover.close}
                ariaLabel={`Sửa nội dung ${CHANNEL_LABELS[draft.channel]}`}
              />
            )}

            {onAiEdit &&
              selectionPopover.isOpen &&
              selectionPopover.selection &&
              selectionPopover.position && (
                <div
                  ref={selectionPopoverRef}
                  role="dialog"
                  aria-label="AI sửa đoạn đã chọn"
                  style={{
                    top: selectionPopover.position.top,
                    left: selectionPopover.position.left,
                  }}
                  className="fixed z-40 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col gap-1.5 rounded-card border border-primary/40 bg-surface p-2.5 shadow-lg"
                >
                  <p
                    className="truncate border-l-2 border-primary/50 pl-2 text-caption text-muted-foreground"
                    title={selectionPopover.selection.text}
                  >
                    &ldquo;{formatSelectionExcerpt(selectionPopover.selection.text, 56)}&rdquo;
                  </p>

                  <div className="flex items-center gap-1.5">
                    <input
                      ref={popoverInputRef}
                      type="text"
                      maxLength={300}
                      disabled={aiBusy}
                      value={popoverInstruction}
                      onChange={(event) => setPopoverInstruction(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void handleAiEditSelection();
                        } else if (event.key === "Escape") {
                          event.preventDefault();
                          selectionPopover.close();
                        }
                      }}
                      placeholder="Mô tả việc cần sửa…"
                      aria-label="Mô tả việc cần sửa"
                      className="min-w-0 flex-1 rounded-control border border-input bg-background px-2.5 py-1.5 text-caption text-foreground placeholder:text-muted-foreground disabled:opacity-60 focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    />
                    <button
                      type="button"
                      disabled={aiBusy}
                      title="AI sửa đoạn này"
                      aria-label="AI sửa đoạn này"
                      onClick={() => void handleAiEditSelection()}
                      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control bg-primary text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <SparkleSendIcon />
                    </button>
                  </div>

                  {aiBusyMode === "selection" && (
                    <div
                      role="status"
                      aria-label="AI đang sửa bài"
                      className="flex items-center gap-1.5 text-caption font-medium text-primary"
                    >
                      <WritingPenAnimation size="xs" />
                      <span>AI đang sửa…</span>
                    </div>
                  )}
                </div>
              )}

            {onAiEdit && (
              <div className="flex flex-col gap-2 rounded-control border border-border bg-background/60 p-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={300}
                    disabled={aiBusy}
                    value={aiInstruction}
                    onChange={(event) => setAiInstruction(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void handleAiRewriteFull();
                      }
                    }}
                    placeholder="Yêu cầu cho AI (tùy chọn)"
                    aria-label="Yêu cầu cho AI"
                    className="min-w-[11rem] flex-1 rounded-control border border-input bg-surface px-2.5 py-1.5 text-caption text-foreground placeholder:text-muted-foreground disabled:opacity-60 focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />

                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleAiRewriteFull}
                    className="inline-flex min-h-[2rem] shrink-0 cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {aiBusyMode === "full"
                      ? "AI đang sửa…"
                      : aiInstruction.trim().length > 0
                        ? "AI sửa theo yêu cầu"
                        : "AI viết lại cả bài"}
                  </button>

                  {versionHistory.versions.length > 1 && (
                    <div className="ml-auto inline-flex shrink-0 items-center gap-1 text-caption text-muted-foreground">
                      <button
                        type="button"
                        disabled={aiBusy || versionHistory.index === 0}
                        aria-label="Phiên bản trước"
                        onClick={() => handleStepVersion(-1)}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control border border-input bg-surface text-foreground hover:border-primary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        ‹
                      </button>
                      <span className="px-1 font-medium text-foreground">
                        Bản {versionHistory.index + 1}/{versionHistory.versions.length}
                      </span>
                      <button
                        type="button"
                        disabled={aiBusy || versionHistory.index >= versionHistory.versions.length - 1}
                        aria-label="Phiên bản sau"
                        onClick={() => handleStepVersion(1)}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control border border-input bg-surface text-foreground hover:border-primary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        ›
                      </button>
                    </div>
                  )}
                </div>

                {aiBusyMode === "full" && (
                  <div
                    role="status"
                    aria-label="AI đang sửa bài"
                    className="flex items-center gap-2 rounded-control border border-primary/30 bg-primary-soft/60 px-2.5 py-1.5 text-caption font-semibold text-primary"
                  >
                    <WritingPenAnimation size="sm" />
                    <span>AI đang sửa bài…</span>
                  </div>
                )}

                {aiNotice && (
                  <p role="status" className="text-caption text-muted-foreground">
                    {aiNotice}
                  </p>
                )}

                {aiError && (
                  <p role="alert" className="text-caption text-state-action">
                    {aiError}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              {onRevertEdit && (
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={handleRevert}
                  className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control border border-input bg-surface px-2.5 py-1 text-caption font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Hoàn tác về bản AI
                </button>
              )}
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleDone}
                className="inline-flex min-h-[2rem] cursor-pointer items-center rounded-control bg-primary px-3 py-1 text-caption font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Xong
              </button>
            </div>
          </div>
        ) : hasQueuePreview && flagFixPreviewSegments ? (
          <InlineDiffCaptionBox
            key={fixQueue.latestRawText ?? "queue-diff"}
            segments={flagFixPreviewSegments}
            label={
              queueProgress.active && queueProgress.bannerText
                ? `So sánh bài AI sửa theo cảnh báo (${queueProgress.bannerText})`
                : "So sánh bài AI sửa theo cảnh báo"
            }
            applyDisabled={queueProgress.active}
            onDiscard={handleDiscardFlagFixPreview}
            onApply={handleApplyFlagFixPreview}
          />
        ) : showPostPreview ? (
          <>
            <div className={splitPreviewLayout ? "mt-3 lg:hidden" : "mt-3"}>
              <PreviewViewportFrame
                device={previewDevice}
                onDeviceChange={onPreviewDeviceChange ?? (() => {})}
                title={`${CHANNEL_LABELS[draft.channel]} · Hiển thị trên nền tảng`}
                scrollMaxHeightClass="max-h-[calc(100vh-260px)]"
              >
                {draft.channel === "facebook" ? (
                  <FacebookPostPreview
                    pageName={resolveFacebookPageName(workspaceName)}
                    caption={combineCaptionWithHashtags(draft.text, draft.hashtags)}
                    imageUrls={channelPreviewUrls}
                    imageDimensions={channelPreviewDimensions}
                    videoUrl={channelVideoPreview?.videoUrl ?? null}
                    videoPosterUrl={channelVideoPreview?.posterUrl ?? null}
                    device={previewDevice}
                  />
                ) : draft.channel === "tiktok" ? (
                  <TikTokPostPreview
                    accountName={resolveInstagramUsername(workspaceName)}
                    caption={combineCaptionWithHashtags(draft.text, draft.hashtags)}
                    imageUrls={channelPreviewUrls}
                    imageDimensions={channelPreviewDimensions}
                    videoUrl={channelVideoPreview?.videoUrl ?? null}
                    videoPosterUrl={channelVideoPreview?.posterUrl ?? null}
                    privacyLevel="SELF_ONLY"
                    device={previewDevice}
                  />
                ) : (
                  <InstagramPostPreview
                    username={resolveInstagramUsername(workspaceName)}
                    caption={combineCaptionWithHashtags(draft.text, draft.hashtags)}
                    imageUrls={channelPreviewUrls}
                    imageDimensions={channelPreviewDimensions}
                    videoUrl={channelVideoPreview?.videoUrl ?? null}
                    videoPosterUrl={channelVideoPreview?.posterUrl ?? null}
                    device={previewDevice}
                  />
                )}
              </PreviewViewportFrame>
            </div>
            {splitPreviewLayout && (
              <div className="hidden lg:block">
                {showWarnings && textLocated ? (
                  <>
                    <HighlightedText
                      text={textLocated.text}
                      marks={textMarks}
                      idPrefix={idPrefix}
                      flashNumber={flashNumber}
                      anchorNumbers={textAnchorNumbers}
                      className="mt-2 whitespace-pre-line text-body text-foreground"
                    />
                    {draft.hashtags.length > 0 && hashtagLocated && (
                      <HighlightedText
                        text={hashtagLocated.text}
                        marks={hashtagMarks}
                        idPrefix={idPrefix}
                        flashNumber={flashNumber}
                        anchorNumbers={hashtagAnchorNumbers}
                        className="mt-1.5 text-caption text-brand-dark"
                      />
                    )}
                  </>
                ) : (
                  <>
                    <p className="mt-2 whitespace-pre-line text-body text-foreground">{draft.text}</p>
                    {draft.hashtags.length > 0 && (
                      <p className="mt-1.5 text-caption text-brand-dark">{draft.hashtags.join(" ")}</p>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        ) : showWarnings && textLocated ? (
          <>
            <HighlightedText
              text={textLocated.text}
              marks={textMarks}
              idPrefix={idPrefix}
              flashNumber={flashNumber}
              anchorNumbers={textAnchorNumbers}
              className="mt-2 whitespace-pre-line text-body text-foreground"
            />
            {draft.hashtags.length > 0 && hashtagLocated && (
              <HighlightedText
                text={hashtagLocated.text}
                marks={hashtagMarks}
                idPrefix={idPrefix}
                flashNumber={flashNumber}
                anchorNumbers={hashtagAnchorNumbers}
                className="mt-1.5 text-caption text-brand-dark"
              />
            )}
          </>
        ) : (
          <>
            <p className="mt-2 whitespace-pre-line text-body text-foreground">{draft.text}</p>
            {draft.hashtags.length > 0 && (
              <p className="mt-1.5 text-caption text-brand-dark">{draft.hashtags.join(" ")}</p>
            )}
          </>
        )}

        {!editing && queueProgress.active && queueProgress.bannerText && !showWarnings && (
          <div
            role="status"
            aria-label="AI đang sửa bài"
            className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-control border border-primary/30 bg-primary-soft/60 px-2.5 py-1.5 text-caption text-primary"
          >
            <span className="inline-flex items-center gap-2 font-semibold">
              <WritingPenAnimation size="sm" />
              <span>{queueProgress.bannerText}</span>
            </span>
            <button
              type="button"
              onClick={() => setFixQueue(cancelFixQueue)}
              className="inline-flex cursor-pointer items-center rounded-control border border-primary/40 bg-surface px-2 py-0.5 text-[12px] font-medium text-foreground hover:border-state-action hover:text-state-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Dừng sửa
            </button>
          </div>
        )}

        {!editing && aiNotice && (
          <p role="status" className="mt-2 text-caption text-muted-foreground">
            {aiNotice}
          </p>
        )}

        {!editing && !isRechecking && recheckFailed && recheckError && (
          <p role="alert" className="mt-2 text-caption text-state-action">
            {recheckError}
          </p>
        )}

        {!editing && aiError && (
          <p role="alert" className="mt-2 text-caption text-state-action">
            {aiError}
          </p>
        )}

        {showWarnings && textLocated && (
          <div
            id={warningsListId}
            className="mt-3 flex flex-col gap-2 border-t border-border pt-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-caption font-semibold text-foreground">
                Cảnh báo của bài này ({sortedFlags.length})
              </p>
              {canUseFlagActions && onAiEdit && remainingBatchFlagsCount > 0 && (
                <button
                  type="button"
                  onClick={handleAcceptAllFlagFixes}
                  className="inline-flex min-h-[1.75rem] cursor-pointer items-center rounded-control border border-primary/40 bg-primary-soft px-2.5 py-0.5 text-caption font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Đồng ý sửa tất cả theo đề xuất
                </button>
              )}
            </div>

            {queueProgress.active && queueProgress.bannerText && (
              <div
                role="status"
                aria-label="AI đang sửa bài"
                className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-primary/30 bg-primary-soft/60 px-2.5 py-1.5 text-caption text-primary"
              >
                <span className="inline-flex items-center gap-2 font-semibold">
                  <WritingPenAnimation size="sm" />
                  <span>{queueProgress.bannerText}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFixQueue(cancelFixQueue)}
                  className="inline-flex cursor-pointer items-center rounded-control border border-primary/40 bg-surface px-2 py-0.5 text-[12px] font-medium text-foreground hover:border-state-action hover:text-state-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Dừng sửa
                </button>
              </div>
            )}

            <ol className="flex flex-col gap-2">
              {textLocated.items.map((item, idx) => {
                const isImgFlag = isImageFlag(item.flag);
                const tagRanges = hashtagLocated?.items[idx]?.ranges ?? [];
                const isLocated = !isImgFlag && (item.ranges.length > 0 || tagRanges.length > 0);
                const flagStatus = getFlagQueueStatus(fixQueue, flagKeyOf(item.flag));
                return (
                  <li key={`${item.flag.rule_id}-${idx}`}>
                    <FlagCard
                      flag={item.flag}
                      number={item.number}
                      located={isImgFlag ? undefined : isLocated}
                      highlighted={flashNumber === item.number}
                      onSelect={isLocated ? () => handleSelectFlag(item.number) : undefined}
                      onAcceptFix={
                        !isImgFlag && canUseFlagActions && onAiEdit
                          ? () => handleAcceptFlagFix(item.flag)
                          : undefined
                      }
                      onDismiss={
                        canUseFlagActions && onDismissFlag
                          ? () => handleDismissFlagCard(item.flag)
                          : undefined
                      }
                      actionBusy={false}
                      queueStatus={flagStatus}
                    />
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {!editing && dismissedCount > 0 && onRestoreDismissed && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => onRestoreDismissed(ref)}
              className="inline-flex cursor-pointer items-center text-[12px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Hiện {dismissedCount} cảnh báo đã bỏ qua
            </button>
          </div>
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
        onAcceptFlag={canUseFlagActions && onAiEdit ? handleAcceptFlagFix : undefined}
        onDismissFlag={
          canUseFlagActions && onDismissFlag ? handleDismissFlagCard : undefined
        }
        flagActionBusy={false}
        getFlagQueueStatus={(flag) => getFlagQueueStatus(fixQueue, flagKeyOf(flag))}
        dismissedCount={dismissedCount}
        onRestoreDismissed={onRestoreDismissed ? () => onRestoreDismissed(ref) : undefined}
      />

      {pendingConfirmDismiss && (
        <SensitiveKeepConfirmModal
          kind={pendingConfirmDismiss.kind}
          onCancel={() => setPendingConfirmDismiss(null)}
          onConfirm={handleConfirmSelfResponsibilityDismiss}
        />
      )}

      {pendingSensitiveFixFlag && (
        <SensitiveFixModal
          flag={pendingSensitiveFixFlag}
          onCancel={() => setPendingSensitiveFixFlag(null)}
          onApply={handleApplySensitiveFix}
        />
      )}

      <ImageLightbox
        open={lightboxState.open}
        urls={channelVideoPreview ? undefined : channelPreviewUrls}
        videoUrl={channelVideoPreview?.videoUrl ?? null}
        videoPoster={channelVideoPreview?.posterUrl ?? null}
        initialIndex={lightboxState.index}
        alt={`Ảnh bài ${CHANNEL_LABELS[draft.channel]}`}
        onClose={() => setLightboxState((prev) => ({ ...prev, open: false }))}
        returnFocusTo={thumbButtonRef}
      />
    </article>
  );
}

export function DraftsReview({
  workspace,
  postFooter,
  emailSignature,
  segmentNames,
  workspaceName,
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
  onAiEdit,
  onApplyFlagFix,
  onDismissFlag,
  onRestoreDismissed,
  dismissedCountByRef,
  recheckingRefs,
  failedRecheckRefs,
  recheckErrorsByRef,
  onRecheckDraft,
  onEditingStateChange,
  onOpenSummary,
  attachedImages = [],
  imageController,
  instagramSelected = false,
  missingImageHint = null,
  splitPreviewLayout = false,
  previewDevice,
  onPreviewDeviceChange,
  onActivePreviewChange,
}: DraftsReviewProps) {
  const [selectedChannel, setSelectedChannel] = useState<VariantDraft["channel"] | null>(null);
  const [openWarningRefs, setOpenWarningRefs] = useState<Set<string>>(() => new Set());
  const [internalDevice, setInternalDevice] = useState<PreviewDevice>("desktop");
  const [liveRawByRef, setLiveRawByRef] = useState<Record<string, string>>({});
  const [focusedPreviewRef, setFocusedPreviewRef] = useState<string | null>(null);

  const effectiveDevice = previewDevice ?? internalDevice;
  const handleDeviceChange = onPreviewDeviceChange ?? setInternalDevice;

  const handleLiveCaptionChange = useCallback((ref: string, rawText: string | null) => {
    setLiveRawByRef((prev) => {
      if (rawText === null) {
        if (!(ref in prev)) return prev;
        const next = { ...prev };
        delete next[ref];
        return next;
      }
      if (prev[ref] === rawText) return prev;
      return { ...prev, [ref]: rawText };
    });
  }, []);

  const names = useMemo(
    () => segmentNames ?? new Map(DEMO_SEGMENTS.map((s) => [s.id, s.name])),
    [segmentNames],
  );
  const reviewByRef = new Map((reviews ?? []).map((r) => [r.ref, r]));
  const blockingCount = (reviews ?? []).filter((r) => r.blocking).length;

  const safeDrafts = drafts ?? [];
  const tabs = safeDrafts.length > 0 ? buildDraftPlatformTabs(safeDrafts, reviews) : [];
  const showTabs = shouldShowPlatformTabs(tabs);
  const activeChannel = tabs.length > 0 ? resolveActivePlatformTab(tabs, selectedChannel) : null;
  const activeTab = tabs.find((t) => t.channel === activeChannel) ?? tabs[0];
  const visibleDrafts = activeTab ? activeTab.drafts : safeDrafts;

  const activePreviewDraft =
    !isWriting && !writeError && visibleDrafts.length > 0
      ? (visibleDrafts.find((d) => refOf(d) === focusedPreviewRef) ?? visibleDrafts[0])
      : null;

  const activePreviewRef = activePreviewDraft ? refOf(activePreviewDraft) : null;
  const activePreviewLiveRaw = activePreviewRef ? liveRawByRef[activePreviewRef] : undefined;
  const activePreviewCaption = (() => {
    if (!activePreviewDraft) return "";
    if (typeof activePreviewLiveRaw === "string") {
      const parsed = parseEditedDraftContent(activePreviewLiveRaw);
      return combineCaptionWithHashtags(parsed.text || activePreviewLiveRaw.trim(), parsed.hashtags);
    }
    return combineCaptionWithHashtags(activePreviewDraft.text, activePreviewDraft.hashtags);
  })();

  const activePreviewChannel = activePreviewDraft?.channel ?? null;

  useEffect(() => {
    if (!onActivePreviewChange) return;
    if (!activePreviewDraft || !activePreviewRef || !activePreviewChannel) {
      onActivePreviewChange(null);
      return;
    }
    const imageUrls = previewUrlsForChannel(activePreviewChannel, attachedImages);
    const imageDimensions = previewDimensionsForChannel(activePreviewChannel, attachedImages);
    const videoPreview = videoPreviewForChannel(activePreviewChannel, attachedImages);
    onActivePreviewChange({
      ref: activePreviewRef,
      channel: activePreviewChannel,
      caption: activePreviewCaption,
      imageUrl: imageUrls[0] ?? null,
      imageUrls,
      imageDimensions,
      videoUrl: videoPreview?.videoUrl ?? null,
      videoPosterUrl: videoPreview?.posterUrl ?? null,
      segmentName: activePreviewDraft.segment_id
        ? names.get(activePreviewDraft.segment_id)
        : undefined,
    });
  }, [
    onActivePreviewChange,
    activePreviewDraft,
    activePreviewRef,
    activePreviewChannel,
    activePreviewCaption,
    attachedImages,
    names,
  ]);

  function toggleWarningRef(ref: string) {
    setOpenWarningRefs((prev) => {
      const next = new Set(prev);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      return next;
    });
  }

  function toggleTabWarnings(tab: DraftPlatformTab) {
    const flaggedRefs = tab.drafts
      .map((d) => refOf(d))
      .filter((ref) => (reviewByRef.get(ref)?.flags.length ?? 0) > 0);
    if (flaggedRefs.length === 0) return;

    const allOpen = flaggedRefs.every((ref) => openWarningRefs.has(ref));
    if (allOpen) {
      setOpenWarningRefs((prev) => {
        const next = new Set(prev);
        for (const ref of flaggedRefs) next.delete(ref);
        return next;
      });
    } else {
      setSelectedChannel(tab.channel);
      setOpenWarningRefs((prev) => {
        const next = new Set(prev);
        for (const ref of flaggedRefs) next.add(ref);
        return next;
      });
    }
  }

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
                const flaggedRefs = tab.drafts
                  .map((d) => refOf(d))
                  .filter((ref) => (reviewByRef.get(ref)?.flags.length ?? 0) > 0);
                const tabWarningsOpen =
                  flaggedRefs.length > 0 && flaggedRefs.every((ref) => openWarningRefs.has(ref));

                return (
                  <div
                    key={tab.channel}
                    className={[
                      "inline-flex min-h-[2.25rem] items-center gap-1 rounded-control border px-2 py-1 text-caption font-semibold transition-colors",
                      getTabBrandClasses(tab.channel, isActive),
                    ].join(" ")}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedChannel(tab.channel)}
                      className="inline-flex cursor-pointer items-center gap-1.5 px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <PlatformIcon
                        platform={tab.channel}
                        tone={isActive ? "inverse" : "brand"}
                        size={16}
                      />
                      <span>{tab.label}</span>
                      {tab.channel === "instagram" &&
                        !instagramAllowedForImageCount(countActiveAttachedImages(attachedImages)) && (
                          <span className="rounded-full bg-state-waiting-bg px-1.5 py-0.5 text-[10px] font-semibold leading-none text-state-waiting">
                            tạm ẩn
                          </span>
                        )}
                    </button>
                    {tab.status.count > 0 ? (
                      <button
                        type="button"
                        aria-expanded={tabWarningsOpen}
                        onClick={() => toggleTabWarnings(tab)}
                        className={[
                          "inline-flex cursor-pointer items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          statusPillClass,
                        ].join(" ")}
                      >
                        <span>{tab.status.label}</span>
                        <span aria-hidden="true">{tabWarningsOpen ? "▴" : "▾"}</span>
                      </button>
                    ) : (
                      <span
                        className={[
                          "rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none",
                          statusPillClass,
                        ].join(" ")}
                      >
                        {tab.status.label}
                      </span>
                    )}
                  </div>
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
              postFooter={postFooter}
              emailSignature={emailSignature}
              draft={d}
              workspaceName={workspaceName}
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
              isChecking={isChecking}
              isRechecking={Boolean(recheckingRefs?.has(ref))}
              recheckFailed={Boolean(failedRecheckRefs?.has(ref))}
              recheckError={recheckErrorsByRef?.[ref]}
              dismissedCount={dismissedCountByRef?.[ref] ?? 0}
              warningsOpen={openWarningRefs.has(ref)}
              onToggleWarnings={() => toggleWarningRef(ref)}
              onSaveEdit={onSaveEdit}
              onRevertEdit={onRevertEdit}
              onAiEdit={onAiEdit}
              onApplyFlagFix={onApplyFlagFix}
              onDismissFlag={onDismissFlag}
              onRestoreDismissed={onRestoreDismissed}
              onRecheckDraft={onRecheckDraft}
              onEditingStateChange={onEditingStateChange}
              attachedImages={attachedImages}
              imageController={imageController}
              instagramSelected={instagramSelected}
              missingImageHint={missingImageHint}
              splitPreviewLayout={splitPreviewLayout}
              previewDevice={effectiveDevice}
              onPreviewDeviceChange={handleDeviceChange}
              onLiveCaptionChange={handleLiveCaptionChange}
              onFocusPreview={setFocusedPreviewRef}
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
              Còn {blockingCount} bài cần sửa trước khi gửi duyệt. Bấm nút &ldquo;Cần xem … chỗ&rdquo; trên thẻ bài để xem chỗ cần sửa.
            </p>
          )}

          {submittedForApproval && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-state-ok-bg px-4 py-3 text-caption font-semibold text-state-ok">
              <span>Đã chuyển bản nháp sang mục Quản lý nội dung.</span>
              {workspace && (
                <Link
                  href={`/${workspace}/duyet`}
                  className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Mở mục Quản lý nội dung
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
