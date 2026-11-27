/** Export constants with no ExcelJS dependency (safe to import from the main UI bundle). */
export const EXPORT_FILENAME = "Financial_Model_36M.xlsx";
export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** "Financial_Model_36M.xlsx", or "Financial_Model_60M_Worst.xlsx" for a scenario. */
export function exportFilename(months: number, scenario: "base" | "worst" | "best" = "base"): string {
  const suffix = scenario === "base" ? "" : `_${scenario[0].toUpperCase()}${scenario.slice(1)}`;
  return `Financial_Model_${months}M${suffix}.xlsx`;
}
