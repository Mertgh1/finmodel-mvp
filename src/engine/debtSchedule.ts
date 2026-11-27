import type { DebtItem, MonthlySeries } from "@/types/model";
import { fromFn, sumAll, zeros } from "./series";

export interface DebtLine {
  id: string;
  name: string;
  enabled: boolean;
  beginningBalance: MonthlySeries;
  drawdowns: MonthlySeries;
  repayments: MonthlySeries;
  endingBalance: MonthlySeries;
  interest: MonthlySeries;
}

export interface DebtSchedule {
  byItem: DebtLine[];
  beginningBalance: MonthlySeries;
  drawdowns: MonthlySeries;
  repayments: MonthlySeries;
  endingBalance: MonthlySeries;
  interest: MonthlySeries;
}

/**
 * Term loan with straight-line principal amortisation.
 * - Full principal is drawn in startMonth.
 * - principal / termMonths is repaid in each of months startMonth+1 … startMonth+termMonths.
 * - Interest = BEGINNING balance × annualRate / 12. Using the opening balance (not the
 *   average or ending balance) keeps the model free of circular references.
 */
export function debtLine(item: DebtItem, months: number): DebtLine {
  const base = { id: item.id, name: item.name, enabled: item.enabled };
  if (!item.enabled) {
    return {
      ...base,
      beginningBalance: zeros(months),
      drawdowns: zeros(months),
      repayments: zeros(months),
      endingBalance: zeros(months),
      interest: zeros(months),
    };
  }

  const installment = item.principal / item.termMonths;
  const firstRepay = item.startMonth + 1;
  const lastRepay = item.startMonth + item.termMonths;
  const drawdowns = fromFn(months, (m) => (m === item.startMonth ? item.principal : 0));
  const repayments = fromFn(months, (m) => (m >= firstRepay && m <= lastRepay ? installment : 0));

  const beginningBalance = zeros(months);
  const endingBalance = zeros(months);
  for (let m = 0; m < endingBalance.length; m++) {
    beginningBalance[m] = m === 0 ? 0 : endingBalance[m - 1];
    endingBalance[m] = beginningBalance[m] + drawdowns[m] - repayments[m];
  }
  const monthlyRate = item.annualInterestRate / 12;
  const interest = beginningBalance.map((b) => b * monthlyRate);

  return { ...base, beginningBalance, drawdowns, repayments, endingBalance, interest };
}

export function buildDebtSchedule(items: DebtItem[], months: number): DebtSchedule {
  const byItem = items.map((i) => debtLine(i, months));
  const total = (key: keyof Omit<DebtLine, "id" | "name" | "enabled">) =>
    sumAll(byItem.map((l) => l[key]), months);
  return {
    byItem,
    beginningBalance: total("beginningBalance"),
    drawdowns: total("drawdowns"),
    repayments: total("repayments"),
    endingBalance: total("endingBalance"),
    interest: total("interest"),
  };
}
