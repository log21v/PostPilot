"use client";
// MT-P1 (D45, D46, D48): Bố cục làm việc 2 khung (trái đầu vào, phải kết quả) + gộp chế độ vào chủ đề.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button, Field, Notice } from "@/components/ui";
import { cleanSourceText } from "@/lib/sources/clean";
import { extractFootnotes, type SourceFootnote } from "@/lib/sources/footnotes";
import { normalizeDate } from "@/lib/sources/html";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { StepError } from "@/lib/pipeline/errors";
import { formatTimings, type StepName, type StepTiming } from "@/lib/pipeline/timing";
import type { VariantDraft, VariantFlag } from "@/lib/pipeline/generateVariants";
import type { VariantMatrix } from "@/lib/pipeline/variantMatrix";
import type { SegmentFlag, SegmentStatus } from "@/lib/pipeline/assessSegments";
import type { Fact, FactFlag } from "@/lib/pipeline/extractFacts";
import type { DemoCreateFlow } from "../../_demo/data";
import {
  assessSegmentsAction,
  extractFactsAction,
  fetchSourceAction,
  generateVariantsAction,
  reviewDraftsAction,
  type KnowledgeReference,
} from "../actions";
import { ChannelListBox } from "./ChannelListBox";
import {
  DEFAULT_CHANNEL_SELECTION,
  getSelectedChannelKeys,
  toggleChannelSelection,
  type ChannelKey,
  type ChannelSelection,
} from "./channelListBoxLogic";
import { DraftsReview } from "./DraftsReview";
import { FactsReview } from "./FactsReview";
import { PipelineProgress } from "./PipelineProgress";
import {
  createInitialStages,
  evaluateQuickCheckStop,
  summarizeReviewStages,
  updateStage,
  type PipelineStage,
  type PipelineStageId,
} from "./pipelineState";
import { SegmentsReview, type ExpertNote, type SegmentRow } from "./SegmentsReview";
import { suggestMode, type SuggestedMode } from "./suggestMode";
import { TopicChoice } from "./TopicChoice";
import {
  createDefaultTopicSelection,
  resolveSelectedMode,
  resolveSelectedTopic,
  type TopicChoiceOption,
  type TopicSelection,
} from "./topicChoiceLogic";

const CURRENT_EDITOR = "Bạn";

interface SourceDraft {
  title: string;
  publisher: string;
  published_date: string;
  url: string;
  text: string;
  looks_like_article?: boolean;
  footnotes?: SourceFootnote[];
}

function looksLikeUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value.trim());
}

function buildTextSource(text: string, base?: Partial<SourceDraft>): SourceDraft {
  const cleaned = cleanSourceText(text.trim());
  return {
    title: base?.title ?? "",
    publisher: base?.publisher ?? "",
    url: base?.url ?? "",
    published_date: base?.published_date || normalizeDate(cleaned.slice(0, 600)),
    text: cleaned,
    footnotes: extractFootnotes(text.trim()),
  };
}

function ImagePlaceholderIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4.5 w-4.5 shrink-0"
    >
      <rect x="3" y="4" width="14" height="12" rx="2" />
      <circle cx="7.5" cy="8.5" r="1.2" />
      <path d="m17 13-3.8-3.8a1 1 0 0 0-1.4 0L6 15" />
    </svg>
  );
}

function ChevronDownIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={[
        "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
        open ? "rotate-180" : "",
      ].join(" ")}
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

interface CreateContentFlowProps {
  data: DemoCreateFlow;
}

