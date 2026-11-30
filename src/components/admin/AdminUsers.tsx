"use client";

import { Search, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Surface } from "@/components/shell/PageShell";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/i18n/locale";
import type { AdminUser } from "@/lib/admin";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");

/** Every account: sign-up and last sign-in dates, models, and the admin switch. */
export function AdminUsers({ users, meId, onSetAdmin }: { users: AdminUser[]; meId: string | null; onSetAdmin: (id: string, admin: boolean) => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const shown = users.filter((u) => `${u.email} ${u.full_name ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Surface title={t("Users")} sub={t("{n} accounts", { n: users.length })} flush
      actions={
        <label className="relative w-64">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label={t("Search users")} placeholder={t("Search by name or email")} className="ps-8" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      }>
      <div className="max-h-[28rem] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card text-[11px] text-muted-foreground">
            <tr className="border-b">
              {["User", "Signed up", "Last sign-in", "Email confirmed", "Models", "Last edit", "Admin"].map((h, i) => (
                <th key={h} className={`px-4 py-2 font-medium ${i === 0 ? "text-start" : i === 6 ? "text-center" : "text-end"}`}>{t(h)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((u) => (
              <tr key={u.id} className="border-b border-border/60 hover:bg-muted/50">
                <td className="px-4 py-2">
                  <p className="font-medium">{u.full_name || "—"}</p>
                  <p className="text-xs text-muted-foreground" dir="ltr">{u.email}</p>
                </td>
                <td className="px-4 py-2 text-end text-muted-foreground tabular-nums">{when(u.created_at)}</td>
                <td className="px-4 py-2 text-end text-muted-foreground tabular-nums">{when(u.last_sign_in_at)}</td>
                <td className="px-4 py-2 text-end">{u.confirmed ? t("Yes") : <span className="text-warning">{t("Pending")}</span>}</td>
                <td className="px-4 py-2 text-end tabular-nums">{u.model_count}</td>
                <td className="px-4 py-2 text-end text-muted-foreground tabular-nums">{when(u.last_model_at)}</td>
                <td className="px-4 py-2">
                  <div className="flex items-center justify-center gap-1.5">
                    {u.is_admin && <ShieldCheck className="size-4 text-primary" aria-hidden />}
                    <Switch checked={u.is_admin} disabled={u.id === meId} aria-label={t("Admin access for {email}", { email: u.email })}
                      onCheckedChange={(v) => onSetAdmin(u.id, v)} />
                  </div>
                </td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">{t("No users match.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </Surface>
  );
}
