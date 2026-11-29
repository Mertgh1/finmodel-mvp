import type { StatementRow, StatementTable as Table } from "@/engine/views";
import { BALANCE_TOLERANCE } from "@/engine/kpis";
import { formatCurrency, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

interface StatementTableProps {
  table: Table;
  currency: string;
  highlighted: ReadonlySet<string>;
  /** Changes whenever a new audit entry lands, re-triggering the flash animation. */
  flashKey: string;
}

const INDENT = ["ps-3", "ps-6", "ps-10"] as const;

function formatCell(row: StatementRow, v: number, currency: string) {
  if (row.format === "percent") return formatPercent(v);
  return formatCurrency(v, currency, row.style === "check" ? 2 : 0);
}

export function StatementTable({ table, currency, highlighted, flashKey }: StatementTableProps) {
  const monthly = table.columns.length > 3;
  return (
    <table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
      <thead className="sticky top-0 z-20">
        <tr>
          <th className="sticky start-0 z-30 min-w-56 border-b bg-muted px-3 py-2 text-start text-xs font-medium text-muted-foreground">
            {table.title}
          </th>
          {table.columns.map((c) => (
            <th key={c.key} className={cn("border-b bg-muted px-3 py-1.5 text-end", monthly ? "min-w-24" : "min-w-32")}>
              <div className="text-xs font-semibold">{c.label}</div>
              <div className="text-[10px] font-normal whitespace-nowrap text-muted-foreground">{c.sublabel}</div>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row) => {
          if (row.style === "section") {
            return (
              <tr key={row.key}>
                <td colSpan={table.columns.length + 1}
                  className="sticky start-0 bg-card px-3 pt-4 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {row.label}
                </td>
              </tr>
            );
          }
          const isHot = highlighted.has(row.key);
          const strong = row.style === "total" || row.style === "subtotal";
          const isCheck = row.style === "check";
          const checkOk = isCheck && row.values.every((v) => Math.abs(v) < BALANCE_TOLERANCE);
          return (
            <tr
              key={isHot ? `${row.key}:${flashKey}` : row.key}
              className={cn(
                "group",
                isHot ? "animate-flash bg-highlight" : "bg-card hover:bg-muted/50",
                row.muted && "text-muted-foreground",
                isCheck && (checkOk ? "text-emerald-700 dark:text-emerald-400" : "bg-red-50 text-red-700"),
              )}
            >
              <td className={cn(
                "sticky start-0 z-10 border-b border-border/60 bg-inherit py-1.5 pe-3 whitespace-nowrap",
                INDENT[row.indent],
                strong && "font-semibold",
                row.style === "total" && "border-t border-foreground/20",
                isHot && "shadow-[inset_3px_0_0_var(--color-amber-500)]",
              )}>
                {row.label}
              </td>
              {row.values.map((v, i) => (
                <td key={table.columns[i].key} className={cn(
                  "border-b border-border/60 px-3 py-1.5 text-end whitespace-nowrap",
                  strong && "font-semibold",
                  row.style === "total" && "border-t border-foreground/20",
                  v < 0 && !isCheck && "text-red-600/90",
                  row.format === "percent" && "text-muted-foreground italic",
                )}>
                  {formatCell(row, v, currency)}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
