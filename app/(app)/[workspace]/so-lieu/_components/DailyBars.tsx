// Người giữ: Thùy (C16). Biểu đồ cột nhỏ theo ngày (1 dãy số, 1 trục). Di chuột lên cột để xem số của ngày đó.
// Bảng số đầy đủ nằm ở danh sách bài bên dưới, nên biểu đồ chỉ để nhìn xu hướng.
import { shortDay, type DailyPoint } from "@/lib/metrics/summary";

export function DailyBars({
  title,
  points,
  value,
  unit,
}: {
  title: string;
  points: readonly DailyPoint[];
  value: (p: DailyPoint) => number;
  unit: string;
}) {
  const max = Math.max(1, ...points.map(value));
  const total = points.reduce((s, p) => s + value(p), 0);
  const first = points[0];
  const last = points[points.length - 1];
  const peak = points.reduce<DailyPoint | null>((best, p) => (best === null || value(p) > value(best) ? p : best), null);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-caption font-semibold text-foreground">{title}</span>
        <span className="text-caption text-muted-foreground">
          Tổng {total.toLocaleString("vi-VN")} {unit}
          {peak && value(peak) > 0 ? ` · cao nhất ${value(peak).toLocaleString("vi-VN")} ngày ${shortDay(peak.dayKey)}` : ""}
        </span>
      </figcaption>
      <div
        role="img"
        aria-label={`${title}: tổng ${total} ${unit} từ ${first ? shortDay(first.dayKey) : ""} đến ${last ? shortDay(last.dayKey) : ""}`}
        className="flex h-24 items-end gap-[2px] border-b border-border"
      >
        {points.map((p) => {
          const v = value(p);
          return (
            <div
              key={p.dayKey}
              title={`${shortDay(p.dayKey)}: ${v.toLocaleString("vi-VN")} ${unit}`}
              className="group flex h-full min-w-0 flex-1 items-end"
            >
              <div
                className={v > 0 ? "w-full rounded-t-[4px] bg-primary group-hover:bg-primary-hover" : "w-full bg-transparent"}
                style={{ height: v > 0 ? `${Math.max(4, (v / max) * 100)}%` : 0 }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-caption text-muted-foreground">
        <span>{first ? shortDay(first.dayKey) : ""}</span>
        <span>{last ? shortDay(last.dayKey) : ""}</span>
      </div>
    </figure>
  );
}
