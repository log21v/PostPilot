"use client";
// MT-P1: Điểm dừng 1 — Chọn chủ đề đăng bài ngay sau bước Tóm tắt ý chính (bước 2).
// Dùng 1 thẻ Card duy nhất (không thẻ lồng thẻ), 1 màu nhấn, 1 nút chính "Tiếp tục viết bài".
import { Button, Card } from "@/components/ui";
import type { CreateMode } from "../../_demo/data";
import {
  TOPIC_MAX_LENGTH,
  cleanCustomTopicInput,
  type TopicChoiceOption,
  type TopicSelection,
} from "./topicChoiceLogic";

export interface TopicChoiceProps {
  options: readonly TopicChoiceOption[];
  selection: TopicSelection;
  customTopic: string;
  onSelect: (next: TopicSelection) => void;
  onCustomTopicChange: (value: string) => void;
  mode: CreateMode;
  modeReason?: string;
  modeConfirmed: boolean;
  modeOverridden: boolean;
  onConfirmMode: () => void;
  onSwitchMode: (nextMode: CreateMode) => void;
  onContinue: () => void;
  continueDisabled: boolean;
  continueLabel?: string;
  busy?: boolean;
}

export function TopicChoice({
  options,
  selection,
  customTopic,
  onSelect,
  onCustomTopicChange,
  mode,
  modeReason,
  modeConfirmed,
  modeOverridden,
  onConfirmMode,
  onSwitchMode,
  onContinue,
  continueDisabled,
  continueLabel = "Tiếp tục viết bài",
  busy = false,
}: TopicChoiceProps) {
  const visibleOptions = options.slice(0, 3);
  const hasOptions = visibleOptions.length > 0;
  const isCustomSelected = !hasOptions || selection.kind === "custom";

  return (
    <Card title="Bạn muốn bài tập trung vào điều gì?">
      <div className="flex flex-col gap-4">
        {/* Dòng gợi ý chế độ gọn trong cùng thẻ (không dùng thẻ lồng thẻ). */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="min-w-0 flex-1">
            <p className="text-caption font-semibold text-foreground">
              {mode === "promo"
                ? "PostPilot hiểu đây là bài quảng bá, khuyến mãi. Đúng không?"
                : "PostPilot hiểu đây là tin cập nhật cần giữ đúng theo bài gốc. Đúng không?"}
            </p>
            {modeReason && !modeOverridden && (
              <p className="mt-0.5 text-caption text-muted-foreground">{modeReason}</p>
            )}
            {modeConfirmed && (
              <p className="mt-0.5 text-caption font-semibold text-state-ok">
                Đã xác nhận: {mode === "promo" ? "Bài quảng bá, khuyến mãi" : "Tin cập nhật theo bài gốc"}.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={onConfirmMode} disabled={busy}>
              Đúng
            </Button>
            <Button
              variant="secondary"
              onClick={() => onSwitchMode(mode === "promo" ? "news" : "promo")}
              disabled={busy}
            >
              {mode === "promo" ? "Đổi sang tin cập nhật" : "Đổi sang quảng bá, khuyến mãi"}
            </Button>
          </div>
        </div>

        {hasOptions ? (
          <fieldset className="flex flex-col gap-2.5">
            <legend className="sr-only">Chọn một chủ đề hoặc nhập chủ đề khác của bạn</legend>

            {visibleOptions.map((option, index) => {
              const checked = selection.kind === "option" && selection.index === index;
              const radioId = `topic-option-${index}`;
              return (
                <label
                  key={`${option.title}-${index}`}
                  htmlFor={radioId}
                  className={[
                    "flex min-h-[3.25rem] cursor-pointer items-start gap-3 rounded-control border px-4 py-3 transition-colors",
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
                    className="mt-1 h-5 w-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-foreground">{option.title}</span>
                    {option.hint && (
                      <span className="mt-0.5 block text-caption text-muted-foreground">{option.hint}</span>
                    )}
                  </span>
                </label>
              );
            })}

            <div
              className={[
                "flex flex-col gap-2 rounded-control border px-4 py-3 transition-colors",
                isCustomSelected
                  ? "border-primary bg-primary-soft text-foreground"
                  : "border-input bg-surface text-foreground hover:border-primary",
              ].join(" ")}
            >
              <label htmlFor="topic-option-custom" className="flex cursor-pointer items-center gap-3">
                <input
                  id="topic-option-custom"
                  type="radio"
                  name="topic-choice"
                  checked={isCustomSelected}
                  onChange={() => onSelect({ kind: "custom" })}
                  disabled={busy}
                  className="h-5 w-5 shrink-0 accent-primary"
                />
                <span className="text-body font-semibold text-foreground">Chủ đề khác của bạn</span>
              </label>
              <div className="pl-8">
                <input
                  id="topic-custom-input"
                  type="text"
                  value={customTopic}
                  maxLength={TOPIC_MAX_LENGTH}
                  disabled={busy}
                  placeholder="Nhập chủ đề bạn muốn nhấn mạnh (một dòng)"
                  aria-label="Chủ đề khác của bạn"
                  onFocus={() => onSelect({ kind: "custom" })}
                  onChange={(event) => {
                    onSelect({ kind: "custom" });
                    onCustomTopicChange(cleanCustomTopicInput(event.target.value));
                  }}
                  className="min-h-[3.25rem] w-full rounded-control border border-input bg-surface px-3.5 py-2 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
                <p className="mt-1 text-right text-caption text-muted-foreground">
                  {customTopic.length}/{TOPIC_MAX_LENGTH}
                </p>
              </div>
            </div>
          </fieldset>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="topic-custom-input" className="text-body font-semibold text-foreground">
              Bạn muốn bài tập trung vào điều gì? (có thể bỏ trống)
            </label>
            <input
              id="topic-custom-input"
              type="text"
              value={customTopic}
              maxLength={TOPIC_MAX_LENGTH}
              disabled={busy}
              placeholder="Nhập chủ đề bạn muốn nhấn mạnh hoặc để trống để tiếp tục"
              onChange={(event) => onCustomTopicChange(cleanCustomTopicInput(event.target.value))}
              className="min-h-[3.25rem] w-full rounded-control border border-input bg-surface px-3.5 py-2 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
            <p className="text-right text-caption text-muted-foreground">
              {customTopic.length}/{TOPIC_MAX_LENGTH}
            </p>
          </div>
        )}

        <Button variant="primary" fullWidth onClick={onContinue} disabled={continueDisabled}>
          {continueLabel}
        </Button>
      </div>
    </Card>
  );
}
