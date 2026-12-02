"use client";
// Người giữ: Thùy (C08). Bước A2: xem dữ kiện Gemini trích, mỗi dữ kiện có trích dẫn gốc.
// Lỗi Gemini (E10): báo rõ, cho thử lại, vẫn cho tự soạn tay.
import { Badge, Button, Card, Field, Notice } from "@/components/ui";
import type { StepError } from "@/lib/pipeline/errors";
import type { Fact, FactFlag } from "@/lib/pipeline/extractFacts";

const TYPE_LABELS: Record<Fact["type"], string> = {
  product: "Sản phẩm",
  metric: "Số liệu",
  condition: "Điều kiện",
  date: "Ngày",
  availability: "Phạm vi áp dụng",
  other: "Khác",
};

const FLAG_LABELS: Record<FactFlag["code"], string> = {
  quote_not_in_source: "Trích dẫn không khớp bài gốc",
  empty_quote: "Thiếu trích dẫn",
  duplicate_id: "Trùng mã",
};

export interface FactsReviewProps {
  facts: readonly Fact[] | null;
  flags: readonly FactFlag[];
  selected: ReadonlySet<string>;
  onToggle: (id: string) => void;
  isLoading: boolean;
  error: StepError | null;
  onRetry: () => void;
  manualDraft: string;
  onManualDraftChange: (value: string) => void;
  showManual: boolean;
  onShowManual: () => void;
}

export function FactsReview({
  facts,
  flags,
  selected,
  onToggle,
  isLoading,
  error,
  onRetry,
  manualDraft,
  onManualDraftChange,
  showManual,
  onShowManual,
}: FactsReviewProps) {
  const flagsById = new Map<string, FactFlag[]>();
  for (const f of flags) flagsById.set(f.fact_id, [...(flagsById.get(f.fact_id) ?? []), f]);

  return (
    <>
      <Card
        title="Bài gốc nói gì?"
        description={
          facts
            ? `Đã rút ${facts.length} ý từ bài gốc, đang chọn ${selected.size}. Bỏ chọn ý bạn không muốn dùng.`
            : "Hệ thống rút các ý chính, mỗi ý kèm câu trích nguyên văn từ bài gốc."
        }
      >
        {isLoading && (
          <p role="status" className="text-body text-muted-foreground">
            Đang rút ý chính từ bài gốc… (có thể mất tới 1 phút)
          </p>
        )}

        {!isLoading && error && (
          <div className="flex flex-col gap-2.5">
            <Notice tone="action" title="Chưa rút được ý chính" description={error.error} />
            <div className="flex flex-wrap gap-2">
              {error.retryable && (
                <Button variant="primary" onClick={onRetry}>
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
        )}

        {!isLoading && facts && facts.length === 0 && (
          <Notice tone="waiting" title="Không rút được ý nào" description="Bài gốc có thể quá ngắn. Hãy kiểm tra lại nội dung hoặc tự soạn tay." />
        )}

        {!isLoading && facts && facts.length > 0 && (
          <ul className="flex flex-col gap-2">
            {facts.map((fact) => {
              const factFlags = flagsById.get(fact.id) ?? [];
              const checked = selected.has(fact.id);
              return (
                <li key={fact.id} className="rounded-control border border-border bg-background px-3 py-2">
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggle(fact.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                      aria-label={`Dùng ý ${fact.id}`}
                    />
                    <span className="flex flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-body font-semibold text-brand-dark">{fact.id}</span>
                        <span className="text-caption text-muted-foreground">{TYPE_LABELS[fact.type]}</span>
                        {factFlags.map((f) => (
                          <Badge key={f.code} tone="action" icon="!" label={FLAG_LABELS[f.code]} />
                        ))}
                      </span>
                      <span className="text-body text-foreground">{fact.statement_vi}</span>
                      {fact.quote && (
                        <q className="border-l-2 border-border pl-3 text-caption text-muted-foreground">{fact.quote}</q>
                      )}
                      {fact.qualifiers && (
                        <span className="text-caption text-foreground">
                          <span className="font-semibold">Điều kiện đi kèm: </span>
                          {fact.qualifiers}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {showManual && (
        <Card title="Tự soạn tay" description="Nội dung bạn soạn được giữ trên trang này, không mất khi bấm Thử lại.">
          <Field
            id="manual-draft"
            as="textarea"
            label="Bản nháp"
            textareaProps={{
              rows: 5,
              value: manualDraft,
              onChange: (event) => onManualDraftChange(event.target.value),
            }}
          />
        </Card>
      )}
    </>
  );
}
