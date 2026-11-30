"use client";

import { ArrowRight, CheckCircle2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/i18n/LanguageToggle";
import { useT } from "@/i18n/locale";
import { Features, HowItWorks } from "./LandingSections";
import { LandingNav } from "./LandingNav";

function Shot({ src, alt, priority }: { src: string; alt: string; priority?: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-[0_30px_80px_-30px_rgba(78,16,38,0.35)] ring-1 ring-black/5" dir="ltr">
      <Image src={src} alt={alt} width={2880} height={1800} priority={priority} className="h-auto w-full" sizes="(min-width: 1152px) 1100px, 100vw" />
    </div>
  );
}

/** Public home page for QimahLabs. */
export function LandingPage() {
  const t = useT();
  return (
    <div className="min-h-dvh bg-background">
      <LandingNav />
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,#f3dde4,transparent_65%)] dark:opacity-20" />
        <div className="relative mx-auto max-w-6xl px-5 pt-20 pb-12 text-center md:pt-28">
          <p className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" /> {t("Financial modelling, made clear")}
          </p>
          <h1 className="mx-auto max-w-4xl text-4xl leading-[1.08] font-semibold tracking-tight md:text-6xl">
            {t("From business logic to an investor-ready financial model.")}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            {t("Design every revenue driver, cost, salary and asset in plain language. QimahLabs builds the monthly and annual Income Statement, Balance Sheet and Cash Flow, keeps them balanced, and exports a fully live Excel model.")}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild className="h-11 rounded-full px-6 text-[15px]">
              <Link href="/signup">{t("Start free")} <ArrowRight className="rtl:rotate-180" /></Link>
            </Button>
            <Button asChild variant="outline" className="h-11 rounded-full px-6 text-[15px]">
              <Link href="/login">{t("Sign in")}</Link>
            </Button>
          </div>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {["Balanced every month", "Arabic & English", "Live Excel export"].map((x) => (
              <li key={x} className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-success" /> {t(x)}</li>
            ))}
          </ul>
        </div>
        <div className="relative mx-auto max-w-6xl px-5 pb-20">
          <Shot src="/landing/dashboard-burgundy.png" alt={t("QimahLabs executive and investor dashboard")} priority />
        </div>
      </section>

      <Features />
      <HowItWorks />

      <section id="excel" className="border-t bg-card">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:grid-cols-2">
          <div className="space-y-4">
            <p className="text-sm font-semibold text-primary">{t("Excel, without the copy-paste")}</p>
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">{t("Export a model your bank and investors can audit.")}</h2>
            <p className="text-muted-foreground">
              {t("Every number in the exported workbook is a live formula: growth rules, payroll, depreciation, debt, the three statements, unit P&L and the dashboard. Change an input in Excel and the whole model recalculates, with built-in integrity checks on the cover page.")}
            </p>
          </div>
          <Shot src="/landing/statements-burgundy.png" alt={t("Monthly and annual financial statements")} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-24 text-center">
        <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight md:text-5xl">{t("Build your first model today.")}</h2>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">{t("Answer a few questions and get a complete, balanced model. Refine it whenever your plan changes.")}</p>
        <Button asChild className="mt-8 h-11 rounded-full px-6 text-[15px]">
          <Link href="/signup">{t("Create your free account")} <ArrowRight className="rtl:rotate-180" /></Link>
        </Button>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5 py-8 text-xs text-muted-foreground">
          <Logo />
          <span>{t("© QimahLabs · Financial modelling for founders and investors")}</span>
          <LanguageToggle className="ms-auto" />
        </div>
      </footer>
    </div>
  );
}
