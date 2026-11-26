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
    <Badge variant="success" className="text-sm" title="Assets − (Liabilities + Equity) = 0 in all 36 months">
      <CircleCheck /> Balanced ({formatCurrency(0, currency, 2)})
    </Badge>
  ) : (
    <Badge variant="destructive" className="animate-pulse text-sm" role="alert">
      <CircleAlert /> Out of balance: {formatCurrency(maxDiff, currency, 2)}
    </Badge>
  );
}
