"use client";
import { useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";

const n = (x: number) => x.toLocaleString("en-GB");
function useLimit(value: string, limit: number, onValue: (v: string) => void) {
  const [over, setOver] = useState(0);
  const change = (v: string) => { if (v.length > limit && v.length > value.length) return setOver(v.length); setOver(0); onValue(v); };
  const alert = over > 0 && <span role="alert" className="no-print mt-1 block text-sm text-amber">Not added: that would make {n(over)} characters and the limit is {n(limit)}. Nothing was cut.</span>;
  return { change, alert };
}
type Base = { value: string; limit: number; onValue: (v: string) => void };
/** An input that refuses an over-long paste whole instead of cutting it. */
export function LimitedInput({ value, limit, onValue, ...rest }: Base & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "maxLength">) {
  const { change, alert } = useLimit(value, limit, onValue);
  return <><input {...rest} value={value} onChange={(e) => change(e.target.value)} />{alert}</>;
}
export function LimitedArea({ value, limit, onValue, ...rest }: Base & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "maxLength">) {
  const { change, alert } = useLimit(value, limit, onValue);
  return <><textarea {...rest} value={value} onChange={(e) => change(e.target.value)} className={`${rest.className ?? ""} print:hidden`} /><span className="hidden whitespace-pre-wrap break-words print:block">{value}</span>{alert}</>;
}
