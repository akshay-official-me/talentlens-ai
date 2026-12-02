"use client";
import Link from "next/link";
import { useState } from "react";
import { Score, VERDICT_LABEL } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { IconCheck, IconCopy, IconDownload, IconPrint } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { Button, Card, Confirm, Note } from "@/components/kit/ui";
import { logExport, releasable, reopen, roleHref, signOff } from "@/lib/actions";
import { formatTime } from "@/lib/dates";
import { allowed, me, type State } from "@/lib/db";
import { blockersFor, fingerprint, openCandidates, ranked, staleReason, verdictOf } from "@/lib/derive";
import { download, slug } from "@/lib/download";
import { evidenceNote, safeText, shortlist, shortlistCsv } from "@/lib/exporter";
import { redact } from "@/lib/redact";
import { encodeShare, summaryOf } from "@/lib/share";
import type { Role } from "@/lib/types";
import { latest } from "@/lib/use-db";

const SCORE_NOTE = "A fit score is a reading aid. It is not a hiring decision, and nothing here claims legal compliance or unbiased hiring.";

function Rows({ s, r }: { s: State; r: Role }) {
  const rows = shortlist(s, r);
  if (!rows.length) return <p className="mt-2 text-sm text-muted-foreground">No one is shortlisted yet.</p>;
  return (
    <ol className="mt-3 space-y-3">{rows.map((x) => (
      <li key={x.id} className="rounded-xl border border-border p-3">
        <div className="flex items-center gap-3"><Score value={x.score} size={48} /><div className="min-w-0"><p className="break-words font-semibold">{x.rank}. {x.name}</p><p className="whitespace-pre-wrap break-words text-sm">{x.reason || <span className="text-amber">No reason written</span>}</p></div></div>
        <ul className="mt-2 space-y-1 text-xs">{x.evidence.map((e) => <li key={e.label} className="break-words"><b>{e.label} ({evidenceNote(e.verdict)}):</b> <mark className="ev">“{e.quote}”</mark></li>)}</ul>
        {x.missing.length > 0 && <p className="mt-1 break-words text-xs text-muted-foreground">Not evidenced: {x.missing.join("; ")}</p>}
      </li>
    ))}</ol>
  );
}

