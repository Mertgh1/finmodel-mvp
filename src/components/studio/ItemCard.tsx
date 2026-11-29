"use client";

import { Copy, Trash2 } from "lucide-react";
import type * as React from "react";
import { TextField } from "@/components/fields/TextField";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/locale";

interface ItemCardProps {
  name: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  onRename: (name: string) => void;
  onRemove: () => void;
  onDuplicate?: () => void;
  badge?: React.ReactNode;
  children: React.ReactNode;
}

/** Shared shell for driver / item cards: enable switch, inline rename, remove. */
export function ItemCard({ name, enabled, onToggle, onRename, onRemove, onDuplicate, badge, children }: ItemCardProps) {
  const t = useT();
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.08)]">
      <div className="flex items-center gap-2">
        <Switch checked={enabled} onCheckedChange={onToggle} aria-label={`${enabled ? t("Disable") : t("Enable")} ${name}`} />
        <TextField value={name} onCommit={onRename} aria-label={t("Name")} className="h-8 border-transparent text-[15px] font-semibold shadow-none hover:border-input" />
        {badge}
        {onDuplicate && (
          <Button variant="ghost" size="icon-sm" onClick={onDuplicate} aria-label={`${t("Duplicate")} ${name}`} title={t("Duplicate")}>
            <Copy className="text-muted-foreground" />
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`${t("Remove")} ${name}`}>
          <Trash2 className="text-muted-foreground" />
        </Button>
      </div>
      <div className={cn("mt-3 space-y-3", !enabled && "opacity-50")}>{children}</div>
    </div>
  );
}

/** Label + control row used inside cards. */
export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1", className)}>
      <span className="block text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function AddButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <Button variant="outline" size="sm" className="w-full rounded-xl border-dashed text-muted-foreground" onClick={onClick}>
      {children}
    </Button>
  );
}
