"use client";
// Người giữ: Thùy (C08). Bước A2: danh sách checklist gọn các ý chính từ bài gốc.
// Mỗi ý 1–2 dòng chữ thường ngày, trích dẫn nguồn + điều kiện đi kèm đặt trong tooltip icon "i".
import { useId, useState } from "react";
import { Button, Field, Notice } from "@/components/ui";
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

function InfoCircleIcon() {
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
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v5" />
      <circle cx="10" cy="6.2" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FactInfoTooltip({
  fact,
  factFlags,
}: {
  fact: Fact;
  factFlags: readonly FactFlag[];
}) {
  const tooltipId = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || focused || pinned;
  const hasWarning = factFlags.length > 0;

  return (
    <span
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        aria-label={`Xem nguồn và điều kiện của ý: ${fact.statement_vi}`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setPinned(false);
        }}
        onClick={(event) => {
          event.stopPropagation();
          setPinned((prev) => !prev);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setPinned(false);
            setHovered(false);
            setFocused(false);
          }
        }}
        className={[
          "inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          hasWarning
            ? "text-state-action hover:bg-state-action-bg"
            : "text-muted-foreground hover:bg-primary-soft hover:text-primary",
        ].join(" ")}
      >
        <InfoCircleIcon />
      </button>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute right-0 top-full z-40 mt-1.5 w-72 max-w-[calc(100vw-3rem)] rounded-control border border-border bg-surface p-2.5 text-left text-caption font-normal text-foreground shadow-lg"
        >
          <span className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <span>{TYPE_LABELS[fact.type]}</span>
            <span>·</span>
            <span>{fact.id}</span>
          </span>

          {fact.quote ? (
            <span className="mt-1.5 block border-l-2 border-primary/40 pl-2 text-caption text-muted-foreground">
              &ldquo;{fact.quote}&rdquo;
            </span>
          ) : (
            <span className="mt-1.5 block text-caption text-muted-foreground">Không có câu trích gốc.</span>
          )}

          {fact.qualifiers && (
            <span className="mt-1.5 block text-caption text-foreground">
              <span className="font-semibold">Điều kiện: </span>
              {fact.qualifiers}
            </span>
          )}

          {factFlags.length > 0 && (
            <span className="mt-1.5 flex flex-col gap-0.5 text-caption font-semibold text-state-action">
              {factFlags.map((flag) => (
                <span key={flag.code}>! {FLAG_LABELS[flag.code]}</span>
              ))}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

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
  /** Tiêu đề khối khi nhúng trực tiếp ở Điểm dừng 1 (ví dụ "Ý chính sẽ đưa vào bài"). */
  heading?: string;
  /** Ẩn nút "Tự soạn tay" khi dùng dạng checklist gọn trong thẻ Điểm dừng 1. */
  hideManualLink?: boolean;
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
  heading,
  hideManualLink = false,
}: FactsReviewProps) {
  const flagsById = new Map<string, FactFlag[]>();
  for (const f of flags) flagsById.set(f.fact_id, [...(flagsById.get(f.fact_id) ?? []), f]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        {heading ? (
          <>
            <h3 className="text-body font-semibold text-foreground">{heading}</h3>
            {facts && (
              <span className="shrink-0 text-caption font-semibold tabular-nums text-muted-foreground">
                Đã chọn {selected.size}/{facts.length} ý
              </span>
            )}
          </>
        ) : (
          <>
            <p className="text-caption font-semibold text-foreground">
              {facts ? `Đã chọn ${selected.size}/${facts.length} ý` : "Ý chính từ bài gốc"}
            </p>
            {!showManual && !hideManualLink && (
              <button
                type="button"
                onClick={onShowManual}
                className="cursor-pointer text-caption font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Tự soạn tay
              </button>
            )}
          </>
        )}
      </div>

      {isLoading && (
        <p role="status" className="text-caption text-muted-foreground">
          Đang rút ý chính từ bài gốc…
        </p>
      )}

      {!isLoading && error && (
        <div className="flex flex-col gap-2">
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
        <Notice
          tone="waiting"
          title="Chưa rút được ý chính nào"
          description="Hãy thêm link bài viết, dán thêm nội dung, hoặc mô tả ý tưởng chi tiết hơn để công cụ dễ nắm đúng ý."
        />
      )}

      {!isLoading && facts && facts.length > 0 && (
        <ul className="divide-y divide-border rounded-control border border-border bg-surface">
          {facts.map((fact) => {
            const factFlags = flagsById.get(fact.id) ?? [];
            const checked = selected.has(fact.id);
            return (
              <li
                key={fact.id}
                className="flex items-start gap-2 px-2.5 py-2 transition-colors hover:bg-background/60"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggle(fact.id)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                    aria-label={`Chọn ý: ${fact.statement_vi}`}
                  />
                  <span
                    className={[
                      "line-clamp-2 text-body leading-snug",
                      checked ? "text-foreground" : "text-muted-foreground line-through",
                    ].join(" ")}
                  >
                    {fact.statement_vi}
                  </span>
                </label>
                <FactInfoTooltip fact={fact} factFlags={factFlags} />
              </li>
            );
          })}
        </ul>
      )}

      {showManual && (
        <div className="rounded-control border border-border bg-background p-2.5">
          <Field
            id="manual-draft"
            as="textarea"
            label="Tự soạn tay"
            hint="Nội dung bạn soạn được giữ trên trang này."
            textareaProps={{
              rows: 3,
              value: manualDraft,
              onChange: (event) => onManualDraftChange(event.target.value),
            }}
          />
        </div>
      )}
    </div>
  );
}
