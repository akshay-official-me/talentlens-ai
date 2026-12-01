"use client";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { Button } from "@/components/kit/ui";
import { IconEyeOff } from "@/components/kit/icons";
import { JobPanel, type EReq } from "@/components/job-panel";
import { CandidateCard } from "@/components/candidate-card";
import { ExportPanel, FairnessPanel, SavingsPanel } from "@/components/side-panels";
import { useAISettings } from "@/lib/ai-settings";
import { SAMPLE_CANDIDATES, SAMPLE_JOB, SAMPLE_REQS } from "@/lib/sample";
import { cleanKeywords, fitScore, screenHeuristic, validateReqs } from "@/lib/score";
import { redact } from "@/lib/redact";
import { screenLive } from "@/lib/live";
import { rankIds } from "@/lib/fairness";
import type { Candidate, Decision, Req, ReqResult, Verdict } from "@/lib/types";

const ONB_KEY = "talentlens-onboarded";
const readOnb = () => { try { return localStorage.getItem(ONB_KEY) === "1"; } catch { return false; } };
const toE = (r: Req): EReq => ({ id: r.id, label: r.label, kind: r.kind, kw: r.keywords.join(", "), minYears: r.minYears ? String(r.minYears) : "" });
const toReq = (e: EReq): Req => ({ id: e.id, label: e.label.trim(), kind: e.kind, keywords: cleanKeywords(e.kw), ...(e.minYears ? { minYears: Number(e.minYears) } : {}) });
const NONE: Decision = { status: "undecided", reason: "" };

