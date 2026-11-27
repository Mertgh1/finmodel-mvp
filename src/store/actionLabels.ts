import { formatCurrency, formatPercent } from "@/lib/format";
import type { ModelConfig, ScenarioLevers } from "@/types/model";

/** Human-readable audit labels, e.g. "Updated Online Direct Sales volume". */

const FIELD_LABELS: Record<string, string> = {
  type: "type",
  category: "category",
  pricePerUnit: "price",
  price: "price",
  amount: "amount",
  rule: "rule",
  linkedStreamIds: "linked streams",
  volume: "volume",
  monthlyAmount: "monthly amount",
  monthlyInputs: "inputs",
  purchaseMonth: "purchase month",
  usefulLifeMonths: "useful life",
  principal: "principal",
  annualInterestRate: "interest rate",
  startMonth: "start month",
  termMonths: "term",
};

export const fieldLabel = (key: string) => FIELD_LABELS[key] ?? key;

export function describeItemUpdate(name: string, patch: Record<string, unknown>): string {
  const keys = Object.keys(patch);
  if (keys.length === 1 && keys[0] === "enabled") return `${patch.enabled ? "Enabled" : "Disabled"} ${name}`;
  if (keys.length === 1 && keys[0] === "name") return `Renamed ${name} to ${String(patch.name)}`;
  const fields = keys.filter((k) => k !== "name" && k !== "enabled").map(fieldLabel);
  return `Updated ${name} ${fields.join(" & ")}`.trim();
}

export function describeConfigUpdate(patch: Partial<ModelConfig>, currency: string): string {
  const parts: string[] = [];
  if (patch.currency !== undefined) parts.push(`currency to ${patch.currency}`);
  if (patch.corporateTaxRate !== undefined) parts.push(`tax rate to ${formatPercent(patch.corporateTaxRate)}`);
  if (patch.dsoDays !== undefined) parts.push(`DSO to ${patch.dsoDays} days`);
  if (patch.dpoDays !== undefined) parts.push(`DPO to ${patch.dpoDays} days`);
  if (patch.initialCash !== undefined) parts.push(`initial cash to ${formatCurrency(patch.initialCash, currency)}`);
  if (patch.startDate !== undefined) parts.push(`start date to ${patch.startDate}`);
  if (patch.horizonYears !== undefined) parts.push(`horizon to ${patch.horizonYears} years`);
  return parts.length ? `Set ${parts.join(", ")}` : "Updated model config";
}

export const LEVER_LABELS: Record<keyof ScenarioLevers, { label: string; unit: "%" | "days" | "months" }> = {
  revenueLevelPct: { label: "Revenue level", unit: "%" },
  growthChangePct: { label: "Growth rates (relative)", unit: "%" },
  variableCostChangePct: { label: "Variable costs", unit: "%" },
  fixedCostChangePct: { label: "Fixed costs", unit: "%" },
  launchDelayMonths: { label: "Launch delay for new streams", unit: "months" },
  dsoChangeDays: { label: "Extra days for customers to pay", unit: "days" },
  capexChangePct: { label: "CapEx spend", unit: "%" },
};

export function describeScenarioUpdate(id: "worst" | "best", patch: Partial<ScenarioLevers>): string {
  const parts = (Object.keys(patch) as (keyof ScenarioLevers)[]).map((k) => {
    const v = patch[k] ?? 0;
    const { label, unit } = LEVER_LABELS[k];
    return `${label.toLowerCase()} ${v > 0 && unit === "%" ? "+" : ""}${v}${unit === "%" ? "%" : ` ${unit}`}`;
  });
  return `Updated ${id} case: ${parts.join(", ")}`;
}
