"use client";
import { useState } from "react";
import { RoleNote } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { useToast } from "@/components/kit/toast";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { Button, Card, Chip, Confirm, Empty, Field, fieldCls, Note, PageHeader } from "@/components/kit/ui";
import { createApiKey, revokeApiKey, setIntegration } from "@/lib/actions";
import { formatDate } from "@/lib/dates";
import { allowed, type ApiKey } from "@/lib/db";
import { download } from "@/lib/download";

const LIST = [
  { id: "Applicant tracking system", what: "Would pull applicants and push decisions. Today: paste or upload a .txt or .md resume." },
  { id: "Calendar", what: "Would offer interview slots to shortlisted people. Today: copy the interview guide." },
  { id: "Team chat", what: "Would post when a shortlist is signed off. Today: copy a share link." },
  { id: "Job boards", what: "Would publish the checked job ad. Today: copy it from the role." },
];
export default function Integrations() {
  const { s } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const admin = allowed(s, "admin");
  const [name, setName] = useState("");
  const [shown, setShown] = useState("");
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const create = () => {
    const secret = "tl_demo_" + [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (act((x) => createApiKey(x, name, secret))) { setShown(secret); setName(""); }
  };
  return (
    <>
      <PageHeader title="Integrations & API" sub="The connections below are simulated: switching one on sends nothing anywhere." />
      <RoleNote need="admin" />
      <ul className="grid gap-3 sm:grid-cols-2">
        {LIST.map((x) => { const on = !!s.integrations[x.id]; return (
          <li key={x.id}><Card className="h-full"><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg">{x.id}</h2><Chip tone={on ? "ok" : "plain"}>{on ? "Simulated: on" : "Off"}</Chip></div><p className="mt-1 text-sm text-muted-foreground">{x.what}</p>
            <Button variant="outline" className="mt-2" disabled={!admin} aria-label={`${on ? "Turn off" : "Simulate"} ${x.id}`} onClick={() => act((st) => setIntegration(st, x.id, !on), on ? "Turned off" : "Simulated connection on", true)}>{on ? "Turn off" : "Simulate connection"}</Button></Card></li>
        ); })}
      </ul>
      <section aria-labelledby="ai-h" className="mt-6 max-w-xl">
        <h2 id="ai-h" className="mb-2 text-xl">AI provider</h2>
        <AIModePanel liveText="Before anything is sent you see the exact text for the provider you pick, can edit it, and confirm. It starts as the job ad, requirements and redacted resumes." />
      </section>
      <section aria-labelledby="keys-h" className="mt-6">
        <h2 id="keys-h" className="text-xl">API keys</h2>
        <Note className="my-2">There is no public API behind this demo. Keys show how issuing and revoking would work and open nothing.</Note>
        {admin && <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); create(); }}><Field label="Key name" className="w-full max-w-xs"><input value={name} onChange={(e) => setName(e.target.value)} className={fieldCls} /></Field><Button type="submit">Create demo key</Button></form>}
        {shown && <Card className="mt-3" bar="var(--primary)"><p className="text-sm font-semibold">Copy it now. It is shown once.</p><p className="mt-1 break-all font-mono text-xs">{shown}</p><div className="mt-2 flex gap-2"><Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(shown); toast("Copied"); } catch { toast("Copy blocked. Select the key and copy it.", { bad: true }); } }}>Copy</Button><Button variant="ghost" onClick={() => setShown("")}>Hide</Button></div></Card>}
        {s.apiKeys.length === 0 ? <div className="mt-3"><Empty title="No keys yet" body="Keys you create are listed here by their first characters only." /></div> : (
          <ul className="mt-3 space-y-2">{s.apiKeys.map((k) => <li key={k.id}><Card className="flex flex-wrap items-center gap-3"><div className="min-w-0 flex-1"><p className="break-words font-semibold">{k.name}</p><p className="font-mono text-xs text-muted-foreground">{k.prefix}… · {formatDate(k.createdAt.slice(0, 10))}</p></div>{admin && <Button variant="ghost" aria-label={`Revoke ${k.name}`} onClick={() => setRevoking(k)}>Revoke</Button>}</Card></li>)}</ul>
        )}
      </section>
      <section aria-labelledby="take-h" className="mt-6">
        <h2 id="take-h" className="text-xl">Take your data</h2>
        <p className="mt-1 text-sm text-muted-foreground">A real export of everything saved in this browser, including candidate names, full resumes and notes, signed off or not.</p>
        <Button variant="outline" className="mt-2" onClick={() => download("talentlens-backup.json", JSON.stringify(s, null, 2), "application/json")}>Download JSON backup</Button>
      </section>
      <Confirm open={!!revoking} onClose={() => setRevoking(null)} title={`Revoke ${revoking?.name}?`} yes="Revoke key" onYes={() => act((x) => revokeApiKey(x, revoking!.id), "Key revoked")}><p>A revoked key cannot be brought back.</p></Confirm>
    </>
  );
}
