"use client";

import { useEffect } from "react";
import { AnalysisPage } from "@/components/analysis/AnalysisPage";
import { CashPage } from "@/components/cash/CashPage";
import { DashboardPage } from "@/components/dashboard/DashboardPage";
import { WorkspaceHeader } from "@/components/header/WorkspaceHeader";
import { AssetsPage } from "@/components/inputs/AssetsPage";
import { CostsPage } from "@/components/inputs/CostsPage";
import { FinancingPage } from "@/components/inputs/FinancingPage";
import { PayrollPage } from "@/components/inputs/PayrollPage";
import { RevenuePage } from "@/components/inputs/RevenuePage";
import { UnitsPage } from "@/components/inputs/UnitsPage";
import { ImportDialog } from "@/components/import/ImportDialog";
import { HistoryPage } from "@/components/model/HistoryPage";
import { SheetPage, StatementsPage } from "@/components/model/StatementsPage";
import { ScenariosPage } from "@/components/scenarios/ScenariosPage";
import { SetupPage } from "@/components/setup/SetupPage";
import { Sidebar } from "@/components/shell/Sidebar";
import { startAuditNarrator } from "@/lib/auditNarrator";
import { type PageId, useUiStore } from "@/store/useUiStore";
import { useAuth } from "@/lib/supabase/useAuth";
import { useCloudSync } from "./useCloudSync";
import { usePersistence } from "./usePersistence";

const PAGE_COMPONENTS: Record<PageId, () => React.ReactNode> = {
  dashboard: DashboardPage,
  setup: SetupPage,
  units: UnitsPage,
  revenue: RevenuePage,
  costs: CostsPage,
  payroll: PayrollPage,
  assets: AssetsPage,
  financing: FinancingPage,
  statements: StatementsPage,
  sheet: SheetPage,
  cash: CashPage,
  scenarios: ScenariosPage,
  analysis: AnalysisPage,
  history: HistoryPage,
};

/** App shell: sidebar navigation, toolbar, and the active page using the full remaining window. */
export function Workspace() {
  const page = useUiStore((s) => s.page);
  // Explain each change in plain English in the background, whichever page it was made on.
  useEffect(() => startAuditNarrator(), []);
  useEffect(() => useAuth.getState().start(), []);
  usePersistence();
  useCloudSync();
  const Page = PAGE_COMPONENTS[page];

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        <WorkspaceHeader />
        <main className="min-h-0 flex-1">
          <Page />
        </main>
        <ImportDialog />
      </div>
    </div>
  );
}
