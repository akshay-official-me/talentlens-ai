import { emptyState } from "@/lib/db";
import { ranked, scoreOf, verdictOf } from "@/lib/derive";
import { redact } from "@/lib/redact";
import { ensureWorkspace } from "@/lib/seed";
import type { Verdict } from "@/lib/types";

const WORD: Record<Verdict, [string, string]> = { met: ["✓", "Met"], partial: ["◐", "Partly"], none: ["○", "No"] };

/** A real fragment of the product, computed from the sample workspace: the top of the analyst role's evidence matrix. */
export function Preview() {
  const s = ensureWorkspace(emptyState());
  const r = s.roles["ro-1"];
  const list = ranked(s, r).slice(0, 5);
  const reqs = r.run!.reqs.slice(0, 5);
  const item = (c: string, q: string) => r.run!.items[c].find((i) => i.reqId === q)!;
  const quoted = reqs.map((q) => ({ q, it: item(list[0], q.id) })).find((x) => x.it.quote)!;
  return (
    <figure className="sheet mt-8 min-w-0 border-t-4 !border-t-foreground">
      <figcaption className="flex flex-wrap justify-between gap-2 border-b border-border px-4 py-2.5 text-sm"><span className="font-semibold">{r.title}</span><span className="text-muted-foreground">Sample role · blind review on · keyword matcher, not an AI model</span></figcaption>
      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 overflow-x-auto" tabIndex={0} role="region" aria-label="Sample evidence matrix, scrolls sideways">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <thead><tr><th scope="col" className="p-3 align-bottom text-xs text-muted-foreground">Candidate · score</th>{reqs.map((q) => <th key={q.id} scope="col" className="w-24 border-l border-border p-2 align-bottom text-xs font-medium leading-snug">{q.label}</th>)}</tr></thead>
            <tbody>{list.map((c) => <tr key={c} className="border-t border-border"><th scope="row" className="whitespace-nowrap px-3 py-1 font-normal"><span className="mr-3 font-mono text-lg font-semibold">{scoreOf(s, r, c)}</span>{c}</th>{reqs.map((q) => { const v = verdictOf(s, r, c, item(c, q.id)); return <td key={q.id} className="border-l border-border p-1"><span className={`cell cell-${v} flex h-11 flex-col items-center justify-center text-[11px] font-medium`}><span aria-hidden className="text-base leading-none">{WORD[v][0]}</span>{WORD[v][1]}</span></td>; })}</tr>)}</tbody>
          </table>
        </div>
        <div className="border-t border-border p-4 lg:border-l lg:border-t-0">
          <p className="kicker">Evidence · {list[0]}</p>
          <p className="mt-1 text-sm text-muted-foreground">{quoted.q.label}</p>
          <blockquote className="mt-3 break-words font-display text-lg leading-snug"><mark className="ev">“{redact(quoted.it.quote, s.people[list[0]].name)}”</mark></blockquote>
          <p className="mt-3 text-xs text-muted-foreground">{quoted.it.why}</p>
        </div>
      </div>
    </figure>
  );
}
