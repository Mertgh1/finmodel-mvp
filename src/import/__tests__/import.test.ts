import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { maxAbs } from "@/engine/annualSummary";
import { calculateModel } from "@/engine/calculateModel";
import { applyImport, type ImportChoice } from "../apply";
import { readTemplate } from "../read";
import { buildTemplate } from "../template";

const ALL = new Set<ImportChoice>(["drivers", "costs", "payroll", "assets", "loans", "actuals"]);

async function roundTrip(edit?: (wb: ExcelJS.Workbook) => void) {
  const state = structuredClone(DEFAULT_MODEL_STATE);
  state.cashActuals = [{ month: 0, values: { receipts: 12_000 }, closingCash: 640_000 }];
  const wb = buildTemplate(state);
  edit?.(wb);
  const loaded = new ExcelJS.Workbook();
  await loaded.xlsx.load(await wb.xlsx.writeBuffer() as ArrayBuffer);
  return { state, out: applyImport(state, readTemplate(loaded, state.config.startDate), ALL) };
}

const findRow = (ws: ExcelJS.Worksheet, col: number, text: string) => {
  let n = 0;
  ws.eachRow((row, r) => { if (!n && String(row.getCell(col).value) === text) n = r; });
  return ws.getRow(n);
};

describe("data template", () => {
  it("imports back to exactly the same model when nothing is edited", async () => {
    const { state, out } = await roundTrip();
    expect(out.issues).toEqual([]);
    expect(out.state).toEqual(state);
  });

  it("applies edits: a new driver sold in a new unit, a changed asset, a hiring step", async () => {
    const { out } = await roundTrip((wb) => {
      const drivers = wb.getWorksheet("Revenue drivers")!;
      drivers.addRow([null, "Laser hair removal", "Service", "Price × volume", "Ramp-up", 180, 30, 12, "Fast then slow", 5, "Nov, Dec", 20, "Jul", 25, 120, 4, "Yes"]);
      const sold = wb.getWorksheet("Where sold")!;
      sold.addRow(["Laser hair removal", "Clinic Riyadh", 2, 100]);
      sold.addRow(["Laser hair removal", "Flagship store", 13, 60]);
      const direct = wb.getWorksheet("Direct costs")!;
      direct.addRow(["Laser hair removal", null, "Technician time", "Staff time", 30, 45, 3, 2]);
      direct.addRow(["Laser hair removal", null, "Machine upkeep", "Fixed per month", 800, null, 0, 2]);
      const assets = wb.getWorksheet("Assets")!;
      findRow(assets, 2, "Store fit-out").getCell(5).value = 300_000;
      const payroll = wb.getWorksheet("Payroll")!;
      const dev = findRow(payroll, 2, "Web developer");
      dev.getCell(7).value = 3;
      dev.getCell(8).value = 19;
    });
    expect(out.issues).toEqual([]);
    const s = out.state!;
    expect(out.newUnits).toEqual(["Clinic Riyadh"]);
    const laser = s.revenueDrivers.find((d) => d.name === "Laser hair removal")!;
    expect(laser).toMatchObject({ growthMode: "ramp", ramp: { matureValue: 180, startPct: 30, monthsToMature: 12 }, season: { onMonths: [10, 11], offMonths: [6] } });
    expect(laser.deployments.map((x) => [x.openMonth, x.scalePct])).toEqual([[1, 100], [12, 60]]);
    expect(laser.directCosts.map((c) => [c.kind, c.minutesPerUnit])).toEqual([["labor", 45], ["fixed_monthly", 0]]);
    expect(s.assets.find((a) => a.id === "asset-fitout")!.cost).toBe(300_000);
    expect(s.payroll.find((p) => p.id === "pay-dev")!.headcount.phases).toEqual([{ fromMonth: 18, growthPct: 0, basis: "monthly", resetValue: 3 }]);
    expect(maxAbs(calculateModel(s).balanceSheet.balanceCheck)).toBeLessThan(1e-6);
  });

  it("reports clear errors with sheet and row, and changes nothing", async () => {
    const { out } = await roundTrip((wb) => {
      const assets = wb.getWorksheet("Assets")!;
      assets.getRow(3).getCell(5).value = "lots";
      wb.getWorksheet("Where sold")!.addRow(["Unknown driver", "Online shop", 1, 100]);
    });
    expect(out.state).toBeNull();
    expect(out.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ sheet: "Assets", row: 3, message: expect.stringMatching(/not a number/) }),
      expect.objectContaining({ sheet: "Where sold", message: 'No revenue driver named "Unknown driver"' }),
    ]));
  });
});
