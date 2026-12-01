"use client";

import { useRef, useState, useTransition } from "react";
import { useParams } from "next/navigation";
import { Badge, Button, Card, Field, Notice } from "@/components/ui";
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
} from "../actions";
import { DraftsReview } from "./DraftsReview";
import { FactsReview } from "./FactsReview";
import { SegmentsReview, type ExpertNote, type SegmentRow } from "./SegmentsReview";

/** Chưa có đăng nhập (C05): nhãn tạm cho người sửa. */
const CURRENT_EDITOR = "Bạn (chưa đăng nhập)";

/** Nguồn đã nhập (C07). Chưa lưu DB: giữ trong bộ nhớ trang cho tới khi Ngân gộp C04. */
interface SourceDraft {
  title: string;
  publisher: string;
  published_date: string;
  url: string;
  text: string;
  /** false khi trang đọc được không giống một bài viết (trang chủ, trang danh sách). */
  looks_like_article?: boolean;
  /** Ký hiệu chú thích (n) ↔ nguồn số liệu, ghép trước khi làm sạch (T9). */
  footnotes?: SourceFootnote[];
}

function looksLikeUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value.trim());
}

/** YYYY-MM-DD → DD/MM/YYYY để hiển thị. */
function formatDate(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return y && m && d ? `${d}/${m}/${y}` : ymd;
}

interface CreateContentFlowProps {
  data: DemoCreateFlow;
}

