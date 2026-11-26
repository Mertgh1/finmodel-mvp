"use client";

import { CopilotBar } from "@/components/CopilotBar";
import { WorkspaceHeader } from "@/components/header/WorkspaceHeader";
import { AuditTrail } from "@/components/model/AuditTrail";
import { KpiStrip } from "@/components/model/KpiStrip";
import { StatementPanel } from "@/components/model/StatementPanel";
import { BusinessLogicStudio } from "@/components/studio/BusinessLogicStudio";

/** Two-pane workspace: assumptions (40%) on the left, live model + audit trail (60%) on the right. */
export function Workspace() {
  return (
    <div className="flex h-dvh flex-col">
      <WorkspaceHeader />
      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[2fr_3fr]">
        <aside className="flex min-h-0 flex-col overflow-hidden border-b bg-muted/30 lg:border-r lg:border-b-0">
          <CopilotBar />
          <div className="min-h-0 flex-1">
            <BusinessLogicStudio />
          </div>
        </aside>
        <section className="flex min-h-0 min-w-0 flex-col gap-3 p-3">
          <KpiStrip />
          <StatementPanel />
          <AuditTrail />
        </section>
      </main>
    </div>
  );
}
