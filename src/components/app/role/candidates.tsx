"use client";
import Link from "next/link";
import { LiveText } from "@/components/app/live-text";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { nameOf, SampleChip } from "@/components/app/parts";
import type { Screening } from "@/components/app/use-screen";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { Button, Card, Dialog, Empty, linkCls, Note } from "@/components/kit/ui";
import { addApplicants, setBlind } from "@/lib/actions";
import { REDACTION_NOTE, SendReview } from "@/components/app/send-review";
import { allowed, MAX } from "@/lib/db";
import { ranked, staleReason } from "@/lib/derive";
import type { Role } from "@/lib/types";
import { CandidateCard } from "./candidate";

export function Candidates({ r, screening }: { r: Role; screening: Screening }) {
  const { s } = useWorkspace();
  const act = useAct();
  const focus = useSearchParams().get("c") ?? "";
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const canEdit = allowed(s, "edit") && !r.archived;
  const canDecide = allowed(s, "decide") && !r.archived;
  const stale = staleReason(s, r);
  const pool = s.peopleOrder.filter((c) => !r.applicants.includes(c));
  const list = ranked(s, r);
  const p = screening.progress;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-3">
        <Card bar={stale && r.applicants.length ? "var(--accent)" : "var(--primary)"}>
          <p className="text-sm" role="status">{!r.applicants.length ? "Add candidates to screen them against this role." : stale || `Screen is current. ${r.run!.engine.label}.`}</p>
          <div className="no-print mt-2 flex flex-wrap items-center gap-2">
            {!p && <Button id="run-screen" variant={stale || !r.run ? "primary" : "outline"} onClick={screening.run} disabled={!canEdit || !r.applicants.length}>{r.run ? "Screen again" : "Run the screen"}</Button>}
            {p && <><span role="status" className="text-sm">Asking the model: candidate {p.done + 1} of {p.total}</span><Button variant="outline" onClick={screening.cancel}>Cancel</Button></>}
            {canEdit && <Button variant="outline" disabled={!!p} onClick={() => { setPicked([]); setAdding(true); }}>Add candidates</Button>}
          </div>
          {!p && screening.reviewing && r.applicants.length > 0 && <SendReview r={r} cids={list} kind="screen" config={screening.reviewing} onSend={screening.send} onCancel={() => { screening.closeReview(); document.getElementById("run-screen")?.focus(); }} />}
          {p && screening.stream && <LiveText label={`Reply arriving for candidate ${p.done + 1}`} text={screening.stream} />}
          {screening.error && <div role="alert" className="mt-2 text-sm text-amber"><p className="break-words">{screening.error}</p><Button variant="outline" className="mt-1" onClick={screening.rules}>Use the keyword matcher instead</Button></div>}
        </Card>
        {r.applicants.length === 0 ? <Empty title="No candidates yet" body="Pick people from the pool, or add a new resume." action={canEdit ? <><Button onClick={() => setAdding(true)}>Add candidates</Button><Link href="/app/talent/" className={linkCls}>Open the pool</Link></> : undefined} /> : (
          <>
            <h2 className="sr-only">Candidates, strongest evidence first</h2>
            <ul className="space-y-3">{list.map((cid, i) => <CandidateCard key={cid} r={r} cid={cid} rank={i + 1} focused={focus === cid} />)}</ul>
          </>
        )}
      </div>
      <div className="no-print min-w-0 space-y-3">
        <Card>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" role="switch" className="h-5 w-5 shrink-0" checked={r.blind} disabled={!canDecide} onChange={(e) => act((x) => setBlind(x, r.id, e.target.checked), e.target.checked ? "Blind review on" : "Blind review off", true)} />Blind review</label>
          <p className="text-xs text-muted-foreground">{r.blind ? "Names and identity details are hidden here and in exports. Screening always reads the redacted text, in either setting." : "Names are showing. Screening still reads the redacted text."}</p>
          <p className="mt-1 text-xs text-muted-foreground">{REDACTION_NOTE}</p>
        </Card>
        <AIModePanel demoText="Demo mode uses a keyword matcher that looks for your requirement words. It is not an AI model. No key, no cost." liveText="Before anything is sent you see the exact text for the provider you pick, can edit it, and confirm. It starts as the job ad, requirements and redacted resumes. A quote that does not come from the redacted resume is ignored." />
        <Note>A fit score says how much of your list is evidenced in the text. It is not a measure of a person.</Note>
        {r.isSample && <p><SampleChip /></p>}
      </div>
      <Dialog open={adding} onClose={() => setAdding(false)} title="Add candidates from the pool">
        {pool.length === 0 ? <p className="text-sm">Everyone in the pool is already on this role. <Link href="/app/talent/" className={linkCls}>Add a new resume</Link></p> : (
          <>
            <p className="text-xs text-muted-foreground">A role holds up to {MAX.applicants}. {r.blind ? "Listed by ID because blind review is on." : ""}</p>
            <ul className="mt-2 max-h-72 overflow-y-auto">{pool.map((c) => <li key={c}><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0" checked={picked.includes(c)} onChange={(e) => setPicked((x) => (e.target.checked ? [...x, c] : x.filter((y) => y !== c)))} /><span className="min-w-0 break-words">{nameOf(s.people[c], r.blind)}</span></label></li>)}</ul>
            <div className="mt-3 flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={() => setAdding(false)}>Close</Button><Button disabled={!picked.length} onClick={() => { if (act((x) => addApplicants(x, r.id, picked), `Added ${picked.length}`, true)) setAdding(false); }}>Add {picked.length || ""} to role</Button></div>
          </>
        )}
      </Dialog>
    </div>
  );
}
