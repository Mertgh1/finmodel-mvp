"use client";

import { cn } from "@/lib/utils";
import { PAGES, useUiStore } from "@/store/useUiStore";

/** The four stages of the modelling process. */
export function AppNav() {
  const page = useUiStore((s) => s.page);
  const setPage = useUiStore((s) => s.setPage);
  return (
    <nav aria-label="Modelling stages" className="flex gap-1 overflow-x-auto border-b bg-card px-4">
      {PAGES.map((p) => (
        <button key={p.id} type="button" onClick={() => setPage(p.id)} aria-current={page === p.id ? "page" : undefined}
          className={cn("shrink-0 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors",
            page === p.id ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
          {p.label}
        </button>
      ))}
    </nav>
  );
}
