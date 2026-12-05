"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, IconPlay, Logo } from "@/components/kit/icons";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { ToastProvider, useToast } from "@/components/kit/toast";
import { Button, Dialog, Note, Skeleton, fieldCls } from "@/components/kit/ui";
import { readNotices, roleHref, signOut } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { RoleTabs } from "./role-tabs";
import { formatDate } from "@/lib/dates";
import { allowed, me, ROLE_LABEL, type Member, type State } from "@/lib/db";
import { queue, statusOf } from "@/lib/derive";
import { download } from "@/lib/download";
import { useDb, useUnsaved } from "@/lib/use-db";
import { ResetDialog, roleName } from "./parts";
import { WorkspaceCtx } from "./workspace";

type Nav = { href: string; label: string; icon: string; key?: string };
const NAV: Nav[] = [
  { href: "/app/", label: "Matrix", icon: "home", key: "o" },
  { href: "/app/roles/", label: "Roles", icon: "roles", key: "r" },
  { href: "/app/talent/", label: "Candidate pool", icon: "talent", key: "c" },
  { href: "/app/queue/", label: "Decision queue", icon: "queue", key: "q" },
  { href: "/app/language/", label: "Wording check", icon: "language", key: "w" },
  { href: "/app/analytics/", label: "Analytics", icon: "chart", key: "a" },
  { href: "/app/activity/", label: "Activity", icon: "log", key: "l" },
];
const NAV2: Nav[] = [
  { href: "/app/team/", label: "Team", icon: "team" },
  { href: "/app/integrations/", label: "Integrations & API", icon: "plug" },
  { href: "/app/billing/", label: "Usage & billing", icon: "card" },
  { href: "/app/settings/", label: "Settings", icon: "gear" },
];
const SHORT: Record<string, string> = { "/app/talent/": "Pool", "/app/queue/": "To decide", "/app/language/": "Wording" };
const typing = (t: EventTarget | null) => /INPUT|TEXTAREA|SELECT/.test((t as HTMLElement | null)?.tagName ?? "");
const SHORTCUTS = [["⌘K / Ctrl K", "Command palette: jump to a page or role"], ["g then o / r / c / q / w / a / l", "Matrix, Roles, Candidate pool, Decision queue, Wording check, Analytics, Activity"], ["n", "New role"], ["/", "Focus the search box on this page"], ["?", "This list"], ["Esc", "Close dialogs and menus"]];

export const Loading = () => (
  <div className="space-y-4" aria-busy="true">
    <p className="sr-only" role="status">Loading</p>
    <Skeleton className="h-9 w-1/2" /><Skeleton className="h-24" /><Skeleton className="h-64" />
  </div>
);

export function AppShell({ children }: { children: ReactNode }) {
  return <ToastProvider><Inner>{children}</Inner></ToastProvider>;
}

