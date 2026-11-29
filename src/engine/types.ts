import type { MonthlySeries, ResolvedModel } from "@/types/model";
import type { CapexSchedule } from "./capexSchedule";
import type { CostSchedule } from "./costSchedule";
import type { DebtSchedule } from "./debtSchedule";
import type { PayrollSchedule } from "./payrollSchedule";
import type { RevenueSchedule } from "./revenueSchedule";

/**
 * Days per month used to convert DSO/DPO into balances (AR = Revenue × DSO / 30).
 * Must match the literal `/30` in the Excel export formulas so both produce identical numbers.
 */
export const DAYS_PER_MONTH = 30;

export interface IncomeStatement {
  revenueByDriver: RevenueSchedule["byDriver"];
  totalRevenue: MonthlySeries;
  cogs: MonthlySeries;
  grossProfit: MonthlySeries;
  /** Decimal (0.55 = 55%); 0 in months with no revenue. */
  grossMarginPct: MonthlySeries;
  opexRnd: MonthlySeries;
  opexSm: MonthlySeries;
  opexGa: MonthlySeries;
  totalOpex: MonthlySeries;
  ebitda: MonthlySeries;
  depreciationAndAmortization: MonthlySeries;
  ebit: MonthlySeries;
  interestExpense: MonthlySeries;
  ebt: MonthlySeries;
  /** EBT × tax rate when EBT > 0, else 0 (no loss carryforward). */
  taxes: MonthlySeries;
  netIncome: MonthlySeries;
}

export interface BalanceSheet {
  cash: MonthlySeries;
  accountsReceivable: MonthlySeries;
  grossPPE: MonthlySeries;
  accumulatedDepreciation: MonthlySeries;
  netPPE: MonthlySeries;
  totalAssets: MonthlySeries;
  accountsPayable: MonthlySeries;
  debtPrincipal: MonthlySeries;
  totalLiabilities: MonthlySeries;
  paidInCapital: MonthlySeries;
  retainedEarnings: MonthlySeries;
  totalEquity: MonthlySeries;
  totalLiabilitiesAndEquity: MonthlySeries;
  /** Total Assets − Total Liabilities & Equity. Must be 0 every month. */
  balanceCheck: MonthlySeries;
}

/** Indirect method. Outflows are stored as negative numbers so each section sums directly. */
export interface CashFlowStatement {
  netIncome: MonthlySeries;
  depreciationAndAmortization: MonthlySeries;
  /** −(AR[m] − AR[m−1]) */
  changeInAccountsReceivable: MonthlySeries;
  /** +(AP[m] − AP[m−1]) */
  changeInAccountsPayable: MonthlySeries;
  operatingCashFlow: MonthlySeries;
  /** −CapEx additions */
  capexAdditions: MonthlySeries;
  investingCashFlow: MonthlySeries;
  debtDrawdowns: MonthlySeries;
  /** −Principal repaid */
  debtRepayments: MonthlySeries;
  financingCashFlow: MonthlySeries;
  netChangeInCash: MonthlySeries;
  beginningCash: MonthlySeries;
  endingCash: MonthlySeries;
}

export interface CalculatedModel {
  months: string[]; // YYYY-MM label for each month (length = horizon)
  /** Rule-evaluated monthly inputs the statements were built from. */
  inputs: ResolvedModel;
  incomeStatement: IncomeStatement;
  balanceSheet: BalanceSheet;
  cashFlow: CashFlowStatement;
  schedules: {
    revenue: RevenueSchedule;
    costs: CostSchedule;
    payroll: PayrollSchedule;
    capex: CapexSchedule;
    debt: DebtSchedule;
  };
}
