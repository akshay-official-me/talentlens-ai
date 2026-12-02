"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { KEY, parseState, type State } from "./db";
import { loadState, voidStale } from "./actions";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); window.addEventListener("storage", cb); return () => { listeners.delete(cb); window.removeEventListener("storage", cb); }; };
let memory: string | null = null; // fallback when storage is blocked or full
const read = () => { if (memory !== null) return memory; try { return localStorage.getItem(KEY); } catch { return null; } };

function write(next: State) {
  const text = JSON.stringify(next);
  try {
    // Unreadable saved data is set aside, not destroyed, before anything is written over it.
    const prev = localStorage.getItem(KEY);
    if (prev && !parseState(prev).seeded) localStorage.setItem(`${KEY}:damaged`, prev);
    localStorage.setItem(KEY, text);
    memory = null;
  } catch { memory = text; }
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
export const dropForm = (key: string) => { try { localStorage.removeItem(FORM_PREFIX + key); } catch { /* ignore */ } };
export const resetWorkspace = () => {
  try { for (const k of [KEY, `${KEY}:damaged`, ...Object.keys(localStorage).filter((x) => x.startsWith(FORM_PREFIX))]) localStorage.removeItem(k); } catch { /* ignore */ }
  memory = null;
  listeners.forEach((l) => l());
};
