"use client";

import { LogIn, LogOut, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { LanguageToggle } from "@/i18n/LanguageToggle";
import { useT } from "@/i18n/locale";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useAuth } from "@/lib/supabase/useAuth";

/** Bottom of the sidebar: who is signed in, language, sign out (or a demo-mode note). */
export function AccountMenu() {
  const t = useT();
  const user = useAuth((s) => s.user);
  const signOut = useAuth((s) => s.signOut);
  const isAdmin = useAuth((s) => s.isAdmin);
  const name = (user?.user_metadata?.full_name as string | undefined) || user?.email;
  return (
    <div className="hidden space-y-2 border-t px-3 py-3 md:block">
      {user ? (
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-accent text-accent-foreground"><UserRound className="size-4" /></span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[13px] font-medium">{name}</p>
            {name !== user.email && <p className="truncate text-[11px] text-muted-foreground" dir="ltr">{user.email}</p>}
          </div>
          <button type="button" onClick={signOut} className="rounded-lg p-1.5 text-muted-foreground hover:bg-black/5" aria-label={t("Sign out")} title={t("Sign out")}>
            <LogOut className="size-4 rtl:rotate-180" />
          </button>
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          {isSupabaseConfigured ? t("Not signed in.") : t("Demo mode: your work is saved in this browser.")}{" "}
          <Link href="/login" className="inline-flex items-center gap-1 font-medium text-primary"><LogIn className="size-3" /> {t("Sign in")}</Link>
        </p>
      )}
      {isAdmin && (
        <Link href="/admin" className="flex items-center justify-center gap-1.5 rounded-full border bg-card/80 py-1.5 text-xs font-medium hover:bg-muted">
          <ShieldCheck className="size-3.5 text-primary" /> {t("Admin panel")}
        </Link>
      )}
      <LanguageToggle className="w-full justify-center" />
    </div>
  );
}
