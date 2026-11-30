"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { LanguageToggle } from "@/i18n/LanguageToggle";
import { useT } from "@/i18n/locale";

/** Centered card on a soft gradient, with the brand and the language switch. */
export function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  const t = useT();
  return (
    <div className="flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_top,#f6e6eb,transparent_60%)] dark:bg-none">
      <header className="flex items-center justify-between px-6 py-5">
        <Link href="/" aria-label="QimahLabs home"><Logo /></Link>
        <LanguageToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-sm space-y-6 rounded-3xl border bg-card p-8 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_24px_48px_-24px_rgba(0,0,0,0.18)]">
          <div className="space-y-1.5 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{sub}</p>
          </div>
          {children}
        </div>
      </main>
      <footer className="pb-6 text-center text-xs text-muted-foreground">{t("© QimahLabs · Financial modelling for founders and investors")}</footer>
    </div>
  );
}
