"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/locale";
import { hardNavigate } from "@/lib/hardNavigate";
import { getSupabase } from "@/lib/supabase/client";
import { AuthShell } from "./AuthShell";

export type AuthMode = "login" | "signup" | "forgot" | "reset";

const TITLES: Record<AuthMode, [string, string]> = {
  login: ["Welcome back", "Sign in to your financial models."],
  signup: ["Create your account", "Start building investor-ready financial models in minutes."],
  forgot: ["Reset your password", "We'll email you a link to choose a new password."],
  reset: ["Choose a new password", "Enter a new password for your account."],
};

/** Email + password sign-in, sign-up, forgotten-password and new-password forms. */
export function AuthForm({ mode }: { mode: AuthMode }) {
  const t = useT();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sb = getSupabase();
  const nextParam = () => new URLSearchParams(window.location.search).get("next");
  const target = () => {
    const next = nextParam();
    return next && next.startsWith("/") && !next.startsWith("//") ? next : "/app";
  };
  const callback = (to: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(to)}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        hardNavigate(target());
        return;
      }
      if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({
          email, password, options: { data: { full_name: name }, emailRedirectTo: callback("/app") },
        });
        if (error) throw error;
        if (data.session) return hardNavigate("/app");
        setNotice(t("Check your inbox: we sent a link to confirm {email}.", { email }));
      }
      if (mode === "forgot") {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: callback("/reset-password") });
        if (error) throw error;
        setNotice(t("If an account exists for {email}, a reset link is on its way.", { email }));
      }
      if (mode === "reset") {
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        hardNavigate("/app");
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Something went wrong. Please try again."));
    }
    setBusy(false);
  };

  const [title, sub] = TITLES[mode];
  const needsEmail = mode !== "reset";
  const needsPassword = mode !== "forgot";
  return (
    <AuthShell title={t(title)} sub={t(sub)}>
      {!sb && (
        <p role="alert" className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm">
          {t("Accounts are not switched on yet for this site. You can still try the app in demo mode.")}{" "}
          <Link href="/app" className="font-medium text-primary underline">{t("Open the demo")}</Link>
        </p>
      )}
      <form onSubmit={submit} className="space-y-3">
        {mode === "signup" && (
          <Field label={t("Full name")}><Input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        )}
        {needsEmail && (
          <Field label={t("Email")}><Input type="email" autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        )}
        {needsPassword && (
          <Field label={mode === "reset" ? t("New password") : t("Password")}
            extra={mode === "login" && <Link href="/forgot-password" className="text-xs text-primary hover:underline">{t("Forgot password?")}</Link>}>
            <Input type="password" dir="ltr" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8}
              value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
        )}
        {mode !== "login" && needsPassword && <p className="text-xs text-muted-foreground">{t("At least 8 characters.")}</p>}
        {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="rounded-xl bg-success/10 p-3 text-sm text-success">{notice}</p>}
        <Button type="submit" className="h-10 w-full rounded-xl text-sm" disabled={busy || !sb}>
          {busy && <Loader2 className="animate-spin" />}
          {t({ login: "Sign in", signup: "Create account", forgot: "Send reset link", reset: "Save password" }[mode])}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {mode === "login" ? (
          <>{t("New to QimahLabs?")} <Link href="/signup" className="font-medium text-primary hover:underline">{t("Create an account")}</Link></>
        ) : (
          <>{t("Already have an account?")} <Link href="/login" className="font-medium text-primary hover:underline">{t("Sign in")}</Link></>
        )}
      </p>
    </AuthShell>
  );
}

function Field({ label, extra, children }: { label: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between text-sm font-medium">{label}{extra}</span>
      {children}
    </label>
  );
}
