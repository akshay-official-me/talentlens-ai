"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { roleName, SampleChip, StatusChip, RoleNote } from "@/components/app/parts";
import { Candidates } from "@/components/app/role/candidates";
import { Compare } from "@/components/app/role/compare";
import { Fairness } from "@/components/app/role/fairness";
import { Job } from "@/components/app/role/job";
import { PrintReport, Shortlist } from "@/components/app/role/shortlist";
import { useScreen } from "@/components/app/use-screen";
import { useAct, useWorkspace } from "@/components/app/workspace";
import { Icon } from "@/components/kit/icons";
import { Button, Confirm, Empty, linkCls, Note } from "@/components/kit/ui";
import { archiveRoles, deleteRole, roleHref, starRole } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { allowed } from "@/lib/db";
import { statusOf } from "@/lib/derive";
import { safeText } from "@/lib/exporter";
import type { Role } from "@/lib/types";

const TABS = [["candidates", "Candidates"], ["compare", "Compare"], ["job", "Job ad & criteria"], ["fairness", "Fairness"], ["shortlist", "Shortlist & sign-off"]] as const;

export default function RolePage() {
  const { s } = useWorkspace();
  const q = useSearchParams();
  const id = q.get("id") ?? "";
  if (!Object.hasOwn(s.roles, id)) return <Empty title="Role not found" body="It may have been deleted, or the link is incomplete." action={<Link href="/app/roles/" className={linkCls}>All roles</Link>} />;
  const tab = TABS.find(([t]) => t === q.get("tab"))?.[0] ?? "candidates";
  return <RoleView key={id} r={s.roles[id]} tab={tab} />;
}

function RoleView({ r, tab }: { r: Role; tab: (typeof TABS)[number][0] }) {
  const { s } = useWorkspace();
  const act = useAct();
  const router = useRouter();
  const screening = useScreen(r.id);
  const [asking, setAsking] = useState<"archive" | "delete" | null>(null);
  const name = roleName(s, r);
  return (
    <>
      <div className="no-print">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <h1 className="break-words text-3xl">{name}</h1>
            <p className="mt-1 break-words text-sm text-muted-foreground">{[r.company, r.agency && `via ${r.agency}`, r.location].filter(Boolean).map((x) => safeText(s, r, String(x))).join(" · ")}</p>
            <p className="mt-2 flex flex-wrap gap-2"><StatusChip status={statusOf(s, r)} />{r.isSample && <SampleChip />}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={!allowed(s, "edit")} aria-pressed={r.starred} aria-label={r.starred ? "Unstar role" : "Star role"} onClick={() => act((x) => starRole(x, r.id, !r.starred))}><Icon name="star" filled={r.starred} /></Button>
            {allowed(s, "decide") && <Button variant="outline" onClick={() => (r.archived || !r.signoff ? act((x) => archiveRoles(x, [r.id], !r.archived), r.archived ? "Restored" : "Archived", true) : setAsking("archive"))}><Icon name="archive" />{r.archived ? "Restore" : "Archive"}</Button>}
            {allowed(s, "admin") && <Button variant="ghost" onClick={() => setAsking("delete")}>Delete</Button>}
          </div>
        </div>
        {r.archived && <Note tone="amber" className="mb-3">Archived roles are read-only. Restore it to change it; a restored role needs a fresh sign-off.</Note>}
        <nav aria-label="Role sections" className="mb-5 flex flex-wrap gap-1 border-b border-border">
          {TABS.map(([t, label]) => <Link key={t} href={roleHref(r.id, t)} aria-current={t === tab ? "page" : undefined} scroll={false} className={cn("flex min-h-11 items-center rounded-t-lg border-b-[3px] px-3 text-sm", t === tab ? "border-primary font-semibold" : "border-transparent hover:bg-muted")}>{label}</Link>)}
        </nav>
        {(tab === "candidates" || tab === "shortlist") && <RoleNote need="decide" />}
        {tab === "candidates" && <Candidates r={r} screening={screening} />}
        {tab === "compare" && <Compare r={r} />}
        {tab === "job" && <Job r={r} />}
        {tab === "fairness" && <Fairness r={r} />}
      </div>
      {tab === "shortlist" && <Shortlist r={r} />}
      <PrintReport r={r} />
      <Confirm open={asking === "archive"} onClose={() => setAsking(null)} title="Archive a signed-off role?" yes="Archive" onYes={() => act((x) => archiveRoles(x, [r.id], true), "Archived", true)}><p>Archiving withdraws the sign-off for good. Restoring it, or undoing, needs a fresh sign-off.</p></Confirm>
      <Confirm open={asking === "delete"} onClose={() => setAsking(null)} title="Delete this role?" yes="Delete role" onYes={() => { if (act((x) => deleteRole(x, r.id), "Role deleted", true)) router.replace("/app/roles/"); }}><p>The job ad, requirements, screen, decisions, reasons and interview notes go. Candidates stay in the pool.</p></Confirm>
    </>
  );
}
