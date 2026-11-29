import { endOfYear, sumByYear, total } from "@/engine/annualSummary";
import { MONTHS_PER_YEAR } from "@/engine/inputHelpers";
import type { MonthlySeries } from "@/types/model";
import { colLetter, GRID, monthCol, sheetPrefix, SHEETS, type SheetName } from "../cellRegistry";
import { monthDates, type ExportContext } from "../context";
import { formula, line, text, type CellSpec, type LineRow } from "../layout";
import type { NumberFormat } from "../styles";

type Extra = Partial<Omit<LineRow, "kind" | "key" | "label" | "columns">>;
type Agg = "MIN" | "AVERAGE" | "COUNTNEG";

/**
 * Builders for year-by-year sheets (Annual_Statements, Dashboard). Column B… = Year 1…N and
 * the column after = total (flows) or ending value (balances). Everything links to the
 * monthly sheets, so annual figures move with any change.
 */
export function annualTools(ctx: ExportContext, S: SheetName) {
  const { reg } = ctx;
  const YEARS = Array.from({ length: ctx.months / MONTHS_PER_YEAR }, (_, y) => y);
  const LAST = YEARS.length - 1;
  const yearCol = (y: number) => colLetter(1 + y);
  const TOTAL_COL = colLetter(1 + YEARS.length);
  const lastMonth = (y: number) => (y + 1) * MONTHS_PER_YEAR - 1;
  const range = (source: string, y: number) => reg.monthRange(source, y * MONTHS_PER_YEAR, lastMonth(y), S);
  const self = (key: string, col: string) => reg.cell(key, col, S);
  const byYear = (values: MonthlySeries, fn: (part: number[]) => number) =>
    YEARS.map((y) => fn(values.slice(y * MONTHS_PER_YEAR, lastMonth(y) + 1)));

  const flow = (key: string, label: string, source: string, values: MonthlySeries, extra: Extra = {}) => {
    const years = sumByYear(values);
    return line({
      key, label, fmt: "currency", ...extra,
      columns: [
        ...YEARS.map((y) => () => formula(`SUM(${range(source, y)})`, years[y])),
        (r: number) => formula(`SUM(${yearCol(0)}${r}:${yearCol(LAST)}${r})`, total(values)),
      ],
    });
  };

  const balance = (key: string, label: string, source: string, values: MonthlySeries, extra: Extra = {}) => {
    const years = endOfYear(values);
    return line({
      key, label, fmt: "currency", ...extra,
      columns: [
        ...YEARS.map((y) => () => formula(reg.month(source, lastMonth(y), S), years[y])),
        (r: number) => formula(`${yearCol(LAST)}${r}`, years[LAST]),
      ],
    });
  };

  /** Ratio of two rows on this sheet, column by column (margins, revenue per head). */
  const ratioRow = (key: string, label: string, numKey: string, denKey: string, num: number[], den: number[], fmt: NumberFormat = "percent") =>
    line({
      key, label, fmt, italic: true, indent: 1,
      columns: [...YEARS.map(yearCol), TOTAL_COL].map((col, i) => () =>
        formula(`IF(${self(denKey, col)}=0,0,${self(numKey, col)}/${self(denKey, col)})`, den[i] === 0 ? 0 : num[i] / den[i])),
    });

  /** Year-on-year growth of a row on this sheet; Year 1 has no prior year. */
  const growth = (key: string, label: string, ofKey: string, years: number[]) => line({
    key, label, fmt: "percent", italic: true, indent: 1,
    columns: [
      () => text("—"),
      ...YEARS.slice(1).map((y) => () => formula(
        `IF(${self(ofKey, yearCol(y - 1))}=0,0,${self(ofKey, yearCol(y))}/${self(ofKey, yearCol(y - 1))}-1)`,
        years[y - 1] === 0 ? 0 : years[y] / years[y - 1] - 1)),
    ],
  });

  /** Minimum, average or count-below-zero of a monthly row, per year and overall. */
  const aggregate = (key: string, label: string, fn: Agg, source: string, values: MonthlySeries, extra: Extra = {}) => {
    const calc = (part: number[]) => fn === "MIN" ? Math.min(...part)
      : fn === "AVERAGE" ? total(part) / part.length : part.filter((v) => v < 0).length;
    const excel = (rng: string) => (fn === "COUNTNEG" ? `COUNTIF(${rng},"<0")` : `${fn}(${rng})`);
    const all = reg.monthRange(source, 0, ctx.months - 1, S);
    const years = byYear(values, calc);
    return line({
      key, label, fmt: fn === "COUNTNEG" ? "integer" : "currency", ...extra,
      columns: [...YEARS.map((y) => () => formula(excel(range(source, y)), years[y])), () => formula(excel(all), calc(values))],
    });
  };

  const dates = monthDates(ctx.state.config.startDate, ctx.months);
  const headerRef = (m: number) => `${sheetPrefix(SHEETS.income)}${monthCol(m)}$${GRID.dateRow}`;
  const subHeader: CellSpec[] = [
    ...YEARS.map((y) => formula(headerRef(lastMonth(y)), dates[lastMonth(y)])),
    formula(headerRef(ctx.months - 1), dates[ctx.months - 1]),
  ];
  const headers = [...YEARS.map((y) => `Year ${y + 1}`), `${YEARS.length}-year total / end`];

  return { YEARS, flow, balance, ratioRow, growth, aggregate, subHeader, headers, sumByYear, endOfYear };
}
