import { CircleAlert, CircleCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/format";
import { useT } from "@/i18n/locale";

interface BalanceBadgeProps {
  isBalanced: boolean;
  maxDiff: number;
  currency: string;
}

/** Live Assets = Liabilities + Equity check across all 36 months. */
export function BalanceBadge({ isBalanced, maxDiff, currency }: BalanceBadgeProps) {
  const t = useT();
  return isBalanced ? (
    <Badge variant="success" className="text-xs" title={t("Assets − (Liabilities + Equity) = 0 in every month")}>
      <CircleCheck /> {t("Balanced")}
    </Badge>
  ) : (
    <Badge variant="destructive" className="animate-pulse text-sm" role="alert">
      <CircleAlert /> Out of balance: {formatCurrency(maxDiff, currency, 2)}
    </Badge>
  );
}
