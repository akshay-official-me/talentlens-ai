"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BiasPanel } from "@/components/app/bias-panel";
import { LimitedInput } from "@/components/app/limited";
import { LongText } from "@/components/app/long-text";
import { RoleNote } from "@/components/app/parts";
import { ReqEditor } from "@/components/app/req-editor";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Button, Card, Confirm, Field, fieldCls, PageHeader } from "@/components/kit/ui";
import { clearDraft, createRole, roleHref, setDraft } from "@/lib/actions";
import { applyFix } from "@/lib/bias";
import { allowed, emptyDraft, MAX, type Draft } from "@/lib/db";
import { SAMPLE_JOB, SAMPLE_REQS } from "@/lib/sample";
import { toRow } from "@/lib/score";

const DETAILS = [["title", "Role title", MAX.title], ["company", "Hiring company", MAX.company], ["agency", "Agency, if any", MAX.company], ["location", "Location", MAX.location]] as const;
export default function NewRole() {
  const { s } = useWorkspace();
  const act = useAct();
  const router = useRouter();
  const [asking, setAsking] = useState<"sample" | "clear" | null>(null);
  const d = s.draft;
  const locked = !allowed(s, "edit");
  const typed = JSON.stringify(d) !== JSON.stringify(emptyDraft());
  const set = (p: Partial<Draft>) => act((x) => setDraft(x, p));
  const sample = () => act((x) => setDraft(x, { title: SAMPLE_JOB.title, company: SAMPLE_JOB.company, agency: SAMPLE_JOB.agency, location: "Leeds, UK (hybrid)", jobText: SAMPLE_JOB.text, reqs: SAMPLE_REQS.map(toRow) }), "Sample filled in", true);
  const create = () => {
    let id = "";
    if (act((x) => { const r = createRole(x); id = r.id ?? ""; return r; }, "Role created")) router.push(roleHref(id));
  };
  return (
    <>
      <PageHeader title="New role" sub="Your draft is saved as you type, so a reload or the Back button loses nothing." actions={<><Button variant="outline" disabled={locked} onClick={() => (typed ? setAsking("sample") : sample())}>Fill with a sample</Button><Button variant="ghost" disabled={locked || !typed} onClick={() => setAsking("clear")}>Clear</Button></>} />
      <RoleNote need="edit" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <Card>
            <h2 className="text-xl">Details and job ad</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">{DETAILS.map(([k, label, max]) => <Field key={k} label={label}><LimitedInput disabled={locked} value={d[k]} limit={max} onValue={(v) => set({ [k]: v })} className={fieldCls} /></Field>)}</div>
            <Field label="Job ad" className="mt-3"><LongText printId="print-draft" disabled={locked} value={d.jobText} limit={MAX.job} onValue={(jobText) => set({ jobText })} rows={12} className={`${fieldCls} leading-relaxed`} /></Field>
          </Card>
          <Card>
            <h2 className="mb-1 text-xl">Requirements</h2>
            <p className="mb-3 text-xs text-muted-foreground">Name only what the job needs. Each one is looked for in every resume, and the words found are quoted back to you.</p>
            <ReqEditor rows={d.reqs} disabled={locked} onChange={(reqs) => set({ reqs })} onRemove={(reqs) => act((x) => setDraft(x, { reqs }), "Requirement removed", true)} />
          </Card>
          <Button onClick={create} disabled={locked}>Create role</Button>
        </div>
        <div className="min-w-0"><BiasPanel text={d.jobText} rules={s.rules} disabled={locked} onFix={(f) => act((x) => setDraft(x, { jobText: applyFix(x.draft.jobText, f) }), "Wording changed", true)} /></div>
      </div>
      <Confirm open={asking === "sample"} onClose={() => setAsking(null)} title="Replace your draft with the sample?" yes="Replace draft" onYes={sample}><p>What you typed in this form is replaced.</p></Confirm>
      <Confirm open={asking === "clear"} onClose={() => setAsking(null)} title="Clear this draft?" yes="Clear draft" onYes={() => act((x) => clearDraft(x), "Draft cleared", true)}><p>The details, job ad and requirements in this form are emptied.</p></Confirm>
    </>
  );
}
