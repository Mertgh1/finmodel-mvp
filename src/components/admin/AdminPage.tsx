"use client";

import { ArrowLeft, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { PageShell } from "@/components/shell/PageShell";
import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/i18n/LanguageToggle";
import { useT } from "@/i18n/locale";
import {
  adminDeleteModel, adminGetModel, adminModels, adminOverview, adminSetAdmin, adminUsers,
  type AdminModel, type AdminOverview, type AdminUser,
} from "@/lib/admin";
import { downloadBlob } from "@/lib/download";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useAuth } from "@/lib/supabase/useAuth";
import { AdminModels } from "./AdminModels";
import { AdminUsers } from "./AdminUsers";

interface Data { overview: AdminOverview; users: AdminUser[]; models: AdminModel[] }

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value.toLocaleString("en-US")}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** QimahLabs admin: accounts, saved models and admin rights. Every request is checked by the database. */
export function AdminPage() {
  const t = useT();
  const { user, isAdmin, ready } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => useAuth.getState().start(), []);

  const load = useCallback(async () => {
    setBusy(true);
    const [o, u, m] = await Promise.all([adminOverview(), adminUsers(), adminModels()]);
    if (o.ok && u.ok && m.ok) {
      setData({ overview: o.data, users: u.data, models: m.data });
      setError(null);
    } else {
      const failed = [o, u, m].find((r) => !r.ok);
      setError(failed && !failed.ok ? failed.error : "Error");
    }
    setBusy(false);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    const id = setTimeout(load, 0); // load after render, not inside the effect body
    return () => clearTimeout(id);
  }, [isAdmin, load]);

  const act = async (p: Promise<{ ok: boolean; error?: string }>) => {
    const r = await p;
    if (!r.ok) setError(r.error ?? "Error");
    await load();
  };
  const download = async (m: AdminModel) => {
    const r = await adminGetModel(m.id);
    if (!r.ok) return setError(r.error);
    downloadBlob(new Blob([JSON.stringify({ format: "finmodel", savedAt: Date.now(), state: r.data }, null, 2)], { type: "application/json" }),
      `${m.name.replace(/[^\w\- ]+/g, "").trim() || "model"}.finmodel.json`);
  };

  const gate = (icon: React.ReactNode, text: string) => (
    <div className="mx-auto mt-24 max-w-md space-y-4 rounded-3xl border bg-card p-8 text-center shadow-sm">
      {icon}
      <p className="text-sm">{text}</p>
      <Button asChild variant="outline"><Link href="/app">{t("Back to the app")}</Link></Button>
    </div>
  );

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 flex items-center gap-4 border-b bg-background/80 px-5 py-3 backdrop-blur-xl">
        <Link href="/app" aria-label="QimahLabs"><Logo /></Link>
        <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">{t("Admin")}</span>
        <div className="ms-auto flex items-center gap-2">
          {isAdmin && <Button variant="ghost" size="sm" onClick={load} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} {t("Refresh")}</Button>}
          <LanguageToggle />
          <Button asChild variant="outline" size="sm"><Link href="/app"><ArrowLeft className="rtl:rotate-180" /> {t("Back to the app")}</Link></Button>
        </div>
      </header>
      {!isSupabaseConfigured ? gate(<ShieldAlert className="mx-auto size-8 text-warning" />, t("Accounts are not switched on yet for this site. You can still try the app in demo mode."))
        : !ready ? gate(<Loader2 className="mx-auto size-8 animate-spin text-muted-foreground" />, t("Checking your access…"))
        : !user || !isAdmin ? gate(<ShieldAlert className="mx-auto size-8 text-destructive" />, t("This page is for QimahLabs administrators only."))
        : (
          <PageShell wide className="max-w-[1500px]">
            {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            {!data ? <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" /> : (
              <>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                  <Stat label={t("Accounts")} value={data.overview.users} sub={t("{n} confirmed", { n: data.overview.confirmed_users })} />
                  <Stat label={t("New in 30 days")} value={data.overview.new_users_30d} />
                  <Stat label={t("Active in 30 days")} value={data.overview.active_users_30d} sub={t("Signed in recently")} />
                  <Stat label={t("Saved models")} value={data.overview.models} />
                  <Stat label={t("Models edited in 7 days")} value={data.overview.models_updated_7d} />
                  <Stat label={t("Admins")} value={data.overview.admins} />
                </div>
                <AdminUsers users={data.users} meId={user.id} onSetAdmin={(id, v) => act(adminSetAdmin(id, v))} />
                <AdminModels models={data.models} onDownload={download}
                  onDelete={(m) => { if (window.confirm(t("Delete \"{name}\"? This cannot be undone.", { name: m.name }))) void act(adminDeleteModel(m.id)); }} />
              </>
            )}
          </PageShell>
        )}
    </div>
  );
}