export function CreateContentFlow({ data }: CreateContentFlowProps) {
  const params = useParams<{ workspace: string }>();
  const workspace = typeof params?.workspace === "string" ? params.workspace : "";
  const [step, setStep] = useState<1 | 2>(1);
  const [mode, setMode] = useState<CreateMode>(data.defaultMode);
  const [sourceText, setSourceText] = useState<string>(data.defaultSourceValue);
  const [channels, setChannels] = useState<{
    facebook: boolean;
    instagram: boolean;
  }>({
    facebook: true,
    instagram: true,
  });
  const [showAllPoints, setShowAllPoints] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);

  const visiblePoints = showAllPoints
    ? data.keyPoints
    : data.keyPoints.slice(0, 4);

  function handleToggleChannel(key: "facebook" | "instagram") {
    setChannels((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const [isFetching, startFetching] = useTransition();
  const [fetchError, setFetchError] = useState<string>("");
  const [pastedText, setPastedText] = useState<string>("");
  const [source, setSource] = useState<SourceDraft | null>(null);
  const [manualDate, setManualDate] = useState<string>("");

  function goToReview() {
    setSubmitted(false);
    setStep(2);
  }

  function applyTextSource(text: string, base?: Partial<SourceDraft>) {
    const cleaned = cleanSourceText(text.trim());
    setSource({
      title: base?.title ?? "",
      publisher: base?.publisher ?? "",
      url: base?.url ?? "",
      published_date: base?.published_date || normalizeDate(cleaned.slice(0, 600)),
      text: cleaned,
      footnotes: extractFootnotes(text.trim()),
    });
  }

  function handleNextStep() {
    // Chế độ quảng bá chưa thuộc C07: giữ luồng mẫu như cũ.
    if (mode !== "news") return goToReview();

    setFetchError("");
    resetFacts();
    if (looksLikeUrl(sourceText)) {
      startFetching(async () => {
        const result = await fetchSourceAction(workspace, sourceText.trim());
        if (result.ok) {
          setSource(result.source);
        } else {
          setSource(null);
          setFetchError(result.error);
        }
      });
      return;
    }
    if (sourceText.trim()) applyTextSource(sourceText);
  }

  function handleUsePastedText() {
    if (!pastedText.trim()) return;
    setFetchError("");
    resetFacts();
    applyTextSource(pastedText, { url: looksLikeUrl(sourceText) ? sourceText.trim() : "" });
  }

  // Bước 1 (C08): dữ kiện giữ trong bộ nhớ trang; T3/T4: server lưu Source + Fact (lỗi lưu chỉ hiện cảnh báo).
  const [isExtracting, startExtracting] = useTransition();
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [factFlags, setFactFlags] = useState<FactFlag[]>([]);
  const [selectedFacts, setSelectedFacts] = useState<Set<string>>(new Set());
  const [extractError, setExtractError] = useState<StepError | null>(null);
  const [saveWarning, setSaveWarning] = useState<string | null>(null);
  /** T6: Source đã lưu ở bước 1, gửi kèm bước 3 để gắn bài với nguồn. */
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [manualDraft, setManualDraft] = useState<string>("");
  const [showManual, setShowManual] = useState<boolean>(false);

  // Mỗi lần đổi nguồn/ý đã chọn thì tăng số lượt; kết quả Gemini trả về muộn của lượt cũ bị bỏ qua.
  const extractRun = useRef(0);
  const assessRun = useRef(0);
  /** Lượt trích dữ kiện đang chờ Gemini (-1 = không có). */
  const extractPending = useRef(-1);

  /** Đổi nguồn thì bỏ dữ kiện cũ, để không dùng nhầm dữ kiện của bài khác. */
  function resetFacts() {
    extractRun.current += 1;
    setFacts(null);
    setFactFlags([]);
    setSelectedFacts(new Set());
    setExtractError(null);
    setSaveWarning(null);
    setSourceId(null);
    resetSegments();
  }

  // Bước 2 (C10): bảng tệp giữ trong bộ nhớ trang cho tới khi Ngân gộp C04.
  const [isAssessing, startAssessing] = useTransition();
  const [segmentRows, setSegmentRows] = useState<SegmentRow[] | null>(null);
  const [segmentFlags, setSegmentFlags] = useState<SegmentFlag[]>([]);
  const [assessError, setAssessError] = useState<StepError | null>(null);
  const [expertDraft, setExpertDraft] = useState<string>("");
  const [expertNote, setExpertNote] = useState<ExpertNote | null>(null);

  function resetSegments() {
    assessRun.current += 1;
    setSegmentRows(null);
    setSegmentFlags([]);
    setAssessError(null);
    resetDrafts();
  }

  // Bước 3 + 4 (T13): bản nháp và cờ giữ trong bộ nhớ trang (chưa lưu Variant, Check — chờ C04).
  const [isWriting, startWriting] = useTransition();
  const [isChecking, startChecking] = useTransition();
  const [drafts, setDrafts] = useState<VariantDraft[] | null>(null);
  const [draftFlags, setDraftFlags] = useState<VariantFlag[]>([]);
  const [matrix, setMatrix] = useState<VariantMatrix | null>(null);
  const [writeError, setWriteError] = useState<StepError | null>(null);
  const [reviews, setReviews] = useState<DraftReview[] | null>(null);
  const [reviewError, setReviewError] = useState<StepError | null>(null);
  const [draftSaveWarning, setDraftSaveWarning] = useState<string | null>(null);
  const writeRun = useRef(0);
  /** T20: thời gian từng lần gọi Gemini của lần chạy gần nhất mỗi bước, hiện một dòng nhỏ để người chạy chụp lại. */
  const [timings, setTimings] = useState<StepTiming[]>([]);
  function recordTimings(step: StepName, list: StepTiming[] | undefined) {
    setTimings((prev) => [...prev.filter((t) => t.step !== step), ...(list ?? [])]);
  }
  /** T7: id Variant đã lưu ở lần viết gần nhất, để "Thử lại" bước 4 vẫn lưu cờ đúng bản. */
  const savedVariantIds = useRef<string[] | null>(null);

  /** Đổi dữ kiện, bảng tệp hay góp ý thì bản nháp cũ không còn đúng. */
  function resetDrafts() {
    writeRun.current += 1;
    setDrafts(null);
    setDraftFlags([]);
    setMatrix(null);
    setWriteError(null);
    setReviews(null);
    setReviewError(null);
    setDraftSaveWarning(null);
    savedVariantIds.current = null;
  }

  function chosenFacts(): Fact[] {
    return (facts ?? []).filter((f) => selectedFacts.has(f.id));
  }

  function sourceInfo() {
    return {
      title: source?.title ?? "",
      publisher: source?.publisher ?? "",
      published_date: source?.published_date ?? "",
      url: source?.url ?? "",
    };
  }

  function runReview(list: VariantDraft[], flags: VariantFlag[], run: number, variantIds: string[] | null) {
    setReviewError(null);
    startChecking(async () => {
      const result = await reviewDraftsAction({
        workspace,
        facts: chosenFacts(),
        source: sourceInfo(),
        sourceText: source?.text ?? "",
        variants: list,
        variantFlags: flags,
        ...(variantIds ? { variantIds } : {}),
      });
      if (run !== writeRun.current) return;
      recordTimings("step4", result.timings);
      if (result.ok) {
        setReviews(result.reviews);
        if (result.saveWarning) setDraftSaveWarning(result.saveWarning);
      } else setReviewError(result);
    });
  }

  function runWrite() {
    const run = ++writeRun.current;
    setDrafts(null);
    setReviews(null);
    setWriteError(null);
    setReviewError(null);
    setDraftSaveWarning(null);
    startWriting(async () => {
      const result = await generateVariantsAction({
        workspace,
        facts: chosenFacts(),
        // Bảng tệp người dùng đã xác nhận (kể cả trạng thái đã sửa); server bỏ trường thừa khi kiểm bằng zod.
        segments: segmentRows ?? [],
        channels: (["facebook", "instagram"] as const).filter((c) => channels[c]),
        source: sourceInfo(),
        sourceText: source?.text ?? "",
        expertNote: expertNote?.text,
        sourceId,
      });
      if (run !== writeRun.current) return;
      recordTimings("step3", result.timings);
      if (!result.ok) {
        setWriteError(result);
        return;
      }
      setDrafts(result.variants);
      setDraftFlags(result.flags);
      setMatrix(result.matrix);
      if (result.saveWarning) setDraftSaveWarning(result.saveWarning);
      savedVariantIds.current = result.variantIds;
      // Bước 4 là một lần gọi riêng (mỗi bước có thể chờ lâu; gộp chung có thể vượt maxDuration của trang).
      runReview(result.variants, result.flags, run, result.variantIds);
    });
  }

  function runAssess() {
    if (!facts) return;
    const chosen = facts.filter((f) => selectedFacts.has(f.id));
    const run = ++assessRun.current;
    setAssessError(null);
    startAssessing(async () => {
      const result = await assessSegmentsAction({
        workspace,
        facts: chosen,
        source: { title: source?.title, url: source?.url },
      });
      if (run !== assessRun.current) return;
      recordTimings("step2", result.timings);
      if (result.ok) {
        setSegmentRows(result.segments);
        setSegmentFlags(result.flags);
      } else {
        setAssessError(result);
      }
    });
  }

  function handleChangeSegmentStatus(segmentId: string, status: SegmentStatus) {
    resetDrafts();
    const stamp = { by: CURRENT_EDITOR, at: new Date().toISOString() };
    setSegmentRows((prev) =>
      prev ? prev.map((r) => (r.segment_id === segmentId ? { ...r, status, edited: stamp } : r)) : prev,
    );
  }

  function handleSaveExpertNote() {
    const text = expertDraft.trim();
    if (!text) return;
    resetDrafts();
    setExpertNote({ text, by: CURRENT_EDITOR, at: new Date().toISOString() });
  }

  function runExtract(src: SourceDraft) {
    const run = ++extractRun.current;
    extractPending.current = run;
    setExtractError(null);
    startExtracting(async () => {
      const result = await extractFactsAction({ workspace, text: src.text, url: src.url, footnotes: src.footnotes ?? [] });
      if (extractPending.current === run) extractPending.current = -1;
      if (run !== extractRun.current) return;
      recordTimings("step1", result.timings);
      if (result.ok) {
        setFacts(result.facts);
        setFactFlags(result.flags);
        setSelectedFacts(new Set(result.facts.map((f) => f.id)));
        setSaveWarning(result.saveWarning ?? null);
        setSourceId(result.sourceId);
      } else {
        setExtractError(result);
      }
    });
  }

  function handleToggleFact(id: string) {
    // Đổi ý đã chọn thì đánh giá tệp cũ không còn đúng.
    resetSegments();
    setSelectedFacts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleConfirmSource() {
    if (!source) return goToReview();
    const confirmed = !source.published_date && manualDate ? { ...source, published_date: manualDate } : source;
    setSource(confirmed);
    goToReview();
    // Không gọi lại Gemini nếu đã có dữ kiện cho nguồn này, hoặc lần gọi trước còn đang chạy.
    if (!facts && extractPending.current !== extractRun.current) runExtract(confirmed);
  }

  function handleBack() {
    setSubmitted(false);
    setStep(1);
  }

  /** Chế độ Báo tin mới có nguồn thật → luồng thật (T13); chế độ khác giữ luồng mẫu. */
  const isRealFlow = mode === "news" && !!source;
  /** Luồng thật chỉ viết được khi đã có dữ kiện và chọn ít nhất 1 ý; chưa đủ thì khóa nút, không rơi về thông báo mẫu. */
  const canWriteReal = isRealFlow && !!facts && selectedFacts.size > 0;

  function handleConfirmWrite() {
    if (isRealFlow) {
      if (canWriteReal) runWrite();
      return;
    }
    setSubmitted(true);
  }

  if (step === 1) {
    return (
      <div className="flex flex-col gap-6">
        <Card title="Bạn muốn đăng gì?">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode("news")}
              aria-pressed={mode === "news"}
              className={[
                "flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded-control border p-4 text-left transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                mode === "news"
                  ? "border-primary bg-primary-soft text-brand-dark"
                  : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
              ].join(" ")}
            >
              <span className="text-body font-semibold">
                Báo tin mới (viết đúng theo bài gốc)
              </span>
              <span className="mt-1 text-caption text-muted-foreground">
                Giữ sát thông tin, ngày công bố và nguồn chính thức.
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode("promo")}
              aria-pressed={mode === "promo"}
              className={[
                "flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded-control border p-4 text-left transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                mode === "promo"
                  ? "border-primary bg-primary-soft text-brand-dark"
                  : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
              ].join(" ")}
            >
              <span className="text-body font-semibold">
                Quảng bá, khuyến mãi
              </span>
              <span className="mt-1 text-caption text-muted-foreground">
                Giới thiệu ưu đãi, thời gian áp dụng và cách đăng ký.
              </span>
            </button>
          </div>

          <div className="mt-6">
            <Field
              id="source-input"
              as="textarea"
              label={
                mode === "news"
                  ? "Link bài gốc hoặc nội dung muốn báo tin"
                  : "Nội dung muốn quảng bá, khuyến mãi"
              }
              hint="Mẫu giao diện đang điền sẵn nội dung minh họa theo thương hiệu."
              textareaProps={{
                rows: 4,
                value: sourceText,
                placeholder: data.sourcePlaceholder,
                onChange: (event) => {
                  setSourceText(event.target.value);
                  setSource(null);
                  setFetchError("");
                  resetFacts();
                },
              }}
            />
          </div>

          <div className="mt-6">
            <p className="text-body font-semibold text-foreground">
              Chọn kênh sẽ đăng
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                htmlFor="channel-facebook"
                className={[
                  "flex min-h-[52px] cursor-pointer items-center gap-3 rounded-control border px-4 py-3 text-body font-semibold transition-colors",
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
                  "flex min-h-[52px] cursor-pointer items-center gap-3 rounded-control border px-4 py-3 text-body font-semibold transition-colors",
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
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <Button variant="primary" onClick={handleNextStep} disabled={isFetching}>
              {isFetching ? "Đang đọc bài gốc…" : "Viết bài giúp tôi"}
            </Button>
          </div>
        </Card>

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
                  rows: 8,
                  value: pastedText,
                  onChange: (event) => setPastedText(event.target.value),
                }}
              />
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="primary" onClick={handleUsePastedText} disabled={!pastedText.trim()}>
                Dùng nội dung này
              </Button>
            </div>
          </Card>
        )}

        {source && (
          <Card title="Bài gốc đã đọc" description="Kiểm tra lại thông tin nguồn trước khi viết.">
            <dl className="grid grid-cols-1 gap-2 text-body sm:grid-cols-[160px_1fr]">
              <dt className="font-semibold text-foreground">Tiêu đề</dt>
              <dd className="text-foreground">{source.title || "Chưa rõ"}</dd>
              <dt className="font-semibold text-foreground">Nơi đăng</dt>
              <dd className="text-foreground">{source.publisher || "Chưa rõ"}</dd>
              <dt className="font-semibold text-foreground">Ngày công bố</dt>
              <dd className="text-foreground">
                {source.published_date ? formatDate(source.published_date) : "Chưa rõ"}
              </dd>
              <dt className="font-semibold text-foreground">Độ dài nội dung</dt>
              <dd className="text-foreground">{source.text.length.toLocaleString("vi-VN")} ký tự</dd>
            </dl>

            {source.looks_like_article === false && (
              <div className="mt-4">
                <Notice
                  tone="action"
                  title="Trang này có thể không phải một bài viết"
                  description="Link có thể dẫn tới trang chủ hoặc trang danh sách. Hãy kiểm tra lại link, hoặc dán nội dung bài gốc."
                />
              </div>
            )}

            {!source.published_date && (
              <div className="mt-4 flex flex-col gap-3">
                <Notice
                  tone="waiting"
                  title="Không tìm thấy ngày công bố"
                  description='Nhập ngày tay nếu bạn biết. Bỏ qua thì bài công khai sẽ ghi "chưa rõ ngày".'
                />
                <Field
                  id="source-date"
                  label="Ngày công bố"
                  inputProps={{
                    type: "date",
                    value: manualDate,
                    onChange: (event) => setManualDate(event.target.value),
                  }}
                />
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <Button variant="primary" onClick={handleConfirmSource}>
                Đúng rồi, tiếp tục
              </Button>
            </div>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-section font-semibold text-foreground">
          Kiểm tra nhanh trước khi viết
        </h2>
        <p className="mt-1 text-caption text-muted-foreground">
          Xem lại các ý chính rút ra và nhóm khách phù hợp trước khi tạo bản
          nháp.
        </p>
      </div>

      {saveWarning ? (
        <p role="status" className="text-caption text-muted-foreground">
          {saveWarning}
        </p>
      ) : null}

      {mode === "news" && source ? (
        <FactsReview
          facts={facts}
          flags={factFlags}
          selected={selectedFacts}
          onToggle={handleToggleFact}
          isLoading={isExtracting}
          error={extractError}
          onRetry={() => runExtract(source)}
          manualDraft={manualDraft}
          onManualDraftChange={setManualDraft}
          showManual={showManual}
          onShowManual={() => setShowManual(true)}
        />
      ) : (
        <Card
          title="Bài gốc nói gì?"
          description={`Đang hiển thị ${visiblePoints.length} trong ${data.keyPoints.length} ý chính.`}
        >
          <ul className="flex flex-col gap-3">
            {visiblePoints.map((point, index) => (
              <li
                key={point}
                className="rounded-control border border-border bg-background px-4 py-3 text-body text-foreground"
              >
                <span className="font-semibold text-brand-dark">
                  Ý {index + 1}:{" "}
                </span>
                {point}
              </li>
            ))}
          </ul>

          <div className="mt-4">
            <Button
              variant="secondary"
              onClick={() => setShowAllPoints((prev) => !prev)}
            >
              {showAllPoints ? "Thu gọn còn 4 ý" : "Xem cả 9 ý"}
            </Button>
          </div>
        </Card>
      )}

      {mode === "news" && source ? (
        facts && facts.length > 0 && (
          <SegmentsReview
            rows={segmentRows}
            flags={segmentFlags}
            isLoading={isAssessing}
            error={assessError}
            canAssess={selectedFacts.size > 0 && !isAssessing}
            onAssess={runAssess}
            onChangeStatus={handleChangeSegmentStatus}
            expertDraft={expertDraft}
            onExpertDraftChange={setExpertDraft}
            expertNote={expertNote}
            onSaveExpertNote={handleSaveExpertNote}
          />
        )
      ) : (
        <Card title="Gửi riêng cho nhóm nào?">
          <div className="flex flex-col gap-3">
            {data.customerGroups.map((group) => (
              <div
                key={group.id}
                className="rounded-control border border-border bg-background p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-body font-semibold text-foreground">
                    {group.name}
                  </p>
                  <Badge
                    tone={group.tone}
                    icon={group.tone === "ok" ? "✓" : "⏳"}
                    label={group.status}
                  />
                </div>
                <p className="mt-2 text-caption text-muted-foreground">
                  {group.reason}
                </p>
                {group.expertReply && (
                  <div className="mt-3 rounded-control border border-state-waiting-border bg-state-waiting-bg px-4 py-3 text-caption text-state-waiting">
                    <span className="font-semibold">Góp ý của người phụ trách: </span>
                    {group.expertReply}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {canWriteReal && (drafts || isWriting || writeError) && (
        <>
          {draftSaveWarning ? (
            <p role="status" className="text-caption text-muted-foreground">
              {draftSaveWarning}
            </p>
          ) : null}
          <DraftsReview
            drafts={drafts}
            draftFlags={draftFlags}
            matrix={matrix}
            isWriting={isWriting}
            writeError={writeError}
            onRetryWrite={runWrite}
            reviews={reviews}
            isChecking={isChecking}
            reviewError={reviewError}
            onRetryReview={() =>
              drafts && runReview(drafts, draftFlags, writeRun.current, savedVariantIds.current)
            }
            onShowManual={() => setShowManual(true)}
            showManual={showManual}
          />
        </>
      )}

      {timings.length > 0 ? (
        <p className="text-caption text-muted-foreground" data-testid="gemini-timings">
          Thời gian gọi Gemini: {formatTimings(timings)}
        </p>
      ) : null}

      {submitted && (
        <Notice
          tone="ok"
          title="Đã ghi nhận yêu cầu viết bài"
          description="Mẫu giao diện đã ghi nhận lựa chọn của bạn trên trình duyệt, chưa nối dữ liệu thật."
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" onClick={handleBack}>
          Quay lại
        </Button>
        <Button
          variant="primary"
          onClick={handleConfirmWrite}
          disabled={isWriting || isChecking || isExtracting || isAssessing || (isRealFlow && !canWriteReal)}
        >
          {isWriting ? "Đang viết bài…" : isChecking ? "Đang kiểm tra…" : drafts ? "Viết lại" : "Đúng rồi, viết bài"}
        </Button>
      </div>
    </div>
  );
}
