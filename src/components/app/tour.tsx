"use client";
import Link from "next/link";
import { useState } from "react";
import { useWorkspace } from "@/components/app/workspace";
import { IconCheck } from "@/components/kit/icons";
import { dismissOnboarding } from "@/lib/actions";

const STEPS = [
  { id: "role", label: "Create a role from a job ad (a sample can fill it)", href: "/app/new/" },
  { id: "candidate", label: "Add a resume to the pool", href: "/app/talent/" },
  { id: "screen", label: "Run a screen", href: "/app/roles/" },
  { id: "decide", label: "Decide a candidate, with a reason", href: "/app/queue/" },
  { id: "signoff", label: "Sign off a shortlist", href: "/app/roles/" },
  { id: "export", label: "Export or share the signed shortlist", href: "/app/roles/" },
];

/** Optional demo tour: a small pill that never blocks the work and can be dismissed. */
export function TourPill() {
  const { s, update } = useWorkspace();
  const [open, setOpen] = useState(false);
  if (s.onboarding.dismissed) return null;
  const done = STEPS.filter((x) => s.onboarding.steps[x.id]).length;
  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="min-h-11 rounded-full border border-border bg-card px-4 text-sm hover:bg-muted">Tour {done}/{STEPS.length}</button>
      {open && (
        <div className="sheet absolute left-0 top-12 z-40 w-72 max-w-[calc(100vw-24px)] p-2 shadow-xl sm:left-auto sm:right-0">
          <ol>{STEPS.map((x) => { const ok = !!s.onboarding.steps[x.id]; return (
            <li key={x.id}><Link href={x.href} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2 rounded px-2 text-sm hover:bg-muted">
              <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-foreground/40">{ok && <IconCheck width={12} height={12} />}</span>
              <span className={ok ? "text-muted-foreground line-through" : ""}>{x.label}</span>{ok && <span className="sr-only">(done)</span>}</Link></li>
          ); })}</ol>
          <button type="button" className="min-h-11 w-full text-sm underline underline-offset-4" onClick={() => update((x) => dismissOnboarding(x).s)}>Hide tour</button>
        </div>
      )}
    </div>
  );
}
