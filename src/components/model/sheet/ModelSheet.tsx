"use client";

import { useMemo } from "react";
import { useCurrencySymbol } from "@/components/studio/useCurrencySymbol";
import { formatCurrency, formatMonthLabel, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useModelStore } from "@/store/useModelStore";
import { SheetCell } from "./SheetCell";
import { buildSheetRows } from "./sheetRows";
import { useT } from "@/i18n/locale";

/**
 * The modelling process as a spreadsheet: every input rule (blue, editable by month) and the
 * line it produces (black), month by month across the whole horizon.
 */
export function ModelSheet() {
  const t = useT();
  const state = useModelStore((s) => s.state);
  const calc = useModelStore((s) => s.calculated);
  const setCellOverride = useModelStore((s) => s.setCellOverride);
  const symbol = useCurrencySymbol();
  const currency = state.config.currency;
  const rows = useMemo(() => buildSheetRows(state, calc, symbol, t), [state, calc, symbol, t]);
  const span = calc.months.length + 1;

  return (
    <table className="w-full border-separate border-spacing-0 text-sm" role="grid">
      <thead className="sticky top-0 z-20">
        <tr>
          <th className="sticky start-0 z-30 min-w-72 border-b bg-muted px-3 py-2 text-start text-xs font-medium text-muted-foreground">
            {t("Rule → monthly values")} <span className="font-normal">{t("(blue = input, click to edit · ● = typed manually)")}</span>
          </th>
          {calc.months.map((ym, m) => (
            <th key={ym} className="min-w-20 border-b bg-muted px-2 py-1.5 text-end">
              <div className="text-xs font-semibold">M{m + 1}</div>
              <div className="text-[10px] font-normal whitespace-nowrap text-muted-foreground">{formatMonthLabel(ym)}</div>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          if (row.kind === "section") {
            return (
              <tr key={row.key}>
                <td colSpan={span} className="sticky start-0 bg-card px-3 pt-4 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {row.label}
                </td>
              </tr>
            );
          }
          if (row.kind === "group") {
            return (
              <tr key={row.key} className={cn(row.muted && "opacity-50")}>
                <td colSpan={span} className="sticky start-0 border-t bg-card px-3 pt-2 pb-0.5">
                  <span className="text-sm font-semibold">{row.label}</span>
                  <span className="ms-2 text-[11px] text-muted-foreground">{row.sub}</span>
                </td>
              </tr>
            );
          }
          if (row.kind === "input") {
            return (
              <tr key={row.key} className={cn(row.muted && "opacity-50")}>
                <td className="sticky start-0 z-10 max-w-72 border-b border-border/60 bg-card py-1 pe-3 ps-6">
                  <div className="text-xs">{row.label}</div>
                  <div className="truncate text-[11px] text-blue-700/80 dark:text-blue-300/80" title={row.rule}>{row.rule}</div>
                </td>
                {row.values.map((v, m) => (
                  <SheetCell key={m} value={v} unit={row.unit} overridden={row.overridden.has(m)}
                    label={`${row.label} M${m + 1}`} onCommit={(value) => setCellOverride(row.target, m, value)} />
                ))}
              </tr>
            );
          }
          return (
            <tr key={row.key} className={cn(row.muted && "opacity-50", row.strong ? "bg-muted/60" : "bg-muted/20")}>
              <td className={cn("sticky start-0 z-10 border-b border-border/60 bg-inherit py-1 pe-3 text-xs", row.strong ? "ps-3 font-semibold" : "ps-6")}>
                {row.label}
              </td>
              {row.values.map((v, m) => (
                <td key={m} className={cn("border-b border-border/60 px-2 py-1 text-end text-xs whitespace-nowrap tabular-nums",
                  row.strong && "font-semibold", v < 0 && "text-red-600")}>
                  {row.count ? formatNumber(v) : formatCurrency(v, currency)}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
