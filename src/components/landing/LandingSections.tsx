"use client";

import { Banknote, Building2, FileSpreadsheet, HandCoins, Languages, LayoutDashboard, Package, Users } from "lucide-react";
import Image from "next/image";
import { useT } from "@/i18n/locale";

const FEATURES = [
  { icon: Banknote, title: "Revenue drivers for products and services",
    body: "Price × volume, sessions, subscriptions or monthly amounts, each with its own direct costs: product cost and handling, or technician time and device maintenance." },
  { icon: Building2, title: "Business units and cost centers",
    body: "Dedicate drivers, costs, roles and assets to a unit and get a P&L for each, with central costs allocated by revenue share." },
  { icon: Users, title: "Payroll that plans itself",
    body: "Roles with salaries, yearly raises, employer costs and hiring plans flow straight into every statement." },
  { icon: Package, title: "Asset register with depreciation",
    body: "List your assets, choose straight-line or declining balance with salvage value, and depreciation lands in the statements automatically." },
  { icon: HandCoins, title: "Cash monitor",
    body: "Record actual receipts and payments, compare them with the plan, and see burn, runway and buffer alerts re-forecast from your real bank balance." },
  { icon: LayoutDashboard, title: "Executive & investor dashboard",
    body: "Growth, margins, breakeven month, cash needed and unit economics on one page, ready for a board or an investor meeting." },
  { icon: FileSpreadsheet, title: "Monthly and annual statements",
    body: "Income Statement, Balance Sheet and Cash Flow (indirect and direct) for every month and every year, always balanced." },
  { icon: Languages, title: "Arabic and English",
    body: "Work in Arabic or English, switching any time. Financial terms stay in English so your model reads the way finance teams expect." },
];

export function Features() {
  const t = useT();
  return (
    <section id="features" className="border-t bg-card">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-primary">{t("Everything a real model needs")}</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">{t("Flexible enough for any business. Simple enough for anyone.")}</h2>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border bg-background p-5">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-accent text-accent-foreground"><f.icon className="size-4" /></span>
              <h3 className="mt-4 text-[15px] font-semibold">{t(f.title)}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{t(f.body)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Describe the business", body: "A short brief, your business units, and how each one earns money." },
  { title: "Set the rules", body: "Growth, prices, direct costs, overheads, salaries, assets and loans: each as a simple rule you can refine month by month." },
  { title: "Present and monitor", body: "Share the dashboard and statements, test worst and best cases, export to Excel, and track actual cash against the plan." },
];

export function HowItWorks() {
  const t = useT();
  return (
    <section id="how" className="mx-auto max-w-6xl px-5 py-20">
      <div className="grid items-center gap-10 md:grid-cols-2">
        <div>
          <p className="text-sm font-semibold text-primary">{t("How it works")}</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">{t("Three steps from idea to a model you can defend.")}</h2>
          <ol className="mt-8 space-y-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
                <div>
                  <h3 className="font-semibold">{t(s.title)}</h3>
                  <p className="text-sm text-muted-foreground">{t(s.body)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-4" dir="ltr">
          <div className="overflow-hidden rounded-2xl border shadow-lg"><Image src="/landing/revenue-burgundy.png" alt="" width={2880} height={1800} className="h-auto w-full" sizes="(min-width: 768px) 550px, 100vw" /></div>
          <div className="overflow-hidden rounded-2xl border shadow-lg"><Image src="/landing/cash-burgundy.png" alt="" width={2880} height={1800} className="h-auto w-full" sizes="(min-width: 768px) 550px, 100vw" /></div>
        </div>
      </div>
    </section>
  );
}
