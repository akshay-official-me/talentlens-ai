"use client";
import { cn } from "@/lib/cn";
import { cloneElement, useEffect, useId, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactElement, type ReactNode } from "react";
import { IconClose } from "./icons";

export function Button({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" | "marker" | "danger" }) {
  return (
    <button
      type="button"
      {...p}
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold tracking-tight disabled:cursor-not-allowed disabled:opacity-45",
        variant === "primary" && "bg-primary text-primary-foreground hover:opacity-85",
        variant === "marker" && "border border-primary/60 bg-card text-primary hover:bg-muted",
        variant === "outline" && "border border-foreground/30 bg-card hover:border-foreground/70 hover:bg-muted",
        variant === "ghost" && "hover:bg-muted",
        variant === "danger" && "border border-signal/60 bg-marker/10 text-signal hover:bg-marker/20",
        className,
      )}
    />
  );
}
export function Chip({ tone = "plain", className, ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: "plain" | "amber" | "ok" | "marker" }) {
  return (
    <span
      {...p}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[11px] font-medium",
        tone === "plain" && "border-border bg-muted text-muted-foreground",
        tone === "amber" && "border-amber/50 bg-amber/10 text-amber",
        tone === "ok" && "border-ok/50 bg-ok/10 text-ok",
        tone === "marker" && "border-signal/50 bg-marker/10 text-signal",
        className,
      )}
    />
  );
}
export const fieldCls = "min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground hover:border-foreground/40";
export const linkCls = "inline-flex min-h-11 items-center gap-1.5 font-semibold underline decoration-marker decoration-2 underline-offset-4";

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactElement<{ id?: string; "aria-describedby"?: string }>; className?: string }) {
  const id = useId();
  return <div className={cn("min-w-0", className)}><label htmlFor={id} className="kicker mb-1 block">{label}</label>{cloneElement(children, { id, "aria-describedby": hint ? `${id}-h` : undefined })}{hint && <p id={`${id}-h`} className="mt-1 text-xs text-muted-foreground">{hint}</p>}</div>;
}
export function Card({ className, bar, style, ...p }: HTMLAttributes<HTMLDivElement> & { bar?: string }) {
  return <div {...p} style={{ ...style, ...(bar ? { ["--bar" as string]: bar } : {}) }} className={cn("ticket min-w-0 p-4 pl-5", className)} />;
}
export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0"><h1 className="break-words text-3xl">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{sub}</p>}</div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="dotbg rounded-xl border border-dashed border-foreground/30 p-8 text-center">
      <h2 className="text-xl font-semibold"><span className="mk">{title}</span></h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("skeleton h-4 w-full", className)} />;
export function Note({ children, tone = "plain", className }: { children: ReactNode; tone?: "plain" | "amber"; className?: string }) {
  return <div className={cn("rounded-lg border px-3 py-2.5 text-sm", tone === "amber" ? "border-amber/40 bg-amber/10 text-amber" : "border-border bg-muted text-muted-foreground", className)}>{children}</div>;
}

/** Modal built on the native <dialog>: focus is trapped, Esc closes it and it always sits above the page. */
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label={title}
      className={cn("m-auto max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] overflow-y-auto rounded-xl border border-foreground/40 bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/55", wide ? "max-w-2xl" : "max-w-md")}>
      {open && <div className="p-5"><div className="mb-3 flex items-start justify-between gap-3"><h2 className="text-xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close dialog" className="-m-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-muted"><IconClose /></button></div>{children}</div>}
    </dialog>
  );
}
export function Confirm({ open, onClose, onYes, title, yes, children }: { open: boolean; onClose: () => void; onYes: () => void; title: string; yes: string; children: ReactNode }) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="text-sm">{children}</div>
      <div className="mt-4 flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="danger" onClick={() => { onClose(); onYes(); }}>{yes}</Button></div>
    </Dialog>
  );
}
