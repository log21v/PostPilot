"use client";
// Người giữ: Thùy (C11, C12 — T13). Bước A4 + A5: hiện bản nháp theo ma trận tệp × kênh, dưới mỗi bản là cờ kiểm tra.
// Lỗi Gemini (E10): báo rõ, cho thử lại, vẫn cho tự soạn tay. Chưa lưu Variant, Check (chờ C04);
// nút gửi duyệt và màn Duyệt là của Ngân (C13).
import { Badge, Button, Card, Notice, type StatusTone } from "@/components/ui";
import type { DraftReview } from "@/lib/checks/reviewDrafts";
import type { CheckFlag } from "@/lib/checks/types";
import type { StepError } from "@/lib/pipeline/errors";
import type { VariantDraft, VariantFlag } from "@/lib/pipeline/generateVariants";
import { DEMO_SEGMENTS } from "@/lib/pipeline/segments";
import type { VariantMatrix } from "@/lib/pipeline/variantMatrix";

const CHANNEL_LABELS: Record<VariantDraft["channel"], string> = {
  facebook: "Facebook (công khai)",
  instagram: "Instagram (công khai)",
  email: "Email gửi riêng",
  message: "Tin nhắn gửi riêng",
};

const SEVERITY_VIEW: Record<CheckFlag["severity"], { label: string; tone: StatusTone; icon: string }> = {
  block: { label: "Chặn", tone: "action", icon: "!" },
  review: { label: "Cần người duyệt", tone: "waiting", icon: "⏳" },
  info: { label: "Thông tin", tone: "draft", icon: "✎" },
};

const SEVERITY_ORDER: CheckFlag["severity"][] = ["block", "review", "info"];

export function refOf(v: Pick<VariantDraft, "channel" | "segment_id">): string {
  return `${v.channel}:${v.segment_id ?? "public"}`;
}

export interface DraftsReviewProps {
  drafts: readonly VariantDraft[] | null;
  /** Cờ cấu trúc của bước 3 (bản thiếu, bản thừa…) — đã nằm trong `reviews` khi bước 4 xong. */
  draftFlags: readonly VariantFlag[];
  matrix: VariantMatrix | null;
  isWriting: boolean;
  writeError: StepError | null;
  onRetryWrite: () => void;
  reviews: readonly DraftReview[] | null;
  isChecking: boolean;
  reviewError: StepError | null;
  onRetryReview: () => void;
  onShowManual: () => void;
  showManual: boolean;
}

function FlagItem({ flag }: { flag: CheckFlag }) {
  const view = SEVERITY_VIEW[flag.severity];
  return (
    <li className="rounded-control border border-border bg-surface px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={view.tone} icon={view.icon} label={view.label} />
        <span className="text-caption text-muted-foreground">
          {flag.rule_id}
          {flag.detected_by === "gemini" ? " · AI kiểm" : flag.detected_by === "image" ? " · kiểm ảnh" : " · máy kiểm"}
          {flag.severity === "block" && !flag.overridable ? " · không bỏ qua được" : ""}
        </span>
      </div>
      {flag.evidence && <p className="mt-1 text-caption text-foreground">Đoạn: {flag.evidence}</p>}
      <p className="mt-1 text-caption text-foreground">{flag.explanation}</p>
      {flag.suggestion && <p className="mt-1 text-caption text-muted-foreground">Gợi ý: {flag.suggestion}</p>}
    </li>
  );
}

