"use client";
// Hộp chọn cách sửa khi bấm ✓ trên thẻ từ ngữ/chủ đề nhạy cảm (D):
// (1) Chuyển sang uyển ngữ Tầng 1 (radio từng từ + mục Để AI tự chọn)
// (2) Bỏ cụm này (xóa cục bộ)
// (3) Thay bằng cụm khác (ô nhập tự gõ)
import { useEffect, useId, useMemo, useState } from "react";
import { Button } from "@/components/ui";
import type { CheckFlag } from "@/lib/checks/types";
import {
  extractSensitiveTermOptions,
  isNonSensitiveHostFlag,
  type LocalSensitiveFixAction,
} from "./sensitiveFixLogic";

export type SensitiveFixChoice =
  | { mode: "local"; action: LocalSensitiveFixAction }
  | { mode: "ai_euphemism" };

export interface SensitiveFixModalProps {
  flag: CheckFlag;
  onCancel: () => void;
  onApply: (choice: SensitiveFixChoice) => void;
}

type FixOptionMode = "euphemism" | "remove" | "custom";

export function SensitiveFixModal({ flag, onCancel, onApply }: SensitiveFixModalProps) {
  const termOptions = useMemo(() => extractSensitiveTermOptions(flag), [flag]);
  const hasTier1Options = termOptions.length > 0;
  const isHostWithSensitive = isNonSensitiveHostFlag(flag);

  const [mode, setMode] = useState<FixOptionMode>("euphemism");
  const [useAiEuphemism, setUseAiEuphemism] = useState<boolean>(!hasTier1Options);
  const [selectedByTerm, setSelectedByTerm] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const opt of termOptions) {
      if (opt.euphemisms[0]) init[opt.term] = opt.euphemisms[0];
    }
    return init;
  });
  const [customText, setCustomText] = useState("");

  const titleId = useId();
  const groupPrefix = useId();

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

  const canApply =
    mode === "euphemism" ||
    mode === "remove" ||
    (mode === "custom" && customText.trim().length > 0);

  function handleApply() {
    if (!canApply) return;
    if (mode === "euphemism") {
      if (useAiEuphemism || !hasTier1Options) {
        onApply({ mode: "ai_euphemism" });
        return;
      }
      onApply({ mode: "local", action: { kind: "euphemism", replacements: selectedByTerm } });
      return;
    }
    if (mode === "remove") {
      onApply({ mode: "local", action: { kind: "remove" } });
      return;
    }
    onApply({ mode: "local", action: { kind: "custom", replacement: customText.trim() } });
  }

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
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-card border border-border bg-surface p-5 shadow-lg"
      >
        <h3 id={titleId} className="text-section font-semibold text-foreground">
          Chọn cách sửa từ ngữ nhạy cảm
        </h3>

        {flag.evidence && (
          <p className="mt-1.5 border-l-2 border-border pl-2.5 text-caption text-muted-foreground">
            Đoạn cần sửa: <span className="font-medium text-foreground">{flag.evidence}</span>
          </p>
        )}

        <div className="mt-4 flex flex-col gap-3">
          {/* Lựa chọn 1: Chuyển sang uyển ngữ */}
          <div
            className={[
              "rounded-control border p-3 transition-colors",
              mode === "euphemism" ? "border-primary bg-primary-soft/35" : "border-border bg-background/50",
            ].join(" ")}
          >
            <label className="flex cursor-pointer items-center gap-2 text-body font-semibold text-foreground">
              <input
                type="radio"
                name={`${groupPrefix}-mode`}
                checked={mode === "euphemism"}
                onChange={() => setMode("euphemism")}
                className="h-4 w-4 cursor-pointer accent-primary"
              />
              <span>Chuyển sang uyển ngữ</span>
            </label>

            {mode === "euphemism" && (
              <div className="mt-2.5 flex flex-col gap-2.5 pl-6">
                {termOptions.map((opt) => (
                  <div key={opt.term} className="flex flex-col gap-1">
                    <p className="text-caption font-medium text-foreground">
                      Thay &ldquo;{opt.term}&rdquo; bằng:
                    </p>
                    <div className="flex flex-col gap-1">
                      {opt.euphemisms.map((euph) => (
                        <label
                          key={euph}
                          className="flex cursor-pointer items-center gap-2 text-caption text-foreground"
                        >
                          <input
                            type="radio"
                            name={`${groupPrefix}-term-${opt.term}`}
                            checked={!useAiEuphemism && selectedByTerm[opt.term] === euph}
                            onChange={() => {
                              setUseAiEuphemism(false);
                              setSelectedByTerm((prev) => ({ ...prev, [opt.term]: euph }));
                            }}
                            className="h-4 w-4 cursor-pointer accent-primary"
                          />
                          <span>{euph}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                <label className="flex cursor-pointer items-center gap-2 border-t border-border/70 pt-2 text-caption font-medium text-foreground">
                  <input
                    type="radio"
                    name={`${groupPrefix}-euph-ai`}
                    checked={useAiEuphemism || !hasTier1Options}
                    onChange={() => setUseAiEuphemism(true)}
                    className="h-4 w-4 cursor-pointer accent-primary"
                  />
                  <span>Để AI tự chọn cách nói phù hợp</span>
                </label>
              </div>
            )}
          </div>

          {/* Lựa chọn 2: Bỏ cụm này */}
          <label
            className={[
              "flex cursor-pointer items-start gap-2 rounded-control border p-3 transition-colors",
              mode === "remove" ? "border-primary bg-primary-soft/35" : "border-border bg-background/50",
            ].join(" ")}
          >
            <input
              type="radio"
              name={`${groupPrefix}-mode`}
              checked={mode === "remove"}
              onChange={() => setMode("remove")}
              className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-primary"
            />
            <span className="flex flex-col">
              <span className="text-body font-semibold text-foreground">Bỏ cụm này</span>
              <span className="text-caption text-muted-foreground">
                {isHostWithSensitive
                  ? "Xóa chi tiết không có trong nguồn khỏi bài viết."
                  : "Xóa đoạn/cụm chứa từ nhạy cảm khỏi bài viết."}
              </span>
            </span>
          </label>

          {/* Lựa chọn 3: Thay bằng cụm khác */}
          <div
            className={[
              "rounded-control border p-3 transition-colors",
              mode === "custom" ? "border-primary bg-primary-soft/35" : "border-border bg-background/50",
            ].join(" ")}
          >
            <label className="flex cursor-pointer items-center gap-2 text-body font-semibold text-foreground">
              <input
                type="radio"
                name={`${groupPrefix}-mode`}
                checked={mode === "custom"}
                onChange={() => setMode("custom")}
                className="h-4 w-4 cursor-pointer accent-primary"
              />
              <span>Thay bằng cụm khác</span>
            </label>

            {mode === "custom" && (
              <div className="mt-2 pl-6">
                <input
                  type="text"
                  autoFocus
                  maxLength={200}
                  value={customText}
                  onChange={(event) => setCustomText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && canApply) {
                      event.preventDefault();
                      handleApply();
                    }
                  }}
                  placeholder="Nhập cụm từ thay thế…"
                  aria-label="Nhập cụm từ thay thế"
                  className="w-full rounded-control border border-input bg-surface px-3 py-2 text-body text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Hủy
          </Button>
          <Button variant="primary" disabled={!canApply} onClick={handleApply}>
            Áp dụng
          </Button>
        </div>
      </div>
    </div>
  );
}
