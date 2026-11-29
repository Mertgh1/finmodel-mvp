"use client";

import {
  Banknote, Building2, ChartLine, ClipboardList, FileSpreadsheet, FlaskConical, HandCoins, History, Landmark,
  LayoutDashboard, type LucideIcon, Package, Receipt, ScanSearch, Sparkles, Table2, Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useModelStore } from "@/store/useModelStore";
import { PAGE_GROUPS, type PageId, useUiStore } from "@/store/useUiStore";

const ICONS: Record<PageId, LucideIcon> = {
  dashboard: LayoutDashboard,
  setup: Sparkles,
  units: Building2,
  revenue: Banknote,
  costs: Receipt,
  payroll: Users,
  assets: Package,
  financing: Landmark,
  statements: FileSpreadsheet,
  sheet: Table2,
  cash: HandCoins,
  scenarios: FlaskConical,
  analysis: ScanSearch,
  history: History,
};

/** Translucent macOS-style source list. Collapses to a scrolling strip on small screens. */
export function Sidebar() {
  const page = useUiStore((s) => s.page);
  const setPage = useUiStore((s) => s.setPage);
  const name = useModelStore((s) => s.state.business.name);
  return (
    <aside className="z-30 flex shrink-0 flex-col border-b bg-sidebar backdrop-blur-xl md:h-dvh md:w-60 md:border-r md:border-b-0">
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
        <div className="flex size-8 items-center justify-center rounded-[9px] bg-gradient-to-b from-[#2f8bff] to-[#0062d1] text-white shadow-sm">
          <ChartLine className="size-4" />
        </div>
        <div className="min-w-0 leading-tight">
          <p className="text-[13px] font-semibold">FinModel</p>
          <p className="truncate text-[11px] text-muted-foreground">{name || "Untitled model"}</p>
        </div>
      </div>
      <nav aria-label="Pages" className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-1 md:flex-col md:gap-0 md:overflow-y-auto">
        {PAGE_GROUPS.map((g) => (
          <div key={g.label} className="flex gap-1 md:mb-3 md:flex-col md:gap-0.5">
            <p className="hidden px-2.5 pt-2 pb-1 text-[11px] font-semibold text-muted-foreground md:block">{g.label}</p>
            {g.pages.map((p) => {
              const Icon = ICONS[p.id];
              const active = page === p.id;
              return (
                <button key={p.id} type="button" onClick={() => setPage(p.id)} aria-current={active ? "page" : undefined}
                  className={cn("flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] whitespace-nowrap transition-colors",
                    active ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10")}>
                  <Icon className={cn("size-4", active ? "text-primary-foreground" : "text-primary")} />
                  {p.label}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      <p className="hidden items-center gap-1.5 px-4 pb-4 text-[11px] text-muted-foreground md:flex">
        <ClipboardList className="size-3.5" /> Every change is audited and undoable
      </p>
    </aside>
  );
}
