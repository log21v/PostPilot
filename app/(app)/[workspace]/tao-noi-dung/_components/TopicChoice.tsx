"use client";
// MT-P1: Điểm dừng 1 — Chọn chủ đề đăng bài ngay sau bước Tóm tắt ý chính (bước 2).
// Mỗi phương án mang kèm nhãn chế độ ("Tin cập nhật" hoặc "Quảng bá"); ô tự nhập nhiều dòng tối đa 1.000 ký tự.
import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import {
  TOPIC_MAX_LENGTH,
  cleanCustomTopicInput,
  getTopicModeLabel,
  type TopicChoiceOption,
  type TopicSelection,
} from "./topicChoiceLogic";

export interface TopicChoiceProps {
  options: readonly TopicChoiceOption[];
  selection: TopicSelection;
  customTopic: string;
  onSelect: (next: TopicSelection) => void;
  onCustomTopicChange: (value: string) => void;
  onContinue: () => void;
  continueDisabled: boolean;
  continueLabel?: string;
  continueErrorHint?: string;
  factsSlot?: ReactNode;
  busy?: boolean;
}

export function TopicChoice({
  options,
  selection,
  customTopic,
  onSelect,
  onCustomTopicChange,
  onContinue,
  continueDisabled,
  continueLabel = "Tiếp tục viết bài",
  continueErrorHint,
  factsSlot,
  busy = false,
}: TopicChoiceProps) {
  const visibleOptions = options.slice(0, 3);
  const hasOptions = visibleOptions.length > 0;
  const isCustomSelected = !hasOptions || selection.kind === "custom";

  return (
    <section
      aria-label="Chọn chủ đề đăng bài"
      className="flex flex-col gap-2.5 rounded-card border border-border bg-surface p-3.5"
    >
      <h2 className="text-section font-semibold text-foreground">
        Bạn muốn bài tập trung vào điều gì?
      </h2>

      {hasOptions ? (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="sr-only">Chọn một chủ đề hoặc mô tả chủ đề khác của bạn</legend>

          {visibleOptions.map((option, index) => {
            const checked = selection.kind === "option" && selection.index === index;
            const radioId = `topic-option-${index}`;
            const modeLabel = getTopicModeLabel(option.mode);
            const isCampaign = option.mode === "campaign";

            return (
              <label
                key={`${option.title}-${index}`}
                htmlFor={radioId}
                className={[
                  "flex cursor-pointer items-start gap-2.5 rounded-control border px-2.5 py-2 transition-colors",
                  checked
                    ? "border-primary bg-primary-soft text-foreground"
                    : "border-input bg-surface text-foreground hover:border-primary",
                ].join(" ")}
              >
                <input
                  id={radioId}
                  type="radio"
                  name="topic-choice"
                  checked={checked}
                  onChange={() => onSelect({ kind: "option", index })}
                  disabled={busy}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-body font-semibold text-foreground">{option.title}</span>
                    <span
                      className={[
                        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none",
                        isCampaign
                          ? "bg-state-waiting-bg text-state-waiting"
                          : "bg-state-draft-bg text-state-draft",
                      ].join(" ")}
                    >
                      {modeLabel}
                    </span>
                  </span>
                  {option.hint && (
                    <span className="mt-0.5 block line-clamp-2 text-caption text-muted-foreground">
                      {option.hint}
                    </span>
                  )}
                </span>
              </label>
            );
          })}

          <div
            className={[
              "flex flex-col gap-1.5 rounded-control border px-2.5 py-2 transition-colors",
              isCustomSelected
                ? "border-primary bg-primary-soft text-foreground"
                : "border-input bg-surface text-foreground hover:border-primary",
            ].join(" ")}
          >
            <label htmlFor="topic-option-custom" className="flex cursor-pointer items-center gap-2.5">
              <input
                id="topic-option-custom"
                type="radio"
                name="topic-choice"
                checked={isCustomSelected}
                onChange={() => onSelect({ kind: "custom" })}
                disabled={busy}
                className="h-4 w-4 shrink-0 accent-primary"
              />
              <span className="text-body font-semibold text-foreground">Chủ đề khác của bạn</span>
            </label>
            <div className="pl-6">
              <textarea
                id="topic-custom-input"
                rows={2}
                value={customTopic}
                maxLength={TOPIC_MAX_LENGTH}
                disabled={busy}
                placeholder="Mô tả góc bạn muốn nhấn mạnh, đối tượng đọc hoặc cách triển khai (tối đa 1.000 ký tự)"
                aria-label="Chủ đề khác của bạn"
                onFocus={() => onSelect({ kind: "custom" })}
                onChange={(event) => {
                  onSelect({ kind: "custom" });
                  onCustomTopicChange(cleanCustomTopicInput(event.target.value));
                }}
                className="w-full resize-y rounded-control border border-input bg-surface px-2.5 py-1.5 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
              <p className="mt-0.5 text-right text-caption tabular-nums text-muted-foreground">
                {customTopic.length}/{TOPIC_MAX_LENGTH}
              </p>
            </div>
          </div>
        </fieldset>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="topic-custom-input" className="text-caption font-semibold text-foreground">
            Mô tả góc bạn muốn nhấn mạnh (có thể bỏ trống)
          </label>
          <textarea
            id="topic-custom-input"
            rows={2}
            value={customTopic}
            maxLength={TOPIC_MAX_LENGTH}
            disabled={busy}
            placeholder="Mô tả góc bạn muốn nhấn mạnh hoặc để trống để tiếp tục (tối đa 1.000 ký tự)"
            onChange={(event) => onCustomTopicChange(cleanCustomTopicInput(event.target.value))}
            className="w-full resize-y rounded-control border border-input bg-surface px-2.5 py-1.5 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
          <p className="text-right text-caption tabular-nums text-muted-foreground">
            {customTopic.length}/{TOPIC_MAX_LENGTH}
          </p>
        </div>
      )}

      {factsSlot && <div className="border-t border-border pt-3">{factsSlot}</div>}

      {continueErrorHint && (
        <p role="status" className="text-caption font-medium text-state-action">
          {continueErrorHint}
        </p>
      )}

      <Button variant="primary" fullWidth onClick={onContinue} disabled={continueDisabled}>
        {continueLabel}
      </Button>
    </section>
  );
}
