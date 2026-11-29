"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/i18n/LanguageToggle";
import { useT } from "@/i18n/locale";

export function LandingNav() {
  const t = useT();
  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5">
        <Link href="/" aria-label="QimahLabs"><Logo /></Link>
        <nav className="hidden items-center gap-5 text-[13px] text-foreground/75 md:flex">
          <a href="#features" className="hover:text-foreground">{t("Features")}</a>
          <a href="#how" className="hover:text-foreground">{t("How it works")}</a>
          <a href="#excel" className="hover:text-foreground">Excel</a>
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <LanguageToggle className="hidden sm:inline-flex" />
          <Button asChild variant="ghost" size="sm"><Link href="/login">{t("Sign in")}</Link></Button>
          <Button asChild size="sm" className="rounded-full px-4"><Link href="/signup">{t("Get started")}</Link></Button>
        </div>
      </div>
    </header>
  );
}
