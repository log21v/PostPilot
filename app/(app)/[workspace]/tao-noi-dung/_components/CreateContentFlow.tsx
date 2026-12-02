"use client";
// MT-P1 (D45, D46, D48): 1 nút "Viết bài" + thanh tiến độ 9 giai đoạn thật + 2 điểm dừng + Báo cáo cách làm bài.
import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Button, Card, Field, Notice } from "@/components/ui";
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
import type { CreateMode, DemoCreateFlow } from "../../_demo/data";
import {
  assessSegmentsAction,
  extractFactsAction,
  fetchSourceAction,
  generateVariantsAction,
  reviewDraftsAction,
  type KnowledgeReference,
} from "../actions";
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

interface CreateContentFlowProps {
  data: DemoCreateFlow;
}

export function CreateContentFlow({ data }: CreateContentFlowProps) {
  const params = useParams<{ workspace: string }>();
  const workspace = typeof params?.workspace === "string" ? params.workspace : "";

  const [mode, setMode] = useState<CreateMode>(data.defaultMode);
  const [sourceText, setSourceText] = useState<string>(data.defaultSourceValue);
  const [channels, setChannels] = useState<{ facebook: boolean; instagram: boolean; email: boolean }>({
    facebook: true,
    instagram: true,
    email: false,
  });

  // Trạng thái luồng mẫu cho chế độ quảng bá (giữ nguyên ngoài phạm vi MT-P1).
  const [promoStep, setPromoStep] = useState<1 | 2>(1);
  const [showAllPoints, setShowAllPoints] = useState<boolean>(false);
  const [promoSubmitted, setPromoSubmitted] = useState<boolean>(false);

  // Trạng thái thanh tiến độ 9 giai đoạn và 2 điểm dừng.
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [stages, setStages] = useState<PipelineStage[]>(createInitialStages);
  const [quickCheckState, setQuickCheckState] = useState<"idle" | "paused" | "passed">("idle");
  const [quickCheckNote, setQuickCheckNote] = useState<string>("");
  const [draftReviewState, setDraftReviewState] = useState<"idle" | "ready">("idle");
  const [showQuickCheckEditor, setShowQuickCheckEditor] = useState<boolean>(false);

  // Dữ liệu nguồn + fallback khi tải link lỗi.
  const [source, setSource] = useState<SourceDraft | null>(null);
  const [fetchError, setFetchError] = useState<string>("");
  const [pastedText, setPastedText] = useState<string>("");

  // Bước 1: dữ kiện.
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [factFlags, setFactFlags] = useState<FactFlag[]>([]);
  const [selectedFacts, setSelectedFacts] = useState<Set<string>>(new Set());
  const [extractError, setExtractError] = useState<StepError | null>(null);
  const [saveWarning, setSaveWarning] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [manualDraft, setManualDraft] = useState<string>("");
  const [showManual, setShowManual] = useState<boolean>(false);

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
  /** T20: thời gian từng lần gọi Gemini của lần chạy gần nhất mỗi bước, hiện một dòng nhỏ để người chạy chụp lại. */
  const [timings, setTimings] = useState<StepTiming[]>([]);
  function recordTimings(step: StepName, list: StepTiming[] | undefined) {
    setTimings((prev) => [...prev.filter((t) => t.step !== step), ...(list ?? [])]);
  }
  /** T7: id Variant đã lưu ở lần viết gần nhất, để "Thử lại" bước 4 vẫn lưu cờ đúng bản. */
  const savedVariantIds = useRef<string[] | null>(null);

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
    setShowQuickCheckEditor(false);
    setStages(createInitialStages());
  }

  function selectedChannels(): ("facebook" | "instagram" | "email")[] {
    return (["facebook", "instagram", "email"] as const).filter((c) => channels[c]);
  }

  function handleToggleChannel(key: "facebook" | "instagram" | "email") {
    setChannels((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function runReviewStep(
    run: number,
    src: SourceDraft,
    chosen: Fact[],
    list: VariantDraft[],
    flags: VariantFlag[],
    variantIds: string[] | null,
  ) {
    setReviewError(null);
    setReviewModel("");
    setReviewUsedFallback(false);
    setIsChecking(true);
    setStage("check_platform", { status: "running", summary: "Đang kiểm tra quy cách nền tảng…" });
    setStage("check_sensitive", { status: "running", summary: "Đang kiểm tra nội dung và từ ngữ nhạy cảm…" });

    const res = await reviewDraftsAction({
      workspace,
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
    noteText?: string,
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
      facts: chosen,
      segments,
      channels: selectedChannels(),
      source: {
        title: src.title,
        publisher: src.publisher,
        published_date: src.published_date,
        url: src.url,
      },
      sourceText: src.text,
      expertNote: noteText,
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
    await runReviewStep(run, src, chosen, writeRes.variants, writeRes.flags, writeRes.variantIds);
  }

  async function executeFromSource(run: number, resolvedSource: SourceDraft) {
    setSource(resolvedSource);

    // Bước 1: Tóm tắt / trích dữ kiện (extractFactsAction).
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

    setStage("extract_facts", {
      status: "done",
      summary:
        extractRes.facts.length > 0
          ? `Đã rút ${extractRes.facts.length} ý chính kèm câu trích gốc.`
          : "Không rút được ý chính nào từ nội dung nguồn.",
    });

    // Kiểm tra điểm dừng 1 nếu không rút được ý nào.
    if (extractRes.facts.length === 0) {
      setQuickCheckState("paused");
      setQuickCheckNote("Không rút được ý chính nào từ bài gốc. Hãy kiểm tra lại nguồn hoặc tự soạn tay.");
      setShowQuickCheckEditor(true);
      setStage("assess_segments", { status: "paused", summary: "Chờ có ít nhất 1 ý chính để phân nhóm khách." });
      return;
    }

    // Vạch RAG thực tế chạy cùng bước viết bài (Server Action bước 3), ghi rõ để không giả tiến độ.
    setStage("retrieve_rag", {
      status: "pending",
      summary: "Sẽ chạy cùng bước viết bài (dữ liệu mẫu).",
    });

    // Bước 2: Xác định tệp khách (assessSegmentsAction).
    setIsAssessing(true);
    setStage("assess_segments", { status: "running", summary: "Đang đánh giá mức áp dụng cho từng nhóm khách…" });

    const assessRes = await assessSegmentsAction({
      workspace,
      facts: extractRes.facts,
      source: { title: updatedSource.title, url: updatedSource.url },
    });

    if (run !== pipelineRun.current) return;
    setIsAssessing(false);
    recordTimings("step2", assessRes.timings);

    if (!assessRes.ok) {
      setAssessError(assessRes);
      setStage("assess_segments", { status: "error", summary: assessRes.error });
      return;
    }

    setSegmentRows(assessRes.segments);
    setSegmentFlags(assessRes.flags);
    setUsedModel(assessRes.model);

    const decision = evaluateQuickCheckStop(extractRes.facts, assessRes.segments);
    setStage("assess_segments", {
      status: "done",
      summary: `Đã đánh giá ${assessRes.segments.length} nhóm khách (${decision.unclearSegmentIds.length} nhóm Chưa rõ).`,
    });

    // Điểm dừng 1: chỉ dừng khi có nhóm "unclear" (hoặc 0 ý chính đã xử lý ở trên).
    if (decision.pause) {
      setQuickCheckState("paused");
      setQuickCheckNote(
        `Có ${decision.unclearSegmentIds.length} nhóm khách ở trạng thái Chưa rõ. Hãy xem lại hoặc bổ sung góp ý rồi bấm "Tiếp tục viết bài".`,
      );
      setShowQuickCheckEditor(true);
      return;
    }

    setQuickCheckState("passed");
    setQuickCheckNote("");
    setShowQuickCheckEditor(false);

    // Đủ điều kiện → chạy thẳng bước 3 (viết) rồi bước 4 (kiểm) tới Điểm dừng 2.
    await runWriteAndReview(run, updatedSource, extractRes.facts, assessRes.segments, extractRes.sourceId, expertNote?.text);
  }

  async function handleStartWrite() {
    if (mode !== "news") {
      setPromoSubmitted(false);
      setPromoStep(2);
      return;
    }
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

    const run = ++pipelineRun.current;
    setIsPipelineBusy(true);
    setQuickCheckState("passed");
    setQuickCheckNote("");
    setShowQuickCheckEditor(false);
    try {
      await runWriteAndReview(run, source, chosen, segmentRows ?? [], sourceId, expertNote?.text);
    } finally {
      if (run === pipelineRun.current) setIsPipelineBusy(false);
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
      await runReviewStep(run, source, chosen, drafts, draftFlags, savedVariantIds.current);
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

  // Luồng mẫu chế độ quảng bá (giữ nguyên cho tới khi làm chế độ quảng bá).
  if (mode === "promo" && promoStep === 2) {
    const visiblePoints = showAllPoints ? data.keyPoints : data.keyPoints.slice(0, 4);
    return (
      <div className="flex flex-col gap-6">
        <Card
          title="Nội dung quảng bá mẫu"
          description={`Đang hiển thị ${visiblePoints.length} trong ${data.keyPoints.length} ý chính.`}
        >
          <ul className="flex flex-col gap-3">
            {visiblePoints.map((point, index) => (
              <li
                key={point}
                className="rounded-control border border-border bg-background px-4 py-3 text-body text-foreground"
              >
                <span className="font-semibold text-brand-dark">Ý {index + 1}: </span>
                {point}
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Button variant="secondary" onClick={() => setShowAllPoints((p) => !p)}>
              {showAllPoints ? "Thu gọn còn 4 ý" : `Xem cả ${data.keyPoints.length} ý`}
            </Button>
          </div>
        </Card>

        {promoSubmitted && (
          <Notice
            tone="ok"
            title="Đã ghi nhận yêu cầu viết bài"
            description="Mẫu giao diện quảng bá đã ghi nhận lựa chọn trên trình duyệt."
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" onClick={() => setPromoStep(1)}>
            Quay lại
          </Button>
          <Button variant="primary" onClick={() => setPromoSubmitted(true)}>
            Viết bài
          </Button>
        </div>
      </div>
    );
  }

  const canContinueQuickCheck = !!source && !!facts && selectedFacts.size > 0 && !isPipelineBusy;
  const isAtStop1 = (showQuickCheckEditor || !!extractError || !!assessError) && mode === "news" && !!source;
  const isAtStop2 = mode === "news" && draftReviewState === "ready" && !!drafts && drafts.length > 0 && !isAtStop1;

  const quickCheckInstruction =
    facts && facts.length === 0
      ? "Chưa rút được ý nào từ bài gốc. Hãy sửa lại nội dung nguồn hoặc tự soạn tay."
      : quickCheckState === "paused" && quickCheckNote
        ? quickCheckNote
        : "Xem lại ý chính và nhóm khách bạn muốn dùng, rồi bấm Tiếp tục viết bài.";

  return (
    <div className="flex flex-col gap-4">
      <Card title="Nhập bài gốc và chọn kênh">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode("news")}
            aria-pressed={mode === "news"}
            className={[
              "flex min-h-[3.25rem] cursor-pointer flex-col items-start justify-center rounded-control border p-3.5 text-left transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              mode === "news"
                ? "border-primary bg-primary-soft text-brand-dark"
                : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
            ].join(" ")}
          >
            <span className="text-body font-semibold">Báo tin mới (viết đúng theo bài gốc)</span>
            <span className="mt-1 text-caption text-muted-foreground">
              Giữ sát thông tin, ngày công bố và nguồn chính thức.
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode("promo")}
            aria-pressed={mode === "promo"}
            className={[
              "flex min-h-[3.25rem] cursor-pointer flex-col items-start justify-center rounded-control border p-3.5 text-left transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              mode === "promo"
                ? "border-primary bg-primary-soft text-brand-dark"
                : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
            ].join(" ")}
          >
            <span className="text-body font-semibold">Quảng bá, khuyến mãi</span>
            <span className="mt-1 text-caption text-muted-foreground">
              Giới thiệu ưu đãi, thời gian áp dụng và cách đăng ký.
            </span>
          </button>
        </div>

        <div className="mt-4">
          <Field
            id="source-input"
            as="textarea"
            label={
              mode === "news"
                ? "Link bài gốc hoặc nội dung muốn báo tin"
                : "Nội dung muốn quảng bá, khuyến mãi"
            }
            hint="Dán link bài viết công khai hoặc dán trực tiếp đoạn nội dung chính."
            textareaProps={{
              rows: 4,
              value: sourceText,
              placeholder: data.sourcePlaceholder,
              onChange: (event) => setSourceText(event.target.value),
            }}
          />
        </div>

        <div className="mt-4">
          <p className="text-body font-semibold text-foreground">Chọn kênh sẽ đăng</p>
          <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label
              htmlFor="channel-facebook"
              className={[
                "flex min-h-[3.25rem] cursor-pointer items-center gap-3 rounded-control border px-3.5 py-2.5 text-body font-semibold transition-colors",
                channels.facebook
                  ? "border-primary bg-primary-soft text-brand-dark"
                  : "border-input bg-surface text-foreground",
              ].join(" ")}
            >
              <input
                id="channel-facebook"
                type="checkbox"
                checked={channels.facebook}
                onChange={() => handleToggleChannel("facebook")}
                className="h-5 w-5 accent-primary"
              />
              <span>Facebook</span>
            </label>

            <label
              htmlFor="channel-instagram"
              className={[
                "flex min-h-[3.25rem] cursor-pointer items-center gap-3 rounded-control border px-3.5 py-2.5 text-body font-semibold transition-colors",
                channels.instagram
                  ? "border-primary bg-primary-soft text-brand-dark"
                  : "border-input bg-surface text-foreground",
              ].join(" ")}
            >
              <input
                id="channel-instagram"
                type="checkbox"
                checked={channels.instagram}
                onChange={() => handleToggleChannel("instagram")}
                className="h-5 w-5 accent-primary"
              />
              <span>Instagram</span>
            </label>

            <label
              htmlFor="channel-email"
              className={[
                "flex min-h-[3.25rem] cursor-pointer items-center gap-3 rounded-control border px-3.5 py-2.5 text-body font-semibold transition-colors",
                channels.email
                  ? "border-primary bg-primary-soft text-brand-dark"
                  : "border-input bg-surface text-foreground",
              ].join(" ")}
            >
              <input
                id="channel-email"
                type="checkbox"
                checked={channels.email}
                onChange={() => handleToggleChannel("email")}
                className="h-5 w-5 accent-primary"
              />
              <span>Email</span>
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          {facts && (
            <Button
              variant="secondary"
              onClick={() => setShowQuickCheckEditor((prev) => !prev)}
              disabled={isPipelineBusy}
            >
              {showQuickCheckEditor ? "Ẩn phần sửa tóm tắt" : "Sửa tóm tắt"}
            </Button>
          )}
          <Button
            variant={isAtStop1 || isAtStop2 ? "secondary" : "primary"}
            onClick={handleStartWrite}
            disabled={isPipelineBusy || !sourceText.trim() || selectedChannels().length === 0}
          >
            {isPipelineBusy ? "Đang viết bài…" : drafts ? "Viết lại" : "Viết bài"}
          </Button>
        </div>
      </Card>

      {hasStarted && mode === "news" && (
        <PipelineProgress
          stages={stages}
          quickCheckState={quickCheckState}
          quickCheckNote={quickCheckNote}
          draftReviewState={draftReviewState}
        />
      )}

      {fetchError && (
        <Card title="Không đọc được link">
          <Notice tone="action" title="Không lấy được nội dung từ link" description={fetchError} />
          <div className="mt-4">
            <Field
              id="source-paste"
              as="textarea"
              label="Dán nội dung bài gốc"
              hint="Mở bài gốc, chép toàn bộ nội dung chính rồi dán vào đây."
              textareaProps={{
                rows: 6,
                value: pastedText,
                onChange: (event) => setPastedText(event.target.value),
              }}
            />
          </div>
          <div className="mt-4 flex justify-end">
            <Button variant="primary" onClick={handleUsePastedText} disabled={!pastedText.trim() || isPipelineBusy}>
              Dùng nội dung này để viết bài
            </Button>
          </div>
        </Card>
      )}

      {saveWarning && (
        <p role="status" className="text-caption text-muted-foreground">
          {saveWarning}
        </p>
      )}

      {/* Điểm dừng 1 (Kiểm tra nhanh): một câu nói rõ cần bạn làm gì, một nút chính. */}
      {isAtStop1 && (
        <section aria-label="Kiểm tra nhanh" className="flex flex-col gap-5">
          <div>
            <h2 className="text-section font-semibold text-foreground">Kiểm tra nhanh</h2>
            <p className="mt-1 text-body text-muted-foreground">{quickCheckInstruction}</p>
          </div>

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

          {facts && facts.length > 0 && (
            <Button
              variant="primary"
              fullWidth
              onClick={handleContinueWriteFromQuickCheck}
              disabled={!canContinueQuickCheck}
            >
              {drafts ? "Viết lại bản nháp" : "Tiếp tục viết bài"}
            </Button>
          )}
        </section>
      )}

      {/* Điểm dừng 2 (Xem lại bản nháp): hai thẻ bài (Facebook, Instagram) + 1 nút lớn Gửi duyệt. */}
      {mode === "news" && (drafts || writeError) && (
        <div className="flex flex-col gap-4">
          {draftSaveWarning && (
            <p role="status" className="text-caption text-muted-foreground">
              {draftSaveWarning}
            </p>
          )}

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
            onShowManual={() => setShowManual(true)}
            showManual={showManual}
            submittedForApproval={submittedForApproval}
            onSubmitForApproval={() => setSubmittedForApproval(true)}
            facts={facts ?? []}
            knowledgeUsed={knowledgeUsed}
            knowledgeSource={knowledgeSource}
            model={usedModel}
            reviewModel={reviewModel}
            reviewUsedFallback={reviewUsedFallback}
          />
        </div>
      )}

      {timings.length > 0 ? (
        <p className="text-caption text-muted-foreground" data-testid="gemini-timings">
          Thời gian gọi Gemini: {formatTimings(timings)}
        </p>
      ) : null}
    </div>
  );
}