export function DraftsReview({
  drafts,
  draftFlags,
  matrix,
  isWriting,
  writeError,
  onRetryWrite,
  reviews,
  isChecking,
  reviewError,
  onRetryReview,
  onShowManual,
  showManual,
}: DraftsReviewProps) {
  const names = new Map(DEMO_SEGMENTS.map((s) => [s.id, s.name]));
  const reviewByRef = new Map((reviews ?? []).map((r) => [r.ref, r]));
  const blockingCount = (reviews ?? []).filter((r) => r.blocking).length;

  return (
    <Card
      title="Bản nháp"
      description="Viết theo bảng nhóm khách bạn đã xác nhận. Mỗi bản được kiểm tra: máy kiểm trước, AI kiểm sau."
    >
      {isWriting && (
        <p role="status" className="text-body text-muted-foreground">
          Đang viết bài… (có thể mất 1–3 phút)
        </p>
      )}

      {!isWriting && writeError && (
        <div className="flex flex-col gap-4">
          <Notice tone="action" title="Chưa viết được bài" description={writeError.error} />
          <div className="flex flex-wrap gap-3">
            {writeError.retryable && (
              <Button variant="primary" onClick={onRetryWrite}>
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

      {!isWriting && drafts && (
        <div className="flex flex-col gap-4">
          {matrix && matrix.skipped_segments.length > 0 && (
            <Notice
              tone="waiting"
              title="Một số nhóm không có bản gửi riêng"
              description={matrix.skipped_segments
                .map((s) => `${s.segment_id} ${names.get(s.segment_id) ?? ""} (${s.status === "unclear" ? "Chưa rõ" : "Không áp dụng"})`)
                .join("; ")}
            />
          )}
          {matrix?.needs_expert_input && (
            <Notice
              tone="waiting"
              title="Mọi nhóm đều Chưa rõ"
              description="Chỉ viết bài công khai chung. Cần góp ý chuyên môn trước khi viết bản gửi riêng."
            />
          )}

          {isChecking && (
            <p role="status" className="text-body text-muted-foreground">
              Đang kiểm tra bản nháp… (có thể mất tới 1–3 phút)
            </p>
          )}
          {!isChecking && reviewError && (
            <div className="flex flex-col gap-3">
              <Notice tone="action" title="Chưa kiểm tra được bản nháp" description={reviewError.error} />
              {reviewError.retryable && (
                <div>
                  <Button variant="primary" onClick={onRetryReview}>
                    Kiểm tra lại
                  </Button>
                </div>
              )}
            </div>
          )}
          {!isChecking && reviews && (
            <Notice
              tone={blockingCount > 0 ? "action" : "ok"}
              title={blockingCount > 0 ? `${blockingCount} bản còn cờ Chặn — chưa gửi duyệt được` : "Không còn cờ Chặn"}
              description={
                blockingCount > 0
                  ? "Sửa các đoạn bị cờ Chặn rồi kiểm tra lại. Cờ Chặn bỏ qua được chỉ do Người duyệt quyết, kèm lý do."
                  : "Cờ \"Cần người duyệt\" vẫn chặn đăng cho tới khi Người duyệt quyết."
              }
            />
          )}

          {drafts.map((d) => {
            const ref = refOf(d);
            const review = reviewByRef.get(ref);
            const flags = review
              ? [...review.flags].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity))
              : [];
            return (
              <article key={ref} className="rounded-control border border-border bg-background p-4" aria-label={ref}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-body font-semibold text-foreground">
                    {CHANNEL_LABELS[d.channel]}
                    {d.segment_id ? ` · ${d.segment_id} ${names.get(d.segment_id) ?? ""}` : ""}
                  </p>
                  {review && (
                    <Badge
                      tone={review.blocking ? "action" : review.needs_review ? "waiting" : "ok"}
                      icon={review.blocking ? "!" : review.needs_review ? "⏳" : "✓"}
                      label={review.blocking ? "Còn cờ Chặn" : review.needs_review ? "Cần người duyệt" : "Đạt"}
                    />
                  )}
                </div>
                {d.subject && <p className="mt-2 text-body font-semibold text-foreground">Tiêu đề: {d.subject}</p>}
                <p className="mt-2 whitespace-pre-line text-body text-foreground">{d.text}</p>
                {d.hashtags.length > 0 && <p className="mt-2 text-caption text-brand-dark">{d.hashtags.join(" ")}</p>}
                <p className="mt-2 text-caption text-muted-foreground">
                  Dữ kiện đã dùng: {d.fact_ids_used.join(", ") || "—"} · Bằng chứng: {d.evidence.length}
                </p>
                {flags.length > 0 && (
                  <ul className="mt-3 flex flex-col gap-2" aria-label={`Cờ kiểm tra ${ref}`}>
                    {flags.map((f, i) => (
                      <FlagItem key={`${f.rule_id}-${i}`} flag={f} />
                    ))}
                  </ul>
                )}
              </article>
            );
          })}

          {/* Bản thiếu/thừa không có thẻ riêng, nên báo ở đây (bản thừa cho tệp Chưa rõ đã bị bỏ, D25). */}
          {draftFlags
            .filter((f) => f.code === "missing_variant" || f.code === "unexpected_variant")
            .map((f) => (
              <Notice key={`${f.code}-${f.variant_ref}`} tone="waiting" title="Lưu ý về bộ bản nháp" description={f.message} />
            ))}
        </div>
      )}
    </Card>
  );
}
