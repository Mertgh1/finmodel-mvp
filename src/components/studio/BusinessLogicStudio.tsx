"use client";

import { Banknote, Factory, Landmark, Receipt } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useModelStore } from "@/store/useModelStore";
import { CapexSection } from "./CapexSection";
import { CostSection } from "./CostSection";
import { DebtSection } from "./DebtSection";
import { RevenueSection } from "./RevenueSection";

/** Left column: every model assumption, grouped by driver type. */
export function BusinessLogicStudio() {
  const counts = useModelStore(useShallow((s) => ({
    revenue: s.state.revenueDrivers.length,
    costs: s.state.costDrivers.length,
    capex: s.state.capexItems.length,
    debt: s.state.debtItems.length,
  })));
  const tabs = [
    { id: "revenue", label: "Revenue", icon: Banknote, count: counts.revenue, body: <RevenueSection /> },
    { id: "costs", label: "Costs", icon: Receipt, count: counts.costs, body: <CostSection /> },
    { id: "capex", label: "CapEx", icon: Factory, count: counts.capex, body: <CapexSection /> },
    { id: "debt", label: "Debt", icon: Landmark, count: counts.debt, body: <DebtSection /> },
  ];
  return (
    <Tabs defaultValue="revenue" className="h-full gap-0">
      <div className="border-b px-4 pt-3 pb-3">
        <h2 className="mb-2 text-sm font-semibold">Business Logic Studio</h2>
        <TabsList className="w-full">
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              <t.icon /> {t.label}
              <span className="text-[10px] text-muted-foreground tabular-nums">{t.count}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((t) => (
        <TabsContent key={t.id} value={t.id} className="min-h-0 overflow-y-auto p-4">
          {t.body}
        </TabsContent>
      ))}
    </Tabs>
  );
}
