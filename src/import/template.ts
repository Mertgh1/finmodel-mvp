import ExcelJS from "exceljs";
import type { ModelState } from "@/types/model";
import { modelToRows } from "./mapping";
import { SHEETS, type Col } from "./spec";

/**
 * Builds the fill-in template, pre-filled with the current model, with dropdowns for choices
 * and business units, header notes, and a read-me sheet. Edit it, then import it back.
 */

const BURGUNDY = "FF7B1E3B";
const DEEP = "FF4E1026";
const BLUSH = "FFF8EEF1";
const DATA_ROWS = 300;

const colLetter = (i: number) => {
  let n = i + 1, s = "";
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
};

function numFmt(c: Col): string | undefined {
  if (c.type === "number") return "#,##0.##";
  if (c.type === "percent") return '0.##"%"';
  if (c.type === "month" || c.type === "months") return "0";
  return undefined;
}

export function buildTemplate(state: ModelState): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = "QimahLabs";
  const rows = modelToRows(state);

  const readme = wb.addWorksheet("Read me", { properties: { tabColor: { argb: DEEP } } });
  readme.getColumn(1).width = 28;
  readme.getColumn(2).width = 100;
  const title = readme.getCell("A1");
  title.value = `QimahLabs data template — ${state.business.name || "your model"}`;
  title.font = { bold: true, size: 16, color: { argb: BURGUNDY } };
  const [y, m] = state.config.startDate.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
  const lines: [string, string][] = [
    ["How it works", "Each tab is one list of your model, already filled with what is in the app today. Edit, add or delete rows, save, and import the file back."],
    ["Replacing lists", "Every tab you import replaces that list in the app (you choose which tabs to import). Tabs left empty are ignored."],
    ["IDs", "Keep the ID column as it is to update an item. Leave it blank for new rows."],
    ["Months", `Months are numbers: 1 = ${first} (the model's first month), 13 = the same month a year later.`],
    ["Percents", "Type percents as numbers: 5 means 5%."],
    ["Business units", "Pick a unit from the list. A new name creates a new business unit."],
    ["Dropdowns", "Grey header cells have notes explaining each column (hover over them)."],
  ];
  lines.forEach(([k, v], i) => {
    readme.getCell(i + 3, 1).value = k;
    readme.getCell(i + 3, 1).font = { bold: true };
    readme.getCell(i + 3, 2).value = v;
    readme.getCell(i + 3, 2).alignment = { wrapText: true };
  });
  SHEETS.forEach((s, i) => {
    readme.getCell(lines.length + 4 + i, 1).value = { text: s.name, hyperlink: `#'${s.name}'!A1` };
    readme.getCell(lines.length + 4 + i, 1).font = { color: { argb: BURGUNDY }, underline: true };
    readme.getCell(lines.length + 4 + i, 2).value = s.intro;
  });

  const lists = wb.addWorksheet("Lists", { state: "veryHidden" });
  const unitNames = state.businessUnits.map((u) => u.name);
  unitNames.forEach((n, i) => (lists.getCell(i + 1, 1).value = n));
  const unitRange = `Lists!$A$1:$A$${Math.max(1, unitNames.length)}`;

  for (const spec of SHEETS) {
    const ws = wb.addWorksheet(spec.name, { properties: { tabColor: { argb: BURGUNDY } }, views: [{ state: "frozen", ySplit: 2 }] });
    ws.getCell(1, 1).value = spec.intro;
    ws.getCell(1, 1).font = { italic: true, color: { argb: "FF6E6E73" } };
    spec.cols.forEach((c, i) => {
      const h = ws.getCell(2, i + 1);
      h.value = c.required ? `${c.header} *` : c.header;
      h.font = { bold: true, color: { argb: "FFFFFFFF" } };
      h.fill = { type: "pattern", pattern: "solid", fgColor: { argb: c.type === "id" ? "FF8E8E93" : BURGUNDY } };
      h.alignment = { wrapText: true, vertical: "middle" };
      if (c.note) h.note = c.note;
      ws.getColumn(i + 1).width = c.type === "text" ? 28 : c.type === "id" ? 16 : Math.max(14, Math.min(26, c.header.length + 2));
      const col = ws.getColumn(i + 1);
      const fmt = numFmt(c);
      if (fmt) col.numFmt = fmt;
      const validation: ExcelJS.DataValidation | undefined = c.type === "unit"
        ? { type: "list", allowBlank: true, formulae: [unitRange], showErrorMessage: false }
        : c.options ? { type: "list", allowBlank: true, formulae: [`"${c.options.join(",")}"`], showErrorMessage: true }
        : undefined;
      if (validation) for (let r = 3; r < 3 + DATA_ROWS; r++) ws.getCell(r, i + 1).dataValidation = validation;
    });
    ws.getRow(2).height = 32;
    rows[spec.id].forEach((row, r) => {
      spec.cols.forEach((c, i) => {
        const v = row[c.key];
        const cell = ws.getCell(r + 3, i + 1);
        cell.value = v === undefined ? null : v;
        if (r % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BLUSH } };
      });
    });
    ws.autoFilter = { from: "A2", to: `${colLetter(spec.cols.length - 1)}2` };
  }
  return wb;
}

export async function templateBlob(state: ModelState): Promise<Blob> {
  const buf = await buildTemplate(state).xlsx.writeBuffer();
  return new Blob([buf as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
