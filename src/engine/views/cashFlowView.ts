import type { CalculatedModel } from "../types";
import type { RowBuilder, StatementRow } from "./table";

export function cashFlowRows(calc: CalculatedModel, r: RowBuilder): StatementRow[] {
  const cf = calc.cashFlow;
  return [
    r.section("cf.section.operating", "Operating Activities"),
    r.flow("cf.netIncome", "Net Income", cf.netIncome, { indent: 1 }),
    r.flow("cf.depreciationAndAmortization", "+ Depreciation & Amortization", cf.depreciationAndAmortization, { indent: 1 }),
    r.flow("cf.changeInAccountsReceivable", "− Increase in Accounts Receivable", cf.changeInAccountsReceivable, { indent: 1 }),
    r.flow("cf.changeInAccountsPayable", "+ Increase in Accounts Payable", cf.changeInAccountsPayable, { indent: 1 }),
    r.flow("cf.operatingCashFlow", "Operating Cash Flow", cf.operatingCashFlow, { style: "subtotal" }),

    r.section("cf.section.investing", "Investing Activities"),
    r.flow("cf.capexAdditions", "− CapEx Additions", cf.capexAdditions, { indent: 1 }),
    r.flow("cf.investingCashFlow", "Investing Cash Flow", cf.investingCashFlow, { style: "subtotal" }),

    r.section("cf.section.financing", "Financing Activities"),
    r.flow("cf.debtDrawdowns", "+ Debt Drawdowns", cf.debtDrawdowns, { indent: 1 }),
    r.flow("cf.debtRepayments", "− Debt Principal Repayments", cf.debtRepayments, { indent: 1 }),
    r.flow("cf.financingCashFlow", "Financing Cash Flow", cf.financingCashFlow, { style: "subtotal" }),

    r.flow("cf.netChangeInCash", "Net Change in Cash", cf.netChangeInCash, { style: "total" }),
    r.opening("cf.beginningCash", "Beginning Cash", cf.beginningCash),
    r.balance("cf.endingCash", "Ending Cash", cf.endingCash, { style: "total" }),
  ];
}
