"use client";

import { Languages } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocaleStore } from "./locale";

/** EN | العربية switch. */
export function LanguageToggle({ className }: { className?: string }) {
  const locale = useLocaleStore((s) => s.locale);
  const setLocale = useLocaleStore((s) => s.setLocale);
  return (
    <button type="button" onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
      aria-label={locale === "ar" ? "Switch to English" : "التبديل إلى العربية"}
      className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border bg-card/80 px-3 text-xs font-medium hover:bg-muted", className)}>
      <Languages className="size-3.5" />
      {locale === "ar" ? "English" : "العربية"}
    </button>
  );
}