function Inner({ children }: { children: ReactNode }) {
  const [s, update] = useDb();
  const unsaved = useUnsaved();
  const router = useRouter();
  const path = usePathname();
  const [navAt, setNavAt] = useState<string | null>(null);
  const [bellAt, setBellAt] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [resetting, setResetting] = useState(false);
  // Menus remember the page they were opened on, so any navigation closes them.
  const navOpen = navAt === path, bell = bellAt === path;
  const signedOut = !!s && !s.me;
  useEffect(() => { if (signedOut) router.replace("/signin/"); }, [signedOut, router]);
  const canEdit = !!s && allowed(s, "edit");
  useEffect(() => {
    let g = 0;
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!document.querySelector("dialog[open]")) setPalette(true); else setPalette(false); return; }
      if (e.key === "Escape") { setNavAt(null); setBellAt(null); return; }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || document.querySelector("dialog[open]")) return;
      const to = Date.now() - g < 1200 ? NAV.find((n) => n.key === e.key) : undefined;
      if (to) { g = 0; e.preventDefault(); router.push(to.href); }
      else if (e.key === "g") g = Date.now();
      else if (e.key === "?") setHelp(true);
      else if (e.key === "n" && canEdit) { e.preventDefault(); router.push("/app/new/"); }
      else if (e.key === "/") { const el = document.querySelector<HTMLElement>("[data-search]"); if (el) { e.preventDefault(); el.focus(); } }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [router, canEdit]);

  const user = s ? me(s) : null;
  if (!s || !user) {
    return (
      <div className="min-h-screen"><div className="h-14 border-b-2 border-foreground bg-card" /><div className="p-6"><Loading /></div></div>
    );
  }
  const unread = s.notices.filter((n) => !n.read).length;
  const counts: Record<string, number> = { "/app/queue/": queue(s).length };
  const active = (h: string) => (h === "/app/" ? path === "/app/" : path.startsWith(h) || (h === "/app/roles/" && (path.startsWith("/app/role") || path.startsWith("/app/new"))));

  const navLink = (n: Nav) => (
    <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} onClick={() => setNavAt(null)}
      className={cn("flex min-h-11 items-center gap-3 rounded-md px-3 text-sm", active(n.href) ? "bg-muted font-semibold" : "hover:bg-muted")}>
      <Icon name={n.icon} /><span className="flex-1">{n.label}</span>
      {counts[n.href] > 0 && <span className="rounded-full bg-warn-bg px-2 font-mono text-[11px] text-warn-fg">{counts[n.href]}<span className="sr-only"> waiting</span></span>}
    </Link>
  );
  const drawer = (
    <nav aria-label="All pages" className="flex h-full flex-col gap-0.5 overflow-y-auto p-3">
      <p className="mb-2 flex items-center gap-2.5 px-1"><Logo /><span className="font-display text-lg font-bold tracking-tight">TalentLens</span></p>
      {canEdit && <Link href="/app/new/" onClick={() => setNavAt(null)} className="mb-3 flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground hover:opacity-85"><Icon name="plus" size={16} />New role</Link>}
      {NAV.map(navLink)}
      <p className="kicker mt-4 px-3 pb-1">Workspace</p>
      {NAV2.map(navLink)}
      <div className="mt-auto pt-3 text-xs text-muted-foreground">
        <p className="break-words font-semibold text-foreground">{s.settings.workspace}</p>
        <p>Sample data is fictional. {unsaved ? "Changes are not being saved." : "Saved in this browser only."}</p>
        <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => { setNavAt(null); setHelp(true); }}>Keyboard shortcuts</button>
      </div>
    </nav>
  );
  const icon = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-muted";

  return (
    <WorkspaceCtx.Provider value={{ s, update }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <div className="flex min-h-screen flex-col">
        <NavDrawer open={navOpen} onClose={() => setNavAt(null)}>{drawer}</NavDrawer>
          <header className="sticky top-0 z-30 flex min-h-14 items-center gap-1 border-b-2 border-foreground bg-card px-2 sm:px-4">
            <button type="button" className={cn(icon, "xl:hidden")} aria-label="Open navigation" onClick={() => setNavAt(path)}><Icon name="menu" /></button>
            <Link href="/app/" className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 pr-1 sm:pr-3"><Logo /><span className="sr-only font-display text-lg font-bold tracking-tight min-[400px]:not-sr-only">TalentLens</span></Link>
            <nav aria-label="Main" className="hidden self-stretch xl:flex">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={cn("-mb-0.5 flex min-w-11 items-center justify-center gap-1.5 whitespace-nowrap border-b-4 px-2.5 text-sm", active(n.href) ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground")}>
                  {SHORT[n.href] ?? n.label}{counts[n.href] > 0 && <span className="rounded-full bg-warn-bg px-1.5 font-mono text-[11px] text-warn-fg">{counts[n.href]}<span className="sr-only"> waiting</span></span>}
                </Link>
              ))}
            </nav>
            <div className="flex-1" />
            <button type="button" onClick={() => setPalette(true)} className={icon} aria-label="Open command palette" title="Jump to (Ctrl K)">
              <Icon name="search" />
            </button>
            <Link href="/app/settings/" className={cn(icon, "hidden sm:inline-flex")} aria-label="Settings" title="Settings"><Icon name="gear" /></Link>
            <div className="relative">
              <button type="button" onClick={() => setBellAt(bell ? null : path)} className={cn(icon, "relative")} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-expanded={bell}>
                <Icon name="bell" />{unread > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-center font-mono text-[11px] text-primary-foreground">{unread}</span>}
              </button>
              {bell && (
                <div className="fixed inset-x-3 top-14 z-40 rounded-xl border border-foreground/40 bg-card shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80" role="region" aria-label="Notification list">
                  <div className="flex items-center justify-between border-b border-border px-4 py-1"><p className="text-sm font-semibold">Notifications</p><button type="button" className="min-h-11 text-xs underline" onClick={() => update((x) => readNotices(x).s)}>Mark all read</button></div>
                  <ul className="max-h-80 overflow-y-auto">
                    {s.notices.length === 0 && <li className="p-4 text-sm text-muted-foreground">Nothing yet. You are told here when a sign-off is withdrawn.</li>}
                    {s.notices.map((n) => (
                      <li key={n.id} className="border-b border-border last:border-0">
                        <button type="button" className="block min-h-11 w-full px-4 py-2.5 text-left hover:bg-muted" onClick={() => { update((x) => ({ ...x, notices: x.notices.map((m) => (m.id === n.id ? { ...m, read: true } : m)) })); setBellAt(null); if (n.href?.startsWith("/app/")) router.push(n.href); }}>
                          <span className="flex items-center gap-2 text-sm font-semibold">{!n.read && <><span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-marker" /><span className="sr-only">Unread:</span></>}{n.title}</span>
                          <span className="mt-0.5 block break-words text-xs text-muted-foreground">{n.body} · {formatDate(n.at.slice(0, 10))}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <ThemeToggle />
            <UserMenu user={user} onSignOut={() => { update((x) => signOut(x).s); router.replace("/signin/"); }} />
          </header>
          {unsaved && (
            <div role="alert" className="mx-auto w-full max-w-6xl px-3 pt-4 sm:px-6">
              <Note tone="amber">
                <p><strong>Not saved in this browser.</strong> Storage is full or blocked, so recent changes are lost when this tab closes or reloads. Download a backup now; half-written forms are not in it, so copy those yourself.</p>
                <Button variant="outline" className="mt-2" onClick={() => download("talentlens-backup.json", JSON.stringify(s, null, 2), "application/json")}>Download backup</Button>
              </Note>
            </div>
          )}
          <main id="main" className="mx-auto w-full max-w-[90rem] flex-1 px-3 py-5 sm:px-6" tabIndex={-1}><Suspense fallback={<Loading />}>{children}</Suspense></main>
          <Suspense><RoleTabs s={s} canEdit={canEdit} /></Suspense>
      </div>
      <Dialog open={palette} onClose={() => setPalette(false)} title="Jump to"><Palette s={s} onClose={() => setPalette(false)} onReset={() => setResetting(true)} onHelp={() => setHelp(true)} /></Dialog>
      <ResetDialog open={resetting} onClose={() => setResetting(false)} />
      <Dialog open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts">
        <dl className="space-y-2.5 text-sm">{SHORTCUTS.map(([k, v]) => <div key={k}><dt><kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">{k}</kbd></dt><dd className="mt-0.5 text-muted-foreground">{v}</dd></div>)}</dl>
      </Dialog>
    </WorkspaceCtx.Provider>
  );
}

/** A native modal dialog: focus moves in, stays in, and returns to the menu button on close. */
function NavDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1280px)");
    const h = () => { if (wide.matches) ref.current?.close(); };
    wide.addEventListener("change", h);
    return () => wide.removeEventListener("change", h);
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label="Navigation" className="m-0 h-dvh max-h-none w-72 max-w-[85%] bg-card p-0 text-foreground shadow-xl backdrop:bg-black/55 xl:hidden">
      {open && <div className="flex h-full flex-col">
        <button type="button" className="min-h-11 min-w-11 self-end px-3 text-sm font-semibold" onClick={onClose}>Close</button>
        <div className="min-h-0 flex-1">{children}</div>
      </div>}
    </dialog>
  );
}

function UserMenu({ user, onSignOut }: { user: Member; onSignOut: () => void }) {
  const path = usePathname();
  const [at, setAt] = useState<string | null>(null);
  const open = at === path;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAt(null); };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setAt(null);
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setAt(open ? null : path)} aria-expanded={open} aria-label={`Account menu for ${user.name}`} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-primary font-mono text-xs font-bold text-primary-foreground">{user.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-64 max-w-[calc(100vw-24px)] rounded-xl border border-foreground/40 bg-card p-2 shadow-xl">
          <div className="px-3 py-2"><p className="text-sm font-semibold">{user.name}</p><p className="break-words text-xs text-muted-foreground">{user.email}</p><p className="mt-1 text-xs">{ROLE_LABEL[user.role]}</p></div>
          {NAV2.map((n) => <Link key={n.href} href={n.href} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-muted"><Icon name={n.icon} size={16} />{n.label}</Link>)}
          <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm hover:bg-muted" onClick={onSignOut}><Icon name="out" size={16} />Sign out</button>
        </div>
      )}
    </div>
  );
}

type Cmd = { id: string; label: string; hint: string; run: () => void };
/** Mounted only while the dialog is open, so the query resets each time. It never decides or signs off anything. Candidates are not listed, so no name can surface here. */
function Palette({ s, onClose, onReset, onHelp }: { s: State; onClose: () => void; onReset: () => void; onHelp: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => input.current?.focus(), 30); return () => clearTimeout(t); }, []);
  const go = (href: string) => () => router.push(href);
  const cmds: Cmd[] = [
    ...(allowed(s, "edit") ? [{ id: "new", label: "New role", hint: "Action", run: go("/app/new/") }] : []),
    ...[...NAV, ...NAV2].map((n) => ({ id: n.href, label: `Go to ${n.label}`, hint: "Page", run: go(n.href) })),
    { id: "theme", label: "Toggle light / dark", hint: "Action", run: () => { const d = !document.documentElement.classList.contains("dark"); document.documentElement.classList.toggle("dark", d); try { localStorage.setItem("theme", d ? "dark" : "light"); } catch { /* private mode */ } } },
    { id: "help", label: "Keyboard shortcuts", hint: "Help", run: onHelp },
    { id: "reset", label: "Reset demo data", hint: "Action", run: () => { if (allowed(s, "admin")) onReset(); else toast("Only the admin can reset the workspace.", { bad: true }); } },
    ...s.order.map((id) => s.roles[id]).map((r) => ({ id: r.id, label: `${roleName(s, r)} · ${formatDate(r.createdAt)}`, hint: statusOf(s, r), run: go(roleHref(r.id)) })),
  ];
  const t = q.trim().toLowerCase();
  const shown = (t ? cmds.filter((c) => `${c.label} ${c.hint}`.toLowerCase().includes(t)) : cmds).slice(0, 14);
  // The palette closes first, so anything it opens appears on top.
  const run = (c?: Cmd) => { if (!c) return; onClose(); setTimeout(c.run, 0); };
  return (
    <>
      <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} role="combobox" aria-expanded="true" aria-controls="pal-list" aria-label="Search pages, roles and actions" aria-activedescendant={shown[i] ? `pal-${i}` : undefined} placeholder="Search pages and roles" className={fieldCls}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(shown.length - 1, x + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } else if (e.key === "Enter") { e.preventDefault(); run(shown[i]); } }} />
      <ul id="pal-list" role="listbox" aria-label="Results" className="mt-2 max-h-72 overflow-y-auto">
        {shown.map((c, n) => (
          <li key={c.id} id={`pal-${n}`} role="option" aria-selected={n === i} onMouseMove={() => setI(n)} onClick={() => run(c)} className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-sm", n === i && "bg-muted shadow-[inset_3px_0_0_var(--primary)]")}>
            <span className="flex min-w-0 items-center gap-2">{c.hint === "Action" && <IconPlay width={12} height={12} />}<span className="truncate">{c.label}</span></span><span className="shrink-0 font-mono text-[11px] text-muted-foreground">{c.hint}</span>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p role="status" className="p-3 text-sm text-muted-foreground">No match. Try part of a role title, or “settings”.</p>}
      <div className="mt-2 flex justify-end"><Button variant="ghost" onClick={onClose}>Close</Button></div>
    </>
  );
}
