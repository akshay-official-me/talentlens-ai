"use client";
import { useEffect, useRef, useState } from "react";
import { Guarded } from "@/components/app/guarded";
import { LiveText } from "@/components/app/live-text";
import { LimitedArea } from "@/components/app/limited";
import { DECISION_LABEL, DecisionChip, nameOf, Score, VERDICT_LABEL, VerdictBadge } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Button, Card, Confirm, fieldCls, Note } from "@/components/kit/ui";
import { appendNotes, decide, removeApplicant, setNotes, setReason, setVerdict, setVerdictNote } from "@/lib/actions";
import { useAISettings } from "@/lib/ai-settings";
import { allowed, MAX, STATUSES, VERDICTS } from "@/lib/db";
import { overrideApplies, overrideOf, scoreOf, screened, staleReason, verdictOf } from "@/lib/derive";
import { safeText } from "@/lib/exporter";
import { interviewGuide } from "@/lib/guide";
import { readChat } from "@/lib/llm";
import { confirmedOf, messagesOf, plan } from "@/lib/outgoing";
import { REDACTION_NOTE, SendReview } from "@/components/app/send-review";
import { latest } from "@/lib/use-db";
import type { LLMConfig } from "@/lib/llm";
import { useToast } from "@/components/kit/toast";
import { redact, redactNames } from "@/lib/redact";
import { confidenceLabel, type Role, type Verdict } from "@/lib/types";

