"use client";
// Người giữ: Thùy (C10). Bước A3: bảng tệp khách, sửa được trạng thái, ô góp ý chuyên môn.
import { Badge, Button, Card, Field, Notice, type StatusTone } from "@/components/ui";
import type { SegmentAssessment, SegmentFlag, SegmentStatus } from "@/lib/pipeline/assessSegments";
import type { StepError } from "@/lib/pipeline/errors";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";

export const STATUS_VIEW: Record<SegmentStatus, { label: string; tone: StatusTone; icon: string }> = {
  applies: { label: "Áp dụng", tone: "ok", icon: "✓" },
  conditional: { label: "Có điều kiện", tone: "waiting", icon: "•" },
  other_product: { label: "Áp dụng sản phẩm khác", tone: "ok", icon: "✓" },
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

export interface SegmentsReviewProps {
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
}: SegmentsReviewProps) {
  const names = new Map(DEMO_SEGMENTS.map((s) => [s.id, s.name]));
  const allUnclear = rows !== null && rows.length > 0 && rows.every((r) => r.status === "unclear");

  return (
    <Card title="Nhóm khách áp dụng">
      {!rows && !isLoading && !error && (
        <div className="flex flex-col gap-2">
          <p className="text-body text-muted-foreground">Chọn xong các ý chính ở trên rồi bấm đánh giá.</p>
          <div>
            <Button variant="secondary" onClick={onAssess} disabled={!canAssess}>
              Đánh giá nhóm khách
            </Button>
          </div>
        </div>
      )}

      {isLoading && (
        <p role="status" className="text-body text-muted-foreground">
          Đang đánh giá từng nhóm khách…
        </p>
      )}

      {!isLoading && error && (
        <div className="flex flex-col gap-2.5">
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
          {allUnclear && (
            <Notice
              tone="waiting"
              title="Mọi nhóm đều Chưa rõ"
              description="Sẽ chỉ viết bài công khai chung. Bạn có thể chọn lại trạng thái bên dưới."
            />
          )}

          <ul className="divide-y divide-border">
            {rows.map((row) => {
              const view = STATUS_VIEW[row.status];
              const selectId = `segment-status-${row.segment_id}`;
              return (
                <li key={row.segment_id} className="py-2 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-body font-semibold text-foreground">
                      {names.get(row.segment_id) ?? row.segment_id}
                    </p>
                    <Badge tone={view.tone} icon={view.icon} label={view.label} />
                  </div>
                  <p className="mt-1 text-caption text-muted-foreground">{row.reason}</p>
                  {row.conditions.length > 0 && (
                    <p className="mt-1 text-caption text-foreground">
                      <span className="font-semibold">Điều kiện: </span>
                      {row.conditions.join("; ")}
                    </p>
                  )}
                  {row.open_questions.length > 0 && (
                    <p className="mt-1 text-caption text-state-waiting">
                      <span className="font-semibold">Cần làm rõ: </span>
                      {row.open_questions.join(" ")}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label htmlFor={selectId} className="text-caption font-semibold text-foreground">
                      Trạng thái
                    </label>
                    <select
                      id={selectId}
                      value={row.status}
                      onChange={(e) => onChangeStatus(row.segment_id, e.target.value as SegmentStatus)}
                      className="min-h-[2.5rem] rounded-control border border-input bg-surface px-2.5 text-body text-foreground"
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_VIEW[s].label}
                        </option>
                      ))}
                    </select>
                    {row.edited && (
                      <span className="text-caption text-muted-foreground">
                        Đã sửa bởi {row.edited.by}, {formatTime(row.edited.at)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-2 border-t border-border pt-3">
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
        </div>
      )}
    </Card>
  );
}
