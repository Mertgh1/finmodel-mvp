import type { ModelConfig, ModelState } from "@/types/model";
import { buildCapexSchedule } from "./capexSchedule";
import { buildCostSchedule } from "./costSchedule";
import { buildDebtSchedule } from "./debtSchedule";
import { resolveModel } from "./resolve";
import { buildPayrollSchedule } from "./payrollSchedule";
import { buildRevenueSchedule } from "./revenueSchedule";
import { add, change, cumulative, fromFn, negate, ratio, scale, sub } from "./series";
import {
  DAYS_PER_MONTH,
  type BalanceSheet,
  type CalculatedModel,
  type CashFlowStatement,
  type IncomeStatement,
} from "./types";

/** YYYY-MM label for each model month, starting at config.startDate. */
export function monthLabels(startDate: string, months: number): string[] {
  const [year, month] = startDate.split("-").map(Number);
  return Array.from({ length: months }, (_, m) => {
    const total = year * 12 + (month - 1) + m;
    return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
  });
}

/**
 * Deterministic 3-statement model. Pure: same ModelState in → same CalculatedModel out.
 * Rules are first evaluated into monthly series (resolveModel), then the statements are
 * built over the chosen horizon (36, 48 or 60 months).
 *
 * Opening position (before month 0): Cash = Paid-In Capital = initialCash; all else 0.
 * Cash on the balance sheet is taken from the cash flow statement (never plugged), so
 * balanceCheck is a genuine test of the accounting.
 */
export function calculateModel(state: ModelState): CalculatedModel {
  const inputs = resolveModel(state);
  const { config, months } = inputs;
  const revenue = buildRevenueSchedule(inputs.revenueDrivers, months);
  const payroll = buildPayrollSchedule(inputs.payroll, months);
  const costs = buildCostSchedule(inputs.costDrivers, revenue, payroll, months);
  const capex = buildCapexSchedule(inputs.assets, months);
  const debt = buildDebtSchedule(inputs.debtItems, months);

  const incomeStatement = buildIncomeStatement(config, revenue, costs, capex, debt);
  const accountsReceivable = scale(revenue.total, config.dsoDays / DAYS_PER_MONTH);
  // Payables arise on purchases (direct costs), not on payroll.
  const accountsPayable = scale(costs.purchases, config.dpoDays / DAYS_PER_MONTH);

  const cashFlow = buildCashFlow(config, incomeStatement, accountsReceivable, accountsPayable, capex, debt);
  const balanceSheet = buildBalanceSheet(config, incomeStatement, cashFlow, accountsReceivable, accountsPayable, capex, debt);

  return {
    months: monthLabels(config.startDate, months),
    inputs,
    incomeStatement,
    balanceSheet,
    cashFlow,
    schedules: { revenue, costs, payroll, capex, debt },
  };
}

type Schedules = CalculatedModel["schedules"];

function buildIncomeStatement(
  config: ModelConfig,
  revenue: Schedules["revenue"],
  costs: Schedules["costs"],
  capex: Schedules["capex"],
  debt: Schedules["debt"],
): IncomeStatement {
  const grossProfit = sub(revenue.total, costs.cogs);
  const ebitda = sub(grossProfit, costs.totalOpex);
  const ebit = sub(ebitda, capex.depreciation);
  const ebt = sub(ebit, debt.interest);
  const taxes = fromFn(ebt.length, (m) => (ebt[m] > 0 ? ebt[m] * config.corporateTaxRate : 0));
  return {
    revenueByDriver: revenue.byDriver,
    totalRevenue: revenue.total,
    cogs: costs.cogs,
    grossProfit,
    grossMarginPct: ratio(grossProfit, revenue.total),
    opexRnd: costs.opexRnd,
    opexSm: costs.opexSm,
    opexGa: costs.opexGa,
    totalOpex: costs.totalOpex,
    ebitda,
    depreciationAndAmortization: capex.depreciation,
    ebit,
    interestExpense: debt.interest,
    ebt,
    taxes,
    netIncome: sub(ebt, taxes),
  };
}

function buildCashFlow(
  config: ModelConfig,
  is: IncomeStatement,
  accountsReceivable: number[],
  accountsPayable: number[],
  capex: Schedules["capex"],
  debt: Schedules["debt"],
): CashFlowStatement {
  const changeInAccountsReceivable = negate(change(accountsReceivable));
  const changeInAccountsPayable = change(accountsPayable);
  const operatingCashFlow = add(
    is.netIncome,
    is.depreciationAndAmortization,
    changeInAccountsReceivable,
    changeInAccountsPayable,
  );
  const capexAdditions = negate(capex.additions);
  const investingCashFlow = capexAdditions;
  const debtRepayments = negate(debt.repayments);
  const financingCashFlow = add(debt.drawdowns, debtRepayments);
  const netChangeInCash = add(operatingCashFlow, investingCashFlow, financingCashFlow);
  const endingCash = cumulative(netChangeInCash, config.initialCash);
  const beginningCash = endingCash.map((_, m) => (m === 0 ? config.initialCash : endingCash[m - 1]));
  return {
    netIncome: is.netIncome,
    depreciationAndAmortization: is.depreciationAndAmortization,
    changeInAccountsReceivable,
    changeInAccountsPayable,
    operatingCashFlow,
    capexAdditions,
    investingCashFlow,
    debtDrawdowns: debt.drawdowns,
    debtRepayments,
    financingCashFlow,
    netChangeInCash,
    beginningCash,
    endingCash,
  };
}

function buildBalanceSheet(
  config: ModelConfig,
  is: IncomeStatement,
  cf: CashFlowStatement,
  accountsReceivable: number[],
  accountsPayable: number[],
  capex: Schedules["capex"],
  debt: Schedules["debt"],
): BalanceSheet {
  const cash = cf.endingCash;
  const totalAssets = add(cash, accountsReceivable, capex.netPPE);
  const totalLiabilities = add(accountsPayable, debt.endingBalance);
  const paidInCapital = fromFn(cash.length, () => config.initialCash);
  const retainedEarnings = cumulative(is.netIncome);
  const totalEquity = add(paidInCapital, retainedEarnings);
  const totalLiabilitiesAndEquity = add(totalLiabilities, totalEquity);
  return {
    cash,
    accountsReceivable,
    grossPPE: capex.grossPPE,
    accumulatedDepreciation: capex.accumulatedDepreciation,
    netPPE: capex.netPPE,
    totalAssets,
    accountsPayable,
    debtPrincipal: debt.endingBalance,
    totalLiabilities,
    paidInCapital,
    retainedEarnings,
    totalEquity,
    totalLiabilitiesAndEquity,
    balanceCheck: sub(totalAssets, totalLiabilitiesAndEquity),
  };
}
