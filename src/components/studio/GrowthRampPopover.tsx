"use client";

import { TrendingUp } from "lucide-react";
import { useState } from "react";
import { MonthSelect } from "@/components/fields/MonthSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { growthCurve } from "@/engine/inputHelpers";
import { parseNumberInput } from "@/lib/format";
import { formatInputValue, formatUnitValue, fromDisplayUnit, type InputUnit } from "@/lib/units";
import { type SeriesTarget, useModelStore } from "@/store/useModelStore";

interface GrowthRampPopoverProps {
  target: SeriesTarget;
  series: number[];
  unit: InputUnit;
  symbol: string;
}

/** "Quick Fill": base value in the start month, compounding MoM growth through M36. */
export function GrowthRampPopover({ target, series, unit, symbol }: GrowthRampPopoverProps) {
  const applyGrowthCurve = useModelStore((s) => s.applyGrowthCurve);
  const [open, setOpen] = useState(false);
  const [base, setBase] = useState("");
  const [growth, setGrowth] = useState("0");
  const [fromMonth, setFromMonth] = useState(0);

  const baseValue = fromDisplayUnit(parseNumberInput(base), unit);
  const rate = parseNumberInput(growth) / 100;
  const valid = Number.isFinite(baseValue) && Number.isFinite(rate) && rate > -1;
  const preview = valid ? growthCurve(baseValue, rate, fromMonth) : null;

  const onOpenChange = (next: boolean) => {
    if (next) {
      const firstNonZero = series.findIndex((v) => v !== 0);
      const start = Math.max(firstNonZero, 0);
      setBase(formatInputValue(series[start], unit));
      setFromMonth(start);
      setGrowth("0");
    }
    setOpen(next);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="xs" aria-label="Quick fill with growth ramp">
          <TrendingUp className="size-3.5" /> Quick Fill
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-3">
        <p className="text-sm font-medium">Growth ramp</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="ramp-base">Base value</Label>
            <Input id="ramp-base" value={base} onChange={(e) => setBase(e.target.value)} className="text-right" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ramp-growth">MoM growth %</Label>
            <Input id="ramp-growth" value={growth} onChange={(e) => setGrowth(e.target.value)} className="text-right" />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Starts in</Label>
          <MonthSelect value={fromMonth} onChange={setFromMonth} aria-label="Ramp start month" />
        </div>
        <p className="text-xs text-muted-foreground">
          {preview
            ? `M36 → ${formatUnitValue(preview[preview.length - 1], unit, symbol)}${fromMonth > 0 ? ` · zero before M${fromMonth + 1}` : ""}`
            : "Enter a numeric base and growth rate."}
        </p>
        <Button
          size="sm"
          className="w-full"
          disabled={!valid}
          onClick={() => {
            applyGrowthCurve(target, baseValue, rate, fromMonth);
            setOpen(false);
          }}
        >
          Apply to all 36 months
        </Button>
      </PopoverContent>
    </Popover>
  );
}
