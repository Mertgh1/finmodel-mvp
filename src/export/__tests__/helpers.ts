import ExcelJS from "exceljs";

/** Shared helpers for workbook tests. */

export async function loadBlob(blob: Blob): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await blob.arrayBuffer());
  return wb;
}

/** 1-based row number of the first row whose column-A label equals `label`. */
export function findRow(ws: ExcelJS.Worksheet, label: string): number {
  let found = 0;
  ws.eachRow((row, n) => {
    if (!found && String(row.getCell(1).value ?? "").trim() === label) found = n;
  });
  if (!found) throw new Error(`Row "${label}" not found on ${ws.name}`);
  return found;
}

export function formulaOf(cell: ExcelJS.Cell): string | undefined {
  const v = cell.value as { formula?: string; sharedFormula?: string } | null;
  return v && typeof v === "object" ? (v.formula ?? v.sharedFormula) : undefined;
}

export function resultOf(cell: ExcelJS.Cell): unknown {
  const v = cell.value as { result?: unknown } | null;
  return v && typeof v === "object" && "result" in v ? v.result : undefined;
}

/** Month columns C…AL as 1-based column numbers. */
export const MONTH_COLUMNS = Array.from({ length: 36 }, (_, m) => 3 + m);
