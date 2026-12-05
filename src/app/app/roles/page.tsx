"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Strip } from "@/components/app/matrix";
import { nameOf, RoleNote, roleName, SampleChip, StatusChip } from "@/components/app/parts";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Icon, IconTrash } from "@/components/kit/icons";
import { Button, Card, Confirm, Empty, Field, fieldCls, linkCls, PageHeader } from "@/components/kit/ui";
import { archiveRoles, deleteRole, roleHref, starRole } from "@/lib/actions";
import { formatDate } from "@/lib/dates";
import { allowed } from "@/lib/db";
import { ranked, screened, statusOf, type RoleStatus } from "@/lib/derive";
import { safeText } from "@/lib/exporter";
import type { Role } from "@/lib/types";

const STATUS: RoleStatus[] = ["needs screening", "needs decisions", "ready to sign", "signed off", "archived"];
export default function Roles() {
  const { s } = useWorkspace();
  const act = useAct();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(useSearchParams().get("status") ?? "");
  const [sort, setSort] = useState("newest");
  const [picked, setPicked] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const [archiving, setArchiving] = useState(false);
  const all = s.order.map((id) => s.roles[id]).filter(Boolean);
  // Search only reads what is on screen, so a hidden name cannot be confirmed by searching for it.
  const text = (r: Role) => [r.title, r.company, r.agency, r.location].map((x) => safeText(s, r, x)).join(" ").toLowerCase();
  const list = all
    .filter((r) => (status ? statusOf(s, r) === status : !r.archived) && (!q.trim() || text(r).includes(q.trim().toLowerCase())))
    .sort((a, b) => Number(b.starred) - Number(a.starred) || (sort === "title" ? roleName(s, a).localeCompare(roleName(s, b)) : sort === "candidates" ? b.applicants.length - a.applicants.length : 0));
  const chosen = list.filter((r) => picked.includes(r.id));
  const restoring = status === "archived";
  const move = () => { if (act((x) => archiveRoles(x, chosen.map((r) => r.id), !restoring), restoring ? "Restored" : "Archived", true)) setPicked([]); };
  const decide = allowed(s, "decide");
  return (
    <>
      <PageHeader title="Roles" sub="One job ad, its criteria, its candidates and its shortlist." actions={allowed(s, "edit") ? <Link href="/app/new/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">New role</Link> : undefined} />
      <RoleNote need="edit" />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Search"><input data-search type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, company or place" className={fieldCls} /></Field>
        <Field label="Status"><select value={status} onChange={(e) => { setStatus(e.target.value); setPicked([]); }} className={fieldCls}><option value="">All live roles</option>{STATUS.map((x) => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}</select></Field>
        <Field label="Sort"><select value={sort} onChange={(e) => setSort(e.target.value)} className={fieldCls}><option value="newest">Newest first</option><option value="title">Title</option><option value="candidates">Most candidates</option></select></Field>
      </div>
      <p className="mt-2 text-xs text-muted-foreground" role="status">{list.length} of {all.length} roles{chosen.length ? ` · ${chosen.length} selected` : ""}</p>
      {decide && list.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-2 pr-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={chosen.length === list.length} onChange={(e) => setPicked(e.target.checked ? list.map((r) => r.id) : [])} />Select all shown</label>
          {chosen.length > 0 && <Button variant="outline" onClick={() => (!restoring && chosen.some((r) => r.signoff) ? setArchiving(true) : move())}>{restoring ? "Restore" : "Archive"} {chosen.length}</Button>}
        </div>
      )}
      {list.length === 0 ? <div className="mt-3"><Empty title={all.length ? "No roles match" : "No roles yet"} body={all.length ? "Try other words or statuses." : "Create a role to start screening."} action={all.length ? <Button variant="outline" onClick={() => { setQ(""); setStatus(""); }}>Clear filters</Button> : <Link href="/app/new/" className={linkCls}>Create a role</Link>} /></div> : (
        <ul className="ledger mt-2">{list.map((r) => { const name = roleName(s, r); return (
          <li key={r.id}><Card className="flex flex-wrap items-start gap-2" bar={r.starred ? "var(--accent)" : undefined}>
            {decide && <label className="flex h-11 w-11 shrink-0 items-center justify-center"><input type="checkbox" className="h-5 w-5" checked={picked.includes(r.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id)))} /><span className="sr-only">Select {name}</span></label>}
            <div className="min-w-0 flex-1 basis-40">
              <Link href={roleHref(r.id)} className="flex min-h-11 items-center break-words font-display text-lg font-bold underline-offset-4 hover:underline">{name}</Link>
              <p className="break-words text-xs text-muted-foreground">{[r.company, r.location].filter(Boolean).map((x) => safeText(s, r, x)).join(" · ")}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><StatusChip status={statusOf(s, r)} />{r.applicants.length} candidates · {formatDate(r.createdAt.slice(0, 10))}{r.isSample && <SampleChip />}</p>
            </div>
            {r.applicants.some((c) => screened(r, c)) && (
              <ul aria-label={`Top candidates for ${name}`} className="w-full space-y-1 sm:w-auto sm:min-w-80">{ranked(s, r).filter((c) => screened(r, c)).slice(0, 3).map((c) => <li key={c} className="flex items-center justify-between gap-3 text-xs"><span className="min-w-0 break-words">{nameOf(s.people[c], r.blind)}</span><Strip r={r} cid={c} /></li>)}</ul>
            )}
            <div className="flex gap-1">
              <Button variant="ghost" disabled={!allowed(s, "edit")} aria-pressed={r.starred} aria-label={`${r.starred ? "Unstar" : "Star"} ${name}`} onClick={() => act((x) => starRole(x, r.id, !r.starred))}><Icon name="star" filled={r.starred} /></Button>
              {allowed(s, "admin") && <Button variant="ghost" aria-label={`Delete ${name}`} onClick={() => setDeleting(r)}><IconTrash /></Button>}
            </div>
          </Card></li>
        ); })}</ul>
      )}
      <Confirm open={archiving} onClose={() => setArchiving(false)} title="Archive signed-off roles?" yes="Archive" onYes={move}><p>Archiving withdraws a sign-off for good. Restoring, or undoing, needs a fresh sign-off.</p></Confirm>
      <Confirm open={!!deleting} onClose={() => setDeleting(null)} title="Delete this role?" yes="Delete role" onYes={() => act((x) => deleteRole(x, deleting!.id), "Role deleted", true)}><p>“{deleting && roleName(s, deleting)}”, its screen, decisions, reasons and interview notes go. Candidates stay in the pool.</p></Confirm>
    </>
  );
}
