"use client";
// Người giữ: Thùy (C16). Nút lấy số liệu mới từ Meta; báo kết quả ngay cạnh nút.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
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
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <Button variant={primary ? "primary" : "secondary"} onClick={onClick} disabled={pending} aria-busy={pending}>
        {pending ? "Đang lấy số liệu…" : "↻ Cập nhật số liệu"}
      </Button>
      <div aria-live="polite" className="max-w-sm text-caption sm:text-right">
        {result && !result.ok && <p className="text-state-action">{result.error}</p>}
        {result?.ok && <p className="text-muted-foreground">{result.message}</p>}
        {result?.ok && result.warnings.map((w) => (
          <p key={w} className="text-state-waiting">{w}</p>
        ))}
      </div>
    </div>
  );
}
