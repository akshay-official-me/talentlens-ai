"use client";
import { useState } from "react";
import { Button } from "@/components/kit/ui";
import { IconClock, IconDownload, IconScale } from "@/components/kit/icons";
import { identityLeak, selectionTable, type GroupRow } from "@/lib/fairness";
import { exportBlockers, shortlistCsv, safeFileName, type ExportState } from "@/lib/exporter";
import type { Candidate, Req } from "@/lib/types";

const pct = (x: number) => `${Math.round(x * 100)}%`;

function Table({ title, rows }: { title: string; rows: GroupRow[] }) {
  return (
    <div className="overflow-x-auto" role="region" aria-label={title} tabIndex={0}>
      <table className="w-full min-w-[20rem] text-left text-sm">
        <caption className="pb-1 text-left text-xs font-semibold text-muted-foreground">{title}</caption>
        <thead><tr className="border-b border-border text-xs text-muted-foreground"><th scope="col" className="py-1 pr-2 font-medium">Group</th><th scope="col" className="py-1 pr-2 font-medium">People</th><th scope="col" className="py-1 pr-2 font-medium">Selected</th><th scope="col" className="py-1 pr-2 font-medium">Rate</th><th scope="col" className="py-1 font-medium">Ratio to highest</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.group} className="border-b border-border/60">
            <th scope="row" className="py-1.5 pr-2 font-normal">{r.group}</th><td className="pr-2">{r.n}</td><td className="pr-2">{r.selected}</td><td className="pr-2">{pct(r.rate)}</td>
            <td>{pct(r.ratio)} {r.flag ? <span className="badge badge-warn">Below 80%: look closer</span> : <span className="badge badge-ok">Within 80%</span>}</td>
          </tr>))}</tbody>
      </table>
    </div>
  );
}

export function FairnessPanel({ cands, reqs, selected, basis }: { cands: Candidate[]; reqs: Req[]; selected: Set<string>; basis: string }) {
  const leak = identityLeak(cands, reqs);
  return (
    <section aria-labelledby="fair-h" className="no-print space-y-3 rounded-lg border border-border bg-card p-4">
      <h2 id="fair-h" className="flex items-center gap-2 text-xl font-semibold"><IconScale /> Fairness check on the sample set</h2>
      <p className="text-sm text-muted-foreground">Selection rates by group for: {basis}. The group labels are sample audit fields. They are never used to score anyone.</p>
      <Table title="By gender" rows={selectionTable(cands, selected, "gender")} />
      <Table title="By age band" rows={selectionTable(cands, selected, "age")} />
      <p className="rounded-md bg-muted/60 p-3 text-sm">
        <strong>Identity test:</strong> re-scoring all {leak.checked} resumes with names swapped and with identity details removed changed the keyword matcher&apos;s score by at most <strong>{leak.maxDelta} points</strong>. {leak.maxDelta === 0 ? "No identity detail reached the score." : "Identity details are reaching the score: investigate."}
      </p>
      <p className="text-xs text-muted-foreground">Honest limits: eight people are far too few for statistics, so a flag here is a prompt to look, not a finding. The four-fifths rule is a screening heuristic, not legal advice. This test covers the keyword matcher, not an LLM.</p>
    </section>
  );
}

export function SavingsPanel() {
  const [n, setN] = useState("120"), [manual, setManual] = useState("6"), [assisted, setAssisted] = useState("2");
  const nn = Number(n), mm = Number(manual), aa = Number(assisted);
  const ok = Number.isFinite(nn) && nn >= 1 && nn <= 5000 && mm >= 0.5 && mm <= 60 && aa >= 0.5 && aa <= 60;
  const saved = ok ? (nn * (mm - aa)) / 60 : 0;
  const field = (id: string, label: string, v: string, set: (s: string) => void) => (
    <div><label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
      <input id={id} inputMode="decimal" value={v} maxLength={5} onChange={(e) => set(e.target.value.replace(/[^\d.]/g, ""))} className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm" /></div>
  );
  return (
    <section aria-labelledby="save-h" className="no-print space-y-3 rounded-lg border border-border bg-card p-4">
      <h2 id="save-h" className="flex items-center gap-2 text-xl font-semibold"><IconClock /> Time saved: a labelled example</h2>
      <p className="text-sm text-muted-foreground">Illustrative arithmetic on numbers you can change. These are assumptions, not measurements from any real agency.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {field("sv-n", "Applicants for one role", n, setN)}
        {field("sv-m", "Minutes to screen one resume by hand", manual, setManual)}
        {field("sv-a", "Minutes to review one with this tool", assisted, setAssisted)}
      </div>
      <p role="status" className="text-sm">{ok ? <>Example result: <strong>{saved.toFixed(1)} hours</strong> saved on this role (hand: {((nn * mm) / 60).toFixed(1)} h, assisted: {((nn * aa) / 60).toFixed(1)} h).</> : "Enter applicants (1 to 5,000) and minutes (0.5 to 60)."}</p>
    </section>
  );
}

export function ExportPanel({ state, setReviewer, confirmed, setConfirmed, onNote }: { state: ExportState; setReviewer: (s: string) => void; confirmed: boolean; setConfirmed: (b: boolean) => void; onNote: (s: string) => void }) {
  const blockers = exportBlockers(state);
  if (!confirmed && blockers.length === 0) blockers.push("Tick the confirmation box.");
  const can = blockers.length === 0;
  const csv = () => shortlistCsv({ ...state, when: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC" });
  const download = () => {
    const url = URL.createObjectURL(new Blob(["﻿" + csv()], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${safeFileName(state.jobTitle)}-shortlist.csv`; a.click(); URL.revokeObjectURL(url);
    onNote("Shortlist CSV downloaded.");
  };
  const copy = async () => { try { await navigator.clipboard.writeText(csv()); onNote("Shortlist CSV copied to the clipboard."); } catch { onNote("Copy was blocked by the browser. Use Download instead."); } };
  return (
    <section aria-labelledby="exp-h" className="no-print space-y-3 rounded-lg border border-border bg-card p-4">
      <h2 id="exp-h" className="text-xl font-semibold">Approve and export</h2>
      <p className="text-sm text-muted-foreground">The export contains only candidates you shortlisted, with your reasons. Nobody is rejected by the tool.</p>
      <div><label htmlFor="reviewer" className="text-sm font-medium">Reviewer name</label>
        <input id="reviewer" value={state.reviewer} maxLength={60} autoComplete="off" onChange={(e) => { setReviewer(e.target.value); setConfirmed(false); }} className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm" placeholder="Your name" /></div>
      <label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 h-5 w-5" /> I read the evidence for each candidate and made these decisions myself.</label>
      {blockers.length > 0 && <ul id="exp-hint" className="list-disc pl-5 text-sm text-muted-foreground">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={download} disabled={!can} aria-describedby={can ? undefined : "exp-hint"}><IconDownload width={16} height={16} /> Download shortlist CSV</Button>
        <Button variant="outline" onClick={copy} disabled={!can} aria-describedby={can ? undefined : "exp-hint"}>Copy CSV</Button>
        <Button variant="outline" onClick={() => window.print()} disabled={!can} aria-describedby={can ? undefined : "exp-hint"}>Print</Button>
      </div>
    </section>
  );
}
