"use client";
// Thẻ tổng quan kiểu Meta Business Suite ("Thông tin chi tiết") + biểu đồ SVG tương tác theo ngày.
// Không dùng thư viện ngoài; chỉ dùng bảng màu chuẩn trong app/globals.css.
import { useId, useState } from "react";
import { Card } from "@/components/ui";
import {
  buildSparklinePath,
  formatCount,
  shortDay,
  type KpiCardData,
  type KpiKey,
} from "@/lib/metrics/summary";

function ChangeBadge({ pct }: { pct: number | null }) {
  if (pct === null) {
    return (
      <span className="inline-flex items-center rounded-control bg-state-draft-bg px-1.5 py-0.5 text-caption font-semibold text-muted-foreground">
        —
      </span>
    );
  }
  const positive = pct > 0;
  const negative = pct < 0;
  const formatted = `${positive ? "+" : ""}${pct.toLocaleString("vi-VN")}%`;
  const tone = positive
    ? "bg-state-ok-bg text-state-ok"
    : negative
      ? "bg-state-action-bg text-state-action"
      : "bg-state-draft-bg text-state-draft";

  return (
    <span className={`inline-flex items-center gap-0.5 rounded-control px-1.5 py-0.5 text-caption font-semibold ${tone}`}>
      {positive ? "↑" : negative ? "↓" : "•"} {formatted}
    </span>
  );
}

