"use client";
import { useWorkspace } from "@/components/app/workspace";
import { Card, Chip, Empty, Note } from "@/components/kit/ui";
import { staleReason, reqErrors, rowReqs } from "@/lib/derive";
import { identityLeak, selectionTable, type Axis } from "@/lib/fairness";
import type { Role } from "@/lib/types";

const pct = (x: number) => `${Math.round(x * 100)}%`;
export function Fairness({ r }: { r: Role }) {
  const { s } = useWorkspace();
  const cands = r.applicants.map((c) => s.people[c]);
  const chosen = new Set(r.applicants.filter((c) => r.decisions[c]?.status === "shortlist"));
  if (!cands.length) return <Empty title="No candidates yet" body="Add candidates and make decisions to compare shortlist rates." />;
  const stale = staleReason(s, r);
  const leak = reqErrors(r).length ? null : identityLeak(cands, rowReqs(r));
  const axes: [Axis, string][] = [["gender", "By gender"], ["age", "By age band"]];
  return (
    <div className="space-y-4">
      <Note tone="amber">Group labels exist only on the fictional sample people and are never used for scoring. With groups this small, one decision swings a rate widely. This is a prompt to look closer. It proves neither fairness nor bias, and it is not a legal assessment.</Note>
      {stale && <Note tone="amber">{stale}</Note>}
      {chosen.size === 0 && <Note>No one is shortlisted yet, so every rate is zero.</Note>}
      <div className="grid gap-4 lg:grid-cols-2">
        {axes.map(([axis, title]) => {
          const t = selectionTable(cands, chosen, axis);
          return (
            <Card key={axis}>
              <h2 className="text-xl">{title}</h2>
              {t.rows.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No labelled candidates on this role. Real candidates are never given labels here.</p> : (
                <ul className="mt-3 space-y-3">{t.rows.map((g) => (
                  <li key={g.group}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold">{g.group}</span><span>{g.selected} of {g.n} shortlisted ({pct(g.rate)})</span></div>
                    <div className="meter mt-1" aria-hidden><span style={{ width: pct(g.rate) }} /></div>
                    {g.flag && <p className="mt-1"><Chip tone="amber">Below four-fifths of the highest rate ({pct(g.ratio)})</Chip></p>}
                  </li>
                ))}</ul>
              )}
              {t.leftOut > 0 && <p className="mt-2 text-xs text-muted-foreground">{t.leftOut} without a label left out.</p>}
            </Card>
          );
        })}
      </div>
      <Card>
        <h2 className="text-xl">Name-swap check on the keyword matcher</h2>
        {leak ? <p className="mt-1 text-sm">Each resume was scored as written, with another candidate’s name swapped in, and with identity removed. Largest score difference across {leak.checked}: <b>{leak.maxDelta} points</b>. This checks this matcher on these texts only, not an AI model and not other kinds of bias.</p>
          : <p className="mt-1 text-sm text-muted-foreground">Fix the requirements to run this check.</p>}
      </Card>
    </div>
  );
}
