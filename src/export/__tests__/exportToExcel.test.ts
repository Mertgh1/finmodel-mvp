import type ExcelJS from "exceljs";
import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_MODEL_STATE } from "@/data/seedModel";
import { calculateModel } from "@/engine/calculateModel";
import { colLetter, monthCol, SHEET_ORDER, sheetPrefix } from "../cellRegistry";
import { exportModelToExcel } from "../exportToExcel";
import { COLORS, displayLength, NUM_FMT, type NumberFormat } from "../styles";
import { findRow, formulaOf, loadBlob, MONTH_COLUMNS, resultOf } from "./helpers";

let wb: ExcelJS.Workbook;
const sheet = (name: string) => wb.getWorksheet(name)!;
const cellOf = (ws: ExcelJS.Worksheet, label: string, col: number) => ws.getRow(findRow(ws, label)).getCell(col);

beforeAll(async () => {
  wb = await loadBlob(await exportModelToExcel(DEFAULT_MODEL_STATE, calculateModel(DEFAULT_MODEL_STATE)));
});

describe("cellRegistry", () => {
  it("converts 0-based indices to Excel column letters", () => {
    expect([0, 1, 25, 26, 27, 37, 51, 52, 701, 702].map(colLetter)).toEqual(
      ["A", "B", "Z", "AA", "AB", "AL", "AZ", "BA", "ZZ", "AAA"]);
    expect(monthCol(0)).toBe("C");
    expect(monthCol(35)).toBe("AL");
    expect(monthCol(59)).toBe("BJ");
    expect(() => monthCol(60)).toThrow();
  });

  it("quotes sheet names that need it", () => {
    expect(sheetPrefix("Income_Statement")).toBe("Income_Statement!");
    expect(sheetPrefix("CapEx & Debt")).toBe("'CapEx & Debt'!");
  });
});

describe("exportModelToExcel: structure", () => {
  it("creates all 15 worksheets in order", () => {
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Cover", "Dashboard", "Annual_Statements", "Income_Statement", "Balance_Sheet", "Cash_Flow", "Cash_Flow_Direct",
      "Unit_PnL", "Revenue_COGS", "Costs_Payroll", "Fixed_Assets", "Debt_Schedule", "Drivers", "Inputs", "Overrides",
    ]);
    expect(SHEET_ORDER).toHaveLength(15);
  });

  it("keeps every setting on Inputs as a styled input", () => {
    const a = sheet("Inputs");
    const c = DEFAULT_MODEL_STATE.config;
    const value = (label: string) => cellOf(a, label, 2);
    expect([value("Corporate tax rate").value, value("Customer payment days (DSO)").value, value("Opening cash (paid-in capital)").value])
      .toEqual([c.corporateTaxRate, c.dsoDays, c.initialCash]);
    expect(value("Corporate tax rate").font.color?.argb).toBe(COLORS.input);
    expect(value("Corporate tax rate").fill).toMatchObject({ fgColor: { argb: COLORS.inputFill } });
    expect(value("Central cost allocation").dataValidation).toMatchObject({ type: "list" });
  });

  it("derives MMM-YY headers from the start month on Inputs", () => {
    const is = sheet("Income_Statement");
    expect(formulaOf(is.getCell("C3"))).toBe(`Inputs!$B$${findRow(sheet("Inputs"), "Model start month")}`);
    expect(formulaOf(is.getCell("D3"))).toBe("EDATE(C3,1)");
    expect(is.getCell("C3").numFmt).toBe("mmm-yy");
  });

  it("links every sheet from the cover and shows live integrity checks", () => {
    const links: string[] = [];
    const checks: string[] = [];
    sheet("Cover").eachRow((row) => row.eachCell((cell) => {
      const v = cell.value as { hyperlink?: string } | null;
      if (v && typeof v === "object" && v.hyperlink) links.push(v.hyperlink);
      const f = formulaOf(cell);
      if (f?.startsWith("IF(SUMPRODUCT")) checks.push(f);
    }));
    expect(links).toHaveLength(14);
    expect(links).toContain("#Fixed_Assets!A1");
    expect(checks).toHaveLength(3);
    expect(checks[0]).toContain("Balance_Sheet!");
  });
});

