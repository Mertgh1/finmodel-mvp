import { GRID, monthCol, SHEETS } from "../cellRegistry";
import { byId, subtitle, unitName, type ExportContext } from "../context";
import { METHOD_OPTIONS } from "../labels";
import { blank, formula, line, rowTotal, section, subheader, sumOf, type Row, type SheetPlan } from "../layout";
import { ASSET_COL, inputKey, inputRef } from "./inputsSheet";

const S = SHEETS.assets;

export const assetKey = {
  additions: (id: string) => `fa.add.${id}`,
  depreciation: (id: string) => `fa.dep.${id}`,
  nbv: (id: string) => `fa.nbv.${id}`,
  totalAdditions: "fa.additions",
  totalDepreciation: "fa.depreciation",
  grossPPE: "fa.grossPPE",
  accumulated: "fa.accumulated",
  netPPE: "fa.netPPE",
};

/**
 * Depreciation starts the month after purchase and runs for the useful life, mirroring
 * engine/capexSchedule.ts: straight-line = (cost − salvage) / life; declining balance =
 * opening book value × rate / 12, switching to straight-line on what is left when that is
 * larger, never going below salvage.
 */
export function assetsSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const capex = calc.schedules.capex;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const mm = (m: number) => `${monthCol(m)}$${GRID.monthNumberRow}`;
  const K = assetKey;

  const rows: Row[] = [section("ASSET REGISTER — DEPRECIATION")];
  for (const a of ctx.assets) {
    const l = byId(capex.byItem, a.id);
    const A = (col: string) => inputRef(ctx, inputKey.asset(a.id), col, S);
    const [cost, pm, life, method, rate, salvage] =
      [ASSET_COL.cost, ASSET_COL.month, ASSET_COL.life, ASSET_COL.method, ASSET_COL.rate, ASSET_COL.salvage].map(A);
    const dep = (m: number) => {
      if (m === 0) return `IF(AND(${mm(0)}>${pm},${mm(0)}<=${pm}+${life}),MAX(0,${cost}-${salvage})/${life},0)`;
      const open = ref(K.nbv(a.id), m - 1);
      const toSalvage = `MAX(0,${open}-${salvage})`;
      const db = `MIN(${toSalvage},MAX(${open}*${rate}/12,${toSalvage}/(${pm}+${life}-${mm(m)}+1)))`;
      return `IF(AND(${mm(m)}>${pm},${mm(m)}<=${pm}+${life}),IF(${method}="${METHOD_OPTIONS.straight_line}",MAX(0,${cost}-${salvage})/${life},${db}),0)`;
    };
    rows.push(
      subheader(a.name, `${unitName(ctx, a.unitId)} · ${METHOD_OPTIONS[a.method]}`),
      line({ key: K.additions(a.id), label: "Purchase", fmt: "currency", indent: 1, basis: rowTotal(l.additions),
        month: (m) => formula(`IF(${mm(m)}=${pm},${cost},0)`, l.additions[m]) }),
      line({ key: K.depreciation(a.id), label: "Depreciation", fmt: "currency", indent: 1, basis: rowTotal(l.depreciation),
        month: (m) => formula(dep(m), l.depreciation[m]) }),
      line({ key: K.nbv(a.id), label: "Net book value", fmt: "currency", indent: 1, emphasis: "subtotal",
        month: (m) => formula(
          `${m === 0 ? "" : `${ref(K.nbv(a.id), m - 1)}+`}${ref(K.additions(a.id), m)}-${ref(K.depreciation(a.id), m)}`,
          l.netBookValue[m]) }),
    );
  }
  if (ctx.assets.length === 0) rows.push(line({ label: "No enabled assets", fmt: "text", italic: true }));

  const items = (key: (id: string) => string, m: number) => ctx.assets.map((a) => ref(key(a.id), m));
  const rollForward = (key: string, flowKey: string, values: number[]) => (m: number) =>
    formula(m === 0 ? ref(flowKey, 0) : `${ref(key, m - 1)}+${ref(flowKey, m)}`, values[m]);
  rows.push(
    blank(),
    section("TOTALS"),
    line({ key: K.totalAdditions, label: "Total asset purchases (CapEx)", fmt: "currency", emphasis: "subtotal",
      basis: rowTotal(capex.additions), month: (m) => sumOf(items(K.additions, m), capex.additions[m]) }),
    line({ key: K.totalDepreciation, label: "Total depreciation", fmt: "currency", emphasis: "subtotal",
      basis: rowTotal(capex.depreciation), month: (m) => sumOf(items(K.depreciation, m), capex.depreciation[m]) }),
    line({ key: K.grossPPE, label: "Gross fixed assets", fmt: "currency",
      month: rollForward(K.grossPPE, K.totalAdditions, capex.grossPPE) }),
    line({ key: K.accumulated, label: "Accumulated depreciation", fmt: "currency",
      month: rollForward(K.accumulated, K.totalDepreciation, capex.accumulatedDepreciation) }),
    line({ key: K.netPPE, label: "Net fixed assets", fmt: "currency", emphasis: "major",
      month: (m) => formula(`${ref(K.grossPPE, m)}-${ref(K.accumulated, m)}`, capex.netPPE[m]) }),
  );

  return {
    name: S,
    title: "Fixed assets & depreciation",
    subtitle: subtitle(ctx.state, "Cost, month, life, method, rate and salvage come from the asset register on Inputs"),
    layout: "monthly",
    headers: ["Total"],
    rows,
  };
}
