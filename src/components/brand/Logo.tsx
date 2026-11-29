import { cn } from "@/lib/utils";

/** QimahLabs mark: a peak ("qimah" = summit) rising over a baseline. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex size-8 items-center justify-center rounded-[9px] bg-gradient-to-b from-[#2f8bff] to-[#0058c4] text-white shadow-sm", className)}>
      <svg viewBox="0 0 24 24" className="size-[60%]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 18 L9.5 9 L13 13.5 L16 9.5 L21 18" />
        <path d="M3 21 H21" opacity="0.6" />
      </svg>
    </span>
  );
}

export function Logo({ className, sub }: { className?: string; sub?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} dir="ltr">
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight">Qimah<span className="text-primary">Labs</span></span>
        {sub && <span className="block max-w-40 truncate text-[11px] text-muted-foreground">{sub}</span>}
      </span>
    </span>
  );
}
