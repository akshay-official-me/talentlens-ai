"use client";
import { useState } from "react";
import { IconTrash } from "@/components/kit/icons";
import { Button, Confirm, Field, fieldCls } from "@/components/kit/ui";
import { newRow } from "@/lib/actions";
import { MAX } from "@/lib/db";
import { rowReqs } from "@/lib/derive";
import { KEYWORDS, validateReqs } from "@/lib/score";
import type { ReqRow } from "@/lib/types";
import { LimitedInput } from "./limited";

/** Requirement rows, saved exactly as typed. Problems are listed rather than silently corrected. */
export function ReqEditor({ rows, onChange, onRemove, disabled }: { rows: ReqRow[]; onChange: (r: ReqRow[]) => void; onRemove: (r: ReqRow[]) => void; disabled?: boolean }) {
  const [removing, setRemoving] = useState<ReqRow | null>(null);
  const set = (id: string, p: Partial<ReqRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const drop = (id: string) => onRemove(rows.filter((r) => r.id !== id));
  const errors = validateReqs(rowReqs({ reqs: rows }));
  return (
    <div>
      <ul className="space-y-3">
        {rows.map((r, i) => (
          <li key={r.id} className="rounded-xl border border-border p-3">
            <div className="flex items-end gap-2">
              <Field label={`Requirement ${i + 1}`} className="flex-1"><LimitedInput disabled={disabled} value={r.label} limit={MAX.label} onValue={(label) => set(r.id, { label })} placeholder="SQL for reporting" className={fieldCls} /></Field>
              <Button variant="ghost" disabled={disabled || rows.length < 2} aria-label={`Remove requirement ${i + 1}`} onClick={() => (r.label || r.kw ? setRemoving(r) : drop(r.id))}><IconTrash /></Button>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_7rem]">
              <Field label="Weight"><select disabled={disabled} value={r.kind} onChange={(e) => set(r.id, { kind: e.target.value as ReqRow["kind"] })} className={fieldCls}><option value="must">Must have</option><option value="nice">Nice to have</option></select></Field>
              <Field label="Words that evidence it"><LimitedInput disabled={disabled} value={r.kw} limit={MAX.kw} onValue={(kw) => set(r.id, { kw })} placeholder="sql, postgres, queries" className={fieldCls} /></Field>
              <Field label="Min. years"><input disabled={disabled} inputMode="numeric" value={r.minYears} onChange={(e) => { if (/^\d{0,2}$/.test(e.target.value)) set(r.id, { minYears: e.target.value }); }} className={fieldCls} /></Field>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Separate words with commas, up to {KEYWORDS} per requirement. Minimum years is a whole number up to 99, or blank.</p>
      {errors.length > 0 && <ul aria-label="Requirement problems" className="mt-2 list-disc pl-5 text-sm text-amber">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      <Button variant="outline" className="mt-2" disabled={disabled || rows.length >= MAX.reqs} onClick={() => onChange([...rows, newRow(rows)])}>Add requirement</Button>
      <Confirm open={!!removing} onClose={() => setRemoving(null)} title="Remove this requirement?" yes="Remove requirement" onYes={() => drop(removing!.id)}><p>“{removing?.label || removing?.kw}” and its keywords are removed.</p></Confirm>
    </div>
  );
}
