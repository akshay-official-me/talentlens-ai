"use client";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/kit/toast";
import { saveLive, screenRole, startLive } from "@/lib/actions";
import { useAISettings } from "@/lib/ai-settings";
import { rowReqs } from "@/lib/derive";
import { screenLive } from "@/lib/live";
import type { Run } from "@/lib/types";
import { latest } from "@/lib/use-db";
import { useAct } from "./workspace";

export type Screening = ReturnType<typeof useScreen>;
/** Runs a screen. A live run saves only when every candidate was answered and nothing it read has changed. */
export function useScreen(roleId: string) {
  const { config, mode, provider } = useAISettings();
  const act = useAct();
  const toast = useToast();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  // Leaving the page, signing out or changing provider or key stops a run in flight.
  useEffect(() => () => { ctrl.current?.abort(); }, [config, roleId]);

  const rules = () => { setError(""); act((x) => screenRole(x, roleId), "Screened with the keyword matcher"); };
  const run = async () => {
    setError("");
    if (mode === "demo") return rules();
    if (!config) return toast("Paste your API key first, or switch to demo mode.", { bad: true });
    const snap = latest();
    const st = startLive(snap, roleId);
    if ("error" in st) return toast(st.error, { bad: true });
    const c = new AbortController();
    ctrl.current = c;
    const items: Run["items"] = {};
    const total = st.role.applicants.length;
    try {
      for (const [i, cid] of st.role.applicants.entries()) {
        setProgress({ done: i, total });
        items[cid] = await screenLive(config, st.role.jobText, rowReqs(st.role), snap.people[cid], c.signal);
        if (c.signal.aborted) return;
      }
      act((x) => saveLive(x, roleId, st.key, `AI model ${provider} ${config.model}`, items), "Screened with your AI model");
    } catch (e) {
      if (!c.signal.aborted) setError(`The AI screen failed, so nothing was saved. ${e instanceof Error ? e.message : ""}`.slice(0, 400));
    } finally {
      setProgress(null);
    }
  };
  const cancel = () => { ctrl.current?.abort(); setProgress(null); toast("Cancelled. Nothing was saved."); };
  return { run, rules, cancel, progress, error, live: mode === "byok" };
}
