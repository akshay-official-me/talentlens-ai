"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type T = { id: number; text: string; bad: boolean; undo?: () => void };
type Show = (text: string, o?: { bad?: boolean; undo?: () => void }) => void;
const Ctx = createContext<Show>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<T[]>([]);
  const toast = useCallback<Show>((text, o = {}) => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-2), { id, text, bad: !!o.bad, undo: o.undo }]);
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), o.undo ? 8000 : 4500);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-3 bottom-3 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4" role="region" aria-label="Messages" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={cn("rise pointer-events-auto flex max-w-sm items-center gap-3 rounded-lg border bg-card px-4 py-2.5 text-sm shadow-lg", t.bad ? "border-amber text-amber" : "border-foreground/40")}>
            <span className="min-w-0 break-words">{t.text}</span>
            {t.undo && <button type="button" className="min-h-11 shrink-0 rounded-lg px-2 font-semibold underline decoration-marker decoration-2" onClick={() => { t.undo?.(); setList((l) => l.filter((x) => x.id !== t.id)); }}>Undo</button>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
