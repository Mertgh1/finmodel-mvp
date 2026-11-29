"use client";

import { useMemo, useState } from "react";
import { Tornado } from "@/components/charts/Tornado";
import { NativeSelect } from "@/components/ui/native-select";
import { runSensitivity, SENSITIVITY_METRICS, type SensitivityMetric } from "@/engine/sensitivity";
import { formatCurrencyCompact } from "@/lib/format";
import { useModelStore } from "@/store/useModelStore";
import { useT } from "@/i18n/locale";

/** Which assumptions move the result most? One input at a time, everything else held at base. */
export function SensitivityPanel() {
  const t = useT();
  const state = useModelStore((s) => s.state);
  const currency = state.config.currency;
  const [metric, setMetric] = useState<SensitivityMetric>("endingCash");
  const result = useMemo(() => runSensitivity(state, metric), [state, metric]);
  const top = result.items[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">{t("Result to test:")}</span>
        <NativeSelect aria-label="Sensitivity result" className="w-56" value={metric}
          onChange={(e) => setMetric(SENSITIVITY_METRICS.find((m) => m.id === e.target.value)?.id ?? "endingCash")}>
          {SENSITIVITY_METRICS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </NativeSelect>
      </div>
      {top && (
        <p className="text-sm text-muted-foreground">
          {t("The result is most sensitive to")} <span className="font-medium text-foreground">{top.label}</span>: moving it {top.step} shifts{" "}
          {SENSITIVITY_METRICS.find((m) => m.id === metric)?.label.toLowerCase()} by {formatCurrencyCompact(top.swing, currency)}.
          Spend your validation effort on the top few rows.
        </p>
      )}
      <Tornado items={result.items} base={result.base} format={(v) => formatCurrencyCompact(v, currency)} />
    </div>
  );
}
