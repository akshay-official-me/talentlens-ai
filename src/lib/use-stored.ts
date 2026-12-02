"use client";
import { useState } from "react";
import { dropForm, FORM_PREFIX, markStored } from "./use-db";

/**
 * A form whose half-written text survives reload, Back and tab close. It is kept in this browser until the form is
 * saved or cleared, and removed by a reset. Only for screens rendered after the workspace has loaded.
 */
export function useStored<T extends Record<string, string>>(key: string, empty: T): [T, (patch: Partial<T>) => void, () => void, boolean] {
  const full = FORM_PREFIX + key;
  const read = (): T | null => {
    try {
      const j = JSON.parse(localStorage.getItem(full) ?? "null");
      return j && typeof j === "object" && Object.keys(empty).every((k) => typeof j[k] === "string") ? (Object.fromEntries(Object.keys(empty).map((k) => [k, j[k]])) as T) : null;
    } catch { return null; }
  };
  const [kept] = useState(read);
  const [value, setValue] = useState<T>(kept ?? empty);
  const [dirty, setDirty] = useState(!!kept);
  const set = (patch: Partial<T>) => {
    const next = { ...value, ...patch };
    setValue(next); setDirty(true);
    try { localStorage.setItem(full, JSON.stringify(next)); markStored(full, true); } catch { markStored(full, false); }
  };
  const clear = () => { setValue(empty); setDirty(false); dropForm(key); };
  return [value, set, clear, dirty];
}
