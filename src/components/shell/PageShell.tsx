import type * as React from "react";
import { cn } from "@/lib/utils";

/** Page body: an intro line, optional actions, then content. `wide` pages use the full window width. */
export function PageShell({ intro, actions, wide, children, className }: {
  intro?: React.ReactNode; actions?: React.ReactNode; wide?: boolean; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("mx-auto w-full space-y-5 px-4 py-5 md:px-6", wide ? "max-w-none" : "max-w-6xl", className)}>
      {(intro || actions) && (
        <div className="flex flex-wrap items-end gap-3">
          {intro && <p className="max-w-3xl flex-1 text-sm text-muted-foreground">{intro}</p>}
          {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

/** White rounded surface with an optional title row. */
export function Surface({ title, sub, actions, children, className, flush }: {
  title?: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; flush?: boolean;
}) {
  return (
    <section className={cn("rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.08)]", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center gap-2 px-5 pt-4 pb-2">
          <div className="min-w-0 flex-1">
            {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={flush ? "" : "px-5 pb-5"}>{children}</div>
    </section>
  );
}
