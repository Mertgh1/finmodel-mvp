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
export function debtLine(item: DebtItem): DebtLine {
  const base = { id: item.id, name: item.name, enabled: item.enabled };
  if (!item.enabled) {
    return {
      ...base,
      beginningBalance: zeros(),
      drawdowns: zeros(),
      repayments: zeros(),
      endingBalance: zeros(),
      interest: zeros(),
    };
  }

  const installment = item.principal / item.termMonths;
  const firstRepay = item.startMonth + 1;
  const lastRepay = item.startMonth + item.termMonths;
  const drawdowns = fromFn((m) => (m === item.startMonth ? item.principal : 0));
  const repayments = fromFn((m) => (m >= firstRepay && m <= lastRepay ? installment : 0));

  const beginningBalance = zeros();
  const endingBalance = zeros();
  for (let m = 0; m < endingBalance.length; m++) {
    beginningBalance[m] = m === 0 ? 0 : endingBalance[m - 1];
    endingBalance[m] = beginningBalance[m] + drawdowns[m] - repayments[m];
  }
  const monthlyRate = item.annualInterestRate / 12;
  const interest = beginningBalance.map((b) => b * monthlyRate);

  return { ...base, beginningBalance, drawdowns, repayments, endingBalance, interest };
}

export function buildDebtSchedule(items: DebtItem[]): DebtSchedule {
  const byItem = items.map(debtLine);
  const total = (key: keyof Omit<DebtLine, "id" | "name" | "enabled">) =>
    sumAll(byItem.map((l) => l[key]));
  return {
    byItem,
    beginningBalance: total("beginningBalance"),
    drawdowns: total("drawdowns"),
    repayments: total("repayments"),
    endingBalance: total("endingBalance"),
    interest: total("interest"),
  };
}
