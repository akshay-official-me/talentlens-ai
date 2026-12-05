"use client";
import { useState } from "react";
import { DECISION_LABEL, roleName, VERDICT_LABEL } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Bars, Fig, Legend } from "@/components/kit/charts";
import Link from "next/link";
import { roleHref } from "@/lib/actions";
import { Empty, Field, fieldCls, PageHeader } from "@/components/kit/ui";
import { STATUSES, VERDICTS } from "@/lib/db";
import { liveRoles, scoreOf, screened, statusOf, verdictOf, type RoleStatus } from "@/lib/derive";
import { safeText } from "@/lib/exporter";

const PIPELINE: [RoleStatus, string][] = [["needs screening", "Needs screening"], ["needs decisions", "Needs decisions"], ["ready to sign", "Ready to sign"], ["signed off", "Signed off"]];
const BANDS: [string, number, number][] = [["0–24", 0, 24], ["25–49", 25, 49], ["50–74", 50, 74], ["75–100", 75, 100]];
export default function Analytics() {
  const { s } = useWorkspace();
  const [pick, setPick] = useState("");
  const live = liveRoles(s);
  const withRun = live.filter((r) => r.run && r.applicants.length);
  const role = withRun.find((r) => r.id === pick) ?? withRun[0];
  const pairs = live.flatMap((r) => r.applicants.map((cid) => ({ r, cid })));
  const done = pairs.filter((p) => screened(p.r, p.cid));
  const decisions = STATUSES.map((x) => ({ label: DECISION_LABEL[x], n: pairs.filter((p) => (p.r.decisions[p.cid]?.status ?? "undecided") === x).length }));
  const bands = BANDS.map(([label, lo, hi]) => ({ label, n: done.filter((p) => { const v = scoreOf(s, p.r, p.cid); return v >= lo && v <= hi; }).length }));
  const reqs = role ? role.run!.reqs.map((q) => ({ label: safeText(s, role, q.label), parts: VERDICTS.map((v) => role.applicants.filter((c) => screened(role, c)).filter((c) => verdictOf(s, role, c, role.run!.items[c].find((i) => i.reqId === q.id)!) === v).length) })) : [];
  const rows = (list: { label: string; n: number }[]) => list.map((x) => ({ label: x.label, parts: [x.n] }));
  const table = (head: string, list: { label: string; n: number }[]) => ({ head: [head, "Count"], rows: list.map((x) => [x.label, x.n]) });
  return (
    <>
      <PageHeader title="Analytics" sub="Counted from the live roles saved in this browser, sample data included." />
      {live.length === 0 ? <Empty title="Nothing to chart" body="Create a role to see figures here." /> : (
        <>
          <p className="mb-4 text-sm text-muted-foreground">{live.length} live roles · {pairs.length} applications · {done.length} screened · {decisions[1].n} shortlisted</p>
          <section aria-labelledby="pipe-h">
            <h2 id="pipe-h" className="mb-2 text-xl font-bold">Role pipeline</h2>
            <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{PIPELINE.map(([key, label], i) => { const at = live.filter((r) => statusOf(s, r) === key); return (
              <li key={key} className="sheet min-w-0 border-t-4 !border-t-primary p-3">
                <h3 className="flex items-baseline justify-between gap-2 text-sm font-semibold"><span><span aria-hidden className="mr-1.5 font-mono text-muted-foreground">{i + 1}</span>{label}</span><span className="font-mono text-2xl">{at.length}</span></h3>
                {at.length === 0 ? <p className="mt-1 text-xs text-muted-foreground">No roles here.</p> : <ul className="mt-1">{at.map((r) => <li key={r.id} className="border-t border-border"><Link href={roleHref(r.id)} className="flex min-h-11 items-center justify-between gap-2 text-sm hover:underline"><span className="min-w-0 break-words">{roleName(s, r)}</span><span className="shrink-0 font-mono text-xs text-muted-foreground">{r.applicants.length}<span className="sr-only"> candidates</span></span></Link></li>)}</ul>}
              </li>
            ); })}</ol>
          </section>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Fig title="Decisions" note="Across every candidate on a live role." table={table("Decision", decisions)}><Bars label="Decisions" rows={rows(decisions)} /></Fig>
            <Fig title="Fit scores" note="How much of each role’s list is evidenced. Not a measure of a person." table={table("Score", bands)}><Bars label="Fit scores" rows={rows(bands)} /></Fig>
            {role && (
              <Fig wide title="Evidence by requirement" table={{ head: ["Requirement", ...VERDICTS.map((v) => VERDICT_LABEL[v])], rows: reqs.map((x) => [x.label, ...x.parts]) }}>
                <Field label="Role" className="mb-3"><select value={role.id} onChange={(e) => setPick(e.target.value)} className={fieldCls}>{withRun.map((r) => <option key={r.id} value={r.id}>{roleName(s, r)}</option>)}</select></Field>
                <Legend names={VERDICTS.map((v) => VERDICT_LABEL[v])} />
                <Bars share label="Verdicts by requirement" rows={reqs} />
              </Fig>
            )}
          </div>
        </>
      )}
    </>
  );
}
