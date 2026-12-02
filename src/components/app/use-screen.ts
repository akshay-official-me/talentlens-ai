"use client";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/kit/toast";
import { saveLive, screenRole, startLive } from "@/lib/actions";
import { useAISettings } from "@/lib/ai-settings";
import { rowReqs } from "@/lib/derive";
import { screenLive } from "@/lib/live";
import type { LLMConfig } from "@/lib/llm";
import { confirmedOf, messagesOf, plans } from "@/lib/outgoing";
import { redactNames } from "@/lib/redact";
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
  const [stream, setStream] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  // Leaving the page, signing out or changing provider or key stops a run in flight.
  useEffect(() => () => { ctrl.current?.abort(); }, [config, roleId]);

  const rules = () => { setError(""); act((x) => screenRole(x, roleId), "Screened with the keyword matcher"); };
  // The review belongs to one role, provider, key and model: changing any of them closes it.
  const [review, setReview] = useState<{ config: LLMConfig; roleId: string } | null>(null);
  const reviewing = review && review.config === config && review.roleId === roleId ? config : null;
  /** In demo mode this screens at once. With a model it only opens the text for checking: nothing is sent here. */
  const run = () => {
    setError("");
    if (mode === "demo") return rules();
    if (!config) return toast("Paste your API key first, or switch to demo mode.", { bad: true });
    const st = startLive(latest(), roleId);
    if ("error" in st) return toast(st.error, { bad: true });
    setReview({ config, roleId });
  };
  const send = async (confirmed: string) => {
    if (!reviewing) return;
    const snap = latest();
    const st = startLive(snap, roleId);
    if ("error" in st) return toast(st.error, { bad: true });
    const current = () => { const s = latest(); const r = s.roles[roleId]; return r ? plans(s, r, r.applicants, "screen") : []; };
    const list = current();
    if (confirmedOf(list) !== confirmed || list.some((p) => p.problem)) return toast("The text changed. Nothing was sent; check it again.", { bad: true });
    setReview(null);
    setError("");
    const c = new AbortController();
    ctrl.current = c;
    const items: Run["items"] = {};
    const total = st.role.applicants.length;
    try {
      for (const [i, cid] of st.role.applicants.entries()) {
        setProgress({ done: i, total });
        setStream("");
        const who = snap.people[cid];
        // each send is checked again: a change elsewhere ends the run before anything unconfirmed goes out
        if (confirmedOf(current()) !== confirmed) throw new Error("The text to be sent changed during the run, so it stopped. Check it again.");
        const p = list.find((x) => x.cid === cid)!;
        items[cid] = await screenLive(reviewing, messagesOf(p), p.edited, rowReqs(st.role), who, c.signal, (t) => { if (!c.signal.aborted) setStream(redactNames(t, [who])); });
        if (c.signal.aborted) return;
      }
      act((x) => saveLive(x, roleId, st.key, `AI model ${provider} ${reviewing.model}`, items), "Screened with your AI model");
    } catch (e) {
      if (!c.signal.aborted) setError(`The AI screen failed, so nothing was saved. ${e instanceof Error ? e.message : ""}`.slice(0, 400));
    } finally {
      setProgress(null);
      setStream("");
    }
  };
  const cancel = () => { ctrl.current?.abort(); setProgress(null); toast("Cancelled. Nothing was saved."); };
  return { run, send, reviewing, closeReview: () => setReview(null), rules, cancel, progress, stream, error };
}
