"use client";
// MT-P1 (D45, D48): Báo cáo cách làm bài tối đa 3 dòng chữ thường ngày; chi tiết ẩn sau "Xem chi tiết".
import { useState } from "react";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import type { Fact } from "@/lib/pipeline/extractFacts";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import type { KnowledgeReference } from "../actions";
import type { FlagQueueStatus } from "./aiFixQueue";
import { buildDraftReportLines } from "./draftSummary";
import { FlagCard } from "./FlagCard";
import { sortFlagsBySeverity } from "./flagHighlightLogic";
import { InfoTooltip } from "./InfoTooltip";

export interface DraftReportProps {
  draft: VariantDraft;
  facts: readonly Fact[];
  knowledgeUsed: readonly KnowledgeReference[];
  knowledgeSource: "db" | "demo";
  review?: DraftReview;
  model: string;
  reviewModel?: string;
  reviewUsedFallback?: boolean;
  topic?: string;
  /** Đợt B2: thao tác ✓ / ✕ cho từng cảnh báo trong Xem chi tiết. */
  onAcceptFlag?: (flag: CheckFlag) => void;
  onDismissFlag?: (flag: CheckFlag) => void;
  flagActionBusy?: boolean;
  getFlagQueueStatus?: (flag: CheckFlag) => FlagQueueStatus | null;
  dismissedCount?: number;
  onRestoreDismissed?: () => void;
}

const DOC_TYPE_LABELS: Record<KnowledgeReference["doc_type"], string> = {
  brand_guide: "Hướng dẫn thương hiệu",
  brief: "Tài liệu chiến dịch",
  sample_post: "Bài mẫu giọng văn",
  faq: "Câu hỏi thường gặp",
};

