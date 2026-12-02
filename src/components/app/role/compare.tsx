"use client";
import { DECISION_LABEL, nameOf, VerdictBadge } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Empty, Note } from "@/components/kit/ui";
import { ranked, scoreOf, screened, staleReason, verdictOf } from "@/lib/derive";
import { safeText } from "@/lib/exporter";
import type { Role } from "@/lib/types";

export function Compare({ r }: { r: Role }) {
  const { s } = useWorkspace();
  const list = ranked(s, r).filter((c) => screened(r, c));
  if (!r.run || !list.length) return <Empty title="Nothing to compare yet" body="Run the screen and the evidence lines up side by side here." />;
  const stale = staleReason(s, r);
  return (
    <>
      {stale && <Note tone="amber" className="mb-3">{stale} This table shows the last screen.</Note>}
      <div className="ticket max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Comparison table, scrolls sideways">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Verdict for each requirement and candidate</caption>
          <thead><tr className="border-b border-border"><th scope="col" className="min-w-44 p-3">Requirement</th>{list.map((c) => <th key={c} scope="col" className="min-w-36 p-3 align-top"><span className="block break-words">{nameOf(s.people[c], r.blind)}</span><span className="block text-xs font-normal text-muted-foreground">{scoreOf(s, r, c)} of 100 · {DECISION_LABEL[r.decisions[c]?.status ?? "undecided"]}</span></th>)}</tr></thead>
          <tbody>{r.run.reqs.map((q) => <tr key={q.id} className="border-b border-border/60"><th scope="row" className="break-words p-3 font-medium">{safeText(s, r, q.label)}<span className="kicker block">{q.kind === "must" ? "Must have" : "Nice to have"}</span></th>{list.map((c) => { const it = r.run!.items[c].find((i) => i.reqId === q.id)!; return <td key={c} className="p-3 align-top"><VerdictBadge v={verdictOf(s, r, c, it)} /></td>; })}</tr>)}</tbody>
        </table>
      </div>
    </>
  );
}