describe("exportModelToExcel: formulas, not hardcodes", () => {
  const keyRows: [string, string[]][] = [
    ["Income_Statement", ["Total revenue", "Total cost of sales", "Gross profit", "EBITDA", "Income tax", "Net income"]],
    ["Balance_Sheet", ["Cash", "Accounts Receivable", "Total Assets", "Accounts Payable", "Retained Earnings", "Total Liabilities & Equity"]],
    ["Cash_Flow", ["Net Income", "Operating Cash Flow", "Net Change in Cash", "Beginning Cash", "Ending Cash"]],
    ["Fixed_Assets", ["Gross fixed assets", "Net fixed assets", "Total depreciation"]],
    ["Debt_Schedule", ["Total closing debt", "Total interest expense"]],
    ["Cash_Flow_Direct", ["Receipts from customers", "Payroll", "Closing cash"]],
  ];

  it.each(keyRows)("%s key lines are formulas in all 36 months", (name, labels) => {
    const ws = sheet(name);
    for (const label of labels) {
      for (const c of MONTH_COLUMNS) expect(formulaOf(cellOf(ws, label, c)), `${name} ${label} col ${c}`).toBeTypeOf("string");
    }
  });

  it("has no hardcoded numbers anywhere outside Inputs and Overrides", () => {
    for (const ws of wb.worksheets.filter((w) => w.name !== "Inputs" && w.name !== "Overrides")) {
      ws.eachRow((row) => row.eachCell((cell) => {
        if (typeof cell.value === "number") throw new Error(`${ws.name}!${cell.address} is hardcoded`);
      }));
    }
  });

  it("evaluates every growth rule from its Inputs parameters, with Overrides and seasonality", () => {
    const d = sheet("Drivers");
    const label = "Online product sales — Price per unit";
    const first = findRow(d, label);
    const finalF = formulaOf(d.getRow(first).getCell(4))!;
    expect(finalF).toMatch(/^IF\(Overrides!D\d+<>"",Overrides!D\d+,D\d+\*INDEX\(Inputs!\$[A-Z]+\$\d+:\$[A-Z]+\$\d+,MONTH\(D\$3\)\)\)$/);
    let baseF = "";
    d.eachRow((row, r) => { if (r > first && row.getCell(1).value === label) baseF = formulaOf(row.getCell(4))!; });
    expect(baseF).toContain('"Annual (smooth)"');
    expect(baseF).toContain("MOD(D$4-Inputs!$C$");
  });

  it("prices service labour as rate × units × minutes / 60", () => {
    const f = formulaOf(cellOf(sheet("Revenue_COGS"), "− Stylist time (labour)", 3))!;
    expect(f).toMatch(/^Drivers!C\d+\*C\d+\*Inputs!\$B\$\d+\/60$/);
  });

  it("depreciates by method with salvage (straight-line or declining balance)", () => {
    let f = "";
    sheet("Fixed_Assets").eachRow((row) => { if (row.getCell(1).value === "Depreciation" && !f) f = formulaOf(row.getCell(10))!; });
    expect(f).toContain('="Straight-line"');
    expect(f).toMatch(/MIN\(MAX\(0,/);
  });

  it("annual sheets SUM each year and pick year-end balances", () => {
    const an = sheet("Annual_Statements");
    const rev = an.getRow(findRow(an, "Revenue"));
    const isRow = findRow(sheet("Income_Statement"), "Total revenue");
    expect([2, 3, 4].map((c) => formulaOf(rev.getCell(c)))).toEqual(
      [`SUM(Income_Statement!C${isRow}:N${isRow})`, `SUM(Income_Statement!O${isRow}:Z${isRow})`, `SUM(Income_Statement!AA${isRow}:AL${isRow})`]);
    expect(formulaOf(rev.getCell(5))).toMatch(/^SUM\(B\d+:D\d+\)$/);
    expect(formulaOf(cellOf(an, "Ending cash", 4))).toBe(`Cash_Flow!AL${findRow(sheet("Cash_Flow"), "Ending Cash")}`);
    expect(formulaOf(cellOf(sheet("Dashboard"), "Lowest month-end cash", 2))).toMatch(/^MIN\(Cash_Flow!C\d+:N\d+\)$/);
  });

  it("uses the specified AR, AP, tax and interest formulas", () => {
    const is = sheet("Income_Statement");
    const bs = sheet("Balance_Sheet");
    const cfg = (label: string) => `Inputs!$B$${findRow(sheet("Inputs"), label)}`;
    const rev = findRow(is, "Total revenue");
    const purchases = findRow(sheet("Costs_Payroll"), "Purchases (direct costs + general cost of sales)");
    const ebt = findRow(is, "Profit before tax");
    expect(formulaOf(cellOf(bs, "Accounts Receivable", 3))).toBe(`Income_Statement!C${rev}*(${cfg("Customer payment days (DSO)")}/30)`);
    expect(formulaOf(cellOf(bs, "Accounts Payable", 3))).toBe(`Costs_Payroll!C${purchases}*(${cfg("Supplier payment days (DPO)")}/30)`);
    expect(formulaOf(cellOf(is, "Income tax", 3))).toBe(`IF(C${ebt}>0,C${ebt}*${cfg("Corporate tax rate")},0)`);
    const debt = sheet("Debt_Schedule");
    const open = findRow(debt, "Opening balance");
    expect(formulaOf(cellOf(debt, "Interest (on opening balance)", 4))).toMatch(new RegExp(`^D${open}\\*Inputs!\\$C\\$\\d+/12$`));
  });

  it("Balance check is ROUND(Total Assets − Total L&E, 2) in every month", () => {
    const bs = sheet("Balance_Sheet");
    const ta = findRow(bs, "Total Assets");
    const tle = findRow(bs, "Total Liabilities & Equity");
    const row = bs.getRow(findRow(bs, "Balance check (assets − liabilities & equity)"));
    for (const c of MONTH_COLUMNS) {
      const col = colLetter(c - 1);
      expect(formulaOf(row.getCell(c))).toBe(`ROUND(${col}${ta}-${col}${tle},2)`);
    }
  });
});

describe("exportModelToExcel: styling", () => {
  it("colours same-sheet formulas black, cross-sheet links green and inputs blue", () => {
    const is = sheet("Income_Statement");
    expect(cellOf(is, "Gross profit", 3).font.color?.argb).toBe(COLORS.formula);
    expect(cellOf(is, "Interest expense", 3).font.color?.argb).toBe(COLORS.link);
    expect(cellOf(sheet("Overrides"), "Store rent", 3).font.color?.argb).toBe(COLORS.input);
  });

  it("applies number formats, fonts and total borders", () => {
    const is = sheet("Income_Statement");
    const ni = cellOf(is, "Net income", 3);
    expect(ni.numFmt).toBe(NUM_FMT.currency);
    expect(ni.font).toMatchObject({ name: "Calibri", size: 10, bold: true });
    expect(ni.border.top?.style).toBe("thin");
    expect(ni.border.bottom?.style).toBe("double");
    expect(cellOf(is, "Gross margin %", 3).numFmt).toBe("0.0%");
    expect(is.getCell("A1").fill).toMatchObject({ fgColor: { argb: COLORS.navy } });
    for (const [name, label] of [["Balance_Sheet", "Total Assets"], ["Cash_Flow", "Ending Cash"], ["Income_Statement", "EBITDA"]]) {
      expect(cellOf(sheet(name), label, 3).border.bottom?.style).toBe("double");
    }
  });

  it("freezes header rows and label columns", () => {
    expect(sheet("Income_Statement").views[0]).toMatchObject({ state: "frozen", xSplit: 2, ySplit: 4 });
    expect(sheet("Dashboard").views[0]).toMatchObject({ state: "frozen", xSplit: 1, ySplit: 4 });
  });

  it("sizes every column wider than its widest rendered value (no ### truncation)", () => {
    const fmtByNumFmt = Object.fromEntries(Object.entries(NUM_FMT).map(([k, v]) => [v, k as NumberFormat]));
    let checked = 0;
    for (const ws of wb.worksheets) {
      ws.eachRow((row, r) => {
        if (r < 3) return; // title + subtitle overflow into empty neighbours by design
        row.eachCell((cell, c) => {
          const fmt = fmtByNumFmt[cell.numFmt];
          const shown = resultOf(cell) ?? (formulaOf(cell) ? 0 : cell.value);
          if (!fmt || fmt === "text" || typeof shown !== "number") return;
          checked++;
          const needed = displayLength(shown, fmt) + 1;
          expect(ws.getColumn(c).width ?? 0, `${ws.name}!${cell.address}`).toBeGreaterThanOrEqual(needed);
        });
      });
    }
    expect(checked).toBeGreaterThan(2000);
  });
});
