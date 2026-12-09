"use client";
// Người giữ: Thùy (C10). Bước A3: danh sách gọn các nhóm khách áp dụng, sửa trạng thái inline, chi tiết trong tooltip "i".
import { useId, useState } from "react";
import { Button, Field, Notice, type StatusTone } from "@/components/ui";
import type { SegmentAssessment, SegmentFlag, SegmentStatus } from "@/lib/pipeline/assessSegments";
import type { StepError } from "@/lib/pipeline/errors";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";

export const STATUS_VIEW: Record<SegmentStatus, { label: string; tone: StatusTone; icon: string }> = {
  applies: { label: "Áp dụng", tone: "ok", icon: "✓" },
  conditional: { label: "Có điều kiện", tone: "waiting", icon: "•" },
  other_product: { label: "Sản phẩm khác", tone: "ok", icon: "✓" },
  not_applicable: { label: "Không áp dụng", tone: "draft", icon: "•" },
  unclear: { label: "Chưa rõ", tone: "waiting", icon: "•" },
};

const STATUS_ORDER: SegmentStatus[] = ["applies", "conditional", "other_product", "not_applicable", "unclear"];

/** Ai sửa, lúc nào. Chưa có đăng nhập (C05) nên `by` là nhãn tạm. */
export interface EditStamp {
  by: string;
  at: string;
}

export type SegmentRow = SegmentAssessment & { edited?: EditStamp };

export interface ExpertNote extends EditStamp {
  text: string;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });
}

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

function SegmentInfoTooltip({ name, row }: { name: string; row: SegmentRow }) {
  const tooltipId = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || focused || pinned;

  return (
    <span
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        aria-label={`Xem lý do đánh giá nhóm: ${name}`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setPinned(false);
        }}
        onClick={() => setPinned((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setPinned(false);
            setHovered(false);
            setFocused(false);
          }
        }}
        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary-soft hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <InfoCircleIcon />
      </button>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute right-0 top-full z-40 mt-1.5 w-72 max-w-[calc(100vw-3rem)] rounded-control border border-border bg-surface p-2.5 text-left text-caption font-normal text-foreground shadow-lg"
        >
          <span className="block font-semibold text-foreground">{name}</span>
          {row.reason && <span className="mt-1 block text-muted-foreground">{row.reason}</span>}
          {row.conditions.length > 0 && (
            <span className="mt-1.5 block text-foreground">
              <span className="font-semibold">Điều kiện: </span>
              {row.conditions.join("; ")}
            </span>
          )}
          {row.open_questions.length > 0 && (
            <span className="mt-1.5 block text-state-waiting">
              <span className="font-semibold">Cần làm rõ: </span>
              {row.open_questions.join(" ")}
            </span>
          )}
          {row.edited && (
            <span className="mt-1.5 block text-[11px] text-muted-foreground">
              Đã sửa bởi {row.edited.by}, {formatTime(row.edited.at)}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

export interface SegmentsReviewProps {
  /** Hồ sơ doanh nghiệp: tên nhóm khách theo hồ sơ của workspace (mặc định bộ mẫu). */
  segmentNames?: ReadonlyMap<string, string>;
  rows: readonly SegmentRow[] | null;
  flags: readonly SegmentFlag[];
  isLoading: boolean;
  error: StepError | null;
  canAssess: boolean;
  onAssess: () => void;
  onChangeStatus: (segmentId: string, status: SegmentStatus) => void;
  expertDraft: string;
  onExpertDraftChange: (value: string) => void;
  expertNote: ExpertNote | null;
  onSaveExpertNote: () => void;
  /** Chế độ gọn khi hiển thị ở Điểm dừng 2 trên khung phải (không lặp tiêu đề và ô ghi chú chuyên gia). */
  compact?: boolean;
}

export function SegmentsReview({
  rows,
  flags,
  isLoading,
  error,
  canAssess,
  onAssess,
  onChangeStatus,
  expertDraft,
  onExpertDraftChange,
  expertNote,
  onSaveExpertNote,
  compact = false,
  segmentNames,
}: SegmentsReviewProps) {
  const idPrefix = useId();
  const names = segmentNames ?? new Map(DEMO_SEGMENTS.map((s) => [s.id, s.name]));
  const allUnclear = rows !== null && rows.length > 0 && rows.every((r) => r.status === "unclear");

  return (
    <div className={compact ? "flex flex-col gap-2" : "flex flex-col gap-2.5 border-t border-border pt-3"}>
      {!compact && <p className="text-caption font-semibold text-foreground">Nhóm khách áp dụng</p>}

      {!rows && !isLoading && !error && (
        <div className="flex items-center justify-between gap-2 rounded-control border border-border bg-background px-2.5 py-2">
          <p className="text-caption text-muted-foreground">Chưa đánh giá nhóm khách.</p>
          <Button variant="secondary" onClick={onAssess} disabled={!canAssess}>
            Đánh giá
          </Button>
        </div>
      )}

      {isLoading && (
        <p role="status" className="text-caption text-muted-foreground">
          Đang đánh giá từng nhóm khách…
        </p>
      )}

      {!isLoading && error && (
        <div className="flex flex-col gap-2">
          <Notice tone="action" title="Chưa đánh giá được nhóm khách" description={error.error} />
          {error.retryable && (
            <div>
              <Button variant="secondary" onClick={onAssess} disabled={!canAssess}>
                Thử lại
              </Button>
            </div>
          )}
        </div>
      )}

      {!isLoading && rows && (
        <div className="flex flex-col gap-2.5">
          {flags.length > 0 && (
            <Notice
              tone="waiting"
              title="Hệ thống đã tự điều chỉnh vài mục"
              description={flags.map((f) => f.message).join(" ")}
            />
          )}
          {!compact && allUnclear && (
            <Notice
              tone="waiting"
              title="Mọi nhóm đều Chưa rõ"
              description="Sẽ chỉ viết bài công khai chung. Bạn có thể chọn lại trạng thái bên dưới."
            />
          )}

          <ul className="divide-y divide-border rounded-control border border-border bg-surface">
            {rows.map((row) => {
              const name = names.get(row.segment_id) ?? "Nhóm khách";
              const selectId = `${idPrefix}-segment-status-${row.segment_id}`;
              return (
                <li key={row.segment_id} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                  <label htmlFor={selectId} className="min-w-0 flex-1 truncate text-body text-foreground">
                    {name}
                  </label>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <select
                      id={selectId}
                      value={row.status}
                      onChange={(e) => onChangeStatus(row.segment_id, e.target.value as SegmentStatus)}
                      aria-label={`Trạng thái nhóm ${name}`}
                      className="min-h-[2rem] rounded-control border border-input bg-background px-2 py-0.5 text-caption font-medium text-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_VIEW[s].label}
                        </option>
                      ))}
                    </select>
                    <SegmentInfoTooltip name={name} row={row} />
                  </div>
                </li>
              );
            })}
          </ul>

          {!compact && (
            <div className="flex flex-col gap-1.5">
              <Field
                id="expert-input"
                as="textarea"
                label="Ghi chú thêm cho người viết (không bắt buộc)"
                textareaProps={{
                  rows: 2,
                  value: expertDraft,
                  onChange: (e) => onExpertDraftChange(e.target.value),
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" onClick={onSaveExpertNote} disabled={!expertDraft.trim()}>
                  Lưu ghi chú
                </Button>
                {expertNote && (
                  <span className="text-caption text-muted-foreground">
                    Đã lưu lúc {formatTime(expertNote.at)}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
