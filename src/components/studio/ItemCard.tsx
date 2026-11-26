"use client";

import { Trash2 } from "lucide-react";
import type * as React from "react";
import { TextField } from "@/components/fields/TextField";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface ItemCardProps {
  name: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  onRename: (name: string) => void;
  onRemove: () => void;
  badge?: React.ReactNode;
  children: React.ReactNode;
}

/** Shared shell for driver / item cards: enable switch, inline rename, remove. */
export function ItemCard({ name, enabled, onToggle, onRename, onRemove, badge, children }: ItemCardProps) {
  return (
    <div className="rounded-lg border bg-card p-3 shadow-xs">
      <div className="flex items-center gap-2">
        <Switch checked={enabled} onCheckedChange={onToggle} aria-label={`${enabled ? "Disable" : "Enable"} ${name}`} />
        <TextField value={name} onCommit={onRename} aria-label="Name" className="h-7 border-transparent shadow-none hover:border-input" />
        {badge}
        <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Remove ${name}`}>
          <Trash2 className="text-muted-foreground" />
        </Button>
      </div>
      <div className={cn("mt-3 space-y-2", !enabled && "opacity-50")}>{children}</div>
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
    <Button variant="outline" size="sm" className="w-full border-dashed text-muted-foreground" onClick={onClick}>
      {children}
    </Button>
  );
}
