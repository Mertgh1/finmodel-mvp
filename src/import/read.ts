import type ExcelJS from "exceljs";
import { SHEETS, type Col, type SheetId } from "./spec";

/** Reads a filled template into plain rows, coercing each cell to its column's type. */

export type Value = string | number | boolean | null;
export interface ImportRow { row: number; values: Record<string, Value> }
export interface ImportIssue { sheet: string; row: number | null; message: string }
export interface ReadResult { rows: Partial<Record<SheetId, ImportRow[]>>; issues: ImportIssue[] }

function raw(cell: ExcelJS.Cell): unknown {
  const v = cell.value as unknown;
  if (v && typeof v === "object") {
    if ("result" in (v as object)) return (v as { result: unknown }).result;
    if ("richText" in (v as object)) return (v as { richText: { text: string }[] }).richText.map((t) => t.text).join("");
    if ("text" in (v as object)) return (v as { text: unknown }).text;
  }
  return v;
}

const toNumber = (v: unknown): number | null => {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return null;
  const n = Number(v.replace(/[,%\s]/g, ""));
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
};

/** Month numbers: 1 = first model month; real dates are converted relative to the start. */
function toMonth(v: unknown, startDate: string): number | null {
  if (v instanceof Date) {
    const [y, m] = startDate.split("-").map(Number);
    return (v.getUTCFullYear() - y) * 12 + (v.getUTCMonth() - (m - 1)) + 1;
  }
  return toNumber(v);
}

function coerce(c: Col, v: unknown, startDate: string): { value: Value; error?: string } {
  if (v === null || v === undefined || (typeof v === "string" && v.trim() === "")) return { value: null };
  switch (c.type) {
    case "id": case "text": case "unit":
      return { value: String(v).trim() };
    case "bool": {
      const s = String(v).trim().toLowerCase();
      if (["yes", "y", "true", "1", "نعم"].includes(s) || v === true) return { value: true };
      if (["no", "n", "false", "0", "لا"].includes(s) || v === false) return { value: false };
      return { value: null, error: `${c.header}: expected Yes or No` };
    }
    case "choice": {
      const hit = c.options?.find((o) => o.toLowerCase() === String(v).trim().toLowerCase());
      return hit ? { value: hit } : { value: null, error: `${c.header}: "${String(v)}" is not one of ${c.options?.join(", ")}` };
    }
    case "month": case "months": {
      const n = c.type === "month" ? toMonth(v, startDate) : toNumber(v);
      return n === null || !Number.isInteger(n) ? { value: null, error: `${c.header}: expected a whole number` } : { value: n };
    }
    default: {
      const n = toNumber(v);
      return n === null ? { value: null, error: `${c.header}: "${String(v)}" is not a number` } : { value: n };
    }
  }
}

export function readTemplate(wb: ExcelJS.Workbook, startDate: string): ReadResult {
  const rows: ReadResult["rows"] = {};
  const issues: ImportIssue[] = [];
  for (const spec of SHEETS) {
    const ws = wb.getWorksheet(spec.name);
    if (!ws) continue;
    // Find each column by its header text (row 2), so reordered columns still import.
    const header = ws.getRow(2);
    const at = new Map<string, number>();
    header.eachCell((cell, n) => {
      const text = String(raw(cell) ?? "").replace(/\s*\*$/, "").trim().toLowerCase();
      const col = spec.cols.find((c) => c.header.toLowerCase() === text);
      if (col) at.set(col.key, n);
    });
    const missing = spec.cols.filter((c) => c.required && !at.has(c.key));
    if (missing.length) {
      issues.push({ sheet: spec.name, row: 2, message: `Missing column(s): ${missing.map((c) => c.header).join(", ")}` });
      continue;
    }
    const out: ImportRow[] = [];
    ws.eachRow((row, r) => {
      if (r <= 2) return;
      const values: Record<string, Value> = {};
      let filled = false;
      for (const c of spec.cols) {
        const n = at.get(c.key);
        const { value, error } = n ? coerce(c, raw(row.getCell(n)), startDate) : { value: null };
        if (error) issues.push({ sheet: spec.name, row: r, message: error });
        if (value !== null) filled = true;
        values[c.key] = value;
      }
      if (!filled) return;
      for (const c of spec.cols) {
        if (c.required && values[c.key] === null) issues.push({ sheet: spec.name, row: r, message: `${c.header} is required` });
      }
      out.push({ row: r, values });
    });
    if (out.length) rows[spec.id] = out;
  }
  return { rows, issues };
}
