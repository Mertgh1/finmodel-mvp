import { negate } from "../series";
import type { CalculatedModel } from "../types";
import type { RowBuilder, StatementRow } from "./table";

export function balanceSheetRows(calc: CalculatedModel, r: RowBuilder): StatementRow[] {
  const bs = calc.balanceSheet;
  return [
    r.section("bs.section.assets", "Assets"),
    r.balance("bs.cash", "Cash", bs.cash, { indent: 1 }),
    r.balance("bs.accountsReceivable", "Accounts Receivable", bs.accountsReceivable, { indent: 1 }),
    r.balance("bs.grossPPE", "Gross PP&E", bs.grossPPE, { indent: 2 }),
    r.balance("bs.accumulatedDepreciation", "Less: Accumulated Depreciation", negate(bs.accumulatedDepreciation), { indent: 2 }),
    r.balance("bs.netPPE", "Net PP&E", bs.netPPE, { indent: 1 }),
    r.balance("bs.totalAssets", "Total Assets", bs.totalAssets, { style: "total" }),

    r.section("bs.section.liabilities", "Liabilities"),
    r.balance("bs.accountsPayable", "Accounts Payable", bs.accountsPayable, { indent: 1 }),
    r.balance("bs.debtPrincipal", "Debt Principal", bs.debtPrincipal, { indent: 1 }),
    r.balance("bs.totalLiabilities", "Total Liabilities", bs.totalLiabilities, { style: "subtotal" }),

    r.section("bs.section.equity", "Equity"),
    r.balance("bs.paidInCapital", "Paid-In Capital", bs.paidInCapital, { indent: 1 }),
    r.balance("bs.retainedEarnings", "Retained Earnings", bs.retainedEarnings, { indent: 1 }),
    r.balance("bs.totalEquity", "Total Equity", bs.totalEquity, { style: "subtotal" }),

    r.balance("bs.totalLiabilitiesAndEquity", "Total Liabilities & Equity", bs.totalLiabilitiesAndEquity, { style: "total" }),
    r.balance("bs.balanceCheck", "Balance Check (Assets − L&E)", bs.balanceCheck, { style: "check" }),
  ];
}
