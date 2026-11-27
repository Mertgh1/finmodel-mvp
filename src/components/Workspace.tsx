"use client";

import { useEffect } from "react";
import { AppNav } from "@/components/header/AppNav";
import { WorkspaceHeader } from "@/components/header/WorkspaceHeader";
import { BuildPage } from "@/components/pages/BuildPage";
import { AnalysisPage } from "@/components/analysis/AnalysisPage";
import { ScenariosPage } from "@/components/scenarios/ScenariosPage";
import { SetupPage } from "@/components/setup/SetupPage";
import { startAuditNarrator } from "@/lib/auditNarrator";
import { usePersistence } from "./usePersistence";
import { useUiStore } from "@/store/useUiStore";

/** App shell: header, the four modelling stages, and the active page. */
export function Workspace() {
  const page = useUiStore((s) => s.page);
  // Explain each change in plain English in the background, whichever page it was made on.
  useEffect(() => startAuditNarrator(), []);
  usePersistence();

  return (
    <div className="flex h-dvh flex-col">
      <WorkspaceHeader />
      <AppNav />
      {page === "build" && <BuildPage />}
      {page !== "build" && (
        <div className="min-h-0 flex-1 overflow-y-auto bg-muted/20">
          {page === "setup" && <SetupPage />}
          {page === "scenarios" && <ScenariosPage />}
          {page === "analysis" && <AnalysisPage />}
        </div>
      )}
    </div>
  );
}
