"use client";
// Render đoạn văn bản có highlight (<mark>) kèm số thứ tự nhỏ trùng với danh sách cảnh báo (A3).
import { Fragment } from "react";
import type { CheckSeverity } from "@/lib/checks/types";
import { buildHighlightSegments, type HighlightMark } from "./flagHighlightLogic";

export interface HighlightedTextProps {
  text: string;
  marks: readonly HighlightMark[];
  idPrefix: string;
  flashNumber: number | null;
  /** Giới hạn số thứ tự được gắn id neo cuộn trong khối này (tránh trùng id giữa thân bài và hashtag). */
  anchorNumbers?: ReadonlySet<number>;
  className?: string;
}

function getMarkClass(severity: CheckSeverity, flashing: boolean): string {
  const base =
    severity === "block"
      ? "rounded-sm bg-state-action-bg px-0.5 text-foreground"
      : severity === "review"
        ? "rounded-sm bg-state-waiting-bg px-0.5 text-foreground"
        : "bg-transparent text-foreground underline decoration-primary/50 decoration-2 underline-offset-2";
  return flashing ? `${base} animate-pulse ring-2 ring-primary` : base;
}

export function HighlightedText({
  text,
  marks,
  idPrefix,
  flashNumber,
  anchorNumbers,
  className,
}: HighlightedTextProps) {
  const segments = buildHighlightSegments(text, marks);
  const attachedAnchors = new Set<number>();

  return (
    <p className={className}>
      {segments.map((segment, index) => {
        if (!segment.severity) {
          return <Fragment key={index}>{segment.text}</Fragment>;
        }
        const flashing = flashNumber !== null && segment.numbers.includes(flashNumber);
        return (
          <Fragment key={index}>
            {segment.startsNumbers.map((num) => {
              const shouldAttachId =
                !attachedAnchors.has(num) && (!anchorNumbers || anchorNumbers.has(num));
              if (shouldAttachId) attachedAnchors.add(num);
              return (
                <sup
                  key={`sup-${index}-${num}`}
                  id={shouldAttachId ? `${idPrefix}-hl-${num}` : undefined}
                  className="mr-0.5 inline-flex h-4 min-w-[1rem] align-super items-center justify-center rounded-full border border-border bg-surface px-1 text-[10px] font-semibold leading-none text-muted-foreground"
                >
                  {num}
                </sup>
              );
            })}
            <mark className={getMarkClass(segment.severity, flashing)}>{segment.text}</mark>
          </Fragment>
        );
      })}
    </p>
  );
}
