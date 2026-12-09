"use client";
// MT-P1 (D45, D46, D48): Bố cục làm việc 2 khung (trái đầu vào, phải kết quả) + gộp chế độ vào chủ đề.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { Button, Field, Notice } from "@/components/ui";
import { cleanSourceText } from "@/lib/sources/clean";
import { extractFootnotes, type SourceFootnote } from "@/lib/sources/footnotes";
import { parseUserInput, type ParsedInputKind } from "@/lib/sources/parseInput";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import type { StepError } from "@/lib/pipeline/errors";
import { formatTimings, type StepName, type StepTiming } from "@/lib/pipeline/timing";
import type { VariantDraft, VariantFlag } from "@/lib/pipeline/generateVariants";
import type { VariantMatrix } from "@/lib/pipeline/variantMatrix";
import type { SegmentFlag, SegmentStatus } from "@/lib/pipeline/assessSegments";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import { pastedSourcePublishedDate } from "./textSourceLogic";
import type { Fact, FactFlag, ImageRelevance, InputMode } from "@/lib/pipeline/extractFacts";
import type { DemoCreateFlow } from "../../_demo/data";
import type { EditableDraftPayload } from "@/lib/approval/editDraft";
import { editRequiresReapprovalWarning } from "@/lib/approval/status";
import {
  aiEditDraftAction,
  assessSegmentsAction,
  extractFactsAction,
  fetchSourcesAction,
  generateVariantsAction,
  reviewDraftsAction,
  submitForApprovalAction,
  syncImageChecksAction,
  updateAndResubmitAction,
  type AiEditDraftActionResult,
  type KnowledgeReference,
} from "../actions";
import { AttachImagePanel } from "./AttachImagePanel";
import { useAttachedImageUpload } from "./useAttachedImageUpload";
import { MAX_INSTAGRAM_IMAGES, instagramAllowedForImageCount } from "@/lib/publish/limits";
import {
  assetIdsForChannel,
  buildImageFlagsByRef,
  countActiveAttachedImages,
  hasAttachedVideo,
  hasSocialChannelMissingImage,
  imageDescriptionForWriting,
  isImageFlag,
  isSocialImageChannel,
  mergeImageFlagsIntoReviews,
  MISSING_SOCIAL_IMAGE_ERROR,
  previewUrlsForChannel,
  videoPreviewForChannel,
  readyImagesSignature,
  reviewFlagsForAttachedImages,
  type AttachedImageState,
} from "./attachImageLogic";
import { ChannelListBox } from "./ChannelListBox";
import {
  DEFAULT_CHANNEL_SELECTION,
  formatSelectedChannelsSummary,
  getSelectedChannelKeys,
  reconcileChannelsForImageCount,
  toggleChannelSelectionForMedia,
  type ChannelKey,
  type ChannelSelection,
} from "./channelListBoxLogic";
import type { AiEditRequestPayload, LivePreviewSnapshot } from "./DraftsReview";
import { MASS_MEDIA_SEGMENT } from "@/lib/pipeline/businessProfileSchema";
import {
  combineCaptionWithHashtags,
  resolveFacebookPageName,
  resolveInstagramUsername,
} from "@/components/preview/captionLogic";
import {
  PreviewViewportFrame,
  type PreviewDevice,
} from "@/components/preview/PreviewViewportFrame";
import {
  applyClientRechecks,
  applyDraftEdits,
  draftRefOf,
  formatDraftForEditing,
  isDraftManuallyEdited,
  revertDraftEdit,
  setDraftEdit,
} from "./draftEditLogic";
import { truncateReportTopic } from "./draftSummary";
import { FactsReview } from "./FactsReview";
import {
  applyFlagStatesToReviews,
  collectAllDismissedFlags,
  countDismissedFlags,
  markFlagDismissed,
  markFlagResolved,
  restoreDismissedFlags,
  type DraftFlagState,
  type MarkFlagDismissedOptions,
} from "./flagActionsLogic";
import {
  cancelDraftRecheck,
  completeDraftRecheckFailure,
  completeDraftRecheckSuccess,
  createEmptyRecheckState,
  isCurrentDraftRecheck,
  startDraftRecheck,
  type DraftRecheckState,
} from "./recheckQueueLogic";
import { PipelineProgress } from "./PipelineProgress";
import { PipelineWaiting } from "./PipelineWaiting";
import {
  createInitialStages,
  evaluateQuickCheckStop,
  summarizeReviewStages,
  updateStage,
  type PipelinePausePoint,
  type PipelineStage,
  type PipelineStageId,
} from "./pipelineState";
import { SegmentsReview, STATUS_VIEW, type ExpertNote, type SegmentRow } from "./SegmentsReview";
import { suggestMode, type SuggestedMode } from "./suggestMode";
import { TopicChoice } from "./TopicChoice";
import {
  createDefaultTopicSelection,
  getTopicModeLabel,
  resolveSelectedMode,
  resolveSelectedTopic,
  type TopicChoiceOption,
  type TopicSelection,
} from "./topicChoiceLogic";

const CURRENT_EDITOR = "Bạn";

const DraftsReview = dynamic(
  () => import("./DraftsReview").then((m) => m.DraftsReview),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-live="polite"
        className="rounded-card border border-border bg-surface p-5"
      >
        <p className="text-caption text-muted-foreground">Đang tải bản nháp…</p>
      </div>
    ),
  }
);

const SummaryDrawer = dynamic(
  () => import("./SummaryDrawer").then((m) => m.SummaryDrawer),
  { ssr: false }
);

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

interface SourceDraft {
  title: string;
  publisher: string;
  published_date: string;
  url: string;
  source_urls?: string[];
  text: string;
  looks_like_article?: boolean;
  footnotes?: SourceFootnote[];
}

function getInputUnderstandingLabel(kind: ParsedInputKind | null, inputMode: InputMode): string {
  if (inputMode === "idea") return "Viết từ ý tưởng của bạn";
  if (kind === "links_with_brief") return "Đọc từ link, theo yêu cầu của bạn";
  if (kind === "links_only") return "Đọc từ link";
  return "Đọc từ nội dung bạn dán";
}

function buildTextSource(text: string, base?: Partial<SourceDraft>): SourceDraft {
  const cleaned = cleanSourceText(text.trim());
  return {
    title: base?.title ?? "",
    publisher: base?.publisher ?? "",
    url: base?.url ?? "",
    source_urls: base?.source_urls,
    published_date: pastedSourcePublishedDate(cleaned, base),
    text: cleaned,
    footnotes: extractFootnotes(text.trim()),
  };
}

function buildSegmentSummary(
  rows: readonly SegmentRow[],
  segmentNames: ReadonlyMap<string, string>,
): { short: string; full: string } {
  const counts = new Map<SegmentStatus, number>();
  for (const row of rows) {
    counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
  }
  const parts: string[] = [];
  const order: SegmentStatus[] = ["applies", "conditional", "other_product", "unclear", "not_applicable"];
  for (const status of order) {
    const n = counts.get(status);
    if (n) parts.push(`${n} ${STATUS_VIEW[status].label.toLowerCase()}`);
  }
  const full = rows
    .map((r) => `${segmentNames.get(r.segment_id) ?? "Nhóm khách"}: ${STATUS_VIEW[r.status].label}`)
    .join(" · ");
  return { short: parts.join(", "), full };
}

interface CreateContentFlowProps {
  data: DemoCreateFlow;
  initialEditDraft?: EditableDraftPayload | null;
  editLoadError?: string | null;
}

function buildInitialEditAttachedImages(
  draft: EditableDraftPayload | null | undefined,
): AttachedImageState[] {
  if (!draft) return [];
  return draft.attachedMedia.map((m) => ({
    id: m.id,
    status: "ready",
    mediaType: m.mediaKind,
    mimeType: m.mimeType,
    durationSeconds: m.durationSeconds,
    thumbnailAssetId: m.thumbnailAssetId,
    thumbnailUrl: m.posterUrl,
    originalAssetId: m.originalAssetId,
    editedAssetId: m.igAssetId,
    fbAssetId: m.fbAssetId,
    fileName: m.fileName,
    previewUrl: m.previewUrl,
    fbPreviewUrl: m.fbPreviewUrl,
    width: m.width,
    height: m.height,
    padded: false,
    flags: [],
    description: null,
    warning: null,
    hasIdentifiablePeople: m.hasIdentifiablePeople,
  }));
}

function buildInitialEditDrafts(
  draft: EditableDraftPayload | null | undefined,
): VariantDraft[] | null {
  if (!draft || draft.variants.length === 0) return null;
  return draft.variants.map((v) => ({
    channel: v.channel,
    segment_id: v.segment_id,
    subject: v.subject,
    text: v.text,
    hashtags: v.hashtags,
    cta: v.cta,
    fact_ids_used: v.fact_ids_used,
    evidence: v.evidence.map((e) => ({
      claim: e.claim,
      fact_id: e.fact_id,
      chunk_id: e.chunk_id,
    })),
  }));
}

function buildInitialEditReviewsAndFlags(
  draft: EditableDraftPayload | null | undefined,
): { reviews: DraftReview[] | null; flagStates: Record<string, DraftFlagState> } {
  if (!draft || draft.variants.length === 0) {
    return { reviews: null, flagStates: {} };
  }
  const refByVariantId = new Map<string, string>();
  const drafts = buildInitialEditDrafts(draft) ?? [];
  draft.variants.forEach((v, idx) => {
    const d = drafts[idx];
    if (d) refByVariantId.set(v.variantId, draftRefOf(d));
  });

  const checksByVariantId = new Map<string, EditableDraftPayload["checks"]>();
  for (const c of draft.checks) {
    const list = checksByVariantId.get(c.variantId) ?? [];
    list.push(c);
    checksByVariantId.set(c.variantId, list);
  }

  let flagStates: Record<string, DraftFlagState> = {};
  const reviews: DraftReview[] = draft.variants.map((v, idx) => {
    const ref = draftRefOf(drafts[idx]);
    const rawChecks = checksByVariantId.get(v.variantId) ?? [];
    const flags: CheckFlag[] = rawChecks.map((c) => ({
      rule_id: c.rule_id,
      category: (
        c.category === "platform_spec" ||
        c.category === "grounding" ||
        c.category === "structure" ||
        c.category === "voice" ||
        c.category === "image"
          ? c.category
          : "content"
      ) as CheckFlag["category"],
      severity: c.severity,
      evidence: c.evidence,
      explanation: c.explanation,
      suggestion: c.suggestion,
      overridable: c.overridable,
    }));

    rawChecks.forEach((c, flagIdx) => {
      if (c.overridden) {
        const flag = flags[flagIdx];
        flagStates = {
          ...flagStates,
          [ref]: markFlagDismissed(flagStates[ref], ref, flag, {
            selfResponsibilityAcknowledged: true,
          }),
        };
      }
    });

    const blocking = flags.some((f, i) => f.severity === "block" && !rawChecks[i]?.overridden);
    const needs_review = flags.some((f, i) => f.severity === "review" && !rawChecks[i]?.overridden);
    return {
      ref,
      flags,
      blocking,
      needs_review,
    };
  });

  return { reviews, flagStates };
}

/** Mã ảnh Instagram khi bài có đúng 1 ảnh (server đọc cờ ảnh theo mã này); nhiều ảnh hoặc không ảnh thì null. */
function singleImageAssetId(images: readonly AttachedImageState[]): string | null {
  const ids = assetIdsForChannel("instagram", images);
  return ids.length === 1 ? ids[0] : null;
}

