"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { newStreamAnswer } from "@/setup/defaults";
import { useSetupStore } from "@/store/useSetupStore";
import { StreamCard } from "./StreamCard";
import { useT } from "@/i18n/locale";

export function RevenueStep() {
  const t = useT();
  const streams = useSetupStore((s) => s.answers.streams);
  const set = useSetupStore((s) => s.setAnswers);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {t("Add each way the business makes money. Each driver belongs to a business unit, has its own growth rule and its own direct costs, and you can add more streams later.")}
      </p>
      {streams.map((s, i) => <StreamCard key={s.id} stream={s} index={i} canRemove={streams.length > 1} />)}
      <Button variant="outline" className="w-full border-dashed"
        onClick={() => set((a) => ({ ...a, streams: [...a.streams, { ...newStreamAnswer(a.units[0]?.id ?? "bu-central"), name: "" }] }))}>
        <Plus /> {t("Add another revenue stream")}
      </Button>
    </div>
  );
}