function MiniSparkline({ series, active }: { series: readonly { dayKey: string; value: number | null }[]; active: boolean }) {
  const { linePath, areaPath, hasData } = buildSparklinePath(
    series.map((p) => p.value),
    100,
    28,
    3,
  );
  if (!hasData) {
    return <div className="h-7 w-full border-b border-dashed border-border" aria-hidden="true" />;
  }
  return (
    <svg viewBox="0 0 100 28" className="h-7 w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
      <path
        d={areaPath}
        fill={active ? "var(--color-primary)" : "var(--color-muted-foreground)"}
        fillOpacity={active ? 0.14 : 0.08}
      />
      <path
        d={linePath}
        fill="none"
        stroke={active ? "var(--color-primary)" : "var(--color-muted-foreground)"}
        strokeWidth={active ? 2 : 1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function pickAxisIndices(length: number): number[] {
  if (length <= 0) return [];
  if (length <= 7) return Array.from({ length }, (_, i) => i);
  const steps = 4;
  const set = new Set<number>([0, length - 1]);
  for (let i = 1; i < steps; i++) {
    set.add(Math.round((i * (length - 1)) / steps));
  }
  return [...set].sort((a, b) => a - b);
}

function DetailChart({ kpi, rangeLabel }: { kpi: KpiCardData; rangeLabel: string }) {
  const gradId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = kpi.series;
  const knownValues = series.map((p) => p.value).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const hasData = knownValues.length > 0;
  const maxVal = Math.max(1, ...knownValues);

  // Hệ tọa độ SVG rộng 760 x cao 210
  const W = 760;
  const H = 210;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const n = series.length;
  const xAt = (i: number) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
  const yAt = (v: number) => padT + plotH - (v / maxVal) * plotH;

  const coords = series.map((p, i) => ({
    dayKey: p.dayKey,
    value: p.value,
    x: xAt(i),
    y: yAt(p.value ?? 0),
  }));

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const yTicks = [0, Math.round(maxVal / 2), maxVal];
  const xTickIndices = pickAxisIndices(n);
  const hovered = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : null;
  const barWidth = n > 0 ? Math.max(3, Math.min(24, plotW / n - 2)) : 10;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-section font-semibold text-foreground">{kpi.label} theo ngày</h3>
          <p className="text-caption text-muted-foreground">
            {rangeLabel} · {kpi.subtitle}
          </p>
        </div>
        <div className="text-right">
          {hovered ? (
            <p className="text-caption font-semibold text-foreground">
              Ngày {shortDay(hovered.dayKey)}: {formatCount(hovered.value)} {hovered.value !== null ? kpi.unit : ""}
            </p>
          ) : (
            <p className="text-caption text-muted-foreground">Di chuột vào biểu đồ để xem từng ngày</p>
          )}
        </div>
      </div>

      {!hasData ? (
        <div className="flex h-44 items-center justify-center rounded-control border border-dashed border-border bg-background text-caption text-muted-foreground">
          Chưa có dữ liệu theo ngày cho chỉ số này.
        </div>
      ) : (
        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-52 w-full select-none"
            role="img"
            aria-label={`Biểu đồ ${kpi.label} theo ngày (${rangeLabel})`}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Đường lưới ngang + nhãn trục Y */}
            {yTicks.map((tick, idx) => {
              const y = yAt(tick);
              return (
                <g key={`${tick}-${idx}`}>
                  <line
                    x1={padL}
                    x2={W - padR}
                    y1={y}
                    y2={y}
                    stroke="var(--color-border)"
                    strokeDasharray={tick === 0 ? undefined : "3 3"}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--color-muted-foreground)"
                    fontSize="11"
                  >
                    {tick.toLocaleString("vi-VN")}
                  </text>
                </g>
              );
            })}

            {/* Dữ liệu: cột cho bài đăng, đường + vùng cho các chỉ số khác */}
            {kpi.chartType === "bar" ? (
              coords.map((c, i) => {
                const v = c.value ?? 0;
                const barH = v > 0 ? Math.max(3, (v / maxVal) * plotH) : 0;
                const isActive = hoverIdx === i;
                return (
                  <rect
                    key={c.dayKey}
                    x={c.x - barWidth / 2}
                    y={padT + plotH - barH}
                    width={barWidth}
                    height={barH}
                    rx={3}
                    fill={isActive ? "var(--color-primary-hover)" : "var(--color-primary)"}
                    opacity={hoverIdx === null || isActive ? 0.9 : 0.45}
                  />
                );
              })
            ) : (
              <>
                <path d={areaPath} fill={`url(#${gradId})`} />
                <path
                  d={linePath}
                  fill="none"
                  stroke="var(--color-primary)"
                  strokeWidth={2.25}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </>
            )}

            {/* Đường gióng & chấm khi hover */}
            {hovered && (
              <g>
                <line
                  x1={hovered.x}
                  x2={hovered.x}
                  y1={padT}
                  y2={padT + plotH}
                  stroke="var(--color-primary)"
                  strokeOpacity="0.35"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={hovered.x}
                  cy={hovered.y}
                  r={4.5}
                  fill="var(--color-surface)"
                  stroke="var(--color-primary)"
                  strokeWidth={2.5}
                />
              </g>
            )}

            {/* Nhãn trục ngày gọn */}
            {xTickIndices.map((idx) => {
              const c = coords[idx];
              if (!c) return null;
              const anchor = idx === 0 ? "start" : idx === n - 1 ? "end" : "middle";
              return (
                <text
                  key={c.dayKey}
                  x={c.x}
                  y={H - 6}
                  textAnchor={anchor}
                  fill="var(--color-muted-foreground)"
                  fontSize="11"
                >
                  {shortDay(c.dayKey)}
                </text>
              );
            })}

            {/* Vùng bắt chuột từng ngày */}
            {coords.map((c, i) => {
              const step = n > 1 ? plotW / (n - 1) : plotW;
              return (
                <rect
                  key={`hit-${c.dayKey}`}
                  x={Math.max(padL, c.x - step / 2)}
                  y={padT}
                  width={step}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onFocus={() => setHoverIdx(i)}
                >
                  <title>{`${shortDay(c.dayKey)}: ${formatCount(c.value)}${c.value !== null ? ` ${kpi.unit}` : ""}`}</title>
                </rect>
              );
            })}
          </svg>
        </div>
      )}
    </Card>
  );
}

export function InsightsDashboard({ kpis, rangeLabel }: { kpis: readonly KpiCardData[]; rangeLabel: string }) {
  const [selectedKey, setSelectedKey] = useState<KpiKey>("views");
  const activeKpi = kpis.find((k) => k.key === selectedKey) ?? kpis[0];

  if (!activeKpi) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const isActive = kpi.key === activeKpi.key;
          return (
            <button
              key={kpi.key}
              type="button"
              onClick={() => setSelectedKey(kpi.key)}
              aria-pressed={isActive}
              className={[
                "flex flex-col gap-2 rounded-card border bg-surface p-3.5 text-left transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isActive
                  ? "border-primary bg-primary-soft/40"
                  : "border-border hover:border-primary/60",
              ].join(" ")}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption font-semibold text-muted-foreground">{kpi.label}</span>
                <ChangeBadge pct={kpi.changePct} />
              </div>
              <div className="text-page font-semibold text-foreground">{formatCount(kpi.value)}</div>
              <MiniSparkline series={kpi.series} active={isActive} />
              <p className="truncate text-caption text-muted-foreground" title={kpi.subtitle}>
                {kpi.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      <DetailChart kpi={activeKpi} rangeLabel={rangeLabel} />
    </div>
  );
}