export function CreateContentFlow({ data }: CreateContentFlowProps) {
  const params = useParams<{ workspace: string }>();
  const workspace = typeof params?.workspace === "string" ? params.workspace : "";

  const [aiSuggestedMode, setAiSuggestedMode] = useState<SuggestedMode>("update");
  const [activeMode, setActiveMode] = useState<SuggestedMode>("update");
  const [sourceText, setSourceText] = useState<string>(data.defaultSourceValue);
  const [channels, setChannels] = useState<ChannelSelection>(DEFAULT_CHANNEL_SELECTION);

  // Trạng thái thanh tiến độ 9 giai đoạn và 2 điểm dừng.
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [stages, setStages] = useState<PipelineStage[]>(createInitialStages);
  const [quickCheckState, setQuickCheckState] = useState<"idle" | "paused" | "passed">("idle");
  const [quickCheckNote, setQuickCheckNote] = useState<string>("");
  const [draftReviewState, setDraftReviewState] = useState<"idle" | "ready">("idle");
  const [showSummaryDrawer, setShowSummaryDrawer] = useState<boolean>(false);

  // Dữ liệu nguồn + fallback khi tải link lỗi.
  const [source, setSource] = useState<SourceDraft | null>(null);
  const [fetchError, setFetchError] = useState<string>("");
  const [pastedText, setPastedText] = useState<string>("");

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
  const [assessError, setAssessError] = useState<StepError | null>(null);
  const [expertDraft, setExpertDraft] = useState<string>("");
  const [expertNote, setExpertNote] = useState<ExpertNote | null>(null);

  // Bước 3 + 4: bản nháp, kiểm tra và metadata báo cáo.
  const [isWriting, setIsWriting] = useState<boolean>(false);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [drafts, setDrafts] = useState<VariantDraft[] | null>(null);
  const [draftFlags, setDraftFlags] = useState<VariantFlag[]>([]);
  const [matrix, setMatrix] = useState<VariantMatrix | null>(null);
  const [writeError, setWriteError] = useState<StepError | null>(null);
  const [reviews, setReviews] = useState<DraftReview[] | null>(null);
  const [reviewError, setReviewError] = useState<StepError | null>(null);
  const [draftSaveWarning, setDraftSaveWarning] = useState<string | null>(null);
  const [knowledgeUsed, setKnowledgeUsed] = useState<KnowledgeReference[]>([]);
  const [knowledgeSource, setKnowledgeSource] = useState<"demo">("demo");
  const [usedModel, setUsedModel] = useState<string>("");
  const [reviewModel, setReviewModel] = useState<string>("");
  const [reviewUsedFallback, setReviewUsedFallback] = useState<boolean>(false);
  const [submittedForApproval, setSubmittedForApproval] = useState<boolean>(false);

  const [isPipelineBusy, setIsPipelineBusy] = useState<boolean>(false);
  const pipelineRun = useRef<number>(0);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);

  /** T20: thời gian từng lần gọi Gemini của lần chạy gần nhất mỗi bước. */
  const [timings, setTimings] = useState<StepTiming[]>([]);
  function recordTimings(step: StepName, list: StepTiming[] | undefined) {
    setTimings((prev) => [...prev.filter((t) => t.step !== step), ...(list ?? [])]);
  }
  /** T7: id Variant đã lưu ở lần viết gần nhất, để "Thử lại" bước 4 vẫn lưu cờ đúng bản. */
  const savedVariantIds = useRef<string[] | null>(null);

  // Màn hẹp (dưới lg): tự cuộn tới khung phải khi tới điểm dừng, cần xử lý lỗi link hoặc có bản nháp mới.
  useEffect(() => {
    const shouldScroll =
      quickCheckState === "paused" || Boolean(fetchError) || Boolean(drafts && drafts.length > 0);
    if (!shouldScroll) return;
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      rightPaneRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [quickCheckState, fetchError, drafts]);

  function setStage(id: PipelineStageId, patch: Partial<Pick<PipelineStage, "status" | "summary">>) {
    setStages((prev) => updateStage(prev, id, patch));
  }

  function resetAllResults() {
    setSource(null);
    setFetchError("");
    setFacts(null);
    setFactFlags([]);
    setSelectedFacts(new Set());
    setExtractError(null);
    setSaveWarning(null);
    setSourceId(null);
    setSegmentRows(null);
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
    setSubmittedForApproval(false);
    setTimings([]);
    savedVariantIds.current = null;
    setQuickCheckState("idle");
    setQuickCheckNote("");
    setDraftReviewState("idle");
    setShowSummaryDrawer(false);
    setTopicOptions([]);
    setTopicSelection({ kind: "custom" });
    setCustomTopic("");
    setActiveTopic("");
    setAiSuggestedMode("update");
    setActiveMode("update");
    setStages(createInitialStages());
  }

  function handleToggleChannel(key: ChannelKey) {
    setChannels((prev) => toggleChannelSelection(prev, key));
  }

  async function runReviewStep(
    run: number,
    src: SourceDraft,
    chosen: Fact[],
    list: VariantDraft[],
    flags: VariantFlag[],
    variantIds: string[] | null,
    pipelineMode: SuggestedMode,
  ) {
    setReviewError(null);
    setReviewModel("");
    setReviewUsedFallback(false);
    setIsChecking(true);
    setStage("check_platform", { status: "running", summary: "Đang kiểm tra quy cách nền tảng…" });
    setStage("check_sensitive", { status: "running", summary: "Đang kiểm tra nội dung và từ ngữ nhạy cảm…" });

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

    setReviews(res.reviews);
    setReviewModel(res.model);
    setReviewUsedFallback(res.usedFallback);
    if (res.saveWarning) setDraftSaveWarning(res.saveWarning);

    const summaries = summarizeReviewStages(res.reviews);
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
    setSubmittedForApproval(false);

    setIsWriting(true);
    setStage("retrieve_rag", { status: "running", summary: "Đang tra kho tri thức (dữ liệu mẫu)…" });
    setStage("write_captions", { status: "running", summary: "Đang viết bản nháp theo các kênh đã chọn…" });
    setStage("optimize_brand", { status: "pending", summary: "" });
    setStage("check_platform", { status: "pending", summary: "" });
    setStage("check_sensitive", { status: "pending", summary: "" });
    setStage("deliver_drafts", { status: "pending", summary: "" });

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
      expertNote: noteText,
      topic: topicText || undefined,
      sourceId: srcId,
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
    setUsedModel(writeRes.model);
    savedVariantIds.current = writeRes.variantIds;
    if (writeRes.saveWarning) setDraftSaveWarning(writeRes.saveWarning);

    setStage("retrieve_rag", {
      status: "done",
      summary: `Đã tra ${writeRes.knowledgeUsed.length} đoạn tri thức (dữ liệu mẫu).`,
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

  async function executeFromSource(run: number, resolvedSource: SourceDraft) {
    setSource(resolvedSource);

    // Bước 1: Tóm tắt / trích dữ kiện (extractFactsAction) — kèm phương án chủ đề và chế độ của từng phương án.
    setIsExtracting(true);
    setStage("extract_facts", { status: "running", summary: "Đang rút các ý chính kèm trích dẫn gốc…" });

    const extractRes = await extractFactsAction({
      workspace,
      text: resolvedSource.text,
      url: resolvedSource.url,
      footnotes: resolvedSource.footnotes ?? [],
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
    setSource(updatedSource);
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
          : "Không rút được ý chính nào từ nội dung nguồn.",
    });

    if (extractRes.facts.length === 0) {
      setQuickCheckState("paused");
      setQuickCheckNote("Không rút được ý chính nào từ bài gốc. Hãy kiểm tra lại nguồn hoặc tự soạn tay.");
      setShowSummaryDrawer(true);
      setStage("assess_segments", { status: "paused", summary: "Chờ có ít nhất 1 ý chính để phân nhóm khách." });
      return;
    }

    // Điểm dừng 1 (Chọn chủ đề đăng bài): hiện ở đầu khung phải ngay sau bước 2 (Tóm tắt ý chính).
    setQuickCheckState("paused");
    setQuickCheckNote('Chọn chủ đề ở khung bên phải rồi bấm "Tiếp tục viết bài".');
    setShowSummaryDrawer(false);
  }

  async function handleStartWrite() {
    if (!sourceText.trim()) return;

    const run = ++pipelineRun.current;
    setHasStarted(true);
    resetAllResults();
    setIsPipelineBusy(true);

    try {
      setStage("read_source", { status: "running", summary: "Đang đọc nội dung bài gốc…" });
      let resolved: SourceDraft;

      if (looksLikeUrl(sourceText)) {
        const fetched = await fetchSourceAction(workspace, sourceText.trim());
        if (run !== pipelineRun.current) return;
        if (!fetched.ok) {
          setFetchError(fetched.error);
          setStage("read_source", { status: "error", summary: fetched.error });
          return;
        }
        resolved = fetched.source;
        setStage("read_source", {
          status: "done",
          summary: `Đã đọc bài gốc (${resolved.text.length.toLocaleString("vi-VN")} ký tự).`,
        });
      } else {
        resolved = buildTextSource(sourceText);
        setStage("read_source", {
          status: "done",
          summary: `Đã nhận mô tả/bài dán tay (${resolved.text.length.toLocaleString("vi-VN")} ký tự).`,
        });
      }

      await executeFromSource(run, resolved);
    } finally {
      if (run === pipelineRun.current) setIsPipelineBusy(false);
    }
  }

  async function handleUsePastedText() {
    if (!pastedText.trim()) return;
    const run = ++pipelineRun.current;
    setHasStarted(true);
    resetAllResults();
    setIsPipelineBusy(true);

    try {
      const resolved = buildTextSource(pastedText, {
        url: looksLikeUrl(sourceText) ? sourceText.trim() : "",
      });
      setStage("read_source", {
        status: "done",
        summary: `Đã nhận bài dán tay (${resolved.text.length.toLocaleString("vi-VN")} ký tự).`,
      });
      await executeFromSource(run, resolved);
    } finally {
      if (run === pipelineRun.current) setIsPipelineBusy(false);
    }
  }

  async function handleContinueWriteFromQuickCheck() {
    if (!source || !facts) return;
    const chosen = facts.filter((f) => selectedFacts.has(f.id));
    if (chosen.length === 0) return;

    const chosenTopic = resolveSelectedTopic(topicOptions, topicSelection, customTopic);
    const chosenMode = resolveSelectedMode(topicOptions, topicSelection, customTopic, aiSuggestedMode);
    const run = ++pipelineRun.current;
    setActiveTopic(chosenTopic);
    setActiveMode(chosenMode);
    setIsPipelineBusy(true);
    setQuickCheckState("passed");
    setQuickCheckNote("");
    setShowSummaryDrawer(false);
    try {
      let resolvedSegments = segmentRows;

      if (resolvedSegments === null) {
        setAssessError(null);
        setIsAssessing(true);
        setStage("retrieve_rag", {
          status: "pending",
          summary: "Sẽ chạy cùng bước viết bài (dữ liệu mẫu).",
        });
        setStage("assess_segments", {
          status: "running",
          summary: "Đang đánh giá mức áp dụng cho từng nhóm khách…",
        });

        const assessRes = await assessSegmentsAction({
          workspace,
          facts: chosen,
          source: { title: source.title, url: source.url },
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

        resolvedSegments = assessRes.segments;
        setSegmentRows(assessRes.segments);
        setSegmentFlags(assessRes.flags);
        setUsedModel(assessRes.model);
        const decision = evaluateQuickCheckStop(chosen, assessRes.segments);
        setStage("assess_segments", {
          status: "done",
          summary: `Đã đánh giá ${assessRes.segments.length} nhóm khách (${decision.unclearSegmentIds.length} nhóm Chưa rõ).`,
        });
      }

      await runWriteAndReview(
        run,
        source,
        chosen,
        resolvedSegments,
        sourceId,
        chosenMode,
        expertNote?.text,
        chosenTopic,
      );
    } finally {
      if (run === pipelineRun.current) {
        setIsAssessing(false);
        setIsPipelineBusy(false);
      }
    }
  }

  async function handleRetryAssess() {
    if (!source || !facts) return;
    const chosen = facts.filter((f) => selectedFacts.has(f.id));
    if (chosen.length === 0) return;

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
      });
      if (run !== pipelineRun.current) return;
      recordTimings("step2", res.timings);
      if (!res.ok) {
        setAssessError(res);
        setStage("assess_segments", { status: "error", summary: res.error });
        return;
      }
      setSegmentRows(res.segments);
      setSegmentFlags(res.flags);
      setUsedModel(res.model);
      const decision = evaluateQuickCheckStop(chosen, res.segments);
      setStage("assess_segments", {
        status: "done",
        summary: `Đã đánh giá ${res.segments.length} nhóm khách (${decision.unclearSegmentIds.length} nhóm Chưa rõ).`,
      });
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
    const run = ++pipelineRun.current;
    setIsPipelineBusy(true);
    try {
      await runReviewStep(run, source, chosen, drafts, draftFlags, savedVariantIds.current, activeMode);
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
  }

  function handleChangeSegmentStatus(segmentId: string, status: SegmentStatus) {
    const stamp = { by: CURRENT_EDITOR, at: new Date().toISOString() };
    setSegmentRows((prev) =>
      prev ? prev.map((r) => (r.segment_id === segmentId ? { ...r, status, edited: stamp } : r)) : prev,
    );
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
  const canContinueQuickCheck = !!source && !!facts && selectedFacts.size > 0 && !isPipelineBusy;
  const isChoosingTopic = quickCheckState === "paused" && !!facts && facts.length > 0;
  const showTopicChoice = !!source && !!facts && facts.length > 0 && (isChoosingTopic || showSummaryDrawer);
  const hasSummarySection = !!facts || !!extractError || !!assessError;
  const blockingCount = (reviews ?? []).filter((r) => r.blocking).length;
  const canSubmit = !isChecking && !!reviews && blockingCount === 0 && !submittedForApproval;
  const hasDrafts = !!drafts && drafts.length > 0;

  const hasRightDecisionOrResult =
    Boolean(fetchError) || showTopicChoice || hasDrafts || Boolean(writeError) || hasSummarySection;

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

          <ChannelListBox
            selection={channels}
            onToggle={handleToggleChannel}
            disabled={isPipelineBusy}
          />

          <div>
            <Field
              id="source-input"
              as="textarea"
              label="Link bài gốc hoặc nội dung"
              hint="Dán link bài viết công khai hoặc dán trực tiếp nội dung chính."
              textareaProps={{
                rows: 3,
                value: sourceText,
                placeholder: data.sourcePlaceholder,
                onChange: (event) => setSourceText(event.target.value),
              }}
            />
          </div>

          {/* Mục Ảnh: chưa có xử lý ảnh trong luồng (MT-P3), vô hiệu hóa rõ ràng */}
          <div className="flex flex-col gap-1">
            <span className="text-caption font-semibold text-foreground">Ảnh</span>
            <div className="flex min-h-[2.5rem] items-center justify-between gap-2 rounded-control border border-dashed border-input bg-background px-2.5 py-1.5">
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex cursor-not-allowed items-center gap-1.5 text-body font-medium text-muted-foreground opacity-75"
              >
                <ImagePlaceholderIcon />
                <span>Thêm ảnh</span>
              </button>
              <span className="rounded-full bg-state-draft-bg px-2 py-0.5 text-[11px] font-semibold leading-none text-state-draft">
                Sắp có
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Button
              variant={showTopicChoice || hasDrafts ? "secondary" : "primary"}
              onClick={handleStartWrite}
              disabled={isPipelineBusy || !sourceText.trim() || selectedChannelList.length === 0}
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

        {/* Tiến độ AI: chỉ hiện khi đã chạy, dính góc dưới cùng khung trái (mobile dính đáy màn hình) */}
        {hasStarted && (
          <PipelineProgress
            stages={stages}
            quickCheckState={quickCheckState}
            quickCheckNote={quickCheckNote}
            draftReviewState={draftReviewState}
            timingsText={timings.length > 0 ? formatTimings(timings) : undefined}
          />
        )}
      </section>

      {/* KHUNG PHẢI: Mọi quyết định của người dùng + bản nháp theo tab + tóm tắt thu gọn + Gửi duyệt dính đáy */}
      <section
        ref={rightPaneRef}
        aria-label="Kết quả bản nháp"
        className="flex flex-col bg-background lg:h-full lg:overflow-hidden"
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

          {hasStarted && !hasRightDecisionOrResult && (
            <div className="flex flex-1 flex-col items-center justify-center rounded-card border border-dashed border-input bg-surface px-4 py-8 text-center">
              <p className="text-section font-semibold text-foreground">Đang xử lý bài gốc…</p>
              <p className="mt-1 max-w-md text-caption text-muted-foreground">
                Khi có chủ đề cần chọn hoặc bản nháp sẵn sàng, nội dung sẽ hiện ngay tại đây.
              </p>
            </div>
          )}

          {fetchError && (
            <div className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-3.5">
              <Notice tone="action" title="Không lấy được nội dung từ link" description={fetchError} />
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

          {/* Điểm dừng 1 (Chọn chủ đề đăng bài): hiện ở đầu khung phải */}
          {showTopicChoice && (
            <TopicChoice
              options={topicOptions}
              selection={topicSelection}
              customTopic={customTopic}
              onSelect={setTopicSelection}
              onCustomTopicChange={setCustomTopic}
              onContinue={handleContinueWriteFromQuickCheck}
              continueDisabled={!canContinueQuickCheck}
              continueLabel={hasDrafts ? "Viết lại bản nháp" : "Tiếp tục viết bài"}
              busy={isPipelineBusy}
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

          {(drafts || writeError) && (
            <DraftsReview
              workspace={workspace}
              drafts={drafts}
              draftFlags={draftFlags}
              matrix={matrix}
              isWriting={isWriting}
              writeError={writeError}
              onRetryWrite={handleContinueWriteFromQuickCheck}
              reviews={reviews}
              isChecking={isChecking}
              reviewError={reviewError}
              onRetryReview={handleRetryReview}
              onShowManual={() => {
                setShowManual(true);
                setShowSummaryDrawer(true);
              }}
              showManual={showManual}
              submittedForApproval={submittedForApproval}
              onSubmitForApproval={() => setSubmittedForApproval(true)}
              hideSubmitFooter
              facts={facts ?? []}
              knowledgeUsed={knowledgeUsed}
              knowledgeSource={knowledgeSource}
              model={usedModel}
              reviewModel={reviewModel}
              reviewUsedFallback={reviewUsedFallback}
              topic={activeTopic}
            />
          )}

          {/* Mục thu gọn "Xem tóm tắt bài gốc" (mặc định đóng, mở khi bấm hoặc bấm "Sửa tóm tắt"; không lồng thẻ) */}
          {hasSummarySection && (
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                aria-expanded={showSummaryDrawer}
                onClick={() => setShowSummaryDrawer((prev) => !prev)}
                className="flex min-h-[2.5rem] w-full cursor-pointer items-center justify-between gap-2 rounded-control border border-border bg-surface px-3 py-2 text-left text-body font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>Xem tóm tắt bài gốc</span>
                <ChevronDownIcon open={showSummaryDrawer} />
              </button>

              {showSummaryDrawer && (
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

                  {facts && facts.length > 0 && (
                    <SegmentsReview
                      rows={segmentRows}
                      flags={segmentFlags}
                      isLoading={isAssessing}
                      error={assessError}
                      canAssess={selectedFacts.size > 0 && !isPipelineBusy}
                      onAssess={handleRetryAssess}
                      onChangeStatus={handleChangeSegmentStatus}
                      expertDraft={expertDraft}
                      onExpertDraftChange={setExpertDraft}
                      expertNote={expertNote}
                      onSaveExpertNote={handleSaveExpertNote}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Nút Gửi duyệt luôn nhìn thấy ở cuối khung phải */}
        {hasDrafts && (
          <div className="sticky bottom-11 z-10 shrink-0 border-t border-border bg-surface px-3 py-2.5 sm:px-4 lg:bottom-0">
            <div className="flex flex-col gap-1.5">
              <Button variant="primary" fullWidth onClick={() => setSubmittedForApproval(true)} disabled={!canSubmit}>
                {submittedForApproval ? "Đã gửi duyệt" : "Gửi duyệt"}
              </Button>

              {!isChecking && reviews && blockingCount > 0 && (
                <p role="status" className="text-caption text-state-action">
                  Còn {blockingCount} bài cần sửa trước khi gửi duyệt. Bấm &ldquo;Xem chi tiết&rdquo; trên thẻ bài để xem chỗ cần sửa.
                </p>
              )}

              {submittedForApproval && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-state-ok-bg px-3 py-1.5 text-caption font-semibold text-state-ok">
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
          </div>
        )}
      </section>
    </div>
  );
}