export function Shortlist({ r }: { r: Role }) {
  const { s } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const print = fingerprint(s, r);
  // The tick is tied to what was on screen when it was made: any change clears it.
  const [ticked, setTicked] = useState("");
  const confirmed = ticked === print;
  const [reopening, setReopening] = useState(false);
  const [link, setLink] = useState("");
  const can = allowed(s, "decide") && !r.archived;
  const blockers = blockersFor(s, r, me(s)?.name ?? "", confirmed);
  const release = (what: string, go: (now: State, x: Role) => void) => {
    const now = latest(), x = releasable(now, r.id);
    if (!x || fingerprint(now, x) !== print) return toast("Not exported: the sign-off no longer covers this role. Check it and sign off again.", { bad: true });
    go(now, x);
    act((st) => logExport(st, r.id, what));
  };
  const name = slug(safeText(s, r, r.title));
  return (
    <div className="no-print space-y-4">
      {r.signoff ? (
        <Card bar="var(--primary)">
          <p className="flex items-center gap-2 font-display text-2xl font-bold text-ok"><IconCheck />Signed off</p>
          <p className="mt-1 text-sm">By <b>{r.signoff.by}</b> on {formatTime(r.signoff.at)}. {r.run?.engine.label}.</p>
          <p className="mt-1 text-xs text-muted-foreground">Any change to the role, a candidate, a verdict, a decision or a reason withdraws this. {SCORE_NOTE}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => release("CSV", (now, x) => download(`${name}.csv`, shortlistCsv(now, x), "text/csv"))}><IconDownload />Shortlist CSV</Button>
            <Button variant="outline" onClick={() => release("Print", () => window.print())}><IconPrint />Print or PDF</Button>
            <Button variant="outline" onClick={() => release("Share link", async (now, x) => {
              const data = encodeShare(summaryOf(now, x));
              if (!data) return toast("This shortlist is too large for a share link. Use the CSV instead.", { bad: true });
              const url = `${window.location.origin}/share/#d=${data}`;
              setLink(url);
              try { await navigator.clipboard.writeText(url); toast("Share link copied"); } catch { toast("Copy was blocked. Select the link and copy it.", { bad: true }); }
            })}><IconCopy />Share link (names off)</Button>
            {can && <Button variant="ghost" onClick={() => setReopening(true)}>Reopen</Button>}
          </div>
          {link && <div className="mt-3"><p className="text-xs text-muted-foreground">Anyone with this link can read candidate IDs, scores and which requirements were met. It holds no names, quotes or reasons, and it stays readable even if you later reopen the role.</p><p data-testid="share-link" className="mt-1 break-all font-mono text-xs"><a href={link} className="underline">{link}</a></p></div>}
        </Card>
      ) : (
        <Card bar="var(--accent)">
          <h2 className="text-xl">Human sign-off</h2>
          <p className="mt-1 text-sm text-muted-foreground">Export, print and share open only after a signed-in reviewer confirms. {SCORE_NOTE}</p>
          {openCandidates(r).length > 0 && !staleReason(s, r) && <ul className="mt-2 flex flex-wrap gap-x-4">{ranked(s, r).filter((c) => openCandidates(r).includes(c)).map((c) => <li key={c}><Link href={`${roleHref(r.id, "candidates")}&c=${c}`} className="flex min-h-11 items-center text-sm underline underline-offset-4">Candidate {c}: no decision</Link></li>)}</ul>}
          <label className="mt-2 flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0" disabled={!can} checked={confirmed} onChange={(e) => setTicked(e.target.checked ? print : "")} />I read the evidence behind every decision, and the reasons are job-related.</label>
          {blockers.length > 0 && <ul aria-label="What blocks sign-off" className="mt-2 list-disc pl-5 text-sm text-amber">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>}
          <Button className="mt-3" disabled={!can || blockers.length > 0} onClick={() => act((x) => signOff(x, r.id, print), "Signed off")}>Sign off as {me(s)?.name}</Button>
        </Card>
      )}
      <Card>
        <h2 className="text-xl">{r.signoff ? "Shortlist" : "Shortlist so far"}</h2>
        {staleReason(s, r) && r.run && <Note tone="amber" className="mt-2">{staleReason(s, r)}</Note>}
        <Rows s={s} r={r} />
      </Card>
      <Confirm open={reopening} onClose={() => setReopening(false)} title="Reopen this role?" yes="Reopen" onYes={() => act((x) => reopen(x, r.id), "Reopened")}><p>The sign-off is withdrawn and exports close until someone reads it and signs off again.</p></Confirm>
    </div>
  );
}

/** What the printer gets from any tab of a role: the whole signed shortlist, or a refusal. Never a clipped screen. */
export function PrintReport({ r }: { r: Role }) {
  const { s } = useWorkspace();
  const rows = r.signoff ? shortlist(s, r) : [];
  return (
    <div className="print-only" data-print-flow data-testid="print-report">
      <h1 className="text-2xl">{safeText(s, r, r.title)}</h1>
      {!r.signoff ? <p>This shortlist is not signed off, so it cannot be printed. A reviewer signs off on the Shortlist tab first.</p> : <>
        <p>{safeText(s, r, r.company)} · Signed off by {r.signoff.by}, {formatTime(r.signoff.at)} · {r.run?.engine.label} · Blind review {r.blind ? "on" : "off"}</p>
        <p><i>{SCORE_NOTE}</i></p>
        {rows.map((x) => (
          <section key={x.id} className="mt-4 border-t border-border pt-2">
            <h2 className="text-lg">{x.rank}. {x.name} · {x.score} of 100</h2>
            <p className="whitespace-pre-wrap break-words">Reason: {x.reason}</p>
            <ul>{r.run!.items[x.id].map((it) => {
              const label = safeText(s, r, r.run!.reqs.find((q) => q.id === it.reqId)!.label);
              const v = verdictOf(s, r, x.id, it);
              return <li key={it.reqId} className="break-words">{label}: {VERDICT_LABEL[v]}{it.quote && v !== "none" && <> · <mark className="ev">“{redact(it.quote, s.people[x.id].name)}”</mark></>}</li>;
            })}</ul>
          </section>
        ))}
      </>}
    </div>
  );
}
