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
    expect(sheetPrefix("CapEx_&_Debt_Schedules")).toBe("'CapEx_&_Debt_Schedules'!");
  });
});

describe("exportModelToExcel: structure", () => {
  it("creates all 6 worksheets in order", () => {
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Executive_Summary", "Assumptions", "CapEx_&_Debt_Schedules", "Income_Statement", "Balance_Sheet", "Cash_Flow",
    ]);
    expect(SHEET_ORDER).toHaveLength(6);
  });

  it("places global config at fixed Assumptions cells", () => {
    const a = sheet("Assumptions");
    const c = DEFAULT_MODEL_STATE.config;
    expect([a.getCell("B5").value, a.getCell("B6").value, a.getCell("B7").value, a.getCell("B8").value])
      .toEqual([c.corporateTaxRate, c.dsoDays, c.dpoDays, c.initialCash]);
    expect(a.getCell("B5").font.color?.argb).toBe(COLORS.input);
  });

  it("derives MMM-YY headers from the start date", () => {
    const is = sheet("Income_Statement");
    expect(formulaOf(is.getCell("C3"))).toBe("Assumptions!$B$9");
    expect(formulaOf(is.getCell("D3"))).toBe("EDATE(C3,1)");
    expect(is.getCell("C3").numFmt).toBe("mmm-yy");
  });
});

describe("exportModelToExcel: formulas, not hardcodes", () => {
  const keyRows: [string, string[]][] = [
    ["Income_Statement", ["Total Revenue", "Total COGS", "Gross Profit", "EBITDA", "Income Taxes", "Net Income"]],
    ["Balance_Sheet", ["Cash", "Accounts Receivable", "Total Assets", "Accounts Payable", "Retained Earnings", "Total Liabilities & Equity"]],
    ["Cash_Flow", ["Net Income", "Operating Cash Flow", "Net Change in Cash", "Beginning Cash", "Ending Cash"]],
    ["CapEx_&_Debt_Schedules", ["Gross PP&E", "Net PP&E", "Total Ending Debt", "Total Interest Expense"]],
  ];

  it.each(keyRows)("%s key lines are formulas in all 36 months", (name, labels) => {
    const ws = sheet(name);
    for (const label of labels) {
      const r = findRow(ws, label);
      for (const c of MONTH_COLUMNS) expect(formulaOf(ws.getRow(r).getCell(c)), `${name} ${label} col ${c}`).toBeTypeOf("string");
    }
  });

  it("has no hardcoded numbers anywhere outside Assumptions (bar the month-1 counter)", () => {
    for (const ws of wb.worksheets.filter((w) => w.name !== "Assumptions")) {
      ws.eachRow((row, r) => row.eachCell((cell, c) => {
        if (typeof cell.value === "number" && !(r === 4 && c === 3)) throw new Error(`${ws.name}!${cell.address} is hardcoded`);
      }));
    }
  });

  it("Executive_Summary uses SUM over each year and cross-sheet ending balances", () => {
    const es = sheet("Executive_Summary");
    const rev = es.getRow(findRow(es, "Total Revenue"));
    const isRow = findRow(sheet("Income_Statement"), "Total Revenue");
    expect([2, 3, 4].map((c) => formulaOf(rev.getCell(c)))).toEqual(
      [`SUM(Income_Statement!C${isRow}:N${isRow})`, `SUM(Income_Statement!O${isRow}:Z${isRow})`, `SUM(Income_Statement!AA${isRow}:AL${isRow})`]);
    expect(formulaOf(rev.getCell(5))).toMatch(/^SUM\(B\d+:D\d+\)$/);
    const cash = es.getRow(findRow(es, "Ending Cash"));
    expect(formulaOf(cash.getCell(4))).toBe(`Cash_Flow!AL${findRow(sheet("Cash_Flow"), "Ending Cash")}`);
  });

  it("uses the specified AR, AP, tax and interest formulas", () => {
    const is = sheet("Income_Statement");
    const bs = sheet("Balance_Sheet");
    const rev = findRow(is, "Total Revenue");
    const cogs = findRow(is, "Total COGS");
    const ebt = findRow(is, "Earnings Before Tax (EBT)");
    expect(formulaOf(bs.getRow(findRow(bs, "Accounts Receivable")).getCell(3))).toBe(`Income_Statement!C${rev}*(Assumptions!$B$6/30)`);
    expect(formulaOf(bs.getRow(findRow(bs, "Accounts Payable")).getCell(3))).toBe(`Income_Statement!C${cogs}*(Assumptions!$B$7/30)`);
    expect(formulaOf(is.getRow(findRow(is, "Income Taxes")).getCell(3))).toBe(`IF(C${ebt}>0,C${ebt}*Assumptions!$B$5,0)`);
    const sch = sheet("CapEx_&_Debt_Schedules");
    const beg = findRow(sch, "Beginning Debt");
    expect(formulaOf(sch.getRow(findRow(sch, "Interest Expense (on beginning balance)")).getCell(4))).toMatch(new RegExp(`^D${beg}\\*Assumptions!\\$B\\$\\d+/12$`));
  });

  it("Balance Check is ROUND(Total Assets − Total L&E, 2) in every month", () => {
    const bs = sheet("Balance_Sheet");
    const ta = findRow(bs, "Total Assets");
    const tle = findRow(bs, "Total Liabilities & Equity");
    const row = bs.getRow(findRow(bs, "Balance Check (Assets − L&E)"));
    for (const c of MONTH_COLUMNS) {
      const col = colLetter(c - 1);
      expect(formulaOf(row.getCell(c))).toBe(`ROUND(${col}${ta}-${col}${tle},2)`);
    }
  });
});

describe("exportModelToExcel: IB styling", () => {
  it("colours same-sheet formulas black and cross-sheet links green", () => {
    const is = sheet("Income_Statement");
    expect(is.getRow(findRow(is, "Gross Profit")).getCell(3).font.color?.argb).toBe(COLORS.formula);
    expect(is.getRow(findRow(is, "Interest Expense")).getCell(3).font.color?.argb).toBe(COLORS.link);
    const a = sheet("Assumptions");
    expect(a.getRow(findRow(a, "Price per Unit ($ / unit)")).getCell(3).font.color?.argb).toBe(COLORS.input);
  });

  it("applies number formats, fonts and total borders", () => {
    const is = sheet("Income_Statement");
    const ni = is.getRow(findRow(is, "Net Income")).getCell(3);
    expect(ni.numFmt).toBe(NUM_FMT.currency);
    expect(ni.font).toMatchObject({ name: "Calibri", size: 10, bold: true });
    expect(ni.border.top?.style).toBe("thin");
    expect(ni.border.bottom?.style).toBe("double");
    expect(is.getRow(findRow(is, "Gross Margin %")).getCell(3).numFmt).toBe("0.0%");
    expect(is.getCell("A1").fill).toMatchObject({ fgColor: { argb: COLORS.navy } });
    for (const [name, label] of [["Balance_Sheet", "Total Assets"], ["Cash_Flow", "Ending Cash"], ["Income_Statement", "EBITDA"]]) {
      expect(sheet(name).getRow(findRow(sheet(name), label)).getCell(3).border.bottom?.style).toBe("double");
    }
  });

  it("freezes header rows and label columns", () => {
    expect(sheet("Income_Statement").views[0]).toMatchObject({ state: "frozen", xSplit: 2, ySplit: 4 });
    expect(sheet("Executive_Summary").views[0]).toMatchObject({ state: "frozen", xSplit: 1, ySplit: 4 });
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
