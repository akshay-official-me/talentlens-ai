"use client";
import { Button } from "@/components/kit/ui";
import { IconEyeOff } from "@/components/kit/icons";
import { clean, effectiveVerdict } from "@/lib/score";
import { displayName, redact } from "@/lib/redact";
import type { Candidate, Decision, Req, ReqResult, Status, Verdict } from "@/lib/types";
import { cn } from "@/lib/cn";

const VERDICT_LABEL: Record<Verdict, string> = { met: "Evidence found", partial: "Partial evidence", none: "Not evidenced" };
const VERDICT_CLASS: Record<Verdict, string> = { met: "badge-ok", partial: "badge-warn", none: "badge-bad" };
const sym: Record<Verdict, string> = { met: "✓", partial: "◐", none: "✕" };

function Quote({ quote }: { quote: string }) {
  return <mark className="ev">{clean(quote)}</mark>;
}

export function CandidateCard({ c, rank, score, items, reqs, blind, overrides, setOverride, decision, setDecision, screened }: {
  c: Candidate; rank: number; score: number; items: ReqResult[]; reqs: Req[]; blind: boolean; screened: boolean;
  overrides: Record<string, Verdict>; setOverride: (reqId: string, v: Verdict | null) => void;
  decision: Decision; setDecision: (d: Decision) => void;
}) {
  const shown = blind ? redact(c.text, c.name) : c.text;
  const set = (status: Status) => setDecision({ ...decision, status: decision.status === status ? "undecided" : status });
  const metCount = items.filter((i) => effectiveVerdict(i, overrides) === "met").length;
  const label = (id: string) => reqs.find((r) => r.id === id)?.label ?? id;
  const name = displayName(c, blind);
  return (
    <article aria-label={`${name}, fit score ${screened ? score : "not screened"}`} className="rise rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div aria-hidden className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border text-sm font-semibold", blind ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground")}>
          {blind ? <IconEyeOff width={18} height={18} /> : c.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{screened ? `Rank ${rank}` : "Not screened yet"}</p>
          <h3 className="text-lg font-semibold leading-tight">{name}</h3>
          <p className="text-xs text-muted-foreground">{blind ? "Name, photo, age and graduation years hidden" : `Age ${c.age} · ${c.gender} · ${c.id}`}</p>
        </div>
        {screened && (
          <div className="ml-auto min-w-28 text-right" role="group" aria-label={`Fit score ${score} out of 100`}>
            <p className="whitespace-nowrap font-display text-3xl font-semibold leading-none">{score}<span className="text-sm font-normal text-muted-foreground">/100</span></p>
            <div className="meter mt-2" aria-hidden><span style={{ width: `${score}%` }} /></div>
            <p className="mt-1 text-xs text-muted-foreground">{metCount} of {reqs.length} evidenced</p>
          </div>
        )}
      </div>
      {screened && score < 50 && <p className="mt-2 text-xs text-muted-foreground">Lower evidence match. The tool never rejects anyone: read the evidence before you decide.</p>}

      {screened && (
        <details className="mt-3 rounded-md border border-border">
          <summary className="min-h-11 cursor-pointer px-3 py-2.5 text-sm font-medium">Evidence by requirement ({c.id})</summary>
          <ul className="divide-y divide-border">
            {items.map((it) => {
              const v = effectiveVerdict(it, overrides);
              const q = blind ? redact(it.quote, c.name) : it.quote;
              return (
                <li key={it.reqId} className="space-y-1 px-3 py-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("badge", VERDICT_CLASS[v])}><span aria-hidden>{sym[v]}</span> {VERDICT_LABEL[v]}</span>
                    <span className="font-medium">{label(it.reqId)}</span>
                    {overrides[it.reqId] && <span className="badge badge-warn">Edited by reviewer</span>}
                  </div>
                  {q ? <p className="border-l-2 border-border pl-3 text-muted-foreground"><Quote quote={q} /></p> : <p className="pl-3 text-muted-foreground">No supporting line in the resume.</p>}
                  <p className="text-xs text-muted-foreground">{it.why} <span className="font-mono">[{it.by === "llm" ? "LLM, quote checked" : "keyword matcher"}]</span></p>
                  <div>
                    <label htmlFor={`o-${c.id}-${it.reqId}`} className="text-xs text-muted-foreground">Your assessment </label>
                    <select id={`o-${c.id}-${it.reqId}`} value={overrides[it.reqId] ?? ""} onChange={(e) => setOverride(it.reqId, (e.target.value || null) as Verdict | null)} className="min-h-11 rounded-md border border-border bg-background px-2 text-sm">
                      <option value="">Keep screening result</option><option value="met">Evidence found</option><option value="partial">Partial evidence</option><option value="none">Not evidenced</option>
                    </select>
                  </div>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <details className="mt-2 rounded-md border border-border">
        <summary className="min-h-11 cursor-pointer px-3 py-2.5 text-sm font-medium">{blind ? "Resume as the reviewer sees it (blind)" : "Full resume"}</summary>
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words px-3 pb-3 font-mono text-xs leading-relaxed">{shown}</pre>
      </details>

      <fieldset className="mt-3">
        <legend className="text-sm font-medium">Your decision</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {([["shortlist", "Shortlist"], ["hold", "Hold"], ["declined", "Not shortlisted"]] as const).map(([s, l]) => (
            <Button key={s} variant={decision.status === s ? "primary" : "outline"} aria-pressed={decision.status === s} onClick={() => set(s)} aria-label={`${l}: ${name}`}>{l}</Button>
          ))}
        </div>
        {decision.status !== "undecided" && (
          <div className="mt-2">
            <label htmlFor={`why-${c.id}`} className="text-xs text-muted-foreground">Reason in your words {decision.status === "hold" ? "(optional)" : "(required for the export)"}</label>
            <textarea id={`why-${c.id}`} rows={2} maxLength={400} value={decision.reason} onChange={(e) => setDecision({ ...decision, reason: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </div>
        )}
      </fieldset>
    </article>
  );
}
