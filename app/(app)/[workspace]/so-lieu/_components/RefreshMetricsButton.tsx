"use client";
// Người giữ: Thùy (C16). Nút lấy số liệu mới gọn; báo kết quả ngay cạnh nút.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { refreshMetricsAction, type RefreshMetricsResult } from "../actions";

export function RefreshMetricsButton({ workspace, primary = false }: { workspace: string; primary?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<RefreshMetricsResult | null>(null);

  function onClick() {
    setResult(null);
    startTransition(async () => {
      const res = await refreshMetricsAction(workspace);
      setResult(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        aria-busy={pending}
        className={[
          "inline-flex min-h-touch items-center justify-center gap-1.5 rounded-control border px-3 py-1 text-caption font-semibold transition-colors disabled:opacity-60",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          primary
            ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover"
            : "border-input bg-surface text-foreground hover:border-primary hover:bg-primary-soft",
        ].join(" ")}
      >
        {pending ? "Đang cập nhật…" : "↻ Cập nhật số liệu"}
      </button>
      <div aria-live="polite" className="max-w-sm text-caption sm:text-right">
        {result && !result.ok && <p className="text-state-action">{result.error}</p>}
        {result?.ok && <p className="text-muted-foreground">{result.message}</p>}
        {result?.ok &&
          result.warnings.map((w) => (
            <p key={w} className="text-state-waiting">
              {w}
            </p>
          ))}
      </div>
    </div>
  );
}