export function CandidateCard({ r, cid, rank, startOpen }: { r: Role; cid: string; rank: number; startOpen: boolean }) {
  const { s } = useWorkspace();
  const act = useAct();
  const [open, setOpen] = useState(startOpen);
  const [removing, setRemoving] = useState(false);
  const who = s.people[cid];
  const done = screened(r, cid);
  const stale = staleReason(s, r);
  const d = r.decisions[cid] ?? { status: "undecided" as const, reason: "" };
  const name = nameOf(who, r.blind);
  const canDecide = allowed(s, "decide") && !r.archived;
  const canEdit = allowed(s, "edit") && !r.archived;
  const items = done ? r.run!.items[cid] : [];
  const met = items.filter((i) => verdictOf(s, r, cid, i) === "met").length;
  const panel = `cand-${cid}`;
  return (
    <li id={cid} className="scroll-mt-20">
      <Card bar={d.status === "shortlist" ? "var(--primary)" : d.status === "undecided" ? "var(--accent)" : undefined}>
        <div className="flex flex-wrap items-center gap-3">
          <Score value={done ? scoreOf(s, r, cid) : null} muted={!!stale} />
          <div className="min-w-0 flex-1 basis-40">
            <h3 className="break-words font-display text-lg font-semibold">{done && <span className="text-muted-foreground">{rank}. </span>}{name}</h3>
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><DecisionChip d={d.status} />{done ? `${met} of ${items.length} met` : "Not screened yet"}</p>
          </div>
          <Button variant="outline" className="no-print" aria-expanded={open} aria-controls={panel} aria-label={`${open ? "Hide" : "Review"} ${name}`} onClick={() => setOpen(!open)}>{open ? "Hide" : "Review"}</Button>
        </div>
        {open && (
          <div id={panel} className="sweep mt-4 space-y-4 border-t border-border pt-4">
            {done ? (
              <>
                {stale && <Note tone="amber">{stale} What you see below is from the last screen; run it again to change the review.</Note>}
                {items.some((i) => i.edited) && <Note tone="amber">The text sent to the model for this candidate was edited before sending. These findings answer the edited text, so check quotes against the resume.</Note>}
                <ul className="ledger">{items.map((it) => {
                  const q = r.run!.reqs.find((x) => x.id === it.reqId)!;
                  const label = safeText(s, r, q.label);
                  const o = overrideOf(r, cid, q.id);
                  const on = overrideApplies(s, r, cid, q.id);
                  const v = verdictOf(s, r, cid, it);
                  const locked = !canDecide || !!stale;
                  return (
                    <li key={q.id} className="grid gap-x-5 p-3 lg:grid-cols-[minmax(0,1fr)_14rem]"><div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><VerdictBadge v={v} /><span className="break-words font-semibold">{label}</span><span className="kicker">{q.kind === "must" ? "Must have" : "Nice to have"}</span></div>
                      {it.quote && <p className="mt-2 break-words text-sm"><mark className="ev">“{redact(it.quote, who.name)}”</mark></p>}
                      <p className="mt-1 break-words text-xs text-muted-foreground">{safeText(s, r, it.why)}{on && v !== it.verdict ? ` The tool said “${VERDICT_LABEL[it.verdict].toLowerCase()}”; a reviewer changed it.` : ""}</p>
                      {confidenceLabel(it) && <p className="mt-1 text-xs text-muted-foreground">{confidenceLabel(it)}</p>}
                      {o?.v && !on && <p className="mt-1 text-xs text-amber">An earlier reviewer change no longer applies because the resume, requirement or evidence changed.</p>}
                      </div><div className="no-print mt-2 grid content-start gap-2 lg:mt-0">
                        <label className="block"><span className="kicker mb-1 block">Reviewer verdict</span>
                          <select aria-label={`Reviewer verdict for ${label}, ${name}`} disabled={locked} value={on ? o!.v : ""} onChange={(e) => act((x) => setVerdict(x, r.id, cid, q.id, (e.target.value || undefined) as Verdict | undefined), "Verdict updated", true)} className={fieldCls}>
                            <option value="">Keep the tool’s finding</option>{VERDICTS.map((x) => <option key={x} value={x}>{VERDICT_LABEL[x]}</option>)}
                          </select></label>
                        {(on || !!o?.note) && (
                          <Guarded key={String(r.blind)} r={r} label="Why you changed it" value={o?.note ?? ""}>
                            <label className="block min-w-0"><span className="kicker mb-1 block">Why you changed it</span>
                              <LimitedArea aria-label={`Note on ${label}, ${name}`} disabled={locked} rows={2} value={o?.note ?? ""} limit={MAX.note} onValue={(t) => act((x) => setVerdictNote(x, r.id, cid, q.id, t))} className={fieldCls} /></label>
                          </Guarded>
                        )}
                      </div>
                    </li>
                  );
                })}</ul>
              </>
            ) : <Note>Run the screen to see evidence for each requirement.</Note>}

            <div>
              <p className="kicker mb-1">Your decision</p>
              <div role="group" aria-label={`Decision for ${name}`} className="no-print flex flex-wrap gap-2">
                {STATUSES.map((st) => <Button key={st} variant={d.status === st ? "primary" : "outline"} aria-pressed={d.status === st} disabled={!canDecide || !done || !!stale} onClick={() => act((x) => decide(x, r.id, cid, st), `Candidate ${cid}: ${DECISION_LABEL[st].toLowerCase()}`, true)}>{DECISION_LABEL[st]}</Button>)}
              </div>
              <div className="mt-2">
                <Guarded key={String(r.blind)} r={r} label="Reason" value={d.reason}>
                  <label className="block"><span className="kicker mb-1 block">Reason (needed to shortlist or not shortlist)</span>
                    <LimitedArea aria-label={`Reason for ${name}`} disabled={!canDecide} rows={2} value={d.reason} limit={MAX.reason} onValue={(t) => act((x) => setReason(x, r.id, cid, t))} placeholder="Job-related evidence behind your decision" className={fieldCls} /></label>
                </Guarded>
              </div>
            </div>
            {done && <Interview r={r} cid={cid} name={name} canEdit={canEdit} />}
            <details>
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Resume{r.blind ? " (identity removed)" : ""}</summary>
              <p data-testid={`resume-${cid}`} className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-background p-3 font-mono text-xs leading-relaxed" tabIndex={0}>{r.blind ? redact(who.text, who.name) : who.text}</p>
              {r.blind && <p className="mt-1 text-xs text-muted-foreground">{REDACTION_NOTE} Employers, places or projects may still hint at who this is.</p>}
            </details>
            {canEdit && <Button variant="ghost" className="no-print" onClick={() => setRemoving(true)}>Remove from this role</Button>}
          </div>
        )}
      </Card>
      <Confirm open={removing} onClose={() => setRemoving(false)} title={`Remove ${name} from this role?`} yes="Remove from role" onYes={() => act((x) => removeApplicant(x, r.id, cid), "Removed from the role", true)}>
        <p>Their decision, reason, reviewer changes and interview notes for this role go with them. The candidate stays in the pool.</p>
      </Confirm>
    </li>
  );
}

