import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes, HTMLAttributes } from "react";

export function Button({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" }) {
  return (
    <button
      {...p}
      className={cn(
        "inline-flex items-center justify-center gap-2 min-h-11 rounded-md px-4 py-2 text-sm font-medium transition-[background-color,opacity,transform] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-primary text-primary-foreground hover:opacity-90",
        variant === "outline" && "border border-border bg-card hover:bg-muted",
        variant === "ghost" && "hover:bg-muted",
        className,
      )}
    />
  );
}
export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cn("rounded-lg border border-border bg-card p-5", className)} />;
}
export function Badge({ className, ...p }: HTMLAttributes<HTMLSpanElement>) {
  return <span {...p} className={cn("inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground", className)} />;
}
