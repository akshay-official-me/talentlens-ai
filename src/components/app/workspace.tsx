"use client";
import { createContext, useCallback, useContext } from "react";
import { download } from "@/lib/download";
import { undoChange, voidStale, type Result } from "@/lib/actions";
import type { State } from "@/lib/db";
import { useToast } from "@/components/kit/toast";

export type Workspace = { s: State; update: (f: (s: State) => State) => void };
export const WorkspaceCtx = createContext<Workspace | null>(null);
export function useWorkspace() {
  const v = useContext(WorkspaceCtx);
  if (!v) throw new Error("useWorkspace outside the app shell");
  return v;
}

/** Runs a state action against the latest saved state, shows its error or success, and offers undo when asked. */
export function useAct() {
  const { update } = useWorkspace();
  const toast = useToast();
  return useCallback((fn: (s: State) => Result, ok?: string, undoable?: boolean): boolean => {
    let before: State | null = null, after: State | null = null, error: string | undefined;
    update((x) => { const r = fn(x); error = r.error; before = x; after = voidStale(r.s); return after; });
    if (error) { toast(error, { bad: true }); return false; }
    const undo = () => {
      let failed: string | undefined, skipped = 0, lost = "";
      update((x) => { const u = undoChange(x, before!, after!); failed = u.error; skipped = u.skipped; lost = u.lost; return u.s; });
      if (lost) download("talentlens-recovered-text.txt", lost, "text/plain");
      toast(failed ?? (lost ? "Not everything could be put back. Your text was downloaded as talentlens-recovered-text.txt." : skipped ? "Undone. Newer changes to the same thing were kept." : "Undone"), { bad: !!failed || !!lost });
    };
    if (ok) toast(ok, undoable ? { undo } : undefined);
    return true;
  }, [update, toast]);
}