export function DraftReport({
  draft,
  facts,
  knowledgeUsed,
  knowledgeSource,
  review,
  model,
  reviewModel = "",
  reviewUsedFallback = false,
  topic = "",
  onAcceptFlag,
  onDismissFlag,
  flagActionBusy = false,
  getFlagQueueStatus,
  dismissedCount = 0,
  onRestoreDismissed,
}: DraftReportProps) {
  const [expanded, setExpanded] = useState(false);
  const factMap = new Map(facts.map((f) => [f.id, f]));
  const sortedFlags = review ? sortFlagsBySeverity(review.flags) : [];

  const summaryLines = buildDraftReportLines({
    channel: draft.channel,
    factCount: draft.fact_ids_used.length,
    knowledgeCount: knowledgeUsed.length,
    review,
    reviewUsedFallback,
    topic,
  });

  return (
    <div className="mt-3 border-t border-border pt-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <ul className="flex flex-col gap-0.5 text-caption text-muted-foreground">
          {summaryLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex min-h-[2.25rem] shrink-0 cursor-pointer items-center justify-center rounded-control border border-input bg-surface px-3 py-1 text-caption font-semibold text-brand-dark transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {expanded ? "Thu gọn" : "Xem chi tiết"}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-border pt-2.5 text-caption text-foreground">
          <div>
            <p className="font-semibold text-foreground">Kết quả kiểm tra</p>
            {!review ? (
              <p className="mt-1 text-muted-foreground">Đang chờ kết quả bước kiểm tra.</p>
            ) : sortedFlags.length === 0 ? (
              <p className="mt-1 text-state-ok">Đạt: không có luật nào bị cảnh báo hay chặn.</p>
            ) : (
              <ol className="mt-1.5 flex flex-col gap-2">
                {sortedFlags.map((flag, idx) => (
                  <li key={`${flag.rule_id}-${idx}`}>
                    <FlagCard
                      flag={flag}
                      number={idx + 1}
                      onAcceptFix={onAcceptFlag ? () => onAcceptFlag(flag) : undefined}
                      onDismiss={onDismissFlag ? () => onDismissFlag(flag) : undefined}
                      actionBusy={flagActionBusy}
                      queueStatus={getFlagQueueStatus ? getFlagQueueStatus(flag) : null}
                    />
                  </li>
                ))}
              </ol>
            )}
            {dismissedCount > 0 && onRestoreDismissed && (
              <button
                type="button"
                onClick={onRestoreDismissed}
                className="mt-2 inline-flex cursor-pointer items-center text-[12px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Hiện {dismissedCount} cảnh báo đã bỏ qua
              </button>
            )}
          </div>

          <details className="rounded-control border border-border bg-background/60 px-2.5 py-2">
            <summary className="cursor-pointer select-none font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Thông tin tham khảo
            </summary>

            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-2">
              <details className="rounded-control border border-border bg-surface px-2.5 py-1.5">
                <summary className="cursor-pointer select-none font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  Ý chính đã dùng ({draft.fact_ids_used.length})
                </summary>
                {draft.fact_ids_used.length === 0 ? (
                  <p className="mt-1.5 text-muted-foreground">
                    Không ghi nhận ý chính nào từ bài gốc.
                  </p>
                ) : (
                  <ul className="mt-1.5 divide-y divide-border">
                    {draft.fact_ids_used.map((fid) => {
                      const fact = factMap.get(fid);
                      const text = fact?.statement_vi || "Ý chính từ bài gốc";
                      return (
                        <li
                          key={fid}
                          className="flex items-start justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                        >
                          <span className="line-clamp-2 text-foreground">{text}</span>
                          {fact && (
                            <InfoTooltip label={`Xem trích dẫn gốc của ý: ${text}`}>
                              {fact.quote ? (
                                <span className="block border-l-2 border-primary/40 pl-2 text-caption text-muted-foreground">
                                  &ldquo;{fact.quote}&rdquo;
                                </span>
                              ) : (
                                <span className="block text-caption text-muted-foreground">
                                  Không có câu trích gốc.
                                </span>
                              )}
                              {fact.qualifiers && (
                                <span className="mt-1.5 block text-caption text-foreground">
                                  <span className="font-semibold">Điều kiện: </span>
                                  {fact.qualifiers}
                                </span>
                              )}
                            </InfoTooltip>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </details>

              <details className="rounded-control border border-border bg-surface px-2.5 py-1.5">
                <summary className="cursor-pointer select-none font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  Câu gốc đối chiếu ({draft.evidence.length})
                </summary>
                {draft.evidence.length === 0 ? (
                  <p className="mt-1.5 text-muted-foreground">Chưa có câu gốc đối chiếu.</p>
                ) : (
                  <ul className="mt-1.5 divide-y divide-border">
                    {draft.evidence.map((ev, idx) => {
                      const linkedFact = ev.fact_id ? factMap.get(ev.fact_id) : undefined;
                      return (
                        <li
                          key={`${ev.claim}-${idx}`}
                          className="flex items-start justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                        >
                          <span className="line-clamp-2 text-foreground">{ev.claim}</span>
                          <InfoTooltip label={`Xem căn cứ đối chiếu: ${ev.claim}`}>
                            {linkedFact?.quote ? (
                              <span className="block border-l-2 border-primary/40 pl-2 text-caption text-muted-foreground">
                                &ldquo;{linkedFact.quote}&rdquo;
                              </span>
                            ) : ev.chunk_id ? (
                              <span className="block text-caption text-muted-foreground">
                                Căn cứ: tài liệu thương hiệu
                              </span>
                            ) : (
                              <span className="block text-caption text-muted-foreground">
                                Chưa gắn căn cứ
                              </span>
                            )}
                            {linkedFact?.qualifiers && (
                              <span className="mt-1.5 block text-caption text-foreground">
                                <span className="font-semibold">Điều kiện: </span>
                                {linkedFact.qualifiers}
                              </span>
                            )}
                          </InfoTooltip>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </details>
            </div>
          </details>

          <div>
            <p className="font-semibold text-foreground">
              Tài liệu tri thức đã tra ({knowledgeUsed.length}
              {knowledgeSource === "demo" ? " · dữ liệu mẫu" : ""})
            </p>
            {knowledgeUsed.length === 0 ? (
              <p className="mt-1 text-muted-foreground">
                Không có tài liệu tri thức nào khớp chủ đề này.
              </p>
            ) : (
              <ul className="mt-1.5 divide-y divide-border">
                {knowledgeUsed.map((doc) => (
                  <li key={doc.chunk_id} className="py-1.5 first:pt-0 last:pb-0">
                    <span className="font-semibold text-foreground">{doc.doc_title}</span>
                    {doc.section ? ` · ${doc.section}` : ""} ({DOC_TYPE_LABELS[doc.doc_type]}
                    {doc.role === "voice_example" ? ", chỉ tham khảo giọng văn" : ""})
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-1 border-t border-border pt-2 text-muted-foreground">
            <p>
              <span className="font-semibold text-foreground">Model viết: </span>
              <span>{model || "Chưa rõ"}</span>
            </p>
            <p>
              <span className="font-semibold text-foreground">Model kiểm tra: </span>
              <span>
                {reviewModel
                  ? `${reviewModel}${reviewUsedFallback ? " (dự phòng)" : ""}`
                  : "Chưa rõ"}
              </span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
