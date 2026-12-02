"use client";
import { useState } from "react";

export const REDACTION_NOTE = "Redaction is pattern-based, not exhaustive. Check the text before it is sent to an AI provider.";

type Msg = { role: string; content: string };
/** The words that will leave the browser, built by the same function that builds the request. Worked out only when opened. */
export function Outgoing({ title, build }: { title: string; build: () => Msg[] }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="no-print" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{title}</summary>
      {open && <p data-testid="outgoing" tabIndex={0} aria-label={title} role="region" className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-background p-3 font-mono text-xs leading-relaxed">{build().map((m) => `${m.role === "system" ? "Instructions" : "Message"}:\n${m.content}`).join("\n\n")}</p>}
      {open && <p className="mt-1 text-xs text-muted-foreground">{REDACTION_NOTE}</p>}
    </details>
  );
}
