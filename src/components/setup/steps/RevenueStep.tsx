"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { newStreamAnswer } from "@/setup/answers";
import { useSetupStore } from "@/store/useSetupStore";
import { StreamCard } from "./StreamCard";

export function RevenueStep() {
  const streams = useSetupStore((s) => s.answers.streams);
  const set = useSetupStore((s) => s.setAnswers);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Add each way the business makes money. Each stream gets its own growth rule, and you can add more streams later.
      </p>
      {streams.map((s, i) => <StreamCard key={s.id} stream={s} index={i} canRemove={streams.length > 1} />)}
      <Button variant="outline" className="w-full border-dashed"
        onClick={() => set((a) => ({ ...a, streams: [...a.streams, { ...newStreamAnswer(), name: "" }] }))}>
        <Plus /> Add another revenue stream
      </Button>
    </div>
  );
}
