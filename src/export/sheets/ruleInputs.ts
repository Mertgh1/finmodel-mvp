import { MONTHS_PER_YEAR } from "@/engine/inputHelpers";
import { colLetter, sheetPrefix, SHEETS, type SheetName } from "../cellRegistry";
import type { ExportContext, RuleRef } from "../context";
import { BASIS_OPTIONS } from "../labels";
import { columnsRow, input, line, subheader, text, type CellSpec, type Row } from "../layout";

/**
 * The rule table on Inputs: one row per rule with its start, end, growth phases and
 * seasonality as blue inputs. Drivers evaluates these parameters with live formulas.
 */

export const ruleInputKey = (id: string) => `in.rule.${id}`;

/** Column letters on the rule table (A = label, B = unit). */
export const RULE_COL = {
  start: colLetter(2),
  value: colLetter(3),
  end: colLetter(4),
  phase: (k: number, field: "from" | "growth" | "basis" | "reset") =>
    colLetter(5 + 4 * k + ["from", "growth", "basis", "reset"].indexOf(field)),
  season: (slots: number, month: number) => colLetter(5 + 4 * slots + month),
};

const CAL = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Absolute reference to one parameter cell of a rule, e.g. Inputs!$D$41. */
export function ruleParam(ctx: ExportContext, id: string, col: string, from: SheetName): string {
  return ctx.reg.cell(ruleInputKey(id), col, from, true);
}

/** Range of the 12 seasonality multipliers of a rule, e.g. Inputs!$R$41:$AC$41. */
export function seasonRange(ctx: ExportContext, id: string, from: SheetName): string {
  const { row } = ctx.reg.get(ruleInputKey(id));
  const range = `$${RULE_COL.season(ctx.phaseSlots, 0)}$${row}:$${RULE_COL.season(ctx.phaseSlots, 11)}$${row}`;
  return from === SHEETS.inputs ? range : sheetPrefix(SHEETS.inputs) + range;
}

function ruleRow(ctx: ExportContext, r: RuleRef): Row {
  const phases = [...r.rule.phases].sort((a, b) => a.fromMonth - b.fromMonth);
  const cols: ((row: number) => CellSpec | undefined)[] = [
    () => text(r.unit),
    () => input(r.rule.startMonth + 1, { fmt: "integer" }),
    () => input(r.rule.startValue, { fmt: r.fmt }),
    () => input(r.rule.endMonth === null ? null : r.rule.endMonth + 1, { fmt: "integer" }),
  ];
  for (let k = 0; k < ctx.phaseSlots; k++) {
    const p = phases[k];
    cols.push(
      () => input(p ? p.fromMonth + 1 : null, { fmt: "integer" }),
      () => input(p ? p.growthPct / 100 : null, { fmt: "percent" }),
      () => input(p ? BASIS_OPTIONS[p.basis] : null, { fmt: "text", options: Object.values(BASIS_OPTIONS) }),
      () => input(p?.resetValue ?? null, { fmt: r.fmt }),
    );
  }
  for (let i = 0; i < MONTHS_PER_YEAR; i++) cols.push(() => input(r.rule.seasonality?.[i] ?? 1, { fmt: "multiple" }));
  return line({ key: ruleInputKey(r.id), label: r.label, indent: 1, fmt: "number", columns: cols });
}

export function ruleTableRows(ctx: ExportContext): Row[] {
  const headings = ["Unit", "Start M#", "Start value", "End M#"];
  for (let k = 1; k <= ctx.phaseSlots; k++) headings.push(`Ph${k} from M#`, `Ph${k} growth`, `Ph${k} basis`, `Ph${k} new level`);
  headings.push(...CAL.map((c) => `${c} ×`));
  const rows: Row[] = [columnsRow(headings)];
  let group = "";
  for (const r of ctx.rules) {
    if (r.group !== group) rows.push(subheader((group = r.group)));
    rows.push(ruleRow(ctx, r));
  }
  if (ctx.rules.length === 0) rows.push(line({ label: "No rules (nothing enabled)", fmt: "text", italic: true }));
  return rows;
}