export function CreateContentFlow({
  data,
  initialEditDraft = null,
  editLoadError = null,
}: CreateContentFlowProps) {
  const params = useParams<{ workspace: string }>();
  const workspace = typeof params?.workspace === "string" ? params.workspace : "";
  const isEditMode = Boolean(initialEditDraft);
  const editItemId = initialEditDraft?.contentItemId ?? null;
  const [editTitle, setEditTitle] = useState<string>(initialEditDraft?.title ?? "");

  const initialEditState = useMemo(() => {
    const initialDrafts = buildInitialEditDrafts(initialEditDraft);
    const { reviews: initialReviews, flagStates: initialFlagStates } =
      buildInitialEditReviewsAndFlags(initialEditDraft);
    const initialImages = buildInitialEditAttachedImages(initialEditDraft);
    return { initialDrafts, initialReviews, initialFlagStates, initialImages };
  }, [initialEditDraft]);

  const initialChannels: ChannelSelection = initialEditDraft
    ? {
        facebook: initialEditDraft.channels.facebook,
        instagram: initialEditDraft.channels.instagram,
        tiktok: initialEditDraft.channels.tiktok,
        email: initialEditDraft.channels.email,
      }
    : DEFAULT_CHANNEL_SELECTION;

  const initialSuggestedMode: SuggestedMode =
    initialEditDraft?.mode === "campaign" ? "campaign" : "update";

  const [aiSuggestedMode, setAiSuggestedMode] = useState<SuggestedMode>(initialSuggestedMode);
  const [activeMode, setActiveMode] = useState<SuggestedMode>(initialSuggestedMode);
  const [sourceText, setSourceText] = useState<string>(
    initialEditDraft
      ? initialEditDraft.sourceText || initialEditDraft.title
      : "",
  );
  const [channels, setChannels] = useState<ChannelSelection>(initialChannels);
  const channelsRef = useRef<ChannelSelection>(initialChannels);
  const [tiktokStatus, setTiktokStatus] = useState<{
    loaded: boolean;
    connected: boolean;
    accountName: string | null;
    sandboxOnly: boolean;
    canConnect: boolean;
    needsReconnect: boolean;
    missingPublishScope: boolean;
    grantedScopes: string[];
  }>({
    loaded: false,
    connected: false,
    accountName: null,
    sandboxOnly: true,
    canConnect: false,
    needsReconnect: false,
    missingPublishScope: false,
    grantedScopes: [],
  });
  const [channelAutoNotice, setChannelAutoNotice] = useState<string | null>(null);
  const [tiktokNotice] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    const tiktokParam = params.get("tiktok");
    if (tiktokParam === "connected") {
      return "Đã kết nối tài khoản TikTok thành công.";
    }
    if (tiktokParam === "error") {
      const reason = params.get("reason");
      return reason === "missing_config"
        ? "Chưa cấu hình khóa kết nối TikTok trên hệ thống."
        : reason === "denied"
          ? "Bạn đã hủy kết nối TikTok."
          : "Chưa kết nối được TikTok. Vui lòng thử lại.";
    }
    return null;
  });
  const rememberedInstagramRef = useRef<boolean | null>(null);
  const syncImageChecksTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [attachedImages, setAttachedImages] = useState<AttachedImageState[]>(
    () => initialEditState.initialImages,
  );
  const attachedImagesRef = useRef<AttachedImageState[]>(initialEditState.initialImages);
  const [openImagePickerSignal, setOpenImagePickerSignal] = useState<number>(0);
  const [imageRelevance, setImageRelevance] = useState<ImageRelevance>("not_applicable");
  const [imageRelevanceReason, setImageRelevanceReason] = useState<string>("");
  const [imageContext, setImageContext] = useState<string[]>([]);
  const [imageUnrelatedAccepted, setImageUnrelatedAccepted] = useState<boolean>(false);

  // Trạng thái thanh tiến độ 9 giai đoạn và 2 điểm dừng (sau bước 2: chủ đề + ý chính; sau bước 4: nhóm khách).
  const [hasStarted, setHasStarted] = useState<boolean>(isEditMode);
  const [stages, setStages] = useState<PipelineStage[]>(createInitialStages);
  const [quickCheckState, setQuickCheckState] = useState<"idle" | "paused" | "passed">(
    isEditMode ? "passed" : "idle",
  );
  const [pausePoint, setPausePoint] = useState<PipelinePausePoint>("none");
  const [quickCheckNote, setQuickCheckNote] = useState<string>("");
  const [draftReviewState, setDraftReviewState] = useState<"idle" | "ready">(
    isEditMode ? "ready" : "idle",
  );
  const [showSummaryDrawer, setShowSummaryDrawer] = useState<boolean>(false);

  // Dữ liệu nguồn + fallback khi tải link lỗi + phân tích ô nhập như prompt cho AI agent.
  const [source, setSource] = useState<SourceDraft | null>(() =>
    initialEditDraft?.sourceInfo
      ? {
          title: initialEditDraft.sourceInfo.title,
          publisher: initialEditDraft.sourceInfo.publisher,
          published_date: initialEditDraft.sourceInfo.published_date,
          url: initialEditDraft.sourceInfo.url,
          text: initialEditDraft.sourceInfo.text,
        }
      : initialEditDraft
        ? {
            title: initialEditDraft.title,
            publisher: "",
            published_date: "",
            url: "",
            text: initialEditDraft.sourceText || initialEditDraft.title,
          }
        : null,
  );
  const [fetchError, setFetchError] = useState<string>("");
  const [pastedText, setPastedText] = useState<string>("");
  const [inputKind, setInputKind] = useState<ParsedInputKind | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>("source_text");
  const [userBrief, setUserBrief] = useState<string>("");
  const [failedUrls, setFailedUrls] = useState<string[]>([]);

  // Bước 1: dữ kiện + phương án chủ đề AI gợi ý (mỗi phương án mang kèm mode).
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [factFlags, setFactFlags] = useState<FactFlag[]>([]);
  const [selectedFacts, setSelectedFacts] = useState<Set<string>>(new Set());
  const [extractError, setExtractError] = useState<StepError | null>(null);
  const [saveWarning, setSaveWarning] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [manualDraft, setManualDraft] = useState<string>("");
  const [showManual, setShowManual] = useState<boolean>(false);
  const [topicOptions, setTopicOptions] = useState<TopicChoiceOption[]>([]);
  const [topicSelection, setTopicSelection] = useState<TopicSelection>({ kind: "custom" });
  const [customTopic, setCustomTopic] = useState<string>("");
  const [activeTopic, setActiveTopic] = useState<string>("");

  // Bước 2: tệp khách.
  const [isAssessing, setIsAssessing] = useState<boolean>(false);
  const [segmentRows, setSegmentRows] = useState<SegmentRow[] | null>(null);
  const [segmentFlags, setSegmentFlags] = useState<SegmentFlag[]>([]);
  // D58: workspace + chế độ không có bước nhóm khách (chỉ viết bài công khai chung).
  const [segmentStepSkipped, setSegmentStepSkipped] = useState<boolean>(false);
  // Hồ sơ doanh nghiệp: tên nhóm khách của workspace (server trả cùng bước nhóm khách).
  const [segmentNameList, setSegmentNameList] = useState<{ id: string; name: string }[] | null>(null);
  const [assessError, setAssessError] = useState<StepError | null>(null);
  const [expertDraft, setExpertDraft] = useState<string>("");
  const [expertNote, setExpertNote] = useState<ExpertNote | null>(null);

  // Bước 3 + 4: bản nháp, kiểm tra và metadata báo cáo.
  const [isWriting, setIsWriting] = useState<boolean>(false);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [drafts, setDrafts] = useState<VariantDraft[] | null>(() => initialEditState.initialDrafts);
  const [draftFlags, setDraftFlags] = useState<VariantFlag[]>([]);
  const [matrix, setMatrix] = useState<VariantMatrix | null>(null);
  const [writeError, setWriteError] = useState<StepError | null>(null);
  const [reviews, setReviews] = useState<DraftReview[] | null>(() => initialEditState.initialReviews);
  const [reviewError, setReviewError] = useState<StepError | null>(null);
  const [draftSaveWarning, setDraftSaveWarning] = useState<string | null>(null);
  const [knowledgeUsed, setKnowledgeUsed] = useState<KnowledgeReference[]>([]);
  const [knowledgeSource, setKnowledgeSource] = useState<"db" | "demo">("demo");
  // Hồ sơ doanh nghiệp: chân bài server đã gắn vào bài (để kiểm lại phía trình duyệt gỡ ra đúng).
  const [postFooter, setPostFooter] = useState<string>("");
  const [emailSignature, setEmailSignature] = useState<string>("");
  const [usedModel, setUsedModel] = useState<string>("");
  const [reviewModel, setReviewModel] = useState<string>("");
  const [reviewUsedFallback, setReviewUsedFallback] = useState<boolean>(false);
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [flagStatesByRef, setFlagStatesByRef] = useState<Record<string, DraftFlagState>>(
    () => initialEditState.initialFlagStates,
  );
  const [recheckState, setRecheckState] = useState<DraftRecheckState>(createEmptyRecheckState);
  const recheckStateRef = useRef<DraftRecheckState>(recheckState);
  const reviewsRef = useRef<DraftReview[] | null>(reviews);
  const [editingDraftRefs, setEditingDraftRefs] = useState<Set<string>>(() => new Set());
  const [factsDirtyAfterDrafts, setFactsDirtyAfterDrafts] = useState<boolean>(false);
  const [submittedForApproval, setSubmittedForApproval] = useState<boolean>(false);
  const [submittedDrafts, setSubmittedDrafts] = useState<VariantDraft[] | null>(null);
  const [submittedDismissedCount, setSubmittedDismissedCount] = useState<number>(0);
  const [savedContentItemId, setSavedContentItemId] = useState<string | null>(editItemId);
  const [hasSavedVariants, setHasSavedVariants] = useState<boolean>(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedItemId, setSubmittedItemId] = useState<string | null>(null);
  const [cancelledScheduleOnSave, setCancelledScheduleOnSave] = useState<number>(0);

  const [isPipelineBusy, setIsPipelineBusy] = useState<boolean>(false);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("desktop");
  const [activePreview, setActivePreview] = useState<LivePreviewSnapshot | null>(null);
  const pipelineRun = useRef<number>(0);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);

  const commitRecheckState = useCallback((next: DraftRecheckState) => {
    recheckStateRef.current = next;
    setRecheckState(next);
  }, []);

  useEffect(() => {
    reviewsRef.current = reviews;
  }, [reviews]);

  const handleActivePreviewChange = useCallback((next: LivePreviewSnapshot | null) => {
    setActivePreview((prev) => {
      if (prev === next) return prev;
      if (!prev || !next) return next;
      const sameUrls =
        prev.imageUrls.length === next.imageUrls.length &&
        prev.imageUrls.every((u, i) => u === next.imageUrls[i]);
      if (
        prev.ref === next.ref &&
        prev.channel === next.channel &&
        prev.caption === next.caption &&
        prev.imageUrl === next.imageUrl &&
        sameUrls &&
        prev.segmentName === next.segmentName
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  /** T20: thời gian từng lần gọi Gemini của lần chạy gần nhất mỗi bước; riêng bước "edit" cộng dồn mọi lần sửa. */
  const [timings, setTimings] = useState<StepTiming[]>([]);
  function recordTimings(step: StepName, list: StepTiming[] | undefined) {
    if (step === "edit") {
      if (!list || list.length === 0) return;
      setTimings((prev) => [...prev, ...list]);
      return;
    }
    setTimings((prev) => [...prev.filter((t) => t.step !== step), ...(list ?? [])]);
  }
  /** T7: id Variant đã lưu ở lần viết gần nhất, để "Thử lại" bước 4 vẫn lưu cờ đúng bản. */
  const savedVariantIds = useRef<string[] | null>(
    initialEditDraft ? initialEditDraft.variants.map((v) => v.variantId) : null,
  );
  /** Map ref -> variantId gốc khi sửa bài (để cập nhật đúng variant cũ, kênh mới thêm sẽ insert). */
  const editVariantIdByRef = useRef<Map<string, string>>(
    (() => {
      const m = new Map<string, string>();
      if (initialEditDraft && initialEditState.initialDrafts) {
        initialEditDraft.variants.forEach((v, idx) => {
          const d = initialEditState.initialDrafts?.[idx];
          if (d) m.set(draftRefOf(d), v.variantId);
        });
      }
      return m;
    })(),
  );

  // Màn hẹp (dưới lg): tự cuộn tới khung phải khi tới điểm dừng, cần xử lý lỗi link hoặc có bản nháp mới.
  useEffect(() => {
    const shouldScroll =
      quickCheckState === "paused" || Boolean(fetchError) || Boolean(drafts && drafts.length > 0);
    if (!shouldScroll) return;
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      rightPaneRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [quickCheckState, pausePoint, fetchError, drafts]);

  function setStage(id: PipelineStageId, patch: Partial<Pick<PipelineStage, "status" | "summary">>) {
    setStages((prev) => updateStage(prev, id, patch));
  }

  function resetAllResults() {
    setSource(null);
    setFetchError("");
    setInputKind(null);
    setInputMode("source_text");
    setUserBrief("");
    setFailedUrls([]);
    setFacts(null);
    setFactFlags([]);
    setSelectedFacts(new Set());
    setExtractError(null);
    setSaveWarning(null);
    setSourceId(null);
    setSegmentRows(null);
    setSegmentStepSkipped(false);
    setSegmentFlags([]);
    setAssessError(null);
    setDrafts(null);
    setDraftFlags([]);
    setMatrix(null);
    setWriteError(null);
    setReviews(null);
    setReviewError(null);
    setDraftSaveWarning(null);
    setKnowledgeUsed([]);
    setUsedModel("");
    setReviewModel("");
    setReviewUsedFallback(false);
    setDraftEdits({});
    setFlagStatesByRef({});
    commitRecheckState(createEmptyRecheckState());
    setEditingDraftRefs(new Set());
    setFactsDirtyAfterDrafts(false);
    setSubmittedForApproval(false);
    setSubmittedDrafts(null);
    setSubmittedDismissedCount(0);
    setSavedContentItemId(null);
    setHasSavedVariants(false);
    setIsSubmitting(false);
    setSubmitError(null);
    setSubmittedItemId(null);
    setTimings([]);
    savedVariantIds.current = null;
    setQuickCheckState("idle");
    setPausePoint("none");
    setQuickCheckNote("");
    setDraftReviewState("idle");
    setShowSummaryDrawer(false);
    setTopicOptions([]);
    setTopicSelection({ kind: "custom" });
    setCustomTopic("");
    setActiveTopic("");
    setImageRelevance("not_applicable");
    setImageRelevanceReason("");
    setImageContext([]);
    setImageUnrelatedAccepted(false);
    setAiSuggestedMode("update");
    setActiveMode("update");
    setStages(createInitialStages());
  }

  function handleToggleChannel(key: ChannelKey) {
    const activeCount = countActiveAttachedImages(attachedImagesRef.current);
    const hasVideo = hasAttachedVideo(attachedImagesRef.current);
    const next = toggleChannelSelectionForMedia(
      channelsRef.current,
      key,
      activeCount,
      hasVideo,
    );
    if (next === channelsRef.current) {
      return;
    }
    channelsRef.current = next;
    setChannels(next);
    setChannelAutoNotice(null);

    if (isEditMode && next[key]) {
      setDrafts((prev) => {
        if (!prev || prev.some((d) => d.channel === key)) return prev;
        const template = prev[0];
        const newDraft: VariantDraft = {
          channel: key,
          segment_id: null,
          subject: key === "email" ? editTitle || template?.subject || "" : "",
          text: template?.text || sourceText.trim() || editTitle || "Nội dung bài viết",
          hashtags: template?.hashtags ?? [],
          cta: template?.cta ?? "",
          fact_ids_used: [],
          evidence: [],
        };
        const newRef = draftRefOf(newDraft);
        setReviews((prevReviews) => [
          ...(prevReviews ?? []),
          {
            ref: newRef,
            flags: [],
            blocking: false,
            needs_review: false,
          },
        ]);
        return [...prev, newDraft];
      });
    }
  }

  const activeImageCount = countActiveAttachedImages(attachedImages);
  const hasVideoAttached = hasAttachedVideo(attachedImages);
  const instagramOverLimit = !instagramAllowedForImageCount(activeImageCount);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/tiktok/status?workspace=${encodeURIComponent(workspace)}`, {
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            connected?: boolean;
            accountName?: string | null;
            sandboxOnly?: boolean;
            canConnect?: boolean;
            needsReconnect?: boolean;
            missingPublishScope?: boolean;
            grantedScopes?: string[];
          } | null,
        ) => {
          if (cancelled || !payload) return;
          setTiktokStatus({
            loaded: true,
            connected: Boolean(payload.connected),
            accountName: payload.accountName ?? null,
            sandboxOnly: payload.sandboxOnly !== false,
            canConnect: Boolean(payload.canConnect),
            needsReconnect: Boolean(payload.needsReconnect),
            missingPublishScope: Boolean(payload.missingPublishScope),
            grantedScopes: Array.isArray(payload.grantedScopes) ? payload.grantedScopes : [],
          });
        },
      )
      .catch(() => {
        if (!cancelled) {
          setTiktokStatus((prev) => ({ ...prev, loaded: true }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [workspace]);

  useEffect(() => {
    return () => {
      if (syncImageChecksTimerRef.current) {
        clearTimeout(syncImageChecksTimerRef.current);
      }
    };
  }, []);

  const handleAttachedImagesChange = useCallback(
    (next: AttachedImageState[]) => {
      const prevSig = readyImagesSignature(attachedImagesRef.current);
      const nextSig = readyImagesSignature(next);
      attachedImagesRef.current = next;
      setAttachedImages(next);

      // Tự tắt Instagram & ghi nhớ trạng thái cũ khi số ảnh > 20; khôi phục khi giảm về ≤ 20.
      // Tự tắt TikTok nếu không có video và số ảnh ngoài khoảng 1–35.
      const nextActiveCount = countActiveAttachedImages(next);
      const nextHasVideo = hasAttachedVideo(next);
      const { selection: nextChannels, rememberedInstagram, tiktokAutoDisabled } =
        reconcileChannelsForImageCount(
          channelsRef.current,
          nextActiveCount,
          rememberedInstagramRef.current,
          nextHasVideo,
        );
      rememberedInstagramRef.current = rememberedInstagram;
      if (nextChannels !== channelsRef.current) {
        channelsRef.current = nextChannels;
        setChannels(nextChannels);
      }
      if (tiktokAutoDisabled) {
        setChannelAutoNotice(
          nextActiveCount > 35
            ? "Đã tự bỏ chọn TikTok vì bài vượt quá giới hạn 35 ảnh."
            : "Đã tự bỏ chọn TikTok vì bài chưa có ảnh hoặc video đính kèm.",
        );
      } else if (nextHasVideo || nextActiveCount > 0) {
        setChannelAutoNotice(null);
      }

      if (prevSig === nextSig) return;

      setSubmitError(null);
      setImageRelevance("not_applicable");
      setImageRelevanceReason("");
      setImageContext([]);
      setImageUnrelatedAccepted(false);

      // Nếu người dùng thêm/đổi/gỡ/sắp xếp lại ảnh sau bước 4: cập nhật cờ ảnh ngay (không gọi lại Gemini cho phần chữ).
      if (drafts && drafts.length > 0 && reviews) {
        const nextFlags = reviewFlagsForAttachedImages(next);
        setReviews((prev) => mergeImageFlagsIntoReviews(prev, drafts, nextFlags));
        setFlagStatesByRef((prev) => {
          const cleaned: Record<string, DraftFlagState> = {};
          for (const [ref, st] of Object.entries(prev)) {
            cleaned[ref] = {
              resolvedKeys: st.resolvedKeys.filter((k) => !k.startsWith("IMG-")),
              dismissedKeys: st.dismissedKeys.filter((k) => !k.startsWith("IMG-")),
              dismissedRecords: st.dismissedRecords.filter((rec) => !isImageFlag(rec)),
            };
          }
          return cleaned;
        });

        const variantIds = savedVariantIds.current;
        if (variantIds && variantIds.length === drafts.length) {
          const socialItems = drafts
            .map((d, idx) =>
              isSocialImageChannel(d.channel)
                ? { variantId: variantIds[idx], flags: nextFlags }
                : null,
            )
            .filter((item): item is NonNullable<typeof item> => item !== null);
          if (socialItems.length > 0) {
            if (syncImageChecksTimerRef.current) {
              clearTimeout(syncImageChecksTimerRef.current);
            }
            syncImageChecksTimerRef.current = setTimeout(() => {
              syncImageChecksTimerRef.current = null;
              void syncImageChecksAction({ workspace, items: socialItems }).then((res) => {
                if (!res.ok) setDraftSaveWarning(res.error);
              });
            }, 350);
          }
        }
      }
    },
    [drafts, reviews, workspace],
  );

  const imageController = useAttachedImageUpload({
    workspace,
    images: attachedImages,
    onChange: handleAttachedImagesChange,
  });

  async function runReviewStep(
    run: number,
    src: SourceDraft,
    chosen: Fact[],
    list: VariantDraft[],
    flags: VariantFlag[],
    variantIds: string[] | null,
    pipelineMode: SuggestedMode,
    currentInputMode: InputMode = inputMode,
    currentUserBrief: string = userBrief,
  ) {
    setReviewError(null);
    setReviewModel("");
    setReviewUsedFallback(false);
    setIsChecking(true);
    setStage("check_platform", { status: "running", summary: "Đang kiểm tra quy cách nền tảng…" });
    setStage("check_sensitive", { status: "running", summary: "Đang kiểm tra nội dung và từ ngữ nhạy cảm…" });

    const sentImageSig = readyImagesSignature(attachedImagesRef.current);
    const imageFlags = buildImageFlagsByRef(
      list,
      reviewFlagsForAttachedImages(attachedImagesRef.current),
    );
    const currentImageDescription = imageDescriptionForWriting(attachedImagesRef.current);
    const res = await reviewDraftsAction({
      workspace,
      mode: pipelineMode,
      facts: chosen,
      source: {
        title: src.title,
        publisher: src.publisher,
        published_date: src.published_date,
        url: src.url,
      },
      sourceText: src.text,
      variants: list,
      variantFlags: flags,
      inputMode: currentInputMode,
      userBrief: currentUserBrief || undefined,
      ...(currentImageDescription ? { imageDescription: currentImageDescription } : {}),
      ...(Object.keys(imageFlags).length > 0 ? { imageFlags } : {}),
      // Q-AG-31: server đọc image_flags khi bài có đúng 1 ảnh; nhiều ảnh thì dùng cờ trình duyệt gửi.
      imageAssetId: singleImageAssetId(attachedImagesRef.current),
      ...(variantIds ? { variantIds } : {}),
    });

    if (run !== pipelineRun.current) return;
    setIsChecking(false);
    recordTimings("step4", res.timings);

    if (!res.ok) {
      setReviewError(res);
      setStage("check_platform", { status: "error", summary: res.error });
      setStage("check_sensitive", { status: "error", summary: res.error });
      return;
    }

    // Nếu ảnh vừa xử lý xong trong lúc bước 4 đang chạy song song: gộp cờ ảnh mới nhất ngay.
    const latestImages = attachedImagesRef.current;
    const finalReviews =
      readyImagesSignature(latestImages) !== sentImageSig
        ? (mergeImageFlagsIntoReviews(
            res.reviews,
            list,
            reviewFlagsForAttachedImages(latestImages),
          ) ?? res.reviews)
        : res.reviews;

    setReviews(finalReviews);
    setReviewModel(res.model);
    setReviewUsedFallback(res.usedFallback);
    if (res.saveWarning) setDraftSaveWarning(res.saveWarning);

    const summaries = summarizeReviewStages(finalReviews);
    setStage("optimize_brand", { status: "done", summary: summaries.brandSummary });
    setStage("check_platform", { status: "done", summary: summaries.platformSummary });
    setStage("check_sensitive", { status: "done", summary: summaries.sensitiveSummary });
    setStage("deliver_drafts", {
      status: "done",
      summary: variantIds
        ? `Đã lưu ${list.length} bản nháp vào hệ thống, sẵn sàng xem lại.`
        : `Đã tạo ${list.length} bản nháp trên màn hình.`,
    });
    setDraftReviewState("ready");
  }

  async function runWriteAndReview(
    run: number,
    src: SourceDraft,
    chosen: Fact[],
    segments: SegmentRow[],
    srcId: string | null,
    pipelineMode: SuggestedMode,
    noteText?: string,
    topicText?: string,
  ) {
    setDrafts(null);
    setReviews(null);
    setWriteError(null);
    setReviewError(null);
    setDraftSaveWarning(null);
    setDraftReviewState("idle");
    setDraftEdits({});
    setFlagStatesByRef({});
    commitRecheckState(createEmptyRecheckState());
    setEditingDraftRefs(new Set());
    setFactsDirtyAfterDrafts(false);
    setSubmittedForApproval(false);
    setSubmittedDrafts(null);
    setSubmittedDismissedCount(0);
    setSavedContentItemId(null);
    setHasSavedVariants(false);
    setIsSubmitting(false);
    setSubmitError(null);
    setSubmittedItemId(null);
    savedVariantIds.current = null;

    setIsWriting(true);
    setStage("retrieve_rag", { status: "running", summary: "Đang tra kho tri thức…" });
    setStage("write_captions", { status: "running", summary: "Đang viết bản nháp theo các kênh đã chọn…" });
    setStage("optimize_brand", { status: "pending", summary: "" });
    setStage("check_platform", { status: "pending", summary: "" });
    setStage("check_sensitive", { status: "pending", summary: "" });
    setStage("deliver_drafts", { status: "pending", summary: "" });

    const currentImageDescription = imageDescriptionForWriting(attachedImagesRef.current);
    const isImageUnrelated = imageUnrelatedAccepted || imageRelevance === "unrelated";
    const igAssetIds = assetIdsForChannel("instagram", attachedImagesRef.current);
    const fbAssetIds = assetIdsForChannel("facebook", attachedImagesRef.current);
    const writeRes = await generateVariantsAction({
      workspace,
      mode: pipelineMode,
      facts: chosen,
      segments,
      channels: getSelectedChannelKeys(channels),
      source: {
        title: src.title,
        publisher: src.publisher,
        published_date: src.published_date,
        url: src.url,
      },
      sourceText: src.text,
      sourceUrls: src.source_urls,
      expertNote: noteText,
      topic: topicText || undefined,
      userBrief: userBrief || undefined,
      inputMode,
      sourceId: srcId,
      socialAssetId: igAssetIds[0] ?? null,
      fbAssetId: fbAssetIds[0] ?? null,
      ...(igAssetIds.length > 0 ? { socialAssetIds: igAssetIds } : {}),
      ...(fbAssetIds.length > 0 ? { fbAssetIds } : {}),
      ...(currentImageDescription ? { imageDescription: currentImageDescription } : {}),
      ...(currentImageDescription && !isImageUnrelated && imageContext.length > 0
        ? { imageContext }
        : {}),
      ...(currentImageDescription && isImageUnrelated ? { imageUnrelated: true } : {}),
    });

    if (run !== pipelineRun.current) return;
    setIsWriting(false);
    recordTimings("step3", writeRes.timings);

    if (!writeRes.ok) {
      setWriteError(writeRes);
      setStage("retrieve_rag", { status: "error", summary: "Chưa hoàn tất tra tri thức do bước viết bài lỗi." });
      setStage("write_captions", { status: "error", summary: writeRes.error });
      return;
    }

    setDrafts(writeRes.variants);
    setDraftFlags(writeRes.flags);
    setMatrix(writeRes.matrix);
    setKnowledgeUsed(writeRes.knowledgeUsed);
    setKnowledgeSource(writeRes.knowledgeSource);
    setPostFooter(writeRes.postFooter ?? "");
    setEmailSignature(writeRes.emailSignature ?? "");
    setUsedModel(writeRes.model);
    savedVariantIds.current = writeRes.variantIds;
    setSavedContentItemId(writeRes.contentItemId);
    setHasSavedVariants(
      Boolean(writeRes.variantIds && writeRes.variantIds.length === writeRes.variants.length),
    );
    if (writeRes.saveWarning) setDraftSaveWarning(writeRes.saveWarning);

    setStage("retrieve_rag", {
      status: "done",
      summary: `Đã tra ${writeRes.knowledgeUsed.length} đoạn tri thức${writeRes.knowledgeSource === "demo" ? " (dữ liệu mẫu)" : ""}.`,
    });
    setStage("write_captions", {
      status: "done",
      summary: `Đã viết ${writeRes.variants.length} bản nháp theo ma trận kênh và nhóm khách.`,
    });
    setStage("optimize_brand", {
      status: "running",
      summary: "Đang đối chiếu giọng văn thương hiệu từ kết quả kiểm tra…",
    });

    // Bước 4 là một Server Action riêng để tránh vượt giới hạn maxDuration 300 giây.
    await runReviewStep(run, src, chosen, writeRes.variants, writeRes.flags, writeRes.variantIds, pipelineMode);
  }

  async function executeFromSource(
    run: number,
    resolvedSource: SourceDraft,
    opts: { userBrief?: string; hasExternalSource?: boolean } = {},
  ) {
    setSource(resolvedSource);

    // Nếu ảnh đang tải/đọc ở nền: chờ xong (lỗi ảnh không chặn viết bài) rồi lấy mô tả ảnh mới nhất từ ref.
    const activeImageTask = imageController.getActivePromise();
    if (activeImageTask) {
      setStage("extract_facts", { status: "running", summary: "Đang đọc ảnh…" });
      try {
        await activeImageTask;
      } catch {
        // Lỗi ảnh không chặn bước viết bài.
      }
      if (run !== pipelineRun.current) return;
    }

    const currentImageDescription = imageDescriptionForWriting(attachedImagesRef.current);

    // Bước 1: Tóm tắt / trích dữ kiện (extractFactsAction) — kèm phương án chủ đề, chế độ, input_mode và liên quan ảnh.
    setIsExtracting(true);
    setStage("extract_facts", { status: "running", summary: "Đang rút các ý chính kèm trích dẫn gốc…" });

    const extractRes = await extractFactsAction({
      workspace,
      text: resolvedSource.text,
      url: resolvedSource.url,
      footnotes: resolvedSource.footnotes ?? [],
      userBrief: opts.userBrief || undefined,
      hasExternalSource: Boolean(opts.hasExternalSource),
      ...(currentImageDescription ? { imageDescription: currentImageDescription } : {}),
    });

    if (run !== pipelineRun.current) return;
    setIsExtracting(false);
    recordTimings("step1", extractRes.timings);

    if (!extractRes.ok) {
      setExtractError(extractRes);
      setShowSummaryDrawer(true);
      setStage("extract_facts", { status: "error", summary: extractRes.error });
      return;
    }

    const updatedSource: SourceDraft = {
      ...resolvedSource,
      title: resolvedSource.title || extractRes.source.title,
      publisher: resolvedSource.publisher || extractRes.source.publisher,
      published_date: resolvedSource.published_date || extractRes.source.published_date,
    };
    const resolvedInputMode: InputMode = extractRes.inputMode;
    setSource(updatedSource);
    setInputMode(resolvedInputMode);
    if (resolvedInputMode === "idea" && !opts.userBrief) {
      setUserBrief(resolvedSource.text);
    }
    setFacts(extractRes.facts);
    setFactFlags(extractRes.flags);
    const allFactIds = new Set(extractRes.facts.map((f) => f.id));
    setSelectedFacts(allFactIds);
    setSaveWarning(extractRes.saveWarning ?? null);
    setSourceId(extractRes.sourceId);
    setUsedModel(extractRes.model);
    setTopicOptions(extractRes.topicOptions);
    setTopicSelection(createDefaultTopicSelection(extractRes.topicOptions));
    setCustomTopic("");
    setImageRelevance(extractRes.imageRelevance ?? "not_applicable");
    setImageRelevanceReason(extractRes.imageRelevanceReason ?? "");
    setImageContext(extractRes.imageContext ?? []);
    setImageUnrelatedAccepted(false);

    const resolvedAiMode: SuggestedMode =
      extractRes.suggestedMode === "campaign" || extractRes.suggestedMode === "update"
        ? extractRes.suggestedMode
        : suggestMode(updatedSource.text).mode;
    setAiSuggestedMode(resolvedAiMode);

    setStage("extract_facts", {
      status: "done",
      summary:
        extractRes.facts.length > 0
          ? `Đã rút ${extractRes.facts.length} ý chính kèm câu trích gốc.`
          : resolvedInputMode === "idea"
            ? "Đã ghi nhận ý tưởng của bạn để chọn hướng viết."
            : "Chưa rút được ý chính nào từ nội dung nguồn.",
    });

    if (extractRes.facts.length === 0 && resolvedInputMode !== "idea") {
      setQuickCheckState("paused");
      setPausePoint("topic_facts");
      setQuickCheckNote("Chưa rút được ý chính nào. Hãy thêm link bài viết hoặc mô tả chi tiết hơn.");
      setShowSummaryDrawer(true);
      setStage("assess_segments", { status: "paused", summary: "Chờ thêm nguồn hoặc mô tả chi tiết hơn." });
      return;
    }

    // Điểm dừng 1 (Chọn chủ đề + ý chính): hiện ở đầu khung phải ngay sau bước 2 (Tóm tắt ý chính).
    setQuickCheckState("paused");
    setPausePoint("topic_facts");
    setQuickCheckNote('Chọn chủ đề và ý chính ở khung bên phải rồi bấm "Tiếp tục viết bài".');
    setShowSummaryDrawer(false);
  }

  async function handleStartWrite() {
    if (!sourceText.trim()) return;

    const parsed = parseUserInput(sourceText);
    const run = ++pipelineRun.current;
    setHasStarted(true);
    resetAllResults();
    setInputKind(parsed.kind);
    setUserBrief(parsed.userBrief);
    setIsPipelineBusy(true);

    try {
      setStage("read_source", { status: "running", summary: "Đang đọc nội dung bài gốc…" });
      let resolved: SourceDraft;

      if (parsed.kind === "links_only" || parsed.kind === "links_with_brief") {
        const fetched = await fetchSourcesAction(workspace, parsed.urls);
        if (run !== pipelineRun.current) return;
        if (!fetched.ok) {
          setFailedUrls(parsed.urls);
          setFetchError(fetched.error);
          setStage("read_source", { status: "error", summary: fetched.error });
          return;
        }
        resolved = fetched.source;
        const linkCountLabel = parsed.urls.length > 1 ? `${parsed.urls.length} link` : "bài gốc";
        const briefSuffix = parsed.kind === "links_with_brief" ? " kèm yêu cầu của bạn" : "";
        setStage("read_source", {
          status: "done",
          summary: `Đã đọc ${linkCountLabel}${briefSuffix} (${resolved.text.length.toLocaleString("vi-VN")} ký tự).`,
        });
        await executeFromSource(run, resolved, {
          userBrief: parsed.userBrief,
          hasExternalSource: true,
        });
      } else {
        resolved = buildTextSource(sourceText);
        setStage("read_source", {
          status: "done",
          summary: `Đã nhận mô tả/nội dung (${resolved.text.length.toLocaleString("vi-VN")} ký tự).`,
        });
        await executeFromSource(run, resolved, {
          userBrief: "",
          hasExternalSource: false,
        });
      }
    } finally {
      if (run === pipelineRun.current) setIsPipelineBusy(false);
    }
  }

  async function handleUsePastedText() {
    if (!pastedText.trim()) return;
    const keptBrief = userBrief;
    const keptUrls = failedUrls;
    const keptKind = inputKind ?? (keptBrief ? "links_with_brief" : "links_only");
    const run = ++pipelineRun.current;
    setHasStarted(true);
    resetAllResults();
    setInputKind(keptKind);
    setUserBrief(keptBrief);
    setIsPipelineBusy(true);

    try {
      const resolved = buildTextSource(pastedText, {
        url: keptUrls[0] ?? "",
        source_urls: keptUrls.length > 0 ? keptUrls : undefined,
      });
      setStage("read_source", {
        status: "done",
        summary: keptBrief
          ? `Đã nhận bài dán tay kèm yêu cầu của bạn (${resolved.text.length.toLocaleString("vi-VN")} ký tự).`
          : `Đã nhận bài dán tay (${resolved.text.length.toLocaleString("vi-VN")} ký tự).`,
      });
      await executeFromSource(run, resolved, {
        userBrief: keptBrief,
        hasExternalSource: true,
      });
    } finally {
      if (run === pipelineRun.current) setIsPipelineBusy(false);
    }
  }

  async function handleContinueFromTopicAndFacts() {
    if (!source || !facts) return;
    const chosen = facts.filter((f) => selectedFacts.has(f.id));
    if (chosen.length === 0 && inputMode !== "idea") return;

    const chosenTopic = resolveSelectedTopic(topicOptions, topicSelection, customTopic);
    const chosenMode = resolveSelectedMode(topicOptions, topicSelection, customTopic, aiSuggestedMode);
    const run = ++pipelineRun.current;
    setActiveTopic(chosenTopic);
    setActiveMode(chosenMode);
    setIsPipelineBusy(true);
    setQuickCheckState("passed");
    setPausePoint("none");
    setQuickCheckNote("");
    setShowSummaryDrawer(false);
    setSegmentStepSkipped(false);
    try {
      setAssessError(null);
      setIsAssessing(true);
      setStage("retrieve_rag", {
        status: "pending",
        summary: "Sẽ chạy cùng bước viết bài.",
      });
      setStage("assess_segments", {
        status: "running",
        summary: "Đang đánh giá mức áp dụng cho từng nhóm khách…",
      });

      const assessRes = await assessSegmentsAction({
        workspace,
        facts: chosen,
        source: { title: source.title, url: source.url },
        inputMode,
        userBrief: userBrief || undefined,
      });

      if (run !== pipelineRun.current) return;
      setIsAssessing(false);
      recordTimings("step2", assessRes.timings);

      if (!assessRes.ok) {
        setAssessError(assessRes);
        setStage("assess_segments", { status: "error", summary: assessRes.error });
        setShowSummaryDrawer(true);
        return;
      }

      if (assessRes.segmentNames) setSegmentNameList(assessRes.segmentNames);
      if (assessRes.segments.length === 0) {
        // Hồ sơ doanh nghiệp không có nhóm khách (D58, D59 cho Nắng Sân Trường Studio): server không gọi Gemini,
        // màn hình bỏ bước này và viết bài chung.
        setSegmentStepSkipped(true);
        setSegmentRows([]);
        setSegmentFlags([]);
        setStage("assess_segments", {
          status: "done",
          summary: "Bỏ qua: thương hiệu này viết bài chung, không chia nhóm khách.",
        });
        await runWriteAndReview(run, source, chosen, [], sourceId, chosenMode, expertNote?.text, chosenTopic);
        return;
      }
      setSegmentRows(assessRes.segments);
      setSegmentFlags(assessRes.flags);
      setUsedModel(assessRes.model);
      const decision = evaluateQuickCheckStop(chosen, assessRes.segments);
      setStage("assess_segments", {
        status: "done",
        summary: `Đã đánh giá ${assessRes.segments.length} nhóm khách (${decision.unclearSegmentIds.length} nhóm Chưa rõ).`,
      });

      // Điểm dừng 2 (Xác định tệp khách hàng): luôn dừng sau bước 4 trước khi viết bài.
      if (decision.pause) {
        setQuickCheckState("paused");
        setPausePoint("segments");
        setQuickCheckNote(
          decision.unclearSegmentIds.length > 0
            ? `Có ${decision.unclearSegmentIds.length} nhóm khách ở trạng thái Chưa rõ. Xem lại ở khung bên phải rồi bấm "Tiếp tục viết bài".`
            : 'Xem lại danh sách nhóm khách ở khung bên phải rồi bấm "Tiếp tục viết bài".',
        );
      }
    } finally {
      if (run === pipelineRun.current) {
        setIsAssessing(false);
        setIsPipelineBusy(false);
      }
    }
  }

  async function handleContinueFromSegments() {
    if (!source || !facts || !segmentRows) return;
    const chosen = facts.filter((f) => selectedFacts.has(f.id));
    if (chosen.length === 0 && inputMode !== "idea") return;

    const run = ++pipelineRun.current;
    setIsPipelineBusy(true);
    setQuickCheckState("passed");
    setPausePoint("none");
    setQuickCheckNote("");
    setShowSummaryDrawer(false);
    try {
      await runWriteAndReview(
        run,
        source,
        chosen,
        segmentRows,
        sourceId,
        activeMode,
        expertNote?.text,
        activeTopic,
      );
    } finally {
      if (run === pipelineRun.current) {
        setIsPipelineBusy(false);
      }
    }
  }

  async function handleRetryAssess() {
    if (!source || !facts) return;
    const chosen = facts.filter((f) => selectedFacts.has(f.id));
    if (chosen.length === 0 && inputMode !== "idea") return;

    const run = ++pipelineRun.current;
    setIsPipelineBusy(true);
    setAssessError(null);
    setIsAssessing(true);
    setStage("assess_segments", { status: "running", summary: "Đang đánh giá lại nhóm khách…" });
    try {
      const res = await assessSegmentsAction({
        workspace,
        facts: chosen,
        source: { title: source.title, url: source.url },
        inputMode,
        userBrief: userBrief || undefined,
      });
      if (run !== pipelineRun.current) return;
      recordTimings("step2", res.timings);
      if (!res.ok) {
        setAssessError(res);
        setStage("assess_segments", { status: "error", summary: res.error });
        return;
      }
      if (res.segmentNames) setSegmentNameList(res.segmentNames);
      setSegmentRows(res.segments);
      setSegmentFlags(res.flags);
      setUsedModel(res.model);
      const decision = evaluateQuickCheckStop(chosen, res.segments);
      setStage("assess_segments", {
        status: "done",
        summary: `Đã đánh giá ${res.segments.length} nhóm khách (${decision.unclearSegmentIds.length} nhóm Chưa rõ).`,
      });
      if (!drafts && decision.pause) {
        setQuickCheckState("paused");
        setPausePoint("segments");
        setQuickCheckNote(
          decision.unclearSegmentIds.length > 0
            ? `Có ${decision.unclearSegmentIds.length} nhóm khách ở trạng thái Chưa rõ. Xem lại ở khung bên phải rồi bấm "Tiếp tục viết bài".`
            : 'Xem lại danh sách nhóm khách ở khung bên phải rồi bấm "Tiếp tục viết bài".',
        );
        setShowSummaryDrawer(false);
      }
    } finally {
      if (run === pipelineRun.current) {
        setIsAssessing(false);
        setIsPipelineBusy(false);
      }
    }
  }

  async function handleRetryReview() {
    if (!source || !facts || !drafts) return;
    const chosen = facts.filter((f) => selectedFacts.has(f.id));
    const currentDrafts = applyDraftEdits(drafts, draftEdits);
    const run = ++pipelineRun.current;
    setIsPipelineBusy(true);
    try {
      await runReviewStep(run, source, chosen, currentDrafts, draftFlags, savedVariantIds.current, activeMode);
    } finally {
      if (run === pipelineRun.current) setIsPipelineBusy(false);
    }
  }

  function handleToggleFact(id: string) {
    setSelectedFacts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    if (drafts && drafts.length > 0) {
      setFactsDirtyAfterDrafts(true);
    }
  }

  async function runSingleDraftRecheck(ref: string, editedDraft: VariantDraft) {
    if (!source || !facts || !drafts) return;
    const chosen = facts.filter((f) => selectedFacts.has(f.id));
    const startPipelineRun = pipelineRun.current;
    const { state: startedState, generation } = startDraftRecheck(recheckStateRef.current, ref);
    commitRecheckState(startedState);
    const idx = drafts.findIndex((d) => draftRefOf(d) === ref);
    const variantId = idx >= 0 ? savedVariantIds.current?.[idx] : undefined;

    setReviewError(null);
    // Giữ nguyên bước 1–5 "done"; chạy lại bước 6–9 cho bản vừa sửa mà không tắt bố cục xem trước.
    setStage("optimize_brand", { status: "running", summary: "Đang rà lại giọng văn cho bản vừa sửa…" });
    setStage("check_platform", { status: "running", summary: "Đang kiểm tra quy cách nền tảng…" });
    setStage("check_sensitive", { status: "running", summary: "Đang kiểm tra nội dung và từ ngữ nhạy cảm…" });
    setStage("deliver_drafts", { status: "pending", summary: "" });

    try {
      const singleImageFlags = buildImageFlagsByRef(
        [editedDraft],
        reviewFlagsForAttachedImages(attachedImagesRef.current),
      );
      const currentImageDescription = imageDescriptionForWriting(attachedImagesRef.current);
      const res = await reviewDraftsAction({
        workspace,
        mode: activeMode,
        facts: chosen,
        source: {
          title: source.title,
          publisher: source.publisher,
          published_date: source.published_date,
          url: source.url,
        },
        sourceText: source.text,
        variants: [editedDraft],
        variantFlags: draftFlags.filter((f) => f.variant_ref === ref),
        ...(currentImageDescription ? { imageDescription: currentImageDescription } : {}),
        ...(Object.keys(singleImageFlags).length > 0 ? { imageFlags: singleImageFlags } : {}),
        // Q-AG-31: server đọc image_flags khi bài có đúng 1 ảnh; nhiều ảnh thì dùng cờ trình duyệt gửi.
      imageAssetId: singleImageAssetId(attachedImagesRef.current),
        ...(variantId ? { variantIds: [variantId] } : {}),
        inputMode,
        userBrief: userBrief || undefined,
        userEdited: true,
      });

      if (
        startPipelineRun !== pipelineRun.current ||
        !isCurrentDraftRecheck(recheckStateRef.current, ref, generation)
      ) {
        return;
      }
      recordTimings("step4", res.timings);

      if (!res.ok) {
        const { state: failedState, applied } = completeDraftRecheckFailure(
          recheckStateRef.current,
          ref,
          generation,
          res.error,
        );
        if (!applied) return;
        commitRecheckState(failedState);
        if (failedState.recheckingRefs.size === 0) {
          setStage("optimize_brand", { status: "error", summary: res.error });
          setStage("check_platform", { status: "error", summary: res.error });
          setStage("check_sensitive", { status: "error", summary: res.error });
        }
        return;
      }

      const { state: doneState, applied } = completeDraftRecheckSuccess(
        recheckStateRef.current,
        ref,
        generation,
      );
      if (!applied) return;
      commitRecheckState(doneState);

      const fresh = res.reviews.find((r) => r.ref === ref) ?? res.reviews[0];
      const baseReviews = reviewsRef.current;
      const mergedReviews = baseReviews
        ? baseReviews.map((r) => (r.ref === ref && fresh ? fresh : r))
        : res.reviews;
      reviewsRef.current = mergedReviews;
      setReviews(mergedReviews);
      setReviewModel(res.model);
      setReviewUsedFallback(res.usedFallback);
      if (res.saveWarning) setDraftSaveWarning(res.saveWarning);

      setFlagStatesByRef((prev) => {
        if (!(ref in prev)) return prev;
        const next = { ...prev };
        delete next[ref];
        return next;
      });

      if (doneState.recheckingRefs.size === 0) {
        const summaries = summarizeReviewStages(mergedReviews);
        setStage("optimize_brand", { status: "done", summary: summaries.brandSummary });
        setStage("check_platform", { status: "done", summary: summaries.platformSummary });
        setStage("check_sensitive", { status: "done", summary: summaries.sensitiveSummary });
        setStage("deliver_drafts", {
          status: "done",
          summary: "Đã kiểm tra lại bản nháp sau khi chỉnh sửa.",
        });
        setDraftReviewState("ready");
      }
    } catch {
      if (
        startPipelineRun !== pipelineRun.current ||
        !isCurrentDraftRecheck(recheckStateRef.current, ref, generation)
      ) {
        return;
      }
      const message = "Không kết nối được để kiểm tra lại. Bạn bấm \"Kiểm tra lại\" trên thẻ bài để thử lại.";
      const { state: failedState, applied } = completeDraftRecheckFailure(
        recheckStateRef.current,
        ref,
        generation,
        message,
      );
      if (!applied) return;
      commitRecheckState(failedState);
      if (failedState.recheckingRefs.size === 0) {
        setStage("optimize_brand", { status: "error", summary: message });
        setStage("check_platform", { status: "error", summary: message });
        setStage("check_sensitive", { status: "error", summary: message });
      }
    }
  }

  async function handleAiEdit(req: AiEditRequestPayload): Promise<AiEditDraftActionResult> {
    if (!source || !facts) {
      return { ok: false, retryable: false, error: "Chưa có dữ liệu bài gốc để AI sửa." };
    }
    const chosen = facts.filter((f) => selectedFacts.has(f.id));
    const res = await aiEditDraftAction({
      workspace,
      mode: req.mode,
      channel: req.draft.channel,
      segmentId: req.draft.segment_id,
      contentMode: activeMode,
      currentText: req.currentText,
      currentHashtags: req.currentHashtags,
      ...(req.mode === "selection"
        ? {
            selection: req.selection,
            selectionStart: req.selectionStart,
            selectionEnd: req.selectionEnd,
          }
        : {}),
      ...(req.instruction ? { instruction: req.instruction } : {}),
      ...(req.flagIssues && req.flagIssues.length > 0 ? { flagIssues: req.flagIssues } : {}),
      facts: chosen,
      source: {
        title: source.title,
        publisher: source.publisher,
        published_date: source.published_date,
        url: source.url,
      },
      topic: activeTopic || undefined,
    });
    recordTimings("edit", res.timings);
    return res;
  }

  function handleSaveDraftEdit(ref: string, rawText: string) {
    if (!drafts) return;
    const original = drafts.find((d) => draftRefOf(d) === ref);
    if (!original) return;
    const prevEffective = applyDraftEdits([original], draftEdits)[0];
    const nextEdits = setDraftEdit(draftEdits, original, rawText);
    const nextEffective = applyDraftEdits([original], nextEdits)[0];
    setDraftEdits(nextEdits);

    const changed = formatDraftForEditing(prevEffective) !== formatDraftForEditing(nextEffective);
    if (changed) {
      void runSingleDraftRecheck(ref, nextEffective);
    }
  }

  function handleRevertDraftEdit(ref: string) {
    setDraftEdits((prev) => revertDraftEdit(prev, ref));
    commitRecheckState(cancelDraftRecheck(recheckStateRef.current, ref));
  }

  function handleApplyFlagFix(ref: string, nextRawText: string, resolvedFlags: CheckFlag | readonly CheckFlag[]) {
    const original = drafts?.find((d) => draftRefOf(d) === ref);
    if (!original) return;
    const list = Array.isArray(resolvedFlags) ? resolvedFlags : [resolvedFlags];
    const nextEdits = setDraftEdit(draftEdits, original, nextRawText);
    const nextEffective = applyDraftEdits([original], nextEdits)[0];
    setDraftEdits(nextEdits);
    setFlagStatesByRef((prev) => {
      let nextState = prev[ref];
      for (const flag of list) {
        nextState = markFlagResolved(nextState, flag);
      }
      return {
        ...prev,
        [ref]: nextState,
      };
    });
    void runSingleDraftRecheck(ref, nextEffective);
  }

  function handleDismissFlag(ref: string, flag: CheckFlag, options?: MarkFlagDismissedOptions) {
    setFlagStatesByRef((prev) => ({
      ...prev,
      [ref]: markFlagDismissed(prev[ref], ref, flag, options),
    }));
  }

  function handleRestoreDismissed(ref: string) {
    setFlagStatesByRef((prev) => ({
      ...prev,
      [ref]: restoreDismissedFlags(prev[ref]),
    }));
  }

  function handleRecheckSingleDraft(ref: string) {
    if (!effectiveDrafts) return;
    const target = effectiveDrafts.find((d) => draftRefOf(d) === ref);
    if (!target) return;
    void runSingleDraftRecheck(ref, target);
  }

  const handleEditingStateChange = useCallback((ref: string, active: boolean) => {
    setEditingDraftRefs((prev) => {
      const has = prev.has(ref);
      if (active === has) return prev;
      const next = new Set(prev);
      if (active) next.add(ref);
      else next.delete(ref);
      return next;
    });
  }, []);

  async function handleSubmitForApproval() {
    if (!effectiveDrafts || !canSubmit || isSubmitting) return;
    const draftsToSubmit = instagramOverLimit
      ? effectiveDrafts.filter((d) => d.channel !== "instagram")
      : effectiveDrafts;
    if (draftsToSubmit.length === 0) {
      setSubmitError(
        `Bài có ${activeImageCount} ảnh, Instagram chỉ nhận tối đa ${MAX_INSTAGRAM_IMAGES} ảnh. Hãy bớt xuống ${MAX_INSTAGRAM_IMAGES} ảnh để gửi duyệt.`,
      );
      return;
    }
    if (hasSocialChannelMissingImage(draftsToSubmit, attachedImages)) {
      setSubmitError(MISSING_SOCIAL_IMAGE_ERROR);
      return;
    }
    if (isEditMode && editItemId) {
      const selectedChannelSet = new Set(getSelectedChannelKeys(channels));
      const editDraftsToSubmit = draftsToSubmit.filter((d) =>
        selectedChannelSet.has(d.channel as ChannelKey),
      );
      if (editDraftsToSubmit.length === 0) {
        setSubmitError("Hãy chọn ít nhất một kênh đăng để gửi duyệt lại.");
        return;
      }

      const variantIdByRef = new Map<string, string>();
      const updateVariantsPayload = editDraftsToSubmit.map((d) => {
        const ref = draftRefOf(d);
        const existingId = editVariantIdByRef.current.get(ref);
        if (existingId) variantIdByRef.set(ref, existingId);
        return {
          ...(existingId ? { variantId: existingId } : {}),
          channel: d.channel,
          body: d.text,
          hashtags: d.hashtags,
          subject: d.subject,
          cta: d.cta,
          assetIds: assetIdsForChannel(d.channel, attachedImages),
        };
      });

      const dismissed = collectAllDismissedFlags(flagStatesByRef);
      const dismissedPayload = dismissed
        .map((rec) => {
          const variantId = variantIdByRef.get(rec.ref);
          if (!variantId) return null;
          return {
            variantId,
            rule_id: rec.rule_id,
            evidence: rec.evidence,
            explanation: rec.explanation,
            ...(rec.reason ? { reason: rec.reason } : {}),
            ...(rec.circumventionAcknowledged ? { circumventionAcknowledged: true } : {}),
            ...(rec.selfResponsibilityAcknowledged ? { selfResponsibilityAcknowledged: true } : {}),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      setIsSubmitting(true);
      setSubmitError(null);
      try {
        const res = await updateAndResubmitAction({
          workspace,
          contentItemId: editItemId,
          title: editTitle.trim() || undefined,
          variants: updateVariantsPayload,
          dismissedFlags: dismissedPayload,
        });
        if (!res.ok) {
          setSubmitError(res.error);
          return;
        }
        setCancelledScheduleOnSave(res.cancelledScheduleCount);
        setSubmittedDrafts(editDraftsToSubmit);
        setSubmittedDismissedCount(res.dismissedCount);
        setSubmittedItemId(res.contentItemId);
        setSubmittedForApproval(true);
      } catch {
        setSubmitError("Không kết nối được để lưu bài đã sửa. Vui lòng thử lại.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const variantIds = savedVariantIds.current;
    if (!savedContentItemId || !variantIds || variantIds.length !== effectiveDrafts.length) {
      setSubmitError("Bản nháp chưa được lưu vào hệ thống nên chưa gửi duyệt được. Bấm Viết lại để thử lưu lại.");
      return;
    }

    const variantIdByRef = new Map<string, string>();
    const variantsPayload = effectiveDrafts
      .map((d, idx) => {
        if (instagramOverLimit && d.channel === "instagram") return null;
        const ref = draftRefOf(d);
        const variantId = variantIds[idx];
        variantIdByRef.set(ref, variantId);
        return {
          variantId,
          ref,
          body: d.text,
          hashtags: d.hashtags,
          subject: d.subject,
          cta: d.cta,
          assetIds: assetIdsForChannel(d.channel, attachedImages),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const dismissed = collectAllDismissedFlags(flagStatesByRef);
    const dismissedPayload = dismissed
      .map((rec) => {
        const variantId = variantIdByRef.get(rec.ref);
        if (!variantId) return null;
        return {
          variantId,
          rule_id: rec.rule_id,
          evidence: rec.evidence,
          explanation: rec.explanation,
          ...(rec.reason ? { reason: rec.reason } : {}),
          ...(rec.circumventionAcknowledged ? { circumventionAcknowledged: true } : {}),
          ...(rec.selfResponsibilityAcknowledged ? { selfResponsibilityAcknowledged: true } : {}),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitForApprovalAction({
        workspace,
        contentItemId: savedContentItemId,
        variants: variantsPayload,
        dismissedFlags: dismissedPayload,
      });
      if (!res.ok) {
        setSubmitError(res.error);
        return;
      }
      setSubmittedDrafts(draftsToSubmit);
      setSubmittedDismissedCount(res.dismissedCount);
      setSubmittedItemId(res.contentItemId);
      setSubmittedForApproval(true);
    } catch {
      setSubmitError("Không kết nối được để gửi duyệt. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleChangeSegmentStatus(segmentId: string, status: SegmentStatus) {
    const stamp = { by: CURRENT_EDITOR, at: new Date().toISOString() };
    setSegmentRows((prev) =>
      prev ? prev.map((r) => (r.segment_id === segmentId ? { ...r, status, edited: stamp } : r)) : prev,
    );
    if (drafts && drafts.length > 0) {
      setFactsDirtyAfterDrafts(true);
    }
  }

  function handleSaveExpertNote() {
    const text = expertDraft.trim();
    if (!text) return;
    setExpertNote({ text, by: CURRENT_EDITOR, at: new Date().toISOString() });
  }

  function handleToggleSummaryDrawer() {
    setShowSummaryDrawer((prev) => {
      const next = !prev;
      if (next && typeof window !== "undefined" && window.innerWidth < 1024) {
        rightPaneRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return next;
    });
  }

  const selectedChannelList = getSelectedChannelKeys(channels);
  const isIdeaMode = inputMode === "idea";
  const inputUnderstandingLabel = facts ? getInputUnderstandingLabel(inputKind, inputMode) : null;
  const canContinueTopicFacts = !!source && !!facts && (isIdeaMode || selectedFacts.size > 0) && !isPipelineBusy;
  const canContinueSegments =
    !!source && !!facts && !!segmentRows && (isIdeaMode || selectedFacts.size > 0) && !isPipelineBusy;
  const showTopicChoice =
    quickCheckState === "paused" && pausePoint === "topic_facts" && !!facts && (facts.length > 0 || isIdeaMode);
  const showSegmentsChoice =
    quickCheckState === "paused" &&
    pausePoint === "segments" &&
    !!facts &&
    (facts.length > 0 || isIdeaMode) &&
    !!segmentRows;
  const showTopicSummary =
    !showTopicChoice &&
    !!facts &&
    (facts.length > 0 || isIdeaMode) &&
    (quickCheckState === "passed" || pausePoint === "segments");
  const hasSummarySection = !!facts || !!extractError || !!assessError;
  const unclearSegmentCount = (segmentRows ?? []).filter((r) => r.status === "unclear").length;

  const effectiveDrafts = drafts ? applyDraftEdits(drafts, draftEdits) : null;
  const editedRefs = new Set(
    (drafts ?? []).filter((d) => isDraftManuallyEdited(d, draftEdits)).map((d) => draftRefOf(d)),
  );
  const clientRecheckedReviews =
    drafts && effectiveDrafts
      ? applyClientRechecks(effectiveDrafts, drafts, draftEdits, reviews, postFooter, emailSignature)
      : reviews;
  const effectiveReviews = applyFlagStatesToReviews(clientRecheckedReviews, flagStatesByRef);

  const dismissedCountByRef: Record<string, number> = {};
  for (const r of clientRecheckedReviews ?? []) {
    const count = countDismissedFlags(r.flags, flagStatesByRef[r.ref]);
    if (count > 0) dismissedCountByRef[r.ref] = count;
  }

  const submittableDrafts = effectiveDrafts
    ? instagramOverLimit
      ? effectiveDrafts.filter((d) => d.channel !== "instagram")
      : effectiveDrafts
    : null;
  const submittableRefs = new Set((submittableDrafts ?? []).map((d) => draftRefOf(d)));
  const hasExcludedInstagramDraft = Boolean(
    instagramOverLimit && effectiveDrafts?.some((d) => d.channel === "instagram"),
  );
  const noSubmittableDrafts = Boolean(
    effectiveDrafts && effectiveDrafts.length > 0 && (!submittableDrafts || submittableDrafts.length === 0),
  );

  const blockingCount = (effectiveReviews ?? []).filter(
    (r) => submittableRefs.has(r.ref) && r.blocking,
  ).length;
  const recheckingCount = recheckState.recheckingRefs.size;
  const failedRecheckCount = recheckState.failedRefs.size;
  const isEditingAnyDraft = editingDraftRefs.size > 0;
  const missingSocialImage = hasSocialChannelMissingImage(
    submittableDrafts,
    attachedImages,
  );
  const draftNotPersisted = Boolean(
    !isEditMode && drafts && drafts.length > 0 && (!savedContentItemId || !hasSavedVariants),
  );
  const canSubmit =
    !isChecking &&
    recheckingCount === 0 &&
    failedRecheckCount === 0 &&
    !isSubmitting &&
    !isEditingAnyDraft &&
    !draftNotPersisted &&
    !missingSocialImage &&
    !noSubmittableDrafts &&
    !!effectiveReviews &&
    blockingCount === 0 &&
    !submittedForApproval;
  const hasDrafts = !!effectiveDrafts && effectiveDrafts.length > 0;
  const isReviewReady = Boolean(
    hasDrafts && !isWriting && !isChecking && effectiveReviews && effectiveReviews.length > 0,
  );
  const showWaiting =
    hasStarted &&
    !hasDrafts &&
    !showTopicChoice &&
    !showSegmentsChoice &&
    !fetchError &&
    !extractError &&
    !writeError &&
    (isPipelineBusy || !hasSummarySection || quickCheckState === "passed");
  const segmentNames = useMemo(
    () => new Map((segmentNameList ?? DEMO_SEGMENTS).map((s) => [s.id, s.name])),
    [segmentNameList],
  );
  const segmentSummary =
    segmentRows && segmentRows.length > 0 ? buildSegmentSummary(segmentRows, segmentNames) : null;
  const submittedEditedCount = submittedDrafts
    ? submittedDrafts.filter((d) => editedRefs.has(draftRefOf(d))).length
    : 0;

  const submitFooterContent = (
    <div className="flex flex-col gap-1.5">
      <Button variant="primary" fullWidth onClick={handleSubmitForApproval} disabled={!canSubmit}>
        {isSubmitting
          ? isEditMode
            ? "Đang gửi duyệt lại…"
            : "Đang gửi duyệt…"
          : submittedForApproval
            ? isEditMode
              ? "Đã gửi duyệt lại"
              : "Đã gửi duyệt"
            : isEditMode
              ? "Gửi duyệt lại"
              : "Gửi duyệt"}
      </Button>

      {isEditingAnyDraft && !submittedForApproval && (
        <p role="status" className="text-caption text-state-waiting">
          Bấm Xong để lưu chỉnh sửa trước khi gửi duyệt.
        </p>
      )}

      {!isChecking && !isWriting && draftNotPersisted && (
        <p role="alert" className="text-caption text-state-action">
          Bản nháp chưa được lưu vào hệ thống nên chưa gửi duyệt được. Bấm Viết lại để thử lưu lại.
        </p>
      )}

      {!isChecking && !isWriting && !submittedForApproval && noSubmittableDrafts && (
        <p role="alert" className="text-caption text-state-waiting">
          Bài có {activeImageCount} ảnh, Instagram chỉ nhận tối đa {MAX_INSTAGRAM_IMAGES} ảnh. Hãy bớt xuống {MAX_INSTAGRAM_IMAGES} ảnh để gửi duyệt.
        </p>
      )}

      {!isChecking && !isWriting && !submittedForApproval && !noSubmittableDrafts && hasExcludedInstagramDraft && (
        <p role="status" className="text-caption text-state-waiting">
          Bài có {activeImageCount} ảnh nên bản Instagram tạm không được gửi duyệt (chỉ gửi các kênh còn lại).
        </p>
      )}

      {!isChecking && !isWriting && !submittedForApproval && missingSocialImage && (
        <p role="status" className="text-caption text-state-action">
          {MISSING_SOCIAL_IMAGE_ERROR}
        </p>
      )}

      {submitError && (
        <p role="alert" className="text-caption text-state-action">
          {submitError}
        </p>
      )}

      {!isChecking && recheckingCount > 0 && (
        <p role="status" className="text-caption text-muted-foreground">
          Đang kiểm tra lại bài vừa sửa…
        </p>
      )}

      {!isChecking && recheckingCount === 0 && failedRecheckCount > 0 && (
        <p role="alert" className="text-caption text-state-action">
          Kiểm tra lại chưa thành công. Bấm &ldquo;Kiểm tra lại&rdquo; trên thẻ bài để thử lại.
        </p>
      )}

      {!isChecking && recheckingCount === 0 && failedRecheckCount === 0 && effectiveReviews && blockingCount > 0 && (
        <p role="status" className="text-caption text-state-action">
          Còn {blockingCount} bài cần sửa trước khi gửi duyệt. Bấm nút &ldquo;Cần xem … chỗ&rdquo; trên thẻ bài để xem chỗ cần sửa.
        </p>
      )}

      {submittedForApproval && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-state-ok-bg px-3 py-1.5 text-caption font-semibold text-state-ok">
          <span>
            {isEditMode
              ? cancelledScheduleOnSave > 0
                ? "Đã cập nhật bài viết, hủy lịch hẹn cũ và đưa về Chờ duyệt."
                : "Đã cập nhật bài viết và đưa về Chờ duyệt."
              : submittedEditedCount > 0
                ? `Đã chuyển bản nháp (gồm ${submittedEditedCount} bản đã sửa) sang mục Quản lý nội dung.`
                : "Đã chuyển bản nháp sang mục Quản lý nội dung."}
            {submittedDismissedCount > 0
              ? ` Người viết đã bỏ qua ${submittedDismissedCount} cảnh báo.`
              : ""}
          </span>
          {workspace && (
            <Link
              href={
                submittedItemId
                  ? `/${workspace}/duyet?item=${encodeURIComponent(submittedItemId)}`
                  : `/${workspace}/duyet`
              }
              className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Mở mục Quản lý nội dung
            </Link>
          )}
        </div>
      )}
    </div>
  );

  const summaryDrawerElement =
    hasSummarySection && showSummaryDrawer ? (
      <SummaryDrawer
        open={showSummaryDrawer}
        onClose={() => setShowSummaryDrawer(false)}
        title="Tóm tắt bài gốc"
        notice={
          hasDrafts && factsDirtyAfterDrafts
            ? 'Bạn vừa đổi danh sách ý chính. Bấm "Viết lại" để áp dụng.'
            : undefined
        }
      >
        <div className="flex flex-col gap-3">
          <FactsReview
            facts={facts}
            flags={factFlags}
            selected={selectedFacts}
            onToggle={handleToggleFact}
            isLoading={isExtracting}
            error={extractError}
            onRetry={handleStartWrite}
            manualDraft={manualDraft}
            onManualDraftChange={setManualDraft}
            showManual={showManual}
            onShowManual={() => setShowManual(true)}
          />

          {segmentStepSkipped && (
            <p className="border-t border-border pt-3 text-caption text-muted-foreground">
              Thương hiệu này viết bài chung, không chia nhóm khách.
            </p>
          )}

          {facts && (facts.length > 0 || isIdeaMode) && !segmentStepSkipped && (
            <SegmentsReview
              segmentNames={segmentNames}
              rows={segmentRows}
              flags={segmentFlags}
              isLoading={isAssessing}
              error={assessError}
              canAssess={(isIdeaMode || selectedFacts.size > 0) && !isPipelineBusy}
              onAssess={handleRetryAssess}
              onChangeStatus={handleChangeSegmentStatus}
              expertDraft={expertDraft}
              onExpertDraftChange={setExpertDraft}
              expertNote={expertNote}
              onSaveExpertNote={handleSaveExpertNote}
            />
          )}
        </div>
      </SummaryDrawer>
    ) : null;

  if (isReviewReady) {
    const fallbackPreviewUrls =
      effectiveDrafts && effectiveDrafts.length > 0
        ? previewUrlsForChannel(effectiveDrafts[0].channel, attachedImages)
        : [];
    const fallbackVideoPreview =
      effectiveDrafts && effectiveDrafts.length > 0
        ? videoPreviewForChannel(effectiveDrafts[0].channel, attachedImages)
        : null;
    const validActivePreview =
      activePreview && effectiveDrafts?.some((d) => draftRefOf(d) === activePreview.ref)
        ? activePreview
        : effectiveDrafts && effectiveDrafts.length > 0
          ? {
              ref: draftRefOf(effectiveDrafts[0]),
              channel: effectiveDrafts[0].channel,
              caption: combineCaptionWithHashtags(effectiveDrafts[0].text, effectiveDrafts[0].hashtags),
              imageUrl: fallbackPreviewUrls[0] ?? null,
              imageUrls: fallbackPreviewUrls,
              videoUrl: fallbackVideoPreview?.videoUrl ?? null,
              videoPosterUrl: fallbackVideoPreview?.posterUrl ?? null,
            }
          : null;
    const canShowLivePlatformPreview =
      validActivePreview !== null &&
      (validActivePreview.channel === "facebook" ||
        validActivePreview.channel === "instagram" ||
        validActivePreview.channel === "tiktok");
    const livePreviewTitle = canShowLivePlatformPreview
      ? `${
          validActivePreview.channel === "facebook"
            ? "Facebook"
            : validActivePreview.channel === "tiktok"
              ? "TikTok"
              : "Instagram"
        } · Hiển thị trên nền tảng`
      : "Hiển thị trên nền tảng";

    return (
      <div
        data-full-bleed-workspace=""
        className={[
          "relative flex flex-col lg:grid lg:h-[calc(100vh-3.5625rem)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:overflow-hidden",
          hasStarted ? "pb-14 lg:pb-0" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {/* KHUNG TRÁI (Meta Business Suite): toàn bộ nội dung bài + công cụ sửa bài + thiết lập/ảnh */}
        <section
          ref={rightPaneRef}
          aria-label="Chỉnh sửa bài viết"
          className="flex flex-col border-b border-border bg-background lg:h-full lg:overflow-hidden lg:border-b-0 lg:border-r"
        >
          <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4 lg:overflow-y-auto">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
              <div className="flex items-center gap-2">
                <h1 className="text-page font-semibold text-foreground">
                  {isEditMode ? "Sửa bài viết" : "Tạo bài mới"}
                </h1>
                {isEditMode && workspace && (
                  <Link
                    href={`/${encodeURIComponent(workspace)}/duyet?item=${encodeURIComponent(editItemId ?? "")}`}
                    className="text-caption font-medium text-brand-dark underline underline-offset-2 hover:opacity-80"
                  >
                    Quay lại Quản lý nội dung
                  </Link>
                )}
              </div>
              <span className="text-caption text-muted-foreground">{data.workspaceName}</span>
            </header>

            {isEditMode && initialEditDraft && (
              <div className="flex flex-col gap-2">
                {editRequiresReapprovalWarning(initialEditDraft.status) && (
                  <Notice
                    tone="waiting"
                    title={
                      initialEditDraft.status === "scheduled"
                        ? "Bài đang hẹn giờ đăng"
                        : "Bài đã được duyệt"
                    }
                    description={
                      initialEditDraft.status === "scheduled"
                        ? `Lịch hẹn${initialEditDraft.scheduledAtLabel ? ` (${initialEditDraft.scheduledAtLabel})` : ""} sẽ bị hủy khi bạn bấm Gửi duyệt lại, và bài sẽ quay về Chờ duyệt.`
                        : "Khi bạn bấm Gửi duyệt lại, lượt duyệt trước đó sẽ bị xóa và bài quay về Chờ duyệt."
                    }
                  />
                )}
                <div className="rounded-card border border-border bg-surface px-3 py-2">
                  <label
                    htmlFor="edit-post-title"
                    className="block text-caption font-semibold text-foreground"
                  >
                    Tiêu đề bài viết
                  </label>
                  <input
                    id="edit-post-title"
                    type="text"
                    value={editTitle}
                    onChange={(event) => setEditTitle(event.target.value)}
                    placeholder="Nhập tiêu đề bài viết…"
                    className="mt-1 min-h-touch w-full rounded-control border border-input bg-background px-3 py-1.5 text-body text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  />
                </div>
              </div>
            )}

            <details className="rounded-card border border-border bg-surface px-3 py-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-control text-caption font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span>
                  Đầu vào &amp; kênh đăng{" "}
                  <span className="font-normal text-muted-foreground">
                    · {formatSelectedChannelsSummary(channels)}
                  </span>
                </span>
                <span className="text-caption font-medium text-brand-dark underline underline-offset-2">
                  Mở / thu gọn
                </span>
              </summary>
              <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
                <ChannelListBox
                  selection={channels}
                  onToggle={handleToggleChannel}
                  disabled={isPipelineBusy}
                  imageCount={activeImageCount}
                  hasVideo={hasVideoAttached}
                />
                {channelAutoNotice && (
                  <p
                    role="status"
                    className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-3 py-1.5 text-caption text-state-waiting"
                  >
                    {channelAutoNotice}
                  </p>
                )}
                {(hasVideoAttached || activeImageCount > 0) && channels.tiktok && tiktokStatus.loaded && (
                  <div className="rounded-control border border-border bg-background px-3 py-2 text-caption">
                    {tiktokStatus.connected && tiktokStatus.missingPublishScope ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-state-action">
                          Kết nối TikTok chưa có quyền đăng video
                          {!tiktokStatus.canConnect
                            ? " Hãy nhờ quản trị hoặc người duyệt kết nối lại."
                            : ""}
                        </p>
                        {tiktokStatus.canConnect && (
                          <a
                            href={`/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/tao-noi-dung`)}`}
                            className="inline-flex min-h-[2.25rem] items-center justify-center rounded-control bg-primary px-3 py-1.5 text-caption font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            Kết nối lại
                          </a>
                        )}
                      </div>
                    ) : tiktokStatus.connected && !tiktokStatus.needsReconnect ? (
                      <div className="flex flex-col gap-1">
                        <p className="font-semibold text-state-ok">
                          ✓ Đã kết nối TikTok: {tiktokStatus.accountName ?? "Tài khoản TikTok"}
                        </p>
                        {tiktokStatus.sandboxOnly && (
                          <p className="text-state-waiting">
                            Đăng ở chế độ riêng tư (app TikTok chưa được duyệt công khai).
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-foreground">
                          {tiktokStatus.needsReconnect
                            ? "Kết nối TikTok đã hết hạn hoặc thiếu quyền."
                            : "Chưa kết nối tài khoản TikTok cho thương hiệu này."}
                          {!tiktokStatus.canConnect
                            ? " Hãy nhờ quản trị hoặc người duyệt kết nối."
                            : ""}
                        </p>
                        {tiktokStatus.canConnect && (
                          <a
                            href={`/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/tao-noi-dung`)}`}
                            className="inline-flex min-h-[2.25rem] items-center justify-center rounded-control bg-primary px-3 py-1.5 text-caption font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            Kết nối TikTok
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <Field
                    id="source-input"
                    as="textarea"
                    label="Link bài gốc hoặc nội dung"
                    textareaProps={{
                      rows: 3,
                      value: sourceText,
                      placeholder: data.sourcePlaceholder,
                      onChange: (event) => setSourceText(event.target.value),
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={
                      factsDirtyAfterDrafts && hasDrafts && segmentRows
                        ? handleContinueFromSegments
                        : handleStartWrite
                    }
                    disabled={
                      isPipelineBusy ||
                      !sourceText.trim() ||
                      selectedChannelList.length === 0 ||
                      (factsDirtyAfterDrafts && hasDrafts && !isIdeaMode && selectedFacts.size === 0)
                    }
                  >
                    {isPipelineBusy ? "Đang viết bài…" : "Viết lại"}
                  </Button>

                  {facts && (
                    <Button
                      variant="secondary"
                      onClick={handleToggleSummaryDrawer}
                      disabled={isPipelineBusy}
                    >
                      {showSummaryDrawer ? "Ẩn tóm tắt" : "Sửa tóm tắt"}
                    </Button>
                  )}
                </div>
              </div>
            </details>

            {showTopicSummary && facts && (
              <div className="flex flex-col gap-1 rounded-control border border-border bg-surface px-3 py-2 text-caption">
                <p
                  className="line-clamp-2 text-foreground"
                  title={activeTopic || "Toàn bộ ý chính từ bài gốc"}
                >
                  <span className="font-semibold">Chủ đề: </span>
                  <span>{activeTopic ? truncateReportTopic(activeTopic, 110) : "Toàn bộ ý chính"}</span>
                  <span className="text-muted-foreground"> · {getTopicModeLabel(activeMode)}</span>
                </p>
                <p className="text-muted-foreground">
                  <span className="font-semibold text-foreground">Ý chính: </span>
                  <span className="tabular-nums">
                    {selectedFacts.size}/{facts.length} ý
                  </span>
                </p>
                {!showSegmentsChoice && segmentSummary && (
                  <p className="truncate text-muted-foreground" title={segmentSummary.full}>
                    <span className="font-semibold text-foreground">Nhóm khách: </span>
                    <span>{segmentSummary.short}</span>
                  </p>
                )}
              </div>
            )}

            {saveWarning && (
              <p role="status" className="text-caption text-muted-foreground">
                {saveWarning}
              </p>
            )}

            {draftSaveWarning && (
              <p role="status" className="text-caption text-muted-foreground">
                {draftSaveWarning}
              </p>
            )}

            <DraftsReview
              segmentNames={segmentNames}
              postFooter={postFooter}
              emailSignature={emailSignature}
              workspace={workspace}
              workspaceName={data.workspaceName}
              drafts={effectiveDrafts}
              draftFlags={draftFlags}
              matrix={matrix}
              isWriting={isWriting}
              writeError={writeError}
              onRetryWrite={handleContinueFromSegments}
              reviews={effectiveReviews}
              isChecking={isChecking}
              reviewError={reviewError}
              onRetryReview={handleRetryReview}
              onShowManual={() => {
                setShowManual(true);
                setShowSummaryDrawer(true);
              }}
              showManual={showManual}
              submittedForApproval={submittedForApproval}
              onSubmitForApproval={handleSubmitForApproval}
              hideSubmitFooter
              facts={facts ?? []}
              knowledgeUsed={knowledgeUsed}
              knowledgeSource={knowledgeSource}
              model={usedModel}
              reviewModel={reviewModel}
              reviewUsedFallback={reviewUsedFallback}
              topic={activeTopic}
              editedRefs={editedRefs}
              onSaveEdit={handleSaveDraftEdit}
              onRevertEdit={handleRevertDraftEdit}
              onAiEdit={handleAiEdit}
              onApplyFlagFix={handleApplyFlagFix}
              onDismissFlag={handleDismissFlag}
              onRestoreDismissed={handleRestoreDismissed}
              dismissedCountByRef={dismissedCountByRef}
              recheckingRefs={recheckState.recheckingRefs}
              failedRecheckRefs={recheckState.failedRefs}
              recheckErrorsByRef={recheckState.errorsByRef}
              onRecheckDraft={handleRecheckSingleDraft}
              onEditingStateChange={handleEditingStateChange}
              onOpenSummary={hasSummarySection ? () => setShowSummaryDrawer(true) : undefined}
              attachedImages={attachedImages}
              imageController={imageController}
              instagramSelected={channels.instagram}
              missingImageHint={hasDrafts && missingSocialImage ? MISSING_SOCIAL_IMAGE_ERROR : null}
              splitPreviewLayout
              previewDevice={previewDevice}
              onPreviewDeviceChange={setPreviewDevice}
              onActivePreviewChange={handleActivePreviewChange}
            />
          </div>

          {(hasStarted || imageController.hasImageActivity) && (
            <PipelineProgress
              stages={stages}
              quickCheckState={quickCheckState}
              pausePoint={pausePoint}
              quickCheckNote={quickCheckNote}
              draftReviewState={draftReviewState}
              timingsText={timings.length > 0 ? formatTimings(timings) : undefined}
              imageStages={imageController.hasImageActivity ? imageController.imageStages : undefined}
              hasPostStarted={hasStarted}
            />
          )}

          {/* Màn hẹp (< lg): giữ thanh Gửi duyệt dính đáy */}
          <div className="sticky bottom-11 z-10 shrink-0 border-t border-border bg-surface px-3 py-2.5 sm:px-4 lg:hidden">
            {submitFooterContent}
          </div>
        </section>

        {/* KHUNG PHẢI (màn rộng lg+): Hiển thị trên nền tảng cập nhật thời gian thực + Gửi duyệt dính đáy */}
        <aside
          aria-label="Hiển thị trên nền tảng"
          className="relative hidden bg-surface lg:flex lg:h-full lg:flex-col lg:overflow-hidden"
        >
          <div className="flex flex-1 flex-col overflow-hidden p-4">
            {canShowLivePlatformPreview ? (
              <PreviewViewportFrame
                device={previewDevice}
                onDeviceChange={setPreviewDevice}
                title={livePreviewTitle}
                scrollMaxHeightClass="max-h-[calc(100vh-230px)]"
              >
                {validActivePreview.channel === "facebook" ? (
                  <FacebookPostPreview
                    pageName={resolveFacebookPageName(data.workspaceName)}
                    caption={validActivePreview.caption}
                    imageUrls={validActivePreview.imageUrls}
                    imageDimensions={validActivePreview.imageDimensions}
                    videoUrl={validActivePreview.videoUrl ?? null}
                    videoPosterUrl={validActivePreview.videoPosterUrl ?? null}
                    device={previewDevice}
                  />
                ) : validActivePreview.channel === "tiktok" ? (
                  <TikTokPostPreview
                    accountName={tiktokStatus.accountName || resolveInstagramUsername(data.workspaceName)}
                    caption={validActivePreview.caption}
                    imageUrls={validActivePreview.imageUrls}
                    imageDimensions={validActivePreview.imageDimensions}
                    videoUrl={validActivePreview.videoUrl ?? null}
                    videoPosterUrl={validActivePreview.videoPosterUrl ?? null}
                    privacyLevel="SELF_ONLY"
                    device={previewDevice}
                  />
                ) : (
                  <InstagramPostPreview
                    username={resolveInstagramUsername(data.workspaceName)}
                    caption={validActivePreview.caption}
                    imageUrls={validActivePreview.imageUrls}
                    imageDimensions={validActivePreview.imageDimensions}
                    videoUrl={validActivePreview.videoUrl ?? null}
                    videoPosterUrl={validActivePreview.videoPosterUrl ?? null}
                    device={previewDevice}
                  />
                )}
              </PreviewViewportFrame>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-card border border-dashed border-input bg-background px-4 py-8 text-center">
                <p className="text-section font-semibold text-foreground">Hiển thị trên nền tảng</p>
                <p className="mt-1 max-w-sm text-caption text-muted-foreground">
                  Chế độ xem trước theo giao diện mạng xã hội hiện hỗ trợ bài Facebook và Instagram.
                </p>
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-border bg-surface px-4 py-2.5">
            {submitFooterContent}
          </div>
        </aside>

        {summaryDrawerElement}
      </div>
    );
  }

  return (
    <div
      data-full-bleed-workspace=""
      className={[
        "flex flex-col lg:grid lg:h-[calc(100vh-3.5625rem)] lg:grid-cols-[minmax(19rem,38%)_1fr] lg:overflow-hidden",
        hasStarted ? "pb-14 lg:pb-0" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* KHUNG TRÁI: Đầu vào + nút thao tác chính; tiến độ AI dính góc dưới cùng */}
      <section
        aria-label="Thiết lập bài viết"
        className="flex flex-col border-b border-border bg-surface lg:h-full lg:overflow-y-auto lg:border-b-0 lg:border-r"
      >
        <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4">
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
            <h1 className="text-page font-semibold text-foreground">Tạo bài mới</h1>
            <span className="text-caption text-muted-foreground">{data.workspaceName}</span>
          </header>

          {editLoadError && (
            <Notice
              tone="action"
              title="Không mở được bài viết để sửa"
              description={editLoadError}
              action={
                workspace ? (
                  <Link
                    href={`/${encodeURIComponent(workspace)}/duyet`}
                    className="inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-3.5 py-1.5 text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
                  >
                    Quay lại Quản lý nội dung
                  </Link>
                ) : undefined
              }
            />
          )}

          <ChannelListBox
            selection={channels}
            onToggle={handleToggleChannel}
            disabled={isPipelineBusy}
            imageCount={activeImageCount}
            hasVideo={hasVideoAttached}
          />
          {channelAutoNotice && (
            <p
              role="status"
              className="rounded-control border border-state-waiting-border bg-state-waiting-bg px-3 py-1.5 text-caption text-state-waiting"
            >
              {channelAutoNotice}
            </p>
          )}
          {tiktokNotice && (
            <p
              role="status"
              className="rounded-control border border-border bg-background px-3 py-2 text-caption text-foreground"
            >
              {tiktokNotice}
            </p>
          )}
          {(hasVideoAttached || activeImageCount > 0) && channels.tiktok && tiktokStatus.loaded && (
            <div className="rounded-control border border-border bg-background px-3 py-2 text-caption">
              {tiktokStatus.connected && tiktokStatus.missingPublishScope ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-state-action">
                    Kết nối TikTok chưa có quyền đăng video
                    {!tiktokStatus.canConnect
                      ? " Hãy nhờ quản trị hoặc người duyệt kết nối lại."
                      : ""}
                  </p>
                  {tiktokStatus.canConnect && (
                    <a
                      href={`/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/tao-noi-dung`)}`}
                      className="inline-flex min-h-[2.25rem] items-center justify-center rounded-control bg-primary px-3 py-1.5 text-caption font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Kết nối lại
                    </a>
                  )}
                </div>
              ) : tiktokStatus.connected && !tiktokStatus.needsReconnect ? (
                <div className="flex flex-col gap-1">
                  <p className="font-semibold text-state-ok">
                    ✓ Đã kết nối TikTok: {tiktokStatus.accountName ?? "Tài khoản TikTok"}
                  </p>
                  {tiktokStatus.sandboxOnly && (
                    <p className="text-state-waiting">
                      Đăng ở chế độ riêng tư (app TikTok chưa được duyệt công khai).
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-foreground">
                    {tiktokStatus.needsReconnect
                      ? "Kết nối TikTok đã hết hạn hoặc thiếu quyền."
                      : "Chưa kết nối tài khoản TikTok cho thương hiệu này."}
                    {!tiktokStatus.canConnect
                      ? " Hãy nhờ quản trị hoặc người duyệt kết nối."
                      : ""}
                  </p>
                  {tiktokStatus.canConnect && (
                    <a
                      href={`/api/tiktok/connect?workspace=${encodeURIComponent(workspace)}&returnTo=${encodeURIComponent(`/${workspace}/tao-noi-dung`)}`}
                      className="inline-flex min-h-[2.25rem] items-center justify-center rounded-control bg-primary px-3 py-1.5 text-caption font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Kết nối TikTok
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <Field
              id="source-input"
              as="textarea"
              label="Link bài gốc hoặc nội dung"
              textareaProps={{
                rows: 3,
                value: sourceText,
                placeholder: data.sourcePlaceholder,
                onChange: (event) => setSourceText(event.target.value),
              }}
            />
          </div>

          <AttachImagePanel
            controller={imageController}
            disabled={submittedForApproval}
            missingHint={hasDrafts && missingSocialImage ? MISSING_SOCIAL_IMAGE_ERROR : null}
            instagramSelected={channels.instagram}
            openPickerSignal={openImagePickerSignal}
          />

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Button
              variant={showTopicChoice || showSegmentsChoice || hasDrafts ? "secondary" : "primary"}
              onClick={
                factsDirtyAfterDrafts && hasDrafts && segmentRows
                  ? handleContinueFromSegments
                  : handleStartWrite
              }
              disabled={
                isPipelineBusy ||
                !sourceText.trim() ||
                selectedChannelList.length === 0 ||
                (factsDirtyAfterDrafts && hasDrafts && !isIdeaMode && selectedFacts.size === 0)
              }
            >
              {isPipelineBusy ? "Đang viết bài…" : hasDrafts ? "Viết lại" : "Viết bài"}
            </Button>

            {facts && (
              <Button
                variant="secondary"
                onClick={handleToggleSummaryDrawer}
                disabled={isPipelineBusy}
              >
                {showSummaryDrawer ? "Ẩn tóm tắt" : "Sửa tóm tắt"}
              </Button>
            )}
          </div>
        </div>

        {/* Tiến độ AI & xử lý ảnh: dính góc dưới cùng khung trái (mobile dính đáy màn hình) */}
        {(hasStarted || imageController.hasImageActivity) && (
          <PipelineProgress
            stages={stages}
            quickCheckState={quickCheckState}
            pausePoint={pausePoint}
            quickCheckNote={quickCheckNote}
            draftReviewState={draftReviewState}
            timingsText={timings.length > 0 ? formatTimings(timings) : undefined}
            imageStages={imageController.hasImageActivity ? imageController.imageStages : undefined}
            hasPostStarted={hasStarted}
          />
        )}
      </section>

      {/* KHUNG PHẢI: Mọi quyết định của người dùng + bản nháp theo tab + drawer tóm tắt + Gửi duyệt dính đáy */}
      <section
        ref={rightPaneRef}
        aria-label="Kết quả bản nháp"
        className="relative flex flex-col bg-background lg:h-full lg:overflow-hidden"
      >
        <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4 lg:overflow-y-auto">
          {!hasStarted && (
            <div className="flex flex-1 flex-col items-center justify-center rounded-card border border-dashed border-input bg-surface px-4 py-8 text-center">
              <p className="text-section font-semibold text-foreground">Bản nháp sẽ hiện ở đây</p>
              <p className="mt-1 max-w-md text-caption text-muted-foreground">
                Chọn kênh, dán link hoặc nội dung bài gốc ở khung bên trái rồi bấm &ldquo;Viết bài&rdquo; để bắt đầu.
              </p>
            </div>
          )}

          {/* Thanh trên khung phải: nhãn công cụ hiểu đầu vào sau bước 1 + nút xem tóm tắt */}
          {(inputUnderstandingLabel || (!hasDrafts && hasSummarySection)) && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {inputUnderstandingLabel ? (
                <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-caption font-medium text-muted-foreground">
                  {inputUnderstandingLabel}
                </span>
              ) : (
                <span />
              )}
              {!hasDrafts && hasSummarySection && (
                <button
                  type="button"
                  onClick={() => setShowSummaryDrawer(true)}
                  className="inline-flex min-h-[2.25rem] cursor-pointer items-center gap-1.5 rounded-control border border-input bg-surface px-3 py-1 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Xem tóm tắt bài gốc
                </button>
              )}
            </div>
          )}

          {fetchError && (
            <div className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-3.5">
              <Notice
                tone="action"
                title="Không lấy được nội dung từ link"
                description={
                  userBrief
                    ? `${fetchError} Yêu cầu viết bài của bạn vẫn được giữ nguyên sau khi dán nội dung.`
                    : fetchError
                }
              />
              {userBrief && (
                <p className="rounded-control border border-border bg-background px-2.5 py-1.5 text-caption text-muted-foreground">
                  <span className="font-semibold text-foreground">Yêu cầu đang giữ: </span>
                  {userBrief}
                </p>
              )}
              <Field
                id="source-paste"
                as="textarea"
                label="Dán nội dung bài gốc"
                hint="Mở bài gốc, chép toàn bộ nội dung chính rồi dán vào đây."
                textareaProps={{
                  rows: 3,
                  value: pastedText,
                  onChange: (event) => setPastedText(event.target.value),
                }}
              />
              <Button
                variant="primary"
                fullWidth
                onClick={handleUsePastedText}
                disabled={!pastedText.trim() || isPipelineBusy}
              >
                Dùng nội dung này để viết bài
              </Button>
            </div>
          )}

          {/* Cảnh báo T3 ở Điểm dừng 1 khi ảnh có mô tả nhưng không liên quan tới nội dung */}
          {showTopicChoice &&
            Boolean(imageDescriptionForWriting(attachedImages)) &&
            imageRelevance === "unrelated" && (
              <Notice
                tone="waiting"
                title={
                  imageRelevanceReason
                    ? `Ảnh có vẻ không liên quan tới nội dung bạn mô tả: ${imageRelevanceReason.replace(/[.!?]+$/, "")}.`
                    : "Ảnh có vẻ không liên quan tới nội dung bạn mô tả."
                }
                description={
                  imageUnrelatedAccepted
                    ? "Bạn đã chọn vẫn dùng ảnh này — AI sẽ chỉ viết theo mô tả, không trộn nội dung ảnh vào bài."
                    : undefined
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setOpenImagePickerSignal((n) => n + 1)}
                    disabled={isPipelineBusy}
                  >
                    Đổi ảnh
                  </Button>
                  {!imageUnrelatedAccepted && (
                    <Button
                      variant="secondary"
                      onClick={() => setImageUnrelatedAccepted(true)}
                      disabled={isPipelineBusy}
                    >
                      Vẫn dùng ảnh này
                    </Button>
                  )}
                </div>
              </Notice>
            )}

          {/* Điểm dừng 1 (Chọn chủ đề + ý chính): hiện ở đầu khung phải sau bước 2 */}
          {showTopicChoice && (
            <TopicChoice
              options={topicOptions}
              selection={topicSelection}
              customTopic={customTopic}
              onSelect={setTopicSelection}
              onCustomTopicChange={setCustomTopic}
              onContinue={handleContinueFromTopicAndFacts}
              continueDisabled={!canContinueTopicFacts}
              continueLabel={hasDrafts ? "Viết lại bản nháp" : "Tiếp tục viết bài"}
              continueErrorHint={
                !isIdeaMode && selectedFacts.size === 0
                  ? "Chọn ít nhất 1 ý chính để tiếp tục viết bài."
                  : undefined
              }
              factsSlot={
                facts && facts.length > 0 ? (
                  <FactsReview
                    heading="Ý chính sẽ đưa vào bài"
                    hideManualLink
                    facts={facts}
                    flags={factFlags}
                    selected={selectedFacts}
                    onToggle={handleToggleFact}
                    isLoading={isExtracting}
                    error={extractError}
                    onRetry={handleStartWrite}
                    manualDraft={manualDraft}
                    onManualDraftChange={setManualDraft}
                    showManual={false}
                    onShowManual={() => setShowManual(true)}
                  />
                ) : undefined
              }
              busy={isPipelineBusy}
            />
          )}

          {/* Sau khi đã qua điểm dừng 1: thu gọn thành các dòng tóm tắt */}
          {showTopicSummary && facts && (
            <div className="flex flex-col gap-1 rounded-control border border-border bg-surface px-3 py-2 text-caption">
              <p
                className="line-clamp-2 text-foreground"
                title={activeTopic || "Toàn bộ ý chính từ bài gốc"}
              >
                <span className="font-semibold">Chủ đề: </span>
                <span>{activeTopic ? truncateReportTopic(activeTopic, 110) : "Toàn bộ ý chính"}</span>
                <span className="text-muted-foreground"> · {getTopicModeLabel(activeMode)}</span>
              </p>
              <p className="text-muted-foreground">
                <span className="font-semibold text-foreground">Ý chính: </span>
                <span className="tabular-nums">
                  {selectedFacts.size}/{facts.length} ý
                </span>
              </p>
              {!showSegmentsChoice && segmentSummary && (
                <p className="truncate text-muted-foreground" title={segmentSummary.full}>
                  <span className="font-semibold text-foreground">Nhóm khách: </span>
                  <span>{segmentSummary.short}</span>
                </p>
              )}
            </div>
          )}

          {/* Điểm dừng 2 (Xác định tệp khách hàng): luôn dừng sau bước 4 trước khi viết bài */}
          {showSegmentsChoice && (
            <section
              aria-label="Xác nhận nhóm khách áp dụng"
              className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-3.5"
            >
              <h2 className="text-section font-semibold text-foreground">
                Bài này dành cho nhóm khách nào?
              </h2>

              <SegmentsReview
              segmentNames={segmentNames}
                compact
                rows={segmentRows}
                flags={segmentFlags}
                isLoading={isAssessing}
                error={assessError}
                canAssess={(isIdeaMode || selectedFacts.size > 0) && !isPipelineBusy}
                onAssess={handleRetryAssess}
                onChangeStatus={handleChangeSegmentStatus}
                expertDraft={expertDraft}
                onExpertDraftChange={setExpertDraft}
                expertNote={expertNote}
                onSaveExpertNote={handleSaveExpertNote}
              />

              {/* Long 07/12 (#3): nhóm Truyền thông đại chúng, tính năng mở rộng đang cập nhật (chưa chọn được). */}
              <div aria-disabled="true" className="flex flex-col gap-1 rounded-control border border-dashed border-border bg-background p-3 opacity-80 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-body font-semibold text-foreground">{MASS_MEDIA_SEGMENT.name}</p>
                <p className="text-caption text-muted-foreground">{MASS_MEDIA_SEGMENT.description}</p>
              </div>
              <span className="shrink-0 self-start rounded-full bg-state-waiting-bg px-2 py-0.5 text-caption font-semibold text-state-waiting">
                Đang cập nhật
              </span>
            </div>

              {unclearSegmentCount > 0 && (
                <p className="text-caption text-muted-foreground">
                  Bạn có thể đổi trạng thái hoặc cứ tiếp tục, người duyệt sẽ xem lại.
                </p>
              )}

              <Button
                variant="primary"
                fullWidth
                onClick={handleContinueFromSegments}
                disabled={!canContinueSegments}
              >
                Tiếp tục viết bài
              </Button>
            </section>
          )}

          {/* Khối chờ có animation nhẹ (hiện trước điểm dừng và sau điểm dừng tới khi có bản nháp) */}
          {showWaiting && (
            <PipelineWaiting
              stages={stages}
              hint={
                showTopicSummary
                  ? "Bản nháp cho từng kênh sẽ hiện ngay tại đây sau vài giây."
                  : "Khi có chủ đề cần chọn hoặc bản nháp sẵn sàng, nội dung sẽ hiện ngay tại đây."
              }
            />
          )}

          {saveWarning && (
            <p role="status" className="text-caption text-muted-foreground">
              {saveWarning}
            </p>
          )}

          {draftSaveWarning && (
            <p role="status" className="text-caption text-muted-foreground">
              {draftSaveWarning}
            </p>
          )}

          {(effectiveDrafts || writeError) && (
            <DraftsReview
              segmentNames={segmentNames}
              postFooter={postFooter}
              emailSignature={emailSignature}
              workspace={workspace}
              workspaceName={data.workspaceName}
              drafts={effectiveDrafts}
              draftFlags={draftFlags}
              matrix={matrix}
              isWriting={isWriting}
              writeError={writeError}
              onRetryWrite={handleContinueFromSegments}
              reviews={effectiveReviews}
              isChecking={isChecking}
              reviewError={reviewError}
              onRetryReview={handleRetryReview}
              onShowManual={() => {
                setShowManual(true);
                setShowSummaryDrawer(true);
              }}
              showManual={showManual}
              submittedForApproval={submittedForApproval}
              onSubmitForApproval={handleSubmitForApproval}
              hideSubmitFooter
              facts={facts ?? []}
              knowledgeUsed={knowledgeUsed}
              knowledgeSource={knowledgeSource}
              model={usedModel}
              reviewModel={reviewModel}
              reviewUsedFallback={reviewUsedFallback}
              topic={activeTopic}
              editedRefs={editedRefs}
              onSaveEdit={handleSaveDraftEdit}
              onRevertEdit={handleRevertDraftEdit}
              onAiEdit={handleAiEdit}
              onApplyFlagFix={handleApplyFlagFix}
              onDismissFlag={handleDismissFlag}
              onRestoreDismissed={handleRestoreDismissed}
              dismissedCountByRef={dismissedCountByRef}
              recheckingRefs={recheckState.recheckingRefs}
              failedRecheckRefs={recheckState.failedRefs}
              recheckErrorsByRef={recheckState.errorsByRef}
              onRecheckDraft={handleRecheckSingleDraft}
              onEditingStateChange={handleEditingStateChange}
              onOpenSummary={hasSummarySection ? () => setShowSummaryDrawer(true) : undefined}
              attachedImages={attachedImages}
              imageController={imageController}
              instagramSelected={channels.instagram}
              previewDevice={previewDevice}
              onPreviewDeviceChange={setPreviewDevice}
            />
          )}
        </div>

        {/* Drawer trượt từ cạnh phải chứa danh sách ý chính + nhóm khách gọn */}
        {summaryDrawerElement}

        {/* Nút Gửi duyệt luôn nhìn thấy ở cuối khung phải */}
        {hasDrafts && (
          <div className="sticky bottom-11 z-10 shrink-0 border-t border-border bg-surface px-3 py-2.5 sm:px-4 lg:bottom-0">
            {submitFooterContent}
          </div>
        )}
      </section>
    </div>
  );
}
