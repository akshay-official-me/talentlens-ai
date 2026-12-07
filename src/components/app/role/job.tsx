"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BiasPanel } from "@/components/app/bias-panel";
import { Guarded } from "@/components/app/guarded";
import { LimitedInput } from "@/components/app/limited";
import { LongText } from "@/components/app/long-text";
import { RoleNote } from "@/components/app/parts";
import { ReqEditor } from "@/components/app/req-editor";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Button, Card, Confirm, Field, fieldCls, Note } from "@/components/kit/ui";
import { deleteRole, editRole, fixWording, setJob, setReqs, type Details } from "@/lib/actions";
import { allowed, MAX } from "@/lib/db";
import { useUnsaved } from "@/lib/use-db";
import type { Role } from "@/lib/types";

const DETAILS = [["title", "Role title", MAX.title], ["company", "Hiring company", MAX.company], ["agency", "Agency, if any", MAX.company], ["location", "Location", MAX.location]] as const;
export function Job({ r }: { r: Role }) {
  const { s } = useWorkspace();
  const act = useAct();
  const unsaved = useUnsaved();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const locked = !allowed(s, "edit") || r.archived;
  return (
    <>
      <RoleNote need="edit" />
      {r.signoff && <Note tone="amber" className="no-print mb-3">This role is signed off. Any edit here withdraws that sign-off.</Note>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <Card>
            <h2 className="text-xl">Details and job ad</h2>
            <p className="mt-1 text-xs text-muted-foreground">{unsaved ? "Not saved in this browser." : "Saved as you type."} A changed job ad or requirement means running the screen again.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {DETAILS.map(([k, label, max]) => (
                <Guarded key={`${k}-${r.blind}`} r={r} label={label} value={r[k]}>
                  <Field label={label}><LimitedInput disabled={locked} value={r[k]} limit={max} onValue={(v) => act((x) => editRole(x, r.id, { [k]: v } as Details))} className={fieldCls} /></Field>
                </Guarded>
              ))}
            </div>
            <Field label="Job ad" className="mt-3"><LongText printId="print-job" disabled={locked} value={r.jobText} limit={MAX.job} onValue={(t) => act((x) => setJob(x, r.id, t))} rows={12} className={`${fieldCls} leading-relaxed`} /></Field>
          </Card>
          <Card>
            <h2 className="mb-3 text-xl">Requirements</h2>
            <ReqEditor rows={r.reqs} disabled={locked} onChange={(rows) => act((x) => setReqs(x, r.id, rows))} onRemove={(rows) => act((x) => setReqs(x, r.id, rows), "Requirement removed", true)} />
          </Card>
        </div>
        <div className="min-w-0"><BiasPanel text={r.jobText} rules={s.rules} disabled={locked} onFix={(f) => act((x) => fixWording(x, r.id, f), "Wording changed", true)} /></div>
      </div>
      {allowed(s, "admin") && (
        <div className="no-print mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">Deleting removes the job ad, requirements, screen, decisions and notes. Candidates stay in the pool.</p>
          <Button variant="ghost" className="text-signal" onClick={() => setDeleting(true)}>Delete this role…</Button>
        </div>
      )}
      <Confirm open={deleting} onClose={() => setDeleting(false)} title="Delete this role?" yes="Delete role" onYes={() => { if (act((x) => deleteRole(x, r.id), "Role deleted", true)) router.replace("/app/roles/"); }}><p>The job ad, requirements, screen, decisions, reasons and interview notes go. Candidates stay in the pool.</p></Confirm>
    </>
  );
}
