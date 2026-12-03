"use client";
// Hộp xác nhận tự chịu trách nhiệm khi người dùng bấm ✕ để giữ nguyên:
// - kind="circumvention": cảnh báo cách viết lách kiểm duyệt (POL_CIRCUMVENTION)
// - kind="sensitive": cảnh báo từ ngữ/chủ đề nhạy cảm (CNT-01, CNT-08, AI_SENSITIVE_TOPIC, REACH_SENSITIVE_WORDING, POL_PERSONAL_ATTRIBUTE, thẻ gộp/has_sensitive_terms)
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui";
import type { SelfResponsibilityKind } from "@/lib/checks/circumvention";

export interface SensitiveKeepConfirmModalProps {
  /** Phân loại nội dung cảnh báo: lách kiểm duyệt hoặc từ ngữ nhạy cảm. */
  kind?: SelfResponsibilityKind;
  /** Đóng hộp xác nhận mà không bỏ qua cảnh báo. */
  onCancel: () => void;
  /** Xác nhận giữ nguyên và tự chịu trách nhiệm (chỉ gọi khi đã tích ô bắt buộc). */
  onConfirm: () => void;
}

const MODAL_COPY: Record<SelfResponsibilityKind, { title: string; body: string }> = {
  circumvention: {
    title: "Giữ cách viết lách kiểm duyệt?",
    body: "Facebook và Instagram xếp kiểu viết này vào lỗi lách hệ thống. Trang có thể bị giảm tiếp cận, gỡ bài hoặc khóa vĩnh viễn, và kháng nghị sẽ khó hơn. Khuyến nghị dùng cách nói uyển ngữ.",
  },
  sensitive: {
    title: "Giữ nguyên từ ngữ nhạy cảm?",
    body: "Facebook và Instagram có thể giảm tiếp cận hoặc gỡ bài chứa từ ngữ này, kể cả khi đúng ngữ cảnh. Vi phạm lặp lại có thể khiến trang bị hạn chế hoặc khóa. Khuyến nghị viết uyển ngữ.",
  },
};

export function SensitiveKeepConfirmModal({
  kind = "sensitive",
  onCancel,
  onConfirm,
}: SensitiveKeepConfirmModalProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const titleId = useId();
  const descId = useId();
  const checkboxId = useId();
  const copy = MODAL_COPY[kind];

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-md rounded-card border border-border bg-surface p-5 shadow-lg"
      >
        <h3 id={titleId} className="text-section font-semibold text-foreground">
          {copy.title}
        </h3>

        <p id={descId} className="mt-2 text-body leading-relaxed text-muted-foreground">
          {copy.body}
        </p>

        <label
          htmlFor={checkboxId}
          className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-control border border-state-waiting-border bg-state-waiting-bg/50 p-3 text-caption text-foreground"
        >
          <input
            id={checkboxId}
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
          <span className="leading-snug">
            Tôi tự chịu trách nhiệm về rủi ro pháp lý, tranh chấp và việc mất fanpage.
          </span>
        </label>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <Button variant="primary" autoFocus onClick={onCancel}>
            Quay lại sửa
          </Button>
          <Button
            variant="secondary"
            disabled={!acknowledged}
            onClick={() => {
              if (!acknowledged) return;
              onConfirm();
            }}
            className="border-state-action-border text-state-action hover:border-state-action hover:bg-state-action-bg"
          >
            Giữ nguyên và xác nhận
          </Button>
        </div>
      </div>
    </div>
  );
}
