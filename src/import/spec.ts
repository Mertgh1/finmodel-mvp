/**
 * The fill-in template: one sheet per list, with the columns users fill. Values are entered the
 * way people think: percents as 5 (= 5%), months as month numbers (1 = first model month),
 * units by name, choices from dropdowns.
 */

export type ColType = "id" | "text" | "number" | "percent" | "month" | "choice" | "bool" | "unit" | "months";

export interface Col {
  key: string;
  header: string;
  type: ColType;
  required?: boolean;
  options?: readonly string[];
  note?: string;
}

export interface SheetSpec {
  id: SheetId;
  name: string;
  intro: string;
  cols: Col[];
}

export type SheetId = "drivers" | "sold" | "direct" | "costs" | "payroll" | "assets" | "loans" | "actuals";

export const CHOICES = {
  offering: ["Product", "Service"],
  model: ["Price × volume", "Subscription", "Monthly amount"],
  growth: ["Ramp-up", "Custom rule"],
  curve: ["Fast then slow", "S-curve", "Straight line"],
  directKind: ["Per unit", "% of revenue", "Staff time", "Fixed per month"],
  category: ["Cost of sales", "R&D", "Sales & marketing", "General & admin"],
  costType: ["Fixed per month", "% of revenue"],
  scope: ["This unit", "Company"],
  method: ["Straight-line", "Declining balance"],
  yesNo: ["Yes", "No"],
} as const;

const ID: Col = { key: "id", header: "ID (keep as is)", type: "id", note: "Leave blank for new rows. Keep it to update an existing item." };
const ENABLED: Col = { key: "enabled", header: "Enabled", type: "bool", options: CHOICES.yesNo };
const MONTH_NOTE = "Month number: 1 = the model's first month.";

