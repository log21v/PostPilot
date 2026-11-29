"use client";
// Người giữ: Thùy (C10). Bước A3: bảng tệp khách, sửa được trạng thái, ô góp ý chuyên môn.
// CHỜ NGÂN GỘP C04: chỉnh sửa và góp ý giữ trong bộ nhớ trang; chưa có đăng nhập nên người sửa ghi tạm.
import { Badge, Button, Card, Field, Notice, type StatusTone } from "@/components/ui";
import type { SegmentAssessment, SegmentFlag, SegmentStatus } from "@/lib/pipeline/assessSegments";
import type { StepError } from "@/lib/pipeline/errors";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";

export const STATUS_VIEW: Record<SegmentStatus, { label: string; tone: StatusTone; icon: string }> = {
  applies: { label: "Áp dụng", tone: "ok", icon: "✓" },
  conditional: { label: "Có điều kiện", tone: "waiting", icon: "⏳" },
  other_product: { label: "Áp dụng sản phẩm khác", tone: "ok", icon: "✓" },
  not_applicable: { label: "Không áp dụng", tone: "draft", icon: "✎" },
  unclear: { label: "Chưa rõ", tone: "waiting", icon: "⏳" },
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
    <Card
      title="Gửi riêng cho nhóm nào?"
      description='Hệ thống đánh giá từng nhóm khách theo các ý đã chọn. "Chưa rõ" là trạng thái hợp lệ; bạn sửa được trạng thái.'
    >
      {!rows && !isLoading && !error && (
        <div className="flex flex-col gap-3">
          <p className="text-body text-muted-foreground">Chọn xong các ý chính ở trên rồi bấm đánh giá.</p>
          <div>
            <Button variant="primary" onClick={onAssess} disabled={!canAssess}>
              Đánh giá nhóm khách
            </Button>
          </div>
        </div>
      )}

      {isLoading && (
        <p role="status" className="text-body text-muted-foreground">
          Đang đánh giá từng nhóm khách… (có thể mất tới 1 phút)
        </p>
      )}

      {!isLoading && error && (
        <div className="flex flex-col gap-4">
          <Notice tone="action" title="Chưa đánh giá được nhóm khách" description={error.error} />
          {error.retryable && (
            <div>
              <Button variant="primary" onClick={onAssess} disabled={!canAssess}>
                Thử lại
              </Button>
            </div>
          )}
        </div>
      )}

      {!isLoading && rows && (
        <div className="flex flex-col gap-3">
          {flags.length > 0 && (
            <Notice
              tone="waiting"
              title="Hệ thống đã tự sửa vài chỗ trong kết quả"
              description={flags.map((f) => f.message).join(" ")}
            />
          )}
          {allUnclear && (
            <Notice
              tone="waiting"
              title="Mọi nhóm đều Chưa rõ"
              description="Sẽ chỉ viết bài công khai chung. Cần góp ý chuyên môn trước khi viết bản gửi riêng."
            />
          )}

          {rows.map((row) => {
            const view = STATUS_VIEW[row.status];
            const selectId = `segment-status-${row.segment_id}`;
            return (
              <div key={row.segment_id} className="rounded-control border border-border bg-background p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-body font-semibold text-foreground">
                    {row.segment_id} · {names.get(row.segment_id) ?? row.segment_id}
                  </p>
                  <Badge tone={view.tone} icon={view.icon} label={view.label} />
                </div>
                <p className="mt-2 text-caption text-foreground">{row.reason}</p>
                {row.fact_ids.length > 0 && (
                  <p className="mt-1 text-caption text-muted-foreground">Căn cứ: {row.fact_ids.join(", ")}</p>
                )}
                {row.conditions.length > 0 && (
                  <p className="mt-1 text-caption text-foreground">
                    <span className="font-semibold">Điều kiện: </span>
                    {row.conditions.join("; ")}
                  </p>
                )}
                {row.open_questions.length > 0 && (
                  <p className="mt-1 text-caption text-state-waiting">
                    <span className="font-semibold">Câu hỏi mở: </span>
                    {row.open_questions.join(" ")}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <label htmlFor={selectId} className="text-caption font-semibold text-foreground">
                    Trạng thái
                  </label>
                  <select
                    id={selectId}
                    value={row.status}
                    onChange={(e) => onChangeStatus(row.segment_id, e.target.value as SegmentStatus)}
                    className="min-h-[44px] rounded-control border border-input bg-surface px-3 text-body text-foreground"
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
              </div>
            );
          })}

          <div className="mt-2 flex flex-col gap-3 rounded-control border border-state-waiting-border bg-state-waiting-bg p-4">
            <Field
              id="expert-input"
              as="textarea"
              label="Góp ý chuyên môn (cho câu hỏi mở chung)"
              hint="Đây là quyết định quy trình, không phải dữ kiện sản phẩm: không đưa vào bài như thông tin sản phẩm."
              textareaProps={{
                rows: 3,
                value: expertDraft,
                onChange: (e) => onExpertDraftChange(e.target.value),
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" onClick={onSaveExpertNote} disabled={!expertDraft.trim()}>
                Lưu góp ý
              </Button>
              {expertNote && (
                <span className="text-caption text-state-waiting">
                  Đã lưu góp ý của {expertNote.by}, {formatTime(expertNote.at)}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
