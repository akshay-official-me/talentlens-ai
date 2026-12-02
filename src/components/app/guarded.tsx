"use client";
import { useState, type ReactNode } from "react";
import { safeText } from "@/lib/exporter";
import type { Role } from "@/lib/types";
import { useWorkspace } from "./workspace";

/**
 * Hand-written text that names an applicant is shown with the name removed while blind review is on, and cannot be
 * edited there, so the saved words are never rewritten. Decided when first shown; key it by the blind setting.
 */
export function Guarded({ r, label, value, children }: { r: Role; label: string; value: string; children: ReactNode }) {
  const { s } = useWorkspace();
  const [hidden] = useState(() => safeText(s, r, value) !== value);
  if (!hidden) return <>{children}</>;
  return (
    <div className="min-w-0">
      <p className="kicker mb-1">{label}</p>
      <p className="whitespace-pre-wrap break-words rounded-lg border border-border bg-muted px-3 py-2 text-sm">{safeText(s, r, value)}</p>
      <p className="mt-1 text-xs text-muted-foreground">Shown with names and contact details removed. Turn blind review off to edit it.</p>
    </div>
  );
}
