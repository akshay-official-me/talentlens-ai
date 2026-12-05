"use client";
import { REDACTION_NOTE } from "@/components/app/send-review";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { LimitedInput } from "@/components/app/limited";
import { LongText } from "@/components/app/long-text";
import { GLYPH } from "@/components/app/matrix";
import { roleName, RoleNote, SampleChip, VERDICT_LABEL } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { IconEyeOff, IconUpload } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { Button, Card, Confirm, Dialog, Empty, Field, fieldCls, linkCls, Note, PageHeader } from "@/components/kit/ui";
import { addApplicants, addCandidate, deleteCandidate, editCandidate, roleHref, setCandDraft } from "@/lib/actions";
import { allowed, MAX, type CandDraft } from "@/lib/db";
import { liveRoles, scoreOf, screened, verdictOf } from "@/lib/derive";
import { safeText } from "@/lib/exporter";
import { redact } from "@/lib/redact";
import type { Candidate, Role, Verdict } from "@/lib/types";
import { dropForm, latest, useUnsaved } from "@/lib/use-db";
import { useStored } from "@/lib/use-stored";

export default function Talent() {
  const { s } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const wanted = useSearchParams().get("add") ?? "";
  const roles = liveRoles(s);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [target, setTarget] = useState(roles.some((r) => r.id === wanted) ? wanted : "");
  const [incoming, setIncoming] = useState<{ file: string; text: string } | null>(null);
  const [editing, setEditing] = useState<Candidate | null>(null);
  const [deleting, setDeleting] = useState<string>("");
  const canEdit = allowed(s, "edit");
  const [adding, setAdding] = useState(!!wanted);
  const d = s.candDraft;
  const set = (p: Partial<CandDraft>) => act((x) => setCandDraft(x, p));
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) return toast("Upload a .txt or .md file, or paste the text.", { bad: true });
    if (file.size > MAX.resume * 4) return toast(`That file is longer than ${MAX.resume.toLocaleString("en-GB")} characters, so nothing was added.`, { bad: true });
    const text = await file.text();
    // Typed or pasted text is never replaced without asking.
    if (latest().candDraft.text.trim()) setIncoming({ file: file.name, text }); else set({ text });
  };
  const add = () => { if (act((x) => addCandidate(x, d, target || undefined), target ? "Added to the pool and the role" : "Added to the pool")) setQ(""); };
  const shown = s.peopleOrder.map((c) => s.people[c]).map((c) => ({ c, safe: redact(c.text, c.name) })).filter((x) => !q.trim() || `${x.c.id} ${x.safe}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <PageHeader title="Candidate pool" sub="Listed by ID with identity removed. Names appear only on a role with blind review off, or in the reveal-and-edit box."
        actions={canEdit ? <Button aria-expanded={adding} aria-controls="add-resume" onClick={() => setAdding(!adding)}>{adding ? "Close" : d.text || d.name ? "Continue draft resume" : "Add resume"}</Button> : undefined} />
      <RoleNote need="edit" />
      <div className={adding && canEdit ? "grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_26rem]" : ""}>
      {canEdit && adding && (
        <aside id="add-resume" aria-label="Add a resume" className="sheet rise min-w-0 border-t-4 !border-t-primary p-4 lg:sticky lg:top-16 lg:order-2 lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto">
          <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold">Add a resume</h2><Button variant="ghost" onClick={() => setAdding(false)}>Close panel</Button></div>
          <div className="mt-3 grid gap-4">
            <div className="min-w-0 space-y-3">
              <Field label="Full name, as on the resume" hint="Used to remove it. It is not scored."><LimitedInput value={d.name} limit={MAX.name} onValue={(name) => set({ name })} autoComplete="off" className={fieldCls} /></Field>
              <Field label="Resume text"><LongText printId="print-resume" value={d.text} limit={MAX.resume} onValue={(text) => set({ text })} rows={9} className={fieldCls} /></Field>
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold focus-within:outline-2"><IconUpload />Upload .txt or .md<input type="file" accept=".txt,.md,text/plain,text/markdown" className="sr-only" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
            </div>
            <div className="min-w-0">
              <p className="kicker mb-1 flex items-center gap-2"><IconEyeOff />What a blind reviewer and a model see</p>
              <p data-testid="redaction-preview" tabIndex={0} className="max-h-72 min-h-32 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-background p-3 font-mono text-xs">{d.text ? redact(d.text, d.name) : "The preview appears as you type."}</p>
              <p className="mt-1 text-xs text-muted-foreground">{REDACTION_NOTE} Employers or projects can still hint at identity.</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Field label="Also add to a role" className="min-w-0 max-w-full"><select value={target} onChange={(e) => setTarget(e.target.value)} className={fieldCls}><option value="">Pool only</option>{roles.map((r) => <option key={r.id} value={r.id}>{roleName(s, r)}</option>)}</select></Field>
            <Button onClick={add}>Add candidate</Button>
            {target && <Link href={roleHref(target)} className={`${linkCls} text-sm`}>Open that role</Link>}
          </div>
        </aside>
      )}
      <div className="min-w-0">
      <Field label="Search redacted text"><input data-search type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Skill, tool or ID" className={fieldCls} /></Field>
      <p className="mt-2 text-xs text-muted-foreground" role="status">{shown.length} of {s.peopleOrder.length} candidates{picked.length ? ` · ${picked.length} selected` : ""}</p>
      {canEdit && picked.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Role for selected" className="min-w-0 max-w-full"><select value={target} onChange={(e) => setTarget(e.target.value)} className={fieldCls}><option value="">Choose a role</option>{roles.map((r) => <option key={r.id} value={r.id}>{roleName(s, r)}</option>)}</select></Field>
          <Button disabled={!target} onClick={() => { if (act((x) => addApplicants(x, target, picked), `Added ${picked.length} to the role`, true)) setPicked([]); }}>Add {picked.length} to role</Button>
        </div>
      )}
      {shown.length === 0 ? <div className="mt-3"><Empty title={s.peopleOrder.length ? "No resume matches" : "The pool is empty"} body={s.peopleOrder.length ? "Try other words." : "Add a resume above."} action={s.peopleOrder.length ? <Button variant="outline" onClick={() => setQ("")}>Clear search</Button> : undefined} /></div> : (
        <ul className={adding ? "mt-2 grid gap-3" : "mt-2 grid gap-3 lg:grid-cols-2"}>{shown.map(({ c, safe }) => { const on = roles.filter((r) => r.applicants.includes(c.id)); return (
          <li key={c.id} className="min-w-0"><Card className="h-full">
            <div className="flex items-center gap-2">
              {canEdit && <label className="flex h-11 w-11 shrink-0 items-center justify-center"><input type="checkbox" className="h-5 w-5" checked={picked.includes(c.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))} /><span className="sr-only">Select Candidate {c.id}</span></label>}
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5"><h2 className="whitespace-nowrap text-lg font-bold">Candidate {c.id}</h2>{c.isSample && <SampleChip />}</div>
              {(canEdit || allowed(s, "admin")) && (
                <details className="relative" onKeyDown={(e) => e.key === "Escape" && (e.currentTarget.open = false)}>
                  <summary aria-label={`More actions for Candidate ${c.id}`} className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-md text-xl hover:bg-muted">⋯</summary>
                  <div className="sheet absolute right-0 top-11 z-10 flex w-48 flex-col p-1 shadow-xl">
                    {canEdit && <Button variant="ghost" aria-label={`Reveal and edit Candidate ${c.id}`} onClick={(e) => { e.currentTarget.closest("details")!.open = false; setEditing(c); }}>Reveal and edit</Button>}
                    {allowed(s, "admin") && <Button variant="ghost" aria-label={`Delete Candidate ${c.id}`} onClick={(e) => { e.currentTarget.closest("details")!.open = false; setDeleting(c.id); }}>Delete</Button>}
                  </div>
                </details>
              )}
            </div>
            {on.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">Not on any live role yet. Select to add.</p> : <ul className="mt-1 space-y-3">{on.map((r) => <Matched key={r.id} r={r} cid={c.id} />)}</ul>}
            <details><summary className="min-h-11 cursor-pointer py-3 text-sm text-muted-foreground">Full text, identity removed</summary><p tabIndex={0} className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs">{safe}</p></details>
          </Card></li>
        ); })}</ul>
      )}
      </div>
      </div>
      {editing && s.people[editing.id] && <Editor key={editing.id} who={s.people[editing.id]} onClose={() => setEditing(null)} />}
      <Confirm open={!!incoming} onClose={() => setIncoming(null)} title="Replace the resume text?" yes="Replace text" onYes={() => { if (incoming) act((x) => setCandDraft(x, { text: incoming.text }), "Resume text replaced", true); }}><p className="break-words">The box already holds text. “{incoming?.file}” would replace it.</p></Confirm>
      <Confirm open={!!deleting} onClose={() => setDeleting("")} title={`Delete Candidate ${deleting}?`} yes="Delete candidate" onYes={() => { if (act((x) => deleteCandidate(x, deleting), "Candidate deleted", true)) { dropForm(`cand-${deleting}`); setPicked((p) => p.filter((x) => x !== deleting)); } }}><p>Their resume leaves the pool and every role, with decisions and notes about them.</p></Confirm>
    </>
  );
}

/** What this person's resume evidences on one role, requirement by requirement. */
function Matched({ r, cid }: { r: Role; cid: string }) {
  const { s } = useWorkspace();
  const done = screened(r, cid);
  const rows = done ? r.run!.reqs.map((q) => ({ id: q.id, label: safeText(s, r, q.label), v: verdictOf(s, r, cid, r.run!.items[cid].find((i) => i.reqId === q.id)!) as Verdict })) : [];
  const hit = rows.filter((x) => x.v !== "none");
  return (
    <li>
      <p className="flex items-baseline justify-between gap-3 text-sm"><Link href={`${roleHref(r.id, "candidates")}&c=${cid}`} className="flex min-h-11 min-w-0 items-center break-words font-semibold underline-offset-4 hover:underline">{roleName(s, r)}</Link>{done && <span className="shrink-0 font-mono"><strong className="text-lg">{scoreOf(s, r, cid)}</strong><span className="sr-only"> score</span></span>}</p>
      {!done ? <p className="text-xs text-muted-foreground">Not screened yet</p> : (
        <ul className="flex flex-wrap gap-1">
          {hit.map((x) => <li key={x.id} className={`cell cell-${x.v} max-w-full break-words px-2 py-1 text-xs`}><span aria-hidden>{GLYPH[x.v]} </span>{x.label}<span className="sr-only">: {VERDICT_LABEL[x.v]}</span></li>)}
          {rows.length > hit.length && <li className="cell cell-none px-2 py-1 text-xs">{rows.length - hit.length} not evidenced</li>}
        </ul>
      )}
    </li>
  );
}

function Editor({ who, onClose }: { who: Candidate; onClose: () => void }) {
  const act = useAct();
  const [form, set, clear, dirty] = useStored(`cand-${who.id}`, { name: who.name, text: who.text });
  const unsaved = useUnsaved();
  return (
    <Dialog open onClose={onClose} title={`Candidate ${who.id}: name and resume`} wide>
      <Note tone="amber">This box shows who the person is. Close it before reviewing blind.</Note>
      <div className="mt-3 space-y-3">
        <Field label="Name"><LimitedInput value={form.name} limit={MAX.name} onValue={(name) => set({ name })} className={fieldCls} /></Field>
        <Field label="Resume"><LongText printId="print-edit" value={form.text} limit={MAX.resume} onValue={(text) => set({ text })} rows={10} className={fieldCls} /></Field>
      </div>
      <p className="mt-2 text-xs text-muted-foreground" role="status">{dirty ? (unsaved ? "Not saved in this browser: copy your edits before closing the tab." : "Unsaved edits are kept in this browser until you save or discard them.") : "Changing the resume means affected roles are screened and decided again."}</p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Close</Button>
        {dirty && <Button variant="outline" onClick={() => { clear(); onClose(); }}>Discard edits</Button>}
        <Button disabled={!dirty} onClick={() => { if (act((x) => editCandidate(x, who.id, form), "Candidate saved", true)) { dropForm(`cand-${who.id}`); onClose(); } }}>Save candidate</Button>
      </div>
    </Dialog>
  );
}
