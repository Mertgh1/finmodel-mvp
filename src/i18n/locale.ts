import { useCallback } from "react";
import { create } from "zustand";
import { AR } from "./ar";

/**
 * Arabic / English. Keys are the English text itself, so untranslated strings fall back to
 * English. Financial terms (Revenue, EBITDA, COGS, CapEx…) are deliberately kept in English
 * inside the Arabic text.
 */
export type Locale = "en" | "ar";
const KEY = "qimah.locale";

export type Vars = Record<string, string | number>;

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;

export function translate(locale: Locale, en: string, vars?: Vars): string {
  return fill(locale === "ar" ? AR[en] ?? en : en, vars);
}

function apply(locale: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
}

interface LocaleStore {
  locale: Locale;
  setLocale: (l: Locale) => void;
  /** Read the saved choice after hydration. */
  hydrate: () => void;
}

export const useLocaleStore = create<LocaleStore>()((set) => ({
  locale: "en",
  setLocale: (locale) => {
    try { globalThis.localStorage?.setItem(KEY, locale); } catch { /* storage unavailable */ }
    apply(locale);
    set({ locale });
  },
  hydrate: () => {
    let saved: string | null = null;
    try { saved = globalThis.localStorage?.getItem(KEY) ?? null; } catch { /* storage unavailable */ }
    const locale: Locale = saved === "ar" || saved === "en" ? saved : navigatorPrefersArabic() ? "ar" : "en";
    apply(locale);
    set({ locale });
  },
}));

function navigatorPrefersArabic() {
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("ar");
}

/** Translation function bound to the current language (re-renders on switch). */
export function useT() {
  const locale = useLocaleStore((s) => s.locale);
  return useCallback((en: string, vars?: Vars) => translate(locale, en, vars), [locale]);
}

export const useIsRtl = () => useLocaleStore((s) => s.locale === "ar");