export function TalentLens() {
  const ai = useAISettings();
  const seen = useSyncExternalStore(() => () => {}, readOnb, () => false);
  const [override, setGuide] = useState<boolean | null>(null);
  const guide = override ?? !seen;
  const [jobText, setJobText] = useState(SAMPLE_JOB.text);
  const [ereqs, setEreqs] = useState<EReq[]>(SAMPLE_REQS.map(toE));
  const [cands, setCands] = useState<Candidate[]>(SAMPLE_CANDIDATES);
  const [blind, setBlind] = useState(true);
  const [items, setItems] = useState<Record<string, ReqResult[]>>({});
  const [ranReqs, setRanReqs] = useState<Req[]>([]);
  const [method, setMethod] = useState("");
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [runErr, setRunErr] = useState("");
  const [note, setNote] = useState("");
  const [overrides, setOverrides] = useState<Record<string, Record<string, Verdict>>>({});
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [reviewer, setReviewer] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [nm, setNm] = useState(""), [nt, setNt] = useState(""), [addErr, setAddErr] = useState("");
  const abort = useRef<AbortController | null>(null);

  const screened = Object.keys(items).length > 0;
  const live = ai.mode === "byok";
  const needsKey = live && !ai.config;
  const score = (id: string) => fitScore(items[id] ?? [], ranReqs, overrides[id]);
  const order = useMemo(() => rankIds(cands, score), [cands, items, ranReqs, overrides]); // eslint-disable-line react-hooks/exhaustive-deps
  const dismiss = () => { setGuide(false); try { localStorage.setItem(ONB_KEY, "1"); } catch { /* private mode */ } };
  const touch = () => { setStale(true); setConfirmed(false); };

  const invalidate = () => { setConfirmed(false); };
  const run = async () => {
    const reqs = ereqs.map(toReq);
    const errs = validateReqs(reqs);
    if (jobText.trim().length < 20) errs.push("Add a job description (at least 20 characters).");
    if (!cands.length) errs.push("Add at least one candidate.");
    if (live && !ai.config) errs.push("Paste your API key in the AI mode panel, or switch to Demo mode.");
    setErrors(errs);
    if (errs.length) return;
    abort.current?.abort();
    const ac = new AbortController(); abort.current = ac;
    setRunErr(""); setNote(""); setBusy(true);
    const next: Record<string, ReqResult[]> = {};
    try {
      for (const c of cands) {
        next[c.id] = ai.config ? await screenLive(ai.config, jobText, reqs, c, blind, ac.signal) : screenHeuristic(redact(c.text, c.name), reqs);
        if (ai.config) setNote(`Screened ${Object.keys(next).length} of ${cands.length}…`);
      }
      setItems(next); setRanReqs(reqs); setMethod(ai.config ? `LLM (${ai.config.provider}), quotes verified against the resume` : "Keyword matcher (demo heuristic, not an AI model)");
      setStale(false); setOverrides({}); setDecisions({}); setConfirmed(false);
      setNote(`Screened ${cands.length} candidates. Nobody is decided yet: that is your job.`);
      setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setRunErr(e instanceof Error && e.name === "AbortError" ? "Screening cancelled." : e instanceof Error ? e.message : "Screening failed.");
    } finally { setBusy(false); }
  };

  const addCand = () => {
    const name = nm.trim(), text = nt.trim();
    if (!name || name.length > 80) return setAddErr("Enter a name of up to 80 characters (a fictional or consented name).");
    if (text.length < 40 || text.length > 6000) return setAddErr("Paste resume text between 40 and 6,000 characters.");
    if (cands.length >= 12) return setAddErr("This demo handles up to 12 candidates.");
    const id = `C-${String(Math.max(0, ...cands.map((c) => Number(c.id.slice(2)))) + 1).padStart(2, "0")}`;
    const c: Candidate = { id, name, age: 0, gender: "Non-binary", text: `${name}\n${text}` };
    setCands([...cands, c]); setNm(""); setNt(""); setAddErr("");
    if (screened && method.startsWith("Keyword")) setItems({ ...items, [id]: screenHeuristic(redact(c.text, c.name), ranReqs) });
    setNote(`${id} added. ${screened && !method.startsWith("Keyword") ? "Run screening again to score them." : ""}`);
  };

  const reset = () => { abort.current?.abort(); setJobText(SAMPLE_JOB.text); setEreqs(SAMPLE_REQS.map(toE)); setCands(SAMPLE_CANDIDATES); setItems({}); setOverrides({}); setDecisions({}); setStale(false); setErrors([]); setRunErr(""); setReviewer(""); setConfirmed(false); setNote("Sample restored."); };

  const dec = (id: string) => decisions[id] ?? NONE;
  const shortlisted = new Set(cands.filter((c) => dec(c.id).status === "shortlist").map((c) => c.id));
  const anyDecision = cands.some((c) => dec(c.id).status !== "undecided");
  const fairSel = anyDecision ? shortlisted : new Set(order.slice(0, 4));
  const fairBasis = anyDecision ? "your shortlist" : "the top 4 by score (before you decide)";
  const undecided = cands.filter((c) => dec(c.id).status === "undecided").length;
  const sampleAudit = cands.every((c) => c.age > 0);
  const exportState = { cands, reqs: ranReqs, items, overrides, decisions, blind, reviewer, method, when: "", jobTitle: SAMPLE_JOB.title };

  return (
    <div className="space-y-8">
      <div className="no-print grid grid-cols-[minmax(0,1fr)] items-center gap-6 border-b border-border pb-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <p className="eyebrow">Recruiting screen · human decides</p>
          <h1 className="mt-2 text-4xl font-semibold leading-[1.08] sm:text-5xl">See why a resume fits, <span className="text-accent">in the candidate&apos;s own words.</span></h1>
          <p className="mt-4 max-w-xl text-base text-muted-foreground">Every score is split by requirement, with the exact resume line behind it. Names, photos, ages and graduation years stay hidden until you choose otherwise, biased wording in the job ad is flagged, and the tool never rejects anyone. You shortlist.</p>
        </div>
        <svg aria-hidden viewBox="0 0 320 190" className="hidden w-full max-w-sm justify-self-end lg:block">
          <rect x="8" y="8" width="304" height="174" rx="12" fill="var(--card)" stroke="var(--foreground)" strokeWidth="1.5" />
          <rect x="24" y="26" width="86" height="12" rx="3" fill="var(--foreground)" /><rect x="118" y="26" width="40" height="12" rx="3" fill="var(--foreground)" />
          <g stroke="var(--muted-foreground)" strokeWidth="3" strokeLinecap="round"><path d="M24 58h180M24 76h140M24 94h160" /></g>
          <rect x="24" y="112" width="200" height="22" rx="5" fill="var(--warn-bg)" /><path d="M32 123h170" stroke="var(--warn-fg)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="238" cy="128" r="30" fill="none" stroke="var(--accent)" strokeWidth="5" /><path d="M260 150l24 24" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" />
          <rect x="200" y="22" width="100" height="26" rx="13" fill="var(--ok-bg)" stroke="var(--ok-fg)" strokeWidth="1.5" /><text x="250" y="39" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ok-fg)" fontFamily="var(--font-sans-src)">✓ Evidence found</text>
        </svg>
      </div>

      {guide && (
        <section aria-labelledby="guide-h" className="no-print rise rounded-lg border border-border bg-muted/60 p-5">
          <p className="eyebrow">Sample role · fictional</p>
          <h2 id="guide-h" className="mt-1 text-xl font-semibold">Brightwell Freight Systems needs a Senior Supply Chain Data Analyst, via Harbourline Talent</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li>Eight synthetic resumes and a job ad are loaded. The ad contains six biased phrases for the bias check to catch.</li>
            <li>Run the screen. Read the evidence behind each score, then shortlist, hold or decline with your own reason.</li>
            <li>Check the fairness panel, enter your name, and export the shortlist CSV.</li>
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => { dismiss(); run(); }} disabled={busy} className="min-h-11">Screen the sample candidates</Button>
            <Button variant="ghost" onClick={dismiss} className="min-h-11">Dismiss guide</Button>
          </div>
        </section>
      )}

      <p role="status" aria-live="polite" className="no-print min-h-5 text-sm text-muted-foreground">{note}</p>
      <a href="#results" className="no-print inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-4 lg:hidden">Jump to results ↓</a>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="no-print space-y-4">
          <JobPanel jobText={jobText} setJobText={setJobText} reqs={ereqs} setReqs={setEreqs} onChange={touch} />

          <section aria-labelledby="blind-h" className="rounded-lg border border-border bg-card p-4">
            <h2 id="blind-h" className="flex items-center gap-2 text-sm font-semibold"><IconEyeOff width={16} height={16} /> Blind mode</h2>
            <button role="switch" aria-checked={blind} onClick={() => { setBlind(!blind); invalidate(); }} className="mt-2 flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-border px-3 text-left text-sm hover:bg-muted">
              <span>{blind ? "On: names, photos, age and graduation years are hidden" : "Off: identity details are visible"}</span>
              <span aria-hidden className={`relative inline-block h-6 w-11 shrink-0 rounded-full ${blind ? "bg-primary" : "bg-border"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-card transition-[left] duration-150 ${blind ? "left-[22px]" : "left-0.5"}`} /></span>
            </button>
            <p className="mt-2 text-xs text-muted-foreground">Work-history date ranges stay visible because experience needs them, so blind mode lowers bias risk but cannot remove every signal. In live mode, blind mode decides what text is sent to the model.</p>
          </section>

          <AIModePanel demoText="Demo mode uses a labelled keyword matcher, not an AI model. It is deterministic: the same resume always gets the same score. No key, no cost." liveText="Resume text goes to the provider you pick, so use only fictional or consented resumes." />

          <section aria-labelledby="add-h" className="rounded-lg border border-border bg-card p-4">
            <h2 id="add-h" className="text-sm font-semibold">Add a candidate (optional)</h2>
            <p className="text-xs text-muted-foreground">Paste a fictional or consented resume. It stays in this tab only.</p>
            <label htmlFor="nm" className="mt-2 block text-xs text-muted-foreground">Name</label>
            <input id="nm" value={nm} maxLength={80} onChange={(e) => setNm(e.target.value)} className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm" />
            <label htmlFor="nt" className="mt-2 block text-xs text-muted-foreground">Resume text</label>
            <textarea id="nt" value={nt} maxLength={6000} rows={4} onChange={(e) => setNt(e.target.value)} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
            {addErr && <p role="alert" className="mt-1 text-sm text-[var(--bad-fg)]">{addErr}</p>}
            <div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" onClick={addCand}>Add candidate</Button><Button variant="ghost" onClick={reset}>Reset the sample</Button></div>
          </section>

          <div className="space-y-2">
            {errors.length > 0 && <ul role="alert" className="list-disc rounded-md bg-[var(--bad-bg)] p-3 pl-7 text-sm text-[var(--bad-fg)]">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={run} disabled={busy || needsKey} aria-describedby="run-hint">{busy ? "Screening…" : screened ? "Screen again" : "Screen candidates"}</Button>
              {busy && <Button variant="outline" onClick={() => abort.current?.abort()}>Cancel</Button>}
            </div>
            <p id="run-hint" className="text-xs text-muted-foreground">{needsKey ? "Enter your API key above to run in live mode." : "Nothing is stored or uploaded in demo mode. Reloading clears your work."}</p>
          </div>
        </div>

        <div id="results" className="space-y-4">
          {runErr && <p role="alert" className="rounded-md bg-[var(--bad-bg)] p-3 text-sm text-[var(--bad-fg)]">{runErr} <Button variant="outline" onClick={run} className="ml-2">Try again</Button></p>}
          {busy && <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" aria-busy="true">Screening candidates one by one…</p>}
          {!screened && !busy && (
            <section className="no-print rounded-lg border border-dashed border-border p-6 text-center" aria-label="Results placeholder">
              <p className="font-display text-xl font-semibold">No screen yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Run the screen to see ranked candidates, the evidence behind each score and your decision controls.</p>
            </section>
          )}
          {screened && (
            <>
              <section aria-labelledby="res-h" className="no-print space-y-3">
                <div>
                  <p className="eyebrow">Step 2 · {method}</p>
                  <h2 id="res-h" className="text-xl font-semibold">Candidates ({cands.length}), sorted by evidence match</h2>
                  <p className="text-sm text-muted-foreground">The order is a sort, not a decision. {undecided} of {cands.length} still need your decision.</p>
                  {stale && <p role="status" className="mt-1 rounded-md bg-[var(--warn-bg)] p-2 text-sm text-[var(--warn-fg)]">The job description or requirements changed after this screen. Screen again to refresh the scores.</p>}
                </div>
                <div className="space-y-3">
                  {order.map((id, i) => { const c = cands.find((x) => x.id === id)!; return (
                    <CandidateCard key={id} c={c} rank={i + 1} score={score(id)} items={items[id] ?? []} reqs={ranReqs} blind={blind} screened={!!items[id]}
                      overrides={overrides[id] ?? {}} setOverride={(rid, v) => { setConfirmed(false); setOverrides((o) => { const m = { ...(o[id] ?? {}) }; if (v) m[rid] = v; else delete m[rid]; return { ...o, [id]: m }; }); }}
                      decision={dec(id)} setDecision={(d) => { setConfirmed(false); setDecisions((o) => ({ ...o, [id]: d })); }} />); })}
                </div>
              </section>
              {sampleAudit && <FairnessPanel cands={cands} reqs={ranReqs} selected={fairSel} basis={fairBasis} />}
              <ExportPanel state={exportState} setReviewer={setReviewer} confirmed={confirmed} setConfirmed={setConfirmed} onNote={setNote} />
            </>
          )}
          <SavingsPanel />
        </div>
      </div>

      <section className="print-only" aria-hidden>
        <h1>Shortlist: {SAMPLE_JOB.title}</h1>
        <p>Reviewed by {reviewer || "(not set)"}. Method: {method}. Blind mode: {blind ? "on" : "off"}.</p>
        <ol>{order.filter((id) => shortlisted.has(id)).map((id) => { const c = cands.find((x) => x.id === id)!; return <li key={id}><strong>{blind ? `Candidate ${c.id}` : c.name}</strong>, score {score(id)}/100. {dec(id).reason}</li>; })}</ol>
      </section>
    </div>
  );
}
