"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface TextFieldProps {
  value: string;
  onCommit: (value: string) => void;
  className?: string;
  "aria-label": string;
}

/** Text input committing on blur / Enter; empty input reverts. */
export function TextField({ value, onCommit, className, ...aria }: TextFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      aria-label={aria["aria-label"]}
      value={draft ?? value}
      onFocus={() => setDraft(value)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const next = draft?.trim();
        if (next && next !== value) onCommit(next);
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(value);
          e.currentTarget.blur();
        }
      }}
      className={cn("font-medium", className)}
    />
  );
}
