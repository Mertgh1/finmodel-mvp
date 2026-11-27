"use client";

import { CopilotBar } from "@/components/CopilotBar";
import { AuditTrail } from "@/components/model/AuditTrail";
import { KpiStrip } from "@/components/model/KpiStrip";
import { StatementPanel } from "@/components/model/StatementPanel";
import { BusinessLogicStudio } from "@/components/studio/BusinessLogicStudio";

/** Build: rules on the left (40%), the live model sheet, statements and audit trail on the right (60%). */
export function BuildPage() {
  return (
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
  );
}
