"use client";
import Link from "next/link";
import { nameOf, roleName, SampleChip, Score, StatusChip } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Stat } from "@/components/kit/charts";
import { IconCheck } from "@/components/kit/icons";
import { Button, Card, Empty, linkCls, PageHeader } from "@/components/kit/ui";
import { dismissOnboarding, roleHref } from "@/lib/actions";
import { formatTime } from "@/lib/dates";
import { allowed, me } from "@/lib/db";
import { liveRoles, queue, statusOf } from "@/lib/derive";
import { safeText } from "@/lib/exporter";

const STEPS = [
  { id: "role", label: "Create a role from a job ad (a sample can fill it)", href: "/app/new/" },
  { id: "candidate", label: "Add a resume to the pool", href: "/app/talent/" },
  { id: "screen", label: "Run a screen", href: "/app/roles/" },
  { id: "decide", label: "Decide a candidate, with a reason", href: "/app/queue/" },
  { id: "signoff", label: "Sign off a shortlist", href: "/app/roles/" },
  { id: "export", label: "Export or share the signed shortlist", href: "/app/roles/" },
];
export default function Overview() {
  const { s, update } = useWorkspace();
  const list = liveRoles(s);
  const open = queue(s);
  const by = (x: string) => list.filter((r) => statusOf(s, r) === x).length;
  const done = STEPS.filter((x) => s.onboarding.steps[x.id]).length;
  const recent = s.audit.slice(-6).reverse();
  return (
    <>
      <PageHeader title={`Hello, ${me(s)!.name.split(" ")[0]}`} sub="Who is waiting for a decision, and which shortlists are ready to sign."
        actions={allowed(s, "edit") ? <Link href="/app/new/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">New role</Link> : undefined} />
      {!s.onboarding.dismissed && (
        <Card className="mb-5" bar="var(--primary)">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">First run: {done} of {STEPS.length} done</h2><Button variant="ghost" onClick={() => update((x) => dismissOnboarding(x).s)}>Dismiss setup</Button></div>
          <ol className="mt-1 grid sm:grid-cols-2">{STEPS.map((x, i) => (
            <li key={x.id} className="flex items-center gap-3">
              <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-foreground/40 font-mono text-[11px]">{s.onboarding.steps[x.id] ? <IconCheck width={14} height={14} /> : i + 1}</span>
              <Link href={x.href} className={`${linkCls} text-sm`}>{x.label}</Link>{s.onboarding.steps[x.id] && <span className="text-xs text-ok">Done</span>}
            </li>))}</ol>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Candidates to decide" value={open.length} sub="screened, undecided" href="/app/queue/" />
        <Stat label="Needs screening" value={by("needs screening")} sub="new or changed" href="/app/roles/?status=needs%20screening" />
        <Stat label="Ready to sign" value={by("ready to sign")} sub="all decided" href="/app/roles/?status=ready%20to%20sign" />
        <Stat label="Signed off" value={by("signed off")} sub={`of ${list.length} live roles`} href="/app/roles/?status=signed%20off" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="roles-h" className="min-w-0">
          <h2 id="roles-h" className="mb-2 text-xl">Live roles</h2>
          {list.length === 0 ? <Empty title="No roles yet" body="Paste a job ad, list what matters, and each resume is checked against it with the words quoted." action={<Link href="/app/new/" className={linkCls}>Create a role</Link>} /> : (
            <ul className="space-y-2">{list.slice(0, 5).map((r) => <li key={r.id}><Card><Link href={roleHref(r.id)} className="flex min-h-11 items-center break-words font-semibold hover:underline">{roleName(s, r)}</Link><p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><StatusChip status={statusOf(s, r)} />{r.applicants.length} candidates{r.isSample && <SampleChip />}</p></Card></li>)}</ul>
          )}
          {list.length > 5 && <Link href="/app/roles/" className={`${linkCls} mt-1 text-sm`}>See all {list.length}</Link>}
        </section>
        <section aria-labelledby="open-h" className="min-w-0">
          <h2 id="open-h" className="mb-2 text-xl">Next to decide</h2>
          {open.length === 0 ? <Empty title="Nothing to decide" body="Every screened candidate on a live role has a decision." /> : (
            <ul className="space-y-2">{open.slice(0, 4).map(({ r, cid, score }) => <li key={`${r.id}-${cid}`}><Card className="flex items-center gap-3"><Score value={score} size={48} /><div className="min-w-0"><Link href={`${roleHref(r.id, "candidates")}&c=${cid}`} className="flex min-h-11 items-center break-words font-semibold hover:underline">{nameOf(s.people[cid], r.blind)}</Link><p className="break-words text-xs text-muted-foreground">{roleName(s, r)}</p></div></Card></li>)}</ul>
          )}
        </section>
      </div>
      <section aria-labelledby="recent-h" className="mt-5">
        <h2 id="recent-h" className="mb-2 text-xl">Recent activity</h2>
        {recent.length === 0 ? <Empty title="Nothing yet" body="What you do is listed here." /> : <ol className="space-y-1">{recent.map((a) => <li key={a.id} className="break-words text-sm">{Object.hasOwn(s.roles, a.role) ? safeText(s, s.roles[a.role], a.detail) : a.detail} <span className="text-xs text-muted-foreground">· {formatTime(a.at)} · {a.actor}</span></li>)}</ol>}
        <Link href="/app/activity/" className={`${linkCls} mt-1 text-sm`}>Full log</Link>
      </section>
    </>
  );
}
