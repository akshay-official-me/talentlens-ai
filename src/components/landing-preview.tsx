"use client";
import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { emptyState } from "@/lib/db";
import { ranked, scoreOf, verdictOf } from "@/lib/derive";
import { redact } from "@/lib/redact";
import { ensureWorkspace } from "@/lib/seed";
import type { Verdict } from "@/lib/types";

const WORD: Record<Verdict, [string, string]> = { met: ["✓", "Met"], partial: ["◐", "Partly"], none: ["○", "No"] };
/** On a phone only the first three requirements fit without sideways scrolling. */
const narrow = (i: number) => (i > 2 ? "hidden sm:table-cell" : "");

/** A working fragment of the product, computed from the sample workspace: part of the analyst role's evidence matrix. */
export function Preview() {
  const [s] = useState(() => ensureWorkspace(emptyState()));
  const r = s.roles["ro-1"];
  const all = ranked(s, r);
  const list = [0, 2, 5, 6, 7].map((i) => all[i]);
  const reqs = r.run!.reqs.slice(0, 5);
  const [pick, setPick] = useState({ c: list[3], q: reqs[1].id });
  const item = (c: string, q: string) => r.run!.items[c].find((i) => i.reqId === q)!;
  const it = item(pick.c, pick.q);
  const q = reqs.find((x) => x.id === pick.q)!;
  return (
    <figure className="sheet mt-8 min-w-0 border-t-4 !border-t-foreground">
      <figcaption className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2.5 text-sm"><span className="font-semibold">{r.title}</span><span className="text-muted-foreground">Try it: pick any square · sample role, blind review on · keyword matcher, not an AI model</span></figcaption>
      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <thead><tr><th scope="col" className="w-20 p-2 align-bottom text-xs text-muted-foreground sm:w-36 sm:p-3">Candidate · score</th>{reqs.map((x, i) => <th key={x.id} scope="col" className={cn("break-words border-l border-t-4 border-l-border px-1 py-2 align-bottom text-[11px] sm:px-2 sm:text-xs font-medium leading-snug transition-colors", pick.q === x.id ? "border-t-primary bg-muted" : "border-t-transparent", narrow(i))}>{x.label}</th>)}</tr></thead>
            <tbody>{list.map((c, row) => (
              <tr key={c} className="border-t border-border">
                <th scope="row" className={cn("whitespace-nowrap px-2 py-1 font-normal transition-colors sm:px-3", pick.c === c && "bg-muted")}><span className="mr-2 font-mono text-lg font-semibold tabular-nums sm:mr-3">{scoreOf(s, r, c)}</span><span className="text-xs sm:text-sm">{c}</span></th>
                {reqs.map((x, col) => { const v = verdictOf(s, r, c, item(c, x.id)); const on = pick.c === c && pick.q === x.id; return (
                  <td key={x.id} className={cn("border-l border-border p-1", narrow(col))}>
                    <button type="button" onClick={() => setPick({ c, q: x.id })} aria-pressed={on} aria-label={`${c}, ${x.label}: ${WORD[v][1]}`} style={{ "--i": row + col } as CSSProperties} className={cn(`cell cell-${v} cell-in flex h-12 w-full flex-col items-center justify-center text-[11px] font-medium`, on && "cell-on")}><span aria-hidden className="text-base leading-none">{WORD[v][0]}</span><span aria-hidden>{WORD[v][1]}</span></button>
                  </td>
                ); })}
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="min-h-52 border-t border-border p-4 lg:border-l lg:border-t-0" aria-live="polite">
          <div key={`${pick.c}-${pick.q}`} className="rise">
            <p className="kicker">Evidence · {pick.c}</p>
            <p className="mt-1 text-sm text-muted-foreground">{q.label}</p>
            {it.quote ? <blockquote className="mt-3 break-words font-display text-lg leading-snug"><mark className="ev">“{redact(it.quote, s.people[pick.c].name)}”</mark></blockquote> : <p className="mt-3 font-display text-lg leading-snug">No line in the resume evidences this.</p>}
            <p className="mt-3 break-words text-xs text-muted-foreground">{it.why}</p>
          </div>
        </div>
      </div>
    </figure>
  );
}

const SAMPLE_NAME = "Jordan Avery Quill";
const SAMPLE = `${SAMPLE_NAME}
jordan.quill@example.test · +44 20 7946 0958
Date of birth: 14 March 1991
Operations analyst. Built weekly SQL reporting for 6 freight depots and cut manual reconciliation from 2 days to 3 hours.`;

/** Before and after of blind review, produced by the same redaction rules the app uses. */
export function BlindDemo() {
  const [blind, setBlind] = useState(true);
  // Neighbouring name covers are drawn as one bar.
  const text = blind ? redact(SAMPLE, SAMPLE_NAME).replace(/\[name\](?:[ \t]+\[name\])+/g, "[name]") : SAMPLE;
  return (
    <section aria-labelledby="blind-h" className="mt-16 grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-center">
      <div>
        <h2 id="blind-h" className="text-3xl font-bold">Judge the work, not the person</h2>
        <p className="mt-3 text-muted-foreground">Blind review covers identity with pattern rules and leaves the evidence readable. Switch it to see the difference on a made-up resume.</p>
        <button type="button" role="switch" aria-checked={blind} onClick={() => setBlind(!blind)} className="mt-4 inline-flex min-h-11 items-center gap-3 rounded-full border border-foreground/30 bg-card pl-2 pr-5 text-sm font-semibold">
          <span aria-hidden className={cn("flex h-7 w-12 items-center rounded-full p-1 transition-colors", blind ? "bg-primary" : "bg-muted")}><span className={cn("h-5 w-5 rounded-full bg-card shadow transition-transform", blind && "translate-x-5")} /></span>
          Blind review {blind ? "on" : "off"}
        </button>
      </div>
      <div className="sheet min-w-0 -rotate-[0.6deg] border-t-4 !border-t-primary p-5 shadow-[0_18px_40px_-24px_rgba(29,20,32,0.45)] sm:p-7">
        <p className="kicker mb-3">Fictional resume · {blind ? "what the reviewer sees" : "as submitted"}</p>
        <p className="whitespace-pre-wrap break-words font-mono text-[13px] leading-7">
          {text.split(/(\[[^\]]+\])/).map((part, i) => (/^\[[^\]]+\]$/.test(part) ? <span key={i} className="pii">{part.slice(1, -1)}</span> : <span key={i}>{part}</span>))}
        </p>
      </div>
    </section>
  );
}

const INK = "var(--foreground)", HI = "var(--accent)", PL = "var(--primary)";
/** Four small drawings in the product's own vocabulary: ruled sheets, cells and a marked line. */
export function StepArt({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 120 64" aria-hidden focusable="false" className="h-16 w-[7.5rem]" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {n === 0 && <><path d="M8 4h58l14 14v42H8z" /><path d="M66 4v14h14" /><path d="M18 22h34M18 46h42M18 54h26" opacity=".5" /><rect x="16" y="29" width="48" height="10" fill={HI} opacity=".35" stroke="none" /><path d="M18 34h42" /><path d="M92 42l18-18 7 7-18 18-9 2z" stroke={PL} /></>}
      {n === 1 && <><path d="M28 4h52v44H28z" opacity=".35" /><path d="M20 10h52v44H20z" opacity=".6" /><path d="M12 16h52v44H12z" fill="var(--card)" /><circle cx="24" cy="28" r="5" fill={INK} /><path d="M34 26h20M34 32h14" strokeWidth="4" /><path d="M20 42h36M20 50h28" opacity=".5" /><path d="M98 24v20M88 34h20" stroke={PL} strokeWidth="2.5" /></>}
      {n === 2 && <>{[0, 1, 2].map((y) => [0, 1, 2, 3, 4].map((x) => { const k = (x * 2 + y * 3) % 5; return <rect key={`${x}${y}`} x={8 + x * 22} y={4 + y * 20} width="18" height="16" rx="3" fill={k < 3 ? PL : k === 3 ? HI : "none"} stroke={k > 3 ? INK : "none"} strokeDasharray={k > 3 ? "3 3" : undefined} className="cell-in" style={{ "--i": x + y } as CSSProperties} />; }))}</>}
      {n === 3 && <><path d="M8 4h70v56H8z" /><path d="M18 16h50M18 25h38" opacity=".5" /><path d="M18 48h50" /><path d="M20 44c6-14 11-12 9-3s6 4 11-5c0 12 5 9 14 2" stroke={PL} strokeWidth="2" /><circle cx="96" cy="30" r="17" fill={HI} stroke="none" opacity=".35" /><path d="M88 30l6 6 11-13" strokeWidth="3" /></>}
    </svg>
  );
}
