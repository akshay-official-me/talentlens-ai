"use client";
import { Button } from "@/components/kit/ui";
import { IconFlag } from "@/components/kit/icons";
import { applyFix, findBias } from "@/lib/bias";
import { useMemo } from "react";

export type EReq = { id: string; label: string; kind: "must" | "nice"; kw: string; minYears: string };
export const MAX_JD = 6000;

export function JobPanel({ jobText, setJobText, reqs, setReqs, onChange }: {
  jobText: string; setJobText: (s: string) => void; reqs: EReq[]; setReqs: (r: EReq[]) => void; onChange: () => void;
}) {
  const flags = useMemo(() => findBias(jobText), [jobText]);
  const upd = (id: string, patch: Partial<EReq>) => { setReqs(reqs.map((r) => (r.id === id ? { ...r, ...patch } : r))); onChange(); };
  const add = () => { if (reqs.length >= 12) return; setReqs([...reqs, { id: `r${Date.now() % 100000}`, label: "", kind: "nice", kw: "", minYears: "" }]); onChange(); };
  return (
    <section aria-labelledby="job-h" className="no-print space-y-4 rounded-lg border border-border bg-card p-4">
      <div>
        <p className="eyebrow">Step 1</p>
        <h2 id="job-h" className="text-xl font-semibold">Job description and requirements</h2>
      </div>
      <div>
        <label htmlFor="jd" className="text-sm font-medium">Job description <span className="font-normal text-muted-foreground">(sample, fictional)</span></label>
        <textarea id="jd" value={jobText} maxLength={MAX_JD} rows={9} onChange={(e) => { setJobText(e.target.value); onChange(); }}
          className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm leading-relaxed" aria-describedby="jd-count" />
        <p id="jd-count" className="text-xs text-muted-foreground">{jobText.length.toLocaleString("en-US")} of {MAX_JD.toLocaleString("en-US")} characters</p>
      </div>
      <div aria-live="polite">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><IconFlag width={16} height={16} /> Bias check on the job description</h3>
        {flags.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">No biased wording found by the rule list. This is a keyword check, not a legal review.</p>
        ) : (
          <>
            <p className="mt-1 text-xs text-muted-foreground">{flags.length} phrase{flags.length > 1 ? "s" : ""} could discourage qualified applicants. Fixes are suggestions; you choose.</p>
            <ul className="mt-2 space-y-2" aria-label="Biased wording found">
              {flags.map((f) => (
                <li key={`${f.ruleId}-${f.index}`} className="rounded-md border border-border bg-muted/50 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge badge-warn">{f.category}</span>
                    <q className="font-medium">{f.phrase}</q>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{f.why}</p>
                  <Button variant="outline" className="mt-2" onClick={() => { setJobText(applyFix(jobText, f)); onChange(); }}>
                    {f.fix ? <>Replace with &ldquo;{f.fix}&rdquo;</> : "Remove this phrase"}
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div>
        <h3 className="text-sm font-semibold">Requirements the screen scores</h3>
        <p className="text-xs text-muted-foreground">Must-haves count double. Keywords are comma separated; the demo matcher looks for them in each resume line.</p>
        <ul className="mt-2 space-y-3">
          {reqs.map((r, i) => (
            <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-md border border-border p-3">
              <div className="space-y-2">
                <label className="sr-only" htmlFor={`rl-${r.id}`}>Requirement {i + 1} name</label>
                <input id={`rl-${r.id}`} value={r.label} maxLength={80} placeholder="Requirement name" onChange={(e) => upd(r.id, { label: e.target.value })} className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm" />
                <label className="sr-only" htmlFor={`rk-${r.id}`}>Requirement {i + 1} keywords</label>
                <input id={`rk-${r.id}`} value={r.kw} maxLength={160} placeholder="keywords, comma separated" onChange={(e) => upd(r.id, { kw: e.target.value })} className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm" />
                <div className="flex flex-wrap gap-2">
                  <label className="sr-only" htmlFor={`rt-${r.id}`}>Requirement {i + 1} type</label>
                  <select id={`rt-${r.id}`} value={r.kind} onChange={(e) => upd(r.id, { kind: e.target.value as "must" | "nice" })} className="min-h-11 rounded-md border border-border bg-background px-2 text-sm">
                    <option value="must">Must have</option><option value="nice">Nice to have</option>
                  </select>
                  <label className="sr-only" htmlFor={`ry-${r.id}`}>Requirement {i + 1} minimum years</label>
                  <input id={`ry-${r.id}`} inputMode="numeric" value={r.minYears} maxLength={2} placeholder="min years" onChange={(e) => upd(r.id, { minYears: e.target.value.replace(/\D/g, "") })} className="min-h-11 w-28 rounded-md border border-border bg-background px-3 text-sm" />
                </div>
              </div>
              <Button variant="ghost" aria-label={`Remove requirement ${i + 1}${r.label ? `: ${r.label}` : ""}`} onClick={() => { setReqs(reqs.filter((x) => x.id !== r.id)); onChange(); }}>Remove</Button>
            </li>
          ))}
        </ul>
        <Button variant="outline" className="mt-2" onClick={add} disabled={reqs.length >= 12}>Add a requirement</Button>
      </div>
    </section>
  );
}
