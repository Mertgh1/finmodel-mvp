import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * QimahLabs mark: the Q's ring is a lens, two peaks rise inside it ("qimah" = summit),
 * and the tail points forward. Designed on the QimahLabs logo canvas.
 */
export function LogoMark({ className, inverted }: { className?: string; inverted?: boolean }) {
  const clip = useId();
  const bg = inverted ? "#FFFFFF" : "var(--brand)";
  const fg = inverted ? "var(--brand)" : "#FFFFFF";
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8 shrink-0", className)} aria-hidden>
      <rect width="64" height="64" rx="15" fill={bg} />
      <defs><clipPath id={clip}><circle cx="31" cy="30" r="14.6" /></clipPath></defs>
      <circle cx="31" cy="30" r="17.2" fill="none" stroke={fg} strokeWidth="5" />
      <path d="M14 47 L25.5 31 L30 36.5 L36.5 24 L50 47 Z" fill={fg} clipPath={`url(#${clip})`} />
      <path d="M42.5 41.5 L50.5 49.5" stroke={fg} strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ className, sub }: { className?: string; sub?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} dir="ltr">
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-[15px] font-bold tracking-tight">Qimah<span className="font-normal text-primary">Labs</span></span>
        {sub && <span className="block max-w-40 truncate text-[11px] text-muted-foreground">{sub}</span>}
      </span>
    </span>
  );
}
