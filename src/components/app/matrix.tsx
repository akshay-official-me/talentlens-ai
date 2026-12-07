"use client";
import Link from "next/link";
import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { DECISION_LABEL, DecisionChip, nameOf, VERDICT_LABEL, VerdictBadge } from "@/components/app/parts";
import { useWorkspace } from "@/components/app/workspace";
import { Empty, linkCls, Note } from "@/components/kit/ui";
import { roleHref } from "@/lib/actions";
import { cn } from "@/lib/cn";
import { ranked, scoreOf, screened, staleReason, verdictOf } from "@/lib/derive";
import { safeText } from "@/lib/exporter";
import { redact } from "@/lib/redact";
import { confidenceLabel, type Role, type Verdict } from "@/lib/types";

export const GLYPH: Record<Verdict, string> = { met: "✓", partial: "◐", none: "○" };
const SHORT: Record<Verdict, string> = { met: "Met", partial: "Partly", none: "No" };

/** One square per requirement, in the role's order: a candidate's row of the matrix in miniature. */
export function Strip({ r, cid }: { r: Role; cid: string }) {
  const { s } = useWorkspace();
  if (!screened(r, cid)) return <span className="text-xs text-muted-foreground">Not screened yet</span>;
  const v = r.run!.reqs.map((q) => ({ q, v: verdictOf(s, r, cid, r.run!.items[cid].find((i) => i.reqId === q.id)!) }));
  const n = (x: Verdict) => v.filter((y) => y.v === x).length;
  return (
    <span role="img" aria-label={`${n("met")} of ${v.length} requirements met, ${n("partial")} partly`} className="inline-flex flex-wrap gap-1">
      {v.map(({ q, v }) => <span key={q.id} aria-hidden title={`${safeText(s, r, q.label)}: ${VERDICT_LABEL[v]}`} className={`cell cell-${v} flex h-6 w-6 items-center justify-center rounded text-xs`}>{GLYPH[v]}</span>)}
    </span>
  );
}

type Pick = { cid: string; rid: string };

