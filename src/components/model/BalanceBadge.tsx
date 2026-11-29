import { CircleAlert, CircleCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/format";

interface BalanceBadgeProps {
  isBalanced: boolean;
  maxDiff: number;
  currency: string;
}

/** Live Assets = Liabilities + Equity check across all 36 months. */
export function BalanceBadge({ isBalanced, maxDiff, currency }: BalanceBadgeProps) {
  return isBalanced ? (
    <Badge variant="success" className="text-xs" title="Assets − (Liabilities + Equity) = 0 in every month">
      <CircleCheck /> Balanced
    </Badge>
  ) : (
    <Badge variant="destructive" className="animate-pulse text-sm" role="alert">
      <CircleAlert /> Out of balance: {formatCurrency(maxDiff, currency, 2)}
    </Badge>
  );
}
