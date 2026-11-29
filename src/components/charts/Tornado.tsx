"use client";

import type { SensitivityItem } from "@/engine/sensitivity";

interface TornadoProps {
  items: SensitivityItem[];
  base: number;
  format: (v: number) => string;
  /** Show only the most influential inputs. */
  limit?: number;
}

/**
 * Tornado chart in HTML rows: for each input, how far the result falls (left) or rises (right)
 * when the input moves down or up. Longest bars = assumptions that matter most.
 */
export function Tornado({ items, base, format, limit = 10 }: TornadoProps) {
  const shown = items.slice(0, limit);
  const maxDelta = Math.max(1, ...shown.flatMap((i) => [Math.abs(i.low - base), Math.abs(i.high - base)]));
  // Longest bar uses 38% of each half, leaving room for its value label.
  const pctOf = (v: number) => `${(Math.abs(v - base) / maxDelta) * 38}%`;

  return (
    <div dir="ltr" className="space-y-1" role="table" aria-label="Sensitivity of the result to each input">
      <div className="grid grid-cols-[minmax(0,14rem)_1fr] gap-3 text-[11px] text-muted-foreground" role="row">
        <span role="columnheader">Input (moved down / up)</span>
        <span role="columnheader" className="flex justify-between"><span>◀ worse</span><span>base {format(base)}</span><span>better ▶</span></span>
      </div>
      {shown.map((i) => {
        const worse = Math.min(i.low, i.high);
        const better = Math.max(i.low, i.high);
        return (
          <div key={i.key} role="row" className="grid grid-cols-[minmax(0,14rem)_1fr] items-center gap-3 rounded py-1 hover:bg-muted/50"
            title={`${i.label} (${i.step}): ${format(worse)} to ${format(better)}`}>
            <div role="cell" className="min-w-0">
              <p className="truncate text-xs font-medium">{i.label}</p>
              <p className="text-[10px] text-muted-foreground">{i.step} · swing {format(i.swing)}</p>
            </div>
            <div role="cell" className="relative h-5">
              <div className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
              <div className="absolute inset-y-0.5 rounded-l-[4px] bg-series-2" style={{ right: "50%", width: pctOf(worse) }} />
              <div className="absolute inset-y-0.5 rounded-r-[4px] bg-series-3" style={{ left: "calc(50% + 2px)", width: pctOf(better) }} />
              <span className="absolute top-1/2 -translate-y-1/2 pr-1 text-[10px] tabular-nums text-muted-foreground"
                style={{ right: `calc(50% + ${pctOf(worse)})` }}>{format(worse)}</span>
              <span className="absolute top-1/2 -translate-y-1/2 pl-1 text-[10px] tabular-nums text-muted-foreground"
                style={{ left: `calc(50% + 2px + ${pctOf(better)})` }}>{format(better)}</span>
            </div>
          </div>
        );
      })}
      {items.length > limit && <p className="pt-1 text-[11px] text-muted-foreground">Showing the {limit} most influential of {items.length} inputs.</p>}
    </div>
  );
}
