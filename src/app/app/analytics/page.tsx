"use client";
import { useState } from "react";
import { DECISION_LABEL, roleName, VERDICT_LABEL } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Bars, Fig, Legend, Stat } from "@/components/kit/charts";
import { Empty, Field, fieldCls, PageHeader } from "@/components/kit/ui";
import { STATUSES, VERDICTS } from "@/lib/db";
import { liveRoles, scoreOf, screened, statusOf, verdictOf, type RoleStatus } from "@/lib/derive";
import { safeText } from "@/lib/exporter";

const ROLE_STATUS: RoleStatus[] = ["needs screening", "needs decisions", "ready to sign", "signed off"];
const BANDS: [string, number, number][] = [["0–24", 0, 24], ["25–49", 25, 49], ["50–74", 50, 74], ["75–100", 75, 100]];
export default function Analytics() {
  const { s } = useWorkspace();
  const [pick, setPick] = useState("");
  const live = liveRoles(s);
  const withRun = live.filter((r) => r.run && r.applicants.length);
  const role = withRun.find((r) => r.id === pick) ?? withRun[0];
  const pairs = live.flatMap((r) => r.applicants.map((cid) => ({ r, cid })));
  const done = pairs.filter((p) => screened(p.r, p.cid));
  const status = ROLE_STATUS.map((x) => ({ label: x, n: live.filter((r) => statusOf(s, r) === x).length }));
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
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Live roles" value={live.length} />
            <Stat label="Applications" value={pairs.length} />
            <Stat label="Screened" value={done.length} />
            <Stat label="Shortlisted" value={decisions[1].n} />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Fig title="Roles by status" table={table("Status", status)}><Bars label="Roles by status" rows={rows(status)} /></Fig>
            <Fig title="Decisions" note="Across every candidate on a live role." table={table("Decision", decisions)}><Bars label="Decisions" rows={rows(decisions)} /></Fig>
            <Fig title="Fit scores" note="How much of each role’s list is evidenced. Not a measure of a person." table={table("Score", bands)}><Bars label="Fit scores" rows={rows(bands)} /></Fig>
            {role && (
              <Fig title="Evidence by requirement" table={{ head: ["Requirement", ...VERDICTS.map((v) => VERDICT_LABEL[v])], rows: reqs.map((x) => [x.label, ...x.parts]) }}>
                <Field label="Role" className="mb-3"><select value={role.id} onChange={(e) => setPick(e.target.value)} className={fieldCls}>{withRun.map((r) => <option key={r.id} value={r.id}>{roleName(s, r)}</option>)}</select></Field>
                <Legend names={VERDICTS.map((v) => VERDICT_LABEL[v])} />
                <Bars label="Verdicts by requirement" rows={reqs} />
              </Fig>
            )}
          </div>
        </>
      )}
    </>
  );
}
