"use client";
import { useState, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "maxLength"> & { value: string; limit: number; onValue: (v: string) => void; printId: string };
const n = (x: number) => x.toLocaleString("en-GB");

/** A long text box that refuses an over-long paste whole (maxLength would cut it silently) and prints at full height. */
export function LongText({ value, limit, onValue, printId, className, ...rest }: Props) {
  const [over, setOver] = useState(0);
  return (
    <>
      <textarea {...rest} value={value} className={cn(className, "print:hidden")}
        onChange={(e) => { const v = e.target.value; if (v.length > limit && v.length > value.length) return setOver(v.length); setOver(0); onValue(v); }} />
      <div data-testid={printId} className="mt-1 hidden whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed print:block">{value}</div>
      {over > 0 && <p role="alert" className="no-print mt-1 text-sm text-amber">Not added: that would make {n(over)} characters and the limit is {n(limit)}. Nothing was cut; your earlier text is unchanged.</p>}
    </>
  );
}