export const SHEETS: SheetSpec[] = [
  {
    id: "drivers", name: "Revenue drivers", intro: "One row per revenue driver. Where it is sold goes on 'Where sold'; its direct costs on 'Direct costs'.",
    cols: [
      ID, { key: "name", header: "Name", type: "text", required: true },
      { key: "offering", header: "Product or service", type: "choice", options: CHOICES.offering, required: true },
      { key: "model", header: "Revenue model", type: "choice", options: CHOICES.model, required: true },
      { key: "growth", header: "Growth style", type: "choice", options: CHOICES.growth, note: "Ramp-up: new openings grow to maturity. Custom rule: keeps the rule built in the app." },
      { key: "mature", header: "Mature level / month", type: "number", note: "Units, sessions, customers, or revenue for 'Monthly amount', per unit at 100% size." },
      { key: "startPct", header: "Opens at (%)", type: "percent", note: "Share of the mature level in the opening month." },
      { key: "months", header: "Months to mature", type: "months" },
      { key: "curve", header: "Ramp-up curve", type: "choice", options: CHOICES.curve },
      { key: "growthPct", header: "Growth once mature (%/yr)", type: "percent" },
      { key: "onMonths", header: "On-season months", type: "text", note: "e.g. Nov, Dec" },
      { key: "onPct", header: "On-season uplift (%)", type: "percent" },
      { key: "offMonths", header: "Off-season months", type: "text", note: "e.g. Jan, Feb" },
      { key: "offPct", header: "Off-season drop (%)", type: "percent" },
      { key: "price", header: "Price / fee", type: "number", note: "Price per unit or session, or fee per customer per month. Leave blank for monthly amounts." },
      { key: "priceRaise", header: "Price raise (%/yr)", type: "percent" },
      ENABLED,
    ],
  },
  {
    id: "sold", name: "Where sold", intro: "One row per driver and business unit that sells it: its opening month and its size (100% = reference).",
    cols: [
      { key: "driver", header: "Driver name", type: "text", required: true },
      { key: "unit", header: "Business unit", type: "unit", required: true },
      { key: "open", header: "Opens (month #)", type: "month", required: true, note: MONTH_NOTE },
      { key: "size", header: "Size (%)", type: "percent", note: "100 = same as the reference; 80 = a smaller site." },
    ],
  },
  {
    id: "direct", name: "Direct costs", intro: "Costs of each sale, by driver: product cost, handling, commission, staff time, device upkeep.",
    cols: [
      { key: "driver", header: "Driver name", type: "text", required: true }, ID,
      { key: "name", header: "Cost name", type: "text", required: true },
      { key: "kind", header: "Type", type: "choice", options: CHOICES.directKind, required: true },
      { key: "value", header: "Value", type: "number", required: true, note: "Per unit: amount. % of revenue: percent (5 = 5%). Staff time: hourly rate. Fixed: amount per month per open unit." },
      { key: "minutes", header: "Minutes per unit", type: "number", note: "Staff time only." },
      { key: "raise", header: "Raise (%/yr)", type: "percent" },
      { key: "start", header: "Starts (month #)", type: "month", note: MONTH_NOTE },
    ],
  },
  {
    id: "costs", name: "Costs", intro: "Overheads by cost center: rent, utilities, marketing, software.",
    cols: [
      ID, { key: "name", header: "Name", type: "text", required: true },
      { key: "unit", header: "Cost center", type: "unit", required: true },
      { key: "category", header: "Shown under", type: "choice", options: CHOICES.category, required: true },
      { key: "type", header: "Type", type: "choice", options: CHOICES.costType, required: true },
      { key: "value", header: "Value", type: "number", required: true, note: "Fixed: amount per month. % of revenue: percent (5 = 5%)." },
      { key: "scope", header: "% of (for % costs)", type: "choice", options: CHOICES.scope },
      { key: "start", header: "Starts (month #)", type: "month", note: MONTH_NOTE },
      { key: "raise", header: "Raise (%/yr)", type: "percent" }, ENABLED,
    ],
  },
  {
    id: "payroll", name: "Payroll", intro: "One row per role.",
    cols: [
      ID, { key: "title", header: "Role", type: "text", required: true },
      { key: "unit", header: "Business unit", type: "unit", required: true },
      { key: "category", header: "Shown under", type: "choice", options: CHOICES.category, required: true },
      { key: "headcount", header: "Headcount", type: "number", required: true },
      { key: "start", header: "From (month #)", type: "month", note: MONTH_NOTE },
      { key: "later", header: "Later headcount", type: "number", note: "Optional hiring step." },
      { key: "laterMonth", header: "Later from (month #)", type: "month" },
      { key: "salary", header: "Salary / month", type: "number", required: true },
      { key: "raise", header: "Raise (%/yr)", type: "percent" },
      { key: "employer", header: "Employer costs (%)", type: "percent" }, ENABLED,
    ],
  },
  {
    id: "assets", name: "Assets", intro: "Your asset register: equipment, fit-out, vehicles, devices.",
    cols: [
      ID, { key: "name", header: "Name", type: "text", required: true },
      { key: "unit", header: "Business unit", type: "unit", required: true },
      { key: "category", header: "Category", type: "text" },
      { key: "cost", header: "Cost", type: "number", required: true },
      { key: "month", header: "Purchase (month #)", type: "month", required: true, note: MONTH_NOTE },
      { key: "life", header: "Life (months)", type: "months", required: true },
      { key: "method", header: "Depreciation", type: "choice", options: CHOICES.method },
      { key: "rate", header: "Declining rate (%/yr)", type: "percent" },
      { key: "salvage", header: "Salvage value", type: "number" }, ENABLED,
    ],
  },
  {
    id: "loans", name: "Loans", intro: "Term loans: drawn in full, repaid in equal instalments.",
    cols: [
      ID, { key: "name", header: "Name", type: "text", required: true },
      { key: "principal", header: "Amount", type: "number", required: true },
      { key: "rate", header: "Interest (%/yr)", type: "percent", required: true },
      { key: "month", header: "Drawn (month #)", type: "month", required: true, note: MONTH_NOTE },
      { key: "term", header: "Term (months)", type: "months", required: true }, ENABLED,
    ],
  },
  {
    id: "actuals", name: "Cash actuals", intro: "Optional: what really came in and went out each month, for the cash monitor. Leave lines blank to use the plan.",
    cols: [
      { key: "month", header: "Month #", type: "month", required: true, note: MONTH_NOTE },
      { key: "receipts", header: "Receipts from customers", type: "number" },
      { key: "otherInflows", header: "Other cash in", type: "number" },
      { key: "directCosts", header: "Payments to suppliers", type: "number" },
      { key: "payroll", header: "Payroll", type: "number" },
      { key: "operatingExpenses", header: "Operating expenses", type: "number" },
      { key: "interest", header: "Interest", type: "number" },
      { key: "tax", header: "Tax", type: "number" },
      { key: "capex", header: "Asset purchases", type: "number" },
      { key: "loanDrawdowns", header: "Loans received", type: "number" },
      { key: "loanRepayments", header: "Loan repayments", type: "number" },
      { key: "closing", header: "Bank balance at month end", type: "number" },
    ],
  },
];

export const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const TEMPLATE_FILENAME = "QimahLabs_data_template.xlsx";
