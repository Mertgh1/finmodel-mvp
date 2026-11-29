import { negate } from "@/engine/series";
import { SHEETS } from "../cellRegistry";
import { subtitle, type ExportContext } from "../context";
import { blank, formula, line, roundCents, section, type Row, type SheetPlan } from "../layout";
import { assetKey } from "./assetsSheet";
import { costKey } from "./costsSheet";
import { debtKey } from "./debtSheet";
import { CONFIG_KEYS, configRef } from "./inputsSheet";
import { cashFlowKey } from "./cashFlowSheet";
import { incomeKey } from "./incomeStatementSheet";

const S = SHEETS.balance;

export const balanceKey = {
  cash: "bs.cash",
  ar: "bs.ar",
  grossPPE: "bs.grossPPE",
  accumulated: "bs.accumulated",
  netPPE: "bs.netPPE",
  totalAssets: "bs.totalAssets",
  ap: "bs.ap",
  debt: "bs.debt",
  totalLiabilities: "bs.totalLiabilities",
  paidInCapital: "bs.paidInCapital",
  retainedEarnings: "bs.retainedEarnings",
  totalEquity: "bs.totalEquity",
  totalLiabilitiesAndEquity: "bs.totalLiabilitiesAndEquity",
  balanceCheck: "bs.balanceCheck",
};

export function balanceSheetSheet(ctx: ExportContext): SheetPlan {
  const { reg, calc } = ctx;
  const bs = calc.balanceSheet;
  const ref = (key: string, m: number) => reg.month(key, m, S);
  const link = (key: string, values: number[]) => (m: number) => formula(ref(key, m), values[m]);
  const K = balanceKey;
  const check = roundCents(bs.balanceCheck);

  const rows: Row[] = [
    section("ASSETS"),
    line({ key: K.cash, label: "Cash", indent: 1, fmt: "currency", basis: () => ({ text: "Ending cash on Cash_Flow" }),
      month: link(cashFlowKey.endingCash, bs.cash) }),
    line({ key: K.ar, label: "Accounts Receivable", indent: 1, fmt: "currency", basis: () => ({ text: "Revenue × DSO / 30" }),
      month: (m) => formula(`${ref(incomeKey.totalRevenue, m)}*(${configRef(ctx, CONFIG_KEYS.dso, S)}/30)`, bs.accountsReceivable[m]) }),
    line({ key: K.grossPPE, label: "Gross fixed assets", indent: 2, fmt: "currency", month: link(assetKey.grossPPE, bs.grossPPE) }),
    line({ key: K.accumulated, label: "Less: Accumulated Depreciation", indent: 2, fmt: "currency",
      month: (m) => formula(`-${ref(assetKey.accumulated, m)}`, negate(bs.accumulatedDepreciation)[m]) }),
    line({ key: K.netPPE, label: "Net fixed assets", indent: 1, fmt: "currency", month: link(assetKey.netPPE, bs.netPPE) }),
    line({ key: K.totalAssets, label: "Total Assets", fmt: "currency", emphasis: "major",
      month: (m) => formula(`SUM(${ref(K.cash, m)},${ref(K.ar, m)},${ref(K.netPPE, m)})`, bs.totalAssets[m]) }),
    blank(),
    section("LIABILITIES"),
    line({ key: K.ap, label: "Accounts Payable", indent: 1, fmt: "currency", basis: () => ({ text: "Purchases × DPO / 30" }),
      month: (m) => formula(`${ref(costKey.purchases, m)}*(${configRef(ctx, CONFIG_KEYS.dpo, S)}/30)`, bs.accountsPayable[m]) }),
    line({ key: K.debt, label: "Loans outstanding", indent: 1, fmt: "currency", month: link(debtKey.total("ending"), bs.debtPrincipal) }),
    line({ key: K.totalLiabilities, label: "Total Liabilities", fmt: "currency", emphasis: "subtotal",
      month: (m) => formula(`SUM(${ref(K.ap, m)}:${ref(K.debt, m)})`, bs.totalLiabilities[m]) }),
    blank(),
    section("EQUITY"),
    line({ key: K.paidInCapital, label: "Paid-In Capital", indent: 1, fmt: "currency", basis: () => ({ text: "= Initial cash" }),
      month: (m) => formula(configRef(ctx, CONFIG_KEYS.initialCash, S), bs.paidInCapital[m]) }),
    line({ key: K.retainedEarnings, label: "Retained Earnings", indent: 1, fmt: "currency", basis: () => ({ text: "Prior RE + Net Income" }),
      month: (m) => formula(
        m === 0 ? ref(incomeKey.netIncome, 0) : `${ref(K.retainedEarnings, m - 1)}+${ref(incomeKey.netIncome, m)}`,
        bs.retainedEarnings[m]) }),
    line({ key: K.totalEquity, label: "Total Equity", fmt: "currency", emphasis: "subtotal",
      month: (m) => formula(`SUM(${ref(K.paidInCapital, m)}:${ref(K.retainedEarnings, m)})`, bs.totalEquity[m]) }),
    blank(),
    line({ key: K.totalLiabilitiesAndEquity, label: "Total Liabilities & Equity", fmt: "currency", emphasis: "major",
      month: (m) => formula(`${ref(K.totalLiabilities, m)}+${ref(K.totalEquity, m)}`, bs.totalLiabilitiesAndEquity[m]) }),
    blank(),
    line({ key: K.balanceCheck, label: "Balance check (assets − liabilities & equity)", fmt: "currency2", italic: true, check: true, basis: () => ({ text: "Must be 0 every month" }),
      // ROUND to cents so float noise (~1e-10) shows as "-" rather than (0.00).
      month: (m) => formula(`ROUND(${ref(K.totalAssets, m)}-${ref(K.totalLiabilitiesAndEquity, m)},2)`, check[m]) }),
  ];

  return { name: S, title: "Balance sheet — monthly", subtitle: subtitle(ctx.state), layout: "monthly", headers: ["Basis"], rows };
}
