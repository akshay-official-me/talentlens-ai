"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { KEY, parseState, type State } from "./db";
import { loadState, voidStale } from "./actions";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); window.addEventListener("storage", cb); return () => { listeners.delete(cb); window.removeEventListener("storage", cb); }; };
let memory: string | null = null; // fallback when storage is blocked or full
/** What the browser refused to store: the workspace itself, or a half-written form. */
const refused = new Set<string>();
export function markStored(key: string, ok: boolean) {
  if (ok ? !refused.delete(key) : refused.has(key)) return;
  if (!ok) refused.add(key);
  listeners.forEach((l) => l());
}
export const useUnsaved = () => useSyncExternalStore(subscribe, () => refused.size > 0, () => false);
const read = () => { if (memory !== null) return memory; try { return localStorage.getItem(KEY); } catch { return null; } };

function write(next: State) {
  const text = JSON.stringify(next);
  try {
    // Unreadable saved data is set aside, not destroyed, before anything is written over it.
    const prev = localStorage.getItem(KEY);
    if (prev && !parseState(prev).seeded) localStorage.setItem(`${KEY}:damaged`, prev);
    localStorage.setItem(KEY, text);
    memory = null;
    refused.delete(KEY);
  } catch { memory = text; refused.add(KEY); }
  listeners.forEach((l) => l());
}
const load = () => loadState(read());

/** The saved workspace as it is right now, for checks made at the moment of a click. */
export const latest = () => load();

/** Workspace state in localStorage. Returns null until the browser has hydrated (render a skeleton). */
export function useDb(): [State | null, (f: (s: State) => State) => void] {
  const raw = useSyncExternalStore(subscribe, () => read() ?? "", () => null);
  const state = useMemo(() => (raw === null ? null : loadState(raw || null)), [raw]);
  const update = useCallback((f: (s: State) => State) => write(voidStale(f(load()))), []);
  return [state, update];
}
export const FORM_PREFIX = "talentlens:form:";
export const dropForm = (key: string) => { try { localStorage.removeItem(FORM_PREFIX + key); } catch { /* ignore */ } markStored(FORM_PREFIX + key, true); };
export const resetWorkspace = () => {
  try { for (const k of [KEY, `${KEY}:damaged`, ...Object.keys(localStorage).filter((x) => x.startsWith(FORM_PREFIX))]) localStorage.removeItem(k); } catch { /* ignore */ }
  memory = null;
  refused.clear();
  listeners.forEach((l) => l());
};