function Interview({ r, cid, name, canEdit }: { r: Role; cid: string; name: string; canEdit: boolean }) {
  const { s } = useWorkspace();
  const act = useAct();
  const { config } = useAISettings();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stream, setStream] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), [config]);
  const toast = useToast();
  // The review belongs to one provider, key and model: changing any of them closes it.
  const [review, setReview] = useState<LLMConfig | null>(null);
  const reviewing = review && review === config ? config : null;
  const askId = `ask-${cid}`;
  const who = s.people[cid];
  const items = r.run!.items[cid].map((i) => ({ ...i, verdict: verdictOf(s, r, cid, i) }));
  const guide = interviewGuide(r.run!.reqs, items, (i) => i.verdict);
  const notes = r.notes[cid] ?? "";
  const send = async (confirmed: string) => {
    const now = latest(), role = now.roles[r.id];
    if (!reviewing || !role?.applicants.includes(cid)) return;
    const p = plan(now, role, cid, "ask");
    if (confirmedOf([p]) !== confirmed || p.problem) return toast("The text changed. Nothing was sent; check it again.", { bad: true });
    setReview(null);
    const c = new AbortController();
    ctrl.current = c; setBusy(true); setError(""); setStream("");
    try {
      const reply = await readChat(reviewing, messagesOf(p), (t) => setStream(redactNames(t, [who])), c.signal);
      if (!c.signal.aborted) act((x) => appendNotes(x, r.id, cid, `AI-suggested questions (check before use):\n${redact(reply.trim(), who.name)}`), "Added to your notes", true);
    } catch (e) {
      if (!c.signal.aborted) setError(`No questions added. ${e instanceof Error ? e.message : ""}`.slice(0, 300));
    } finally { setBusy(false); setStream(""); }
  };
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Interview guide and notes</summary>
      {guide.length === 0 ? <p className="text-sm text-muted-foreground">Every requirement was met on paper. Ask for examples all the same.</p> : (
        <ol className="list-decimal space-y-2 pl-5 text-sm">{guide.map((q) => <li key={q.reqId} className="break-words">{safeText(s, r, q.q)}<span className="block text-xs text-muted-foreground">Listen for: {q.listen}</span></li>)}</ol>
      )}
      {canEdit && <div className="no-print mt-2 flex flex-wrap gap-2">
        {guide.length > 0 && <Button variant="outline" onClick={() => act((x) => appendNotes(x, r.id, cid, safeText(s, r, guide.map((q, i) => `${i + 1}. ${q.q}`).join("\n"))), "Questions added to notes", true)}>Copy questions into notes</Button>}
        {config && <Button id={askId} variant="outline" disabled={busy} aria-expanded={!!reviewing} onClick={() => { setError(""); setReview(config); }}>{busy ? "Asking…" : "Suggest questions with my AI key"}</Button>}
      </div>}
      {reviewing && canEdit && !busy && <SendReview r={r} cids={[cid]} kind="ask" config={reviewing} onSend={send} onCancel={() => { setReview(null); document.getElementById(askId)?.focus(); }} />}
      {busy && stream && <LiveText label="Questions arriving from your model" text={stream} />}
      {error && <p role="alert" className="mt-2 text-sm text-amber">{error}</p>}
      <div className="mt-2">
        <Guarded key={String(r.blind)} r={r} label="Interview notes" value={notes}>
          <label className="block"><span className="kicker mb-1 block">Interview notes (not exported, not part of the sign-off)</span>
            <LimitedArea aria-label={`Interview notes for ${name}`} disabled={!canEdit} rows={5} value={notes} limit={MAX.notes} onValue={(t) => act((x) => setNotes(x, r.id, cid, t))} className={fieldCls} /></label>
        </Guarded>
      </div>
    </details>
  );
}
