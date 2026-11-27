import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { calculateModel } from "@/engine/calculateModel";
import type { ModelState } from "@/types/model";
import { flatRule, setOverride } from "@/engine/rules";
import { buildWorkbook } from "../exportToExcel";
import { formulaOf, resultOf } from "./helpers";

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
  s.config = { ...s.config, dsoDays: 45, dpoDays: 20, corporateTaxRate: 0.3 };
  s.capexItems.push({ id: "late", name: "Late Capex", enabled: true, purchaseMonth: 30, amount: 90_000, usefulLifeMonths: 12 });
  s.debtItems.push({ id: "bridge", name: "Bridge Loan", enabled: true, principal: 150_000, annualInterestRate: 0.12, startMonth: 10, termMonths: 6 });
  // Marketing becomes 8% of the flagship store only; rent gets a manual month.
  s.costDrivers[2] = { ...s.costDrivers[2], type: "percent_of_revenue", rule: flatRule(0.08), linkedStreamIds: ["rev-flagship"] };
  s.costDrivers[3].rule = setOverride(s.costDrivers[3].rule, 7, 30_000);
  return s;
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

describe.skipIf(!hasSoffice)("Excel formulas recalculate to engine values (LibreOffice)", () => {
  it.each([
    ["default seed", DEFAULT_MODEL_STATE],
    ["stress scenario", stressScenario()],
    ["5-year stress scenario", { ...stressScenario(), config: { ...stressScenario().config, horizonYears: 5 as const } }],
  ])("%s", async (_name, state) => {
    const calc = calculateModel(state);
    const expected = buildWorkbook(state, calc, { cacheResults: true });
    const dir = mkdtempSync(join(tmpdir(), "finmodel-recalc-"));
    const src = join(dir, "model.xlsx");
    writeFileSync(src, Buffer.from(await buildWorkbook(state, calc, { cacheResults: false }).xlsx.writeBuffer()));
    execFileSync("soffice", [
      `-env:UserInstallation=file://${join(dir, "profile")}`,
      "--headless", "--calc", "--convert-to", "xlsx", "--outdir", join(dir, "out"), src,
    ], { stdio: "ignore", timeout: 60_000 });

    const recalculated = new ExcelJS.Workbook();
    const file = readFileSync(join(dir, "out", "model.xlsx"));
    await recalculated.xlsx.load(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);

    let checked = 0;
    let computed = 0;
    const mismatches: string[] = [];
    for (const ws of expected.worksheets) {
      const lo = recalculated.getWorksheet(ws.name);
      expect(lo, ws.name).toBeDefined();
      ws.eachRow((row) => row.eachCell((cell) => {
        if (!formulaOf(cell)) return;
        // ExcelJS omits a formula's result when it is exactly 0, so missing means 0.
        const want = resultOf(cell) ?? 0;
        const raw = resultOf(lo!.getCell(cell.address));
        const got = raw ?? 0;
        checked++;
        if (raw !== undefined) computed++;
        const ok = want instanceof Date
          ? got instanceof Date && got.getTime() === want.getTime()
          : typeof got === "number" && close(got, want as number);
        if (!ok && mismatches.length < 10) mismatches.push(`${ws.name}!${cell.address} ${formulaOf(cell)} → ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`);
      }));
    }
    expect(mismatches).toEqual([]);
    expect(checked).toBeGreaterThan(2000);
    // Guard against a vacuous pass: LibreOffice must have produced real values.
    expect(computed / checked).toBeGreaterThan(0.6);
  }, 120_000);
});
