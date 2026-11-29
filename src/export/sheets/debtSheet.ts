import { GRID, monthCol, SHEETS } from "../cellRegistry";
import { byId, subtitle, type ExportContext } from "../context";
import { blank, formula, line, rowTotal, section, subheader, sumOf, type Row, type SheetPlan } from "../layout";
import { DEBT_COL, inputKey, inputRef } from "./inputsSheet";

const S = SHEETS.debt;
type Field = "beginning" | "drawdowns" | "repayments" | "ending" | "interest";

export const debtKey = {
  item: (id: string, field: Field) => `debt.${id}.${field}`,
  total: (field: Field) => `debt.total.${field}`,
};

/** Term loans: full draw in the draw month, equal repayments after, interest on the opening balance. */
export function debtSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const ds = calc.schedules.debt;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const mm = (m: number) => `${monthCol(m)}$${GRID.monthNumberRow}`;

  const rows: Row[] = [section("LOANS")];
  for (const item of ctx.debt) {
    const d = byId(ds.byItem, item.id);
    const k = (f: Field) => debtKey.item(item.id, f);
    const I = (col: string) => inputRef(ctx, inputKey.debt(item.id), col, S);
    const [principal, rate, start, term] = [DEBT_COL.principal, DEBT_COL.rate, DEBT_COL.start, DEBT_COL.term].map(I);
    rows.push(
      subheader(item.name),
      line({ key: k("beginning"), label: "Opening balance", indent: 1, fmt: "currency",
        month: (m) => formula(m === 0 ? "0" : ref(k("ending"), m - 1), d.beginningBalance[m]) }),
      line({ key: k("drawdowns"), label: "Drawdown", indent: 1, fmt: "currency", basis: rowTotal(d.drawdowns),
        month: (m) => formula(`IF(${mm(m)}=${start},${principal},0)`, d.drawdowns[m]) }),
      line({ key: k("repayments"), label: "Principal repayment", indent: 1, fmt: "currency", basis: rowTotal(d.repayments),
        month: (m) => formula(`IF(AND(${mm(m)}>${start},${mm(m)}<=${start}+${term}),${principal}/${term},0)`, d.repayments[m]) }),
      line({ key: k("ending"), label: "Closing balance", indent: 1, fmt: "currency", emphasis: "subtotal",
        month: (m) => formula(`${ref(k("beginning"), m)}+${ref(k("drawdowns"), m)}-${ref(k("repayments"), m)}`, d.endingBalance[m]) }),
      line({ key: k("interest"), label: "Interest (on opening balance)", indent: 1, fmt: "currency", basis: rowTotal(d.interest),
        month: (m) => formula(`${ref(k("beginning"), m)}*${rate}/12`, d.interest[m]) }),
    );
  }
  if (ctx.debt.length === 0) rows.push(line({ label: "No enabled loans", fmt: "text", italic: true }));

  const total = (field: Field, label: string, values: number[], flow: boolean, major = false) =>
    line({
      key: debtKey.total(field), label, fmt: "currency", emphasis: major ? "major" : "subtotal",
      basis: flow ? rowTotal(values) : undefined,
      month: (m) => sumOf(ctx.debt.map((i) => ref(debtKey.item(i.id, field), m)), values[m]),
    });
  rows.push(
    blank(),
    section("TOTALS"),
    total("beginning", "Total opening debt", ds.beginningBalance, false),
    total("drawdowns", "Total drawdowns", ds.drawdowns, true),
    total("repayments", "Total principal repayments", ds.repayments, true),
    total("ending", "Total closing debt", ds.endingBalance, false, true),
    total("interest", "Total interest expense", ds.interest, true),
  );

  return {
    name: S,
    title: "Debt schedule",
    subtitle: subtitle(ctx.state, "Interest uses opening balances, so the model has no circular references"),
    layout: "monthly",
    headers: ["Total"],
    rows,
  };
}
