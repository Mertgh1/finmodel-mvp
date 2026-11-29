"use client";

import { useEffect, useRef, useState } from "react";
import { formatMonthLabel } from "@/lib/format";

export interface LineSeries {
  id: string;
  label: string;
  values: number[];
  /** CSS colour, e.g. "var(--series-1)". */
  color: string;
}

interface LineChartProps {
  series: LineSeries[];
  /** YYYY-MM label per point. */
  months: string[];
  format: (v: number) => string;
  height?: number;
  ariaLabel: string;
}

const M = { top: 12, right: 92, bottom: 24, left: 64 };

/** "Nice" axis ticks (1/2/5 × 10^k) covering [lo, hi], always including 0. */
function ticks(lo: number, hi: number, count = 5): number[] {
  const span = hi - lo || Math.abs(hi) || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((f) => f * mag).find((s) => s >= raw) ?? 10 * mag;
  const first = Math.floor(lo / step);
  const last = Math.ceil(hi / step); // the top tick always covers the highest value
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** Multi-series monthly line chart: 2px lines, direct end labels, crosshair tooltip on hover. */
export function LineChart({ series, months, format, height = 260, ariaLabel }: LineChartProps) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(320, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const all = series.flatMap((s) => s.values);
  const yt = ticks(Math.min(0, ...all), Math.max(0, ...all));
  const [y0, y1] = [yt[0], yt[yt.length - 1]];
  const iw = width - M.left - M.right;
  const ih = height - M.top - M.bottom;
  const n = months.length;
  const x = (i: number) => M.left + (n <= 1 ? 0 : (i / (n - 1)) * iw);
  const y = (v: number) => M.top + (1 - (v - y0) / (y1 - y0 || 1)) * ih;
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");

  // Direct labels at the right end, nudged apart so they never overlap.
  const ends = series.map((s) => ({ s, yy: y(s.values[n - 1] ?? 0) })).sort((a, b) => a.yy - b.yy);
  for (let i = 1; i < ends.length; i++) ends[i].yy = Math.max(ends[i].yy, ends[i - 1].yy + 14);

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - M.left) / iw) * (n - 1));
    setHover(i >= 0 && i < n ? i : null);
  };

  return (
    <div ref={box} dir="ltr" className="relative w-full">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {yt.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={M.left + iw} y1={y(t)} y2={y(t)} stroke="currentColor"
              className={t === 0 ? "text-foreground/40" : "text-border"} strokeWidth={1} />
            <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[10px]">{format(t)}</text>
          </g>
        ))}
        {months.map((ym, i) => (i % 12 === 0 ? (
          <text key={ym} x={x(i)} y={height - 6} textAnchor="start" className="fill-muted-foreground text-[10px]">{formatMonthLabel(ym)}</text>
        ) : null))}
        {series.map((s) => <path key={s.id} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />)}
        {ends.map(({ s, yy }) => (
          <text key={s.id} x={M.left + iw + 6} y={yy} dy="0.32em" className="fill-foreground text-[11px] font-medium">{s.label}</text>
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + ih} className="stroke-foreground/30" strokeWidth={1} />
            {series.map((s) => (
              <circle key={s.id} cx={x(hover)} cy={y(s.values[hover])} r={4} fill={s.color} className="stroke-card" strokeWidth={2} />
            ))}
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-2 z-10 rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-md"
          style={{ left: Math.min(x(hover) + 12, width - 190) }}>
          <p className="mb-1 font-medium">M{hover + 1} · {formatMonthLabel(months[hover])}</p>
          {series.map((s) => (
            <p key={s.id} className="flex items-center gap-1.5 tabular-nums">
              <span className="inline-block h-0.5 w-3" style={{ background: s.color }} />
              <span className="text-muted-foreground">{s.label}</span>
              <span className="ml-auto pl-3">{format(s.values[hover])}</span>
            </p>
          ))}
        </div>
      )}
      <div className="mt-1 flex flex-wrap gap-3 pl-16 text-xs text-muted-foreground" aria-hidden>
        {series.map((s) => (
          <span key={s.id} className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4" style={{ background: s.color }} />{s.label}</span>
        ))}
      </div>
    </div>
  );
}
