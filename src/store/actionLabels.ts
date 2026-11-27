import { formatCurrency, formatPercent } from "@/lib/format";
import type { ModelConfig } from "@/types/model";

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
