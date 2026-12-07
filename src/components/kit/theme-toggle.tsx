"use client";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { IconMoon, IconSun } from "./icons";

const subscribe = (cb: () => void) => {
  const o = new MutationObserver(cb);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => o.disconnect();
};
const isDark = () => document.documentElement.classList.contains("dark");

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const toggle = () => {
    document.documentElement.classList.toggle("dark", !dark);
    try { localStorage.setItem("theme", !dark ? "dark" : "light"); } catch { /* private mode */ }
  };
  return (
    <button onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={dark}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-card hover:bg-muted">
      {dark ? <IconSun /> : <IconMoon />}
    </button>
  );
}
/** If React ever re-renders <html> on the client (any hydration mismatch), the class set before paint is lost: put it back. */
export function ThemeKeeper() {
  useLayoutEffect(() => {
    // Plain code, not eval of themeInitScript: the site's Content-Security-Policy forbids evaluating strings.
    try {
      const t = localStorage.getItem("theme");
      if (t === "dark" || (!t && matchMedia("(prefers-color-scheme: dark)").matches)) document.documentElement.classList.add("dark");
    } catch { /* private mode */ }
  }, []);
  return null;
}
// Inline script (first thing in <body>) avoids a flash of the wrong theme.
export const themeInitScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;
