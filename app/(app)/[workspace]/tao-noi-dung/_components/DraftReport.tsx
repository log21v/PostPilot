"use client";
// MT-P1 (D45, D48): Báo cáo cách làm bài tối đa 3 dòng chữ thường ngày; chi tiết kỹ thuật ẩn sau "Xem chi tiết".
import { useState } from "react";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import type { Fact } from "@/lib/pipeline/extractFacts";
import type { VariantDraft } from "@/lib/pipeline/generateVariants";
import type { KnowledgeReference } from "../actions";
import { buildDraftReportLines } from "./draftSummary";

export interface DraftReportProps {
  draft: VariantDraft;
  facts: readonly Fact[];
  knowledgeUsed: readonly KnowledgeReference[];
  knowledgeSource: "demo";
  review?: DraftReview;
  model: string;
  reviewModel?: string;
  reviewUsedFallback?: boolean;
  topic?: string;
}

const DOC_TYPE_LABELS: Record<KnowledgeReference["doc_type"], string> = {
  brand_guide: "Hướng dẫn thương hiệu",
  brief: "Tài liệu chiến dịch",
  sample_post: "Bài mẫu giọng văn",
  faq: "Câu hỏi thường gặp",
};

const SEVERITY_LABELS: Record<CheckFlag["severity"], string> = {
  block: "Phải sửa",
  review: "Nên xem lại",
  info: "Thông tin",
};

const SEVERITY_ORDER: CheckFlag["severity"][] = ["block", "review", "info"];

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
}: DraftReportProps) {
  const [expanded, setExpanded] = useState(false);
  const factMap = new Map(facts.map((f) => [f.id, f]));
  const sortedFlags = review
    ? [...review.flags].sort(
        (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
      )
    : [];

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
          {topic.trim() && (
            <div>
              <p className="font-semibold text-foreground">Chủ đề đã chọn</p>
              <p className="mt-1 whitespace-pre-line text-foreground">{topic.trim()}</p>
            </div>
          )}

          <div>
            <p className="font-semibold text-foreground">Kết quả kiểm tra chi tiết</p>
            {!review ? (
              <p className="mt-1 text-muted-foreground">Đang chờ kết quả bước kiểm tra.</p>
            ) : sortedFlags.length === 0 ? (
              <p className="mt-1 text-state-ok">Đạt: không có luật nào bị cảnh báo hay chặn.</p>
            ) : (
              <ul className="mt-1.5 divide-y divide-border">
                {sortedFlags.map((f, idx) => (
                  <li key={`${f.rule_id}-${idx}`} className="py-2 first:pt-0 last:pb-0">
                    <p className="font-semibold text-foreground">
                      {SEVERITY_LABELS[f.severity]} · {f.rule_id}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · {f.detected_by === "gemini" ? "AI kiểm" : f.detected_by === "image" ? "Kiểm ảnh" : "Máy kiểm"}
                        {f.severity === "block" && !f.overridable ? " · không bỏ qua được" : ""}
                      </span>
                    </p>
                    {f.evidence && <p className="mt-0.5 text-foreground">Đoạn: {f.evidence}</p>}
                    <p className="mt-0.5 text-muted-foreground">{f.explanation}</p>
                    {f.suggestion && <p className="mt-0.5 text-muted-foreground">Gợi ý: {f.suggestion}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="font-semibold text-foreground">Ý chính đã dùng ({draft.fact_ids_used.length})</p>
            {draft.fact_ids_used.length === 0 ? (
              <p className="mt-1 text-muted-foreground">Không ghi nhận ý chính nào từ bài gốc.</p>
            ) : (
              <ul className="mt-1.5 divide-y divide-border">
                {draft.fact_ids_used.map((fid) => {
                  const fact = factMap.get(fid);
                  return (
                    <li key={fid} className="py-1.5 first:pt-0 last:pb-0">
                      <span className="font-semibold text-brand-dark">{fid}</span>
                      {fact ? `: ${fact.statement_vi}` : ""}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {draft.evidence.length > 0 && (
            <div>
              <p className="font-semibold text-foreground">Câu gốc đối chiếu ({draft.evidence.length})</p>
              <ul className="mt-1.5 divide-y divide-border">
                {draft.evidence.map((ev, idx) => {
                  const linkedFact = ev.fact_id ? factMap.get(ev.fact_id) : undefined;
                  return (
                    <li key={`${ev.claim}-${idx}`} className="py-1.5 first:pt-0 last:pb-0">
                      <p className="text-foreground">{ev.claim}</p>
                      <p className="text-muted-foreground">
                        Căn cứ: {ev.fact_id ?? ev.chunk_id ?? "Chưa gắn mã"}
                        {linkedFact?.quote ? ` — “${linkedFact.quote}”` : ""}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div>
            <p className="font-semibold text-foreground">
              Tài liệu tri thức đã tra ({knowledgeUsed.length}
              {knowledgeSource === "demo" ? " · dữ liệu mẫu" : ""})
            </p>
            {knowledgeUsed.length === 0 ? (
              <p className="mt-1 text-muted-foreground">Không có tài liệu tri thức nào khớp chủ đề này.</p>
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
