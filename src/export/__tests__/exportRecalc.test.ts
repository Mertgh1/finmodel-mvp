import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { calculateModel } from "@/engine/calculateModel";
import type { ModelState } from "@/types/model";
import { flatRule, growthRule, setOverride } from "@/engine/rules";
import { buildWorkbook } from "../exportToExcel";
import { findRow, formulaOf, resultOf } from "./helpers";

/**
 * End-to-end proof that the Excel formulas reproduce the TypeScript engine: export with no
 * cached values, let LibreOffice recalculate every formula, and compare each result with
 * the engine's number. Skipped when LibreOffice isn't installed.
 */

const hasSoffice = (() => {
  try {
    execFileSync("soffice", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

function stressScenario(): ModelState {
  const s = structuredClone(DEFAULT_MODEL_STATE);
  s.revenueDrivers.forEach((d) => (d.enabled = true)); // includes recurring_mrr
  s.config = { ...s.config, dsoDays: 45, dpoDays: 20, corporateTaxRate: 0.3, allocation: "none" };
  s.assets.push({ id: "late", name: "Late kit", enabled: true, unitId: "bu-online", category: "Equipment", purchaseMonth: 30,
    cost: 90_000, usefulLifeMonths: 12, method: "declining_balance", decliningRatePct: 60, salvageValue: 5_000 });
  s.debtItems.push({ id: "bridge", name: "Bridge Loan", enabled: true, principal: 150_000, annualInterestRate: 0.12, startMonth: 10, termMonths: 6 });
  // Marketing becomes 8% of its unit's revenue; rent gets a manual month; price gets a reset,
  // smooth growth, an end month and seasonality; a headcount gets an override.
  const mkt = s.costDrivers.find((c) => c.id === "cost-marketing")!;
  Object.assign(mkt, { type: "percent_of_revenue", revenueScope: "unit", rule: flatRule(0.08) });
  const rent = s.costDrivers.find((c) => c.id === "cost-store-rent")!;
  rent.rule = setOverride(rent.rule, 7, 30_000);
  const online = s.revenueDrivers.find((d) => d.id === "rev-online")!;
  online.price = {
    ...growthRule(50, 6, "annual_smooth", 1),
    phases: [
      { fromMonth: 1, growthPct: 6, basis: "annual_smooth", resetValue: null },
      { fromMonth: 14, growthPct: 2, basis: "annual_step", resetValue: 58 },
      { fromMonth: 20, growthPct: -1, basis: "monthly", resetValue: null },
    ],
    endMonth: 33,
    seasonality: [0.9, 0.9, 1, 1, 1, 1, 1, 1, 1, 1.1, 1.2, 1.4],
  };
  const dev = s.payroll.find((p) => p.id === "pay-dev")!;
  dev.headcount = setOverride(dev.headcount, 5, 3);
  // Multi-unit drivers: a second store opens later at 80%, every ramp curve, and rule-mode splits.
  s.businessUnits.splice(2, 0, { id: "bu-store2", name: "Second store", central: false });
  const styling = s.revenueDrivers.find((d) => d.id === "rev-styling")!;
  styling.deployments.push({ unitId: "bu-store2", openMonth: 17, scalePct: 80 });
  styling.directCosts.push({ id: "dc-styling-maint", name: "Chair upkeep", kind: "fixed_monthly", rule: flatRule(400), minutesPerUnit: 0 });
  const store = s.revenueDrivers.find((d) => d.id === "rev-store")!;
  Object.assign(store, { growthMode: "ramp", ramp: { matureValue: 90_000, startPct: 35, monthsToMature: 9, shape: "s_curve", matureGrowthPct: 4 },
    season: { onMonths: [10, 11], offMonths: [6], onPct: 30, offPct: 15 } });
  store.deployments.push({ unitId: "bu-store2", openMonth: 17, scalePct: 60 });
  const club = s.revenueDrivers.find((d) => d.id === "rev-membership")!;
  Object.assign(club, { growthMode: "ramp", ramp: { matureValue: 400, startPct: 0, monthsToMature: 20, shape: "linear", matureGrowthPct: 10 } });
  online.deployments.push({ unitId: "bu-store", openMonth: 3, scalePct: 15 });
  return s;
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

/** Let LibreOffice recalculate every formula of a workbook (saved without cached results). */
async function recalc(wb: ExcelJS.Workbook): Promise<ExcelJS.Workbook> {
  const dir = mkdtempSync(join(tmpdir(), "finmodel-recalc-"));
  const src = join(dir, "model.xlsx");
  writeFileSync(src, Buffer.from(await wb.xlsx.writeBuffer()));
  execFileSync("soffice", [
    `-env:UserInstallation=file://${join(dir, "profile")}`,
    "--headless", "--calc", "--convert-to", "xlsx", "--outdir", join(dir, "out"), src,
  ], { stdio: "ignore", timeout: 60_000 });
  const out = new ExcelJS.Workbook();
  const file = readFileSync(join(dir, "out", "model.xlsx"));
  await out.xlsx.load(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
  return out;
}

/** Every formula's LibreOffice value vs the engine's cached result. */
function compare(expected: ExcelJS.Workbook, recalculated: ExcelJS.Workbook) {
  let checked = 0;
  let computed = 0;
  const mismatches: string[] = [];
  for (const ws of expected.worksheets) {
    const lo = recalculated.getWorksheet(ws.name);
    if (!lo) throw new Error(`missing ${ws.name}`);
    ws.eachRow((row) => row.eachCell((cell) => {
      if (!formulaOf(cell)) return;
      // ExcelJS omits a formula's result when it is exactly 0, so missing means 0.
      const want = resultOf(cell) ?? 0;
      const raw = resultOf(lo.getCell(cell.address));
      const got = raw ?? 0;
      checked++;
      if (raw !== undefined) computed++;
      const ok = want instanceof Date
        ? got instanceof Date && got.getTime() === want.getTime()
        : typeof want === "string" ? got === want
        : typeof got === "number" && close(got, want as number);
      if (!ok && mismatches.length < 10) mismatches.push(`${ws.name}!${cell.address} ${formulaOf(cell)} → ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`);
    }));
  }
  return { checked, computed, mismatches };
}

/** Column letter of a heading on the Inputs sheet (searches the "columns" header rows). */
function inputCell(ws: ExcelJS.Worksheet, label: string, heading: string): ExcelJS.Cell {
  const r = findRow(ws, label);
  for (let h = r - 1; h > 0; h--) {
    const row = ws.getRow(h);
    for (let c = 2; c <= row.cellCount; c++) if (row.getCell(c).value === heading) return ws.getRow(r).getCell(c);
  }
  throw new Error(`No ${heading} column above ${label}`);
}

describe.skipIf(!hasSoffice)("Excel formulas recalculate to engine values (LibreOffice)", () => {
  it.each([
    ["default seed", DEFAULT_MODEL_STATE],
    ["stress scenario", stressScenario()],
    ["5-year stress scenario", { ...stressScenario(), config: { ...stressScenario().config, horizonYears: 5 as const, allocation: "revenue_share" as const } }],
  ])("%s", async (_name, state) => {
    const calc = calculateModel(state);
    const expected = buildWorkbook(state, calc, { cacheResults: true });
    const { checked, computed, mismatches } = compare(expected, await recalc(buildWorkbook(state, calc, { cacheResults: false })));
    expect(mismatches).toEqual([]);
    expect(checked).toBeGreaterThan(2000);
    // Guard against a vacuous pass: LibreOffice must have produced real values.
    expect(computed / checked).toBeGreaterThan(0.6);
  }, 120_000);

  it("edits typed into Inputs and Overrides flow through exactly as the engine would compute them", async () => {
    const base = DEFAULT_MODEL_STATE;
    const edited = structuredClone(base);
    edited.config.dsoDays = 50;
    edited.config.allocation = "none";
    edited.revenueDrivers[0].price.startValue = 61;
    const fit = edited.assets.find((a) => a.id === "asset-fitout")!;
    Object.assign(fit, { method: "declining_balance", decliningRatePct: 25, salvageValue: 10_000 });
    edited.payroll.find((p) => p.id === "pay-ceo")!.monthlySalary = 11_000;
    const sty = edited.revenueDrivers.find((d) => d.id === "rev-styling")!;
    sty.ramp = { ...sty.ramp, monthsToMature: 6, shape: "s_curve" };
    sty.deployments[0].openMonth = 6;
    const rent = edited.costDrivers.find((c) => c.id === "cost-store-rent")!;
    rent.rule = setOverride(rent.rule, 3, 25_000);

    const wb = buildWorkbook(base, calculateModel(base), { cacheResults: false });
    const inputs = wb.getWorksheet("Inputs")!;
    inputCell(inputs, "Customer payment days (DSO)", "Value").value = 50;
    inputCell(inputs, "Central cost allocation", "Value").value = "None";
    inputCell(inputs, `${base.revenueDrivers[0].name} — Price per unit`, "Start value").value = 61;
    inputCell(inputs, fit.name, "Method").value = "Declining balance";
    inputCell(inputs, fit.name, "DB rate / yr").value = 0.25;
    inputCell(inputs, fit.name, "Salvage value").value = 10_000;
    inputCell(inputs, base.payroll.find((p) => p.id === "pay-ceo")!.title, "Salary / month").value = 11_000;
    inputCell(inputs, "Styling sessions", "Months to mature").value = 6;
    inputCell(inputs, "Styling sessions", "Curve").value = "S-curve";
    inputCell(inputs, "Styling sessions — Flagship store", "Opens M#").value = 7;
    const ov = wb.getWorksheet("Overrides")!;
    ov.getRow(findRow(ov, rent.name)).getCell(3 + 3).value = 25_000;

    const { mismatches, checked } = compare(buildWorkbook(edited, calculateModel(edited)), await recalc(wb));
    expect(mismatches).toEqual([]);
    expect(checked).toBeGreaterThan(2000);
  }, 120_000);
});