/** The product's work object: every candidate against every requirement, with the quoted evidence behind the selected cell. */
export function Matrix({ r }: { r: Role }) {
  const { s } = useWorkspace();
  const [pick, setPick] = useState<Pick | null>(null);
  const list = ranked(s, r).filter((c) => screened(r, c));
  if (!r.run || !list.length) return <Empty title={r.applicants.length ? "Not screened yet" : "No candidates on this role"} body={r.applicants.length ? "Run the screen and every requirement lines up against every candidate, with the resume line behind it." : "Add people from the pool, then run the screen."} action={<Link href={roleHref(r.id)} className={linkCls}>{r.applicants.length ? "Open the role to screen" : "Add candidates"}</Link>} />;
  const reqs = r.run.reqs;
  const sel: Pick = pick && list.includes(pick.cid) && reqs.some((q) => q.id === pick.rid) ? pick : { cid: list[0], rid: reqs[0].id };
  const item = (cid: string, rid: string) => r.run!.items[cid].find((i) => i.reqId === rid)!;
  const verdict = (cid: string, rid: string) => verdictOf(s, r, cid, item(cid, rid));
  const name = (cid: string) => nameOf(s.people[cid], r.blind);
  const label = (rid: string) => safeText(s, r, reqs.find((q) => q.id === rid)!.label);
  const stale = staleReason(s, r);
  const status = (cid: string) => r.decisions[cid]?.status ?? "undecided";
  // Arrow keys walk the grid, and the evidence follows.
  const walk = (e: KeyboardEvent, row: number, col: number) => {
    const d: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const step = d[e.key];
    if (!step) return;
    const to = e.currentTarget.closest("table")?.querySelector<HTMLButtonElement>(`[data-at="${row + step[0]}-${col + step[1]}"]`);
    if (to) { e.preventDefault(); to.focus(); to.click(); }
  };
  const cell = (cid: string, rid: string, word: string, cls: string, row: number, col: number, keys?: boolean) => {
    const v = verdict(cid, rid), on = sel.cid === cid && sel.rid === rid;
    return (
      <button type="button" onClick={() => setPick({ cid, rid })} onKeyDown={keys ? (e) => walk(e, row, col) : undefined} data-at={keys ? `${row}-${col}` : undefined} style={{ "--i": row + col } as CSSProperties} aria-pressed={on} aria-label={`${name(cid)}, ${label(rid)}: ${VERDICT_LABEL[v]}`} className={cn(`cell cell-${v} cell-in`, on && "cell-on", cls)}>
        <span aria-hidden className="text-base leading-none">{GLYPH[v]}</span>{word !== "-" && <span aria-hidden className="min-w-0 break-words text-[11px] font-medium leading-tight">{word || SHORT[v]}</span>}
      </button>
    );
  };
  const who = s.people[sel.cid], it = item(sel.cid, sel.rid);
  // On a phone the matrix keeps its columns, each headed by the requirement's own words. Past seven they stop fitting, so each square names itself.
  const short = (rid: string) => label(rid).replace(/\s*\([^)]*\)/g, "").trim();
  const columns = reqs.length <= 7;
  const grid = { gridTemplateColumns: `repeat(${columns ? reqs.length : 2}, minmax(0, 1fr))` };
  const evidence = (
    <div key={`${sel.cid}-${sel.rid}`} className="rise">
      <p className="kicker">Selected evidence</p>
      <p className="mt-2 break-words font-semibold">{name(sel.cid)}</p>
      <p className="break-words text-sm text-muted-foreground">{label(sel.rid)}</p>
      <p className="mt-2"><VerdictBadge v={verdict(sel.cid, sel.rid)} /></p>
      {it.quote ? <blockquote className="mt-3 break-words font-display text-lg leading-snug"><mark className="ev">“{redact(it.quote, who.name)}”</mark></blockquote> : <p className="mt-3 text-sm">No line in the resume evidences this.</p>}
      <p className="mt-2 break-words text-xs text-muted-foreground">{safeText(s, r, it.why)}</p>
      {confidenceLabel(it) && <p className="mt-1 text-xs text-muted-foreground">{confidenceLabel(it)}</p>}
      <Link href={`${roleHref(r.id, "candidates")}&c=${sel.cid}`} className="mt-3 flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-center text-sm font-semibold text-primary-foreground hover:opacity-85">{status(sel.cid) === "undecided" ? "Review and decide" : "Open the review"}</Link>
    </div>
  );
  return (
    <>
      {stale && <Note tone="amber" className="mb-3">{stale} This matrix shows the last screen.</Note>}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="sheet hidden max-w-full overflow-x-auto md:block" tabIndex={0} role="region" aria-label="Evidence matrix, scrolls sideways">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Each candidate against each requirement. Choose a cell to read the evidence.</caption>
            <thead><tr>
              <th scope="col" className="sticky left-0 z-10 min-w-56 bg-card p-3 align-bottom"><span className="kicker">Candidate · score</span></th>
              {reqs.map((q) => <th key={q.id} scope="col" className={cn("min-w-24 border-l border-t-4 border-l-border p-2 align-bottom font-medium transition-colors", sel.rid === q.id ? "border-t-primary bg-muted" : "border-t-transparent")}><span className="line-clamp-4 break-words text-xs leading-snug" title={label(q.id)}>{label(q.id)}</span><span className="kicker mt-1 block !text-[10px]">{q.kind === "must" ? "Must" : "Nice"}</span></th>)}
            </tr></thead>
            <tbody>{list.map((c, row) => (
              <tr key={c} className="border-t border-border">
                <th scope="row" className={cn("sticky left-0 z-10 px-3 py-1.5 font-normal transition-colors", sel.cid === c ? "bg-muted" : "bg-card")}>
                  <Link href={`${roleHref(r.id, "candidates")}&c=${c}`} className="flex min-h-11 items-center gap-3"><span className="w-9 shrink-0 font-mono text-lg font-semibold tabular-nums">{scoreOf(s, r, c)}<span aria-hidden className="block h-1 rounded-full bg-muted"><span className="bar block h-1 rounded-full bg-primary" style={{ width: `${scoreOf(s, r, c)}%` }} /></span></span><span className="min-w-0"><span className="block break-words font-semibold underline-offset-4 hover:underline">{name(c)}</span><span className="block text-xs text-muted-foreground">{DECISION_LABEL[status(c)]}</span></span></Link>
                </th>
                {reqs.map((q, col) => <td key={q.id} className="border-l border-border p-1">{cell(c, q.id, "", "flex h-12 w-full min-w-11 flex-col items-center justify-center gap-0.5", row, col, true)}</td>)}
              </tr>
            ))}</tbody>
            <tfoot><tr className="border-t-2 border-foreground/60">
              <th scope="row" className="sticky left-0 z-10 bg-card px-3 py-2"><span className="kicker">Met by</span></th>
              {reqs.map((q) => <td key={q.id} className="border-l border-border p-2 text-center font-mono text-xs">{list.filter((c) => verdict(c, q.id) === "met").length}/{list.length}</td>)}
            </tr></tfoot>
          </table>
        </div>
        <div className="md:hidden">
          {columns && (
            <div className="sticky top-14 z-10 grid border-b-2 border-foreground bg-background px-px pt-2" style={grid} aria-hidden>
              {reqs.map((q) => (
                <span key={q.id} className={cn("flex flex-col items-center justify-end gap-1 pb-1.5", sel.rid === q.id && pick && "bg-muted")}>
                  <span className="max-h-32 min-h-24 overflow-hidden text-[11px] font-medium leading-[1.15] [writing-mode:vertical-rl] [transform:rotate(180deg)]">{short(q.id)}</span>
                  <span className={cn("h-1 w-5 rounded-full", q.kind === "must" ? "bg-foreground" : "bg-border")} />
                </span>
              ))}
            </div>
          )}
          {columns && <p className="mt-1.5 text-xs text-muted-foreground">Dark tick under a name: must have. Tap a square to read the line behind it.</p>}
          <ul className="mt-2 space-y-2">{list.map((c, row) => (
            <li key={c} className="sheet pb-px">
              <Link href={`${roleHref(r.id, "candidates")}&c=${c}`} className="flex min-h-11 items-center gap-3 px-2"><span className="font-mono text-lg font-semibold">{scoreOf(s, r, c)}</span><span className="min-w-0 flex-1 break-words font-semibold">{name(c)}</span><DecisionChip d={status(c)} /></Link>
              <div className="grid" style={grid}>{reqs.map((q, i) => <span key={q.id} className="p-px">{cell(c, q.id, columns ? "-" : short(q.id), cn("flex w-full min-w-11 items-center justify-center", columns ? "h-11" : "h-full min-h-11 gap-2 px-2 py-1 text-left"), row, i)}</span>)}</div>
              {pick?.cid === c && <div className="mx-2 mb-2 mt-3 border-t border-border pt-3" role="region" aria-label="Selected evidence">{evidence}</div>}
            </li>
          ))}</ul>
        </div>
        <aside className="sheet hidden p-4 md:block xl:sticky xl:top-16" aria-label="Selected evidence" aria-live="polite">{evidence}</aside>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span>✓ Met</span><span>◐ Partly evidenced</span><span>○ Not evidenced</span><span>A score is how much of your list is evidenced, not a measure of a person.</span></p>
    </>
  );
}
