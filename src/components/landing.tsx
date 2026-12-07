"use client";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { IconGithub, Logo } from "@/components/kit/icons";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { applyFix, findBias } from "@/lib/bias";
import { cn } from "@/lib/cn";
import { emptyState } from "@/lib/db";
import { ranked, scoreOf, verdictOf } from "@/lib/derive";
import { redact } from "@/lib/redact";
import { SAMPLE_JOB } from "@/lib/sample";
import { ensureWorkspace } from "@/lib/seed";
import type { Verdict } from "@/lib/types";

const REPO = "https://github.com/akshay-official-me/talentlens-ai";
const GLYPH: Record<Verdict, string> = { met: "✓", partial: "◐", none: "○" };
const WORD: Record<Verdict, string> = { met: "Met", partial: "Partly evidenced", none: "Not evidenced" };
const POINTS: Record<Verdict, number> = { met: 1, partial: 0.5, none: 0 };
type Call = "shortlist" | "hold" | "declined";
const CALLS: [Call, string, string][] = [["shortlist", "Shortlist", "Shortlisted"], ["hold", "Hold", "On hold"], ["declined", "Not shortlisted", "Not shortlisted"]];

/** The two columns the whole page is ruled on: what the job asks, and what the applicant wrote. */
const COLS = "lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]";
const cta = "inline-flex min-h-11 items-center justify-center rounded-md px-5 text-sm font-semibold";
const solid = `${cta} bg-primary text-primary-foreground hover:opacity-85`;

export function LandingPage() {
  const [calls, setCalls] = useState<Record<string, Call>>({});
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <header className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-3">
        <p className="mr-auto flex items-center gap-2.5"><Logo /><span className="font-display text-xl font-bold">TalentLens</span></p>
        <a href={REPO} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-sm hover:bg-muted"><IconGithub width={18} height={18} /><span className="sr-only sm:not-sr-only">Source</span><span className="sr-only"> on GitHub (opens in a new tab)</span></a>
        <ThemeToggle />
        <span className="hidden sm:block"><Link href="/signin/" className={solid}>Open the demo</Link></span>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16">
        <ReadingSheet calls={calls} setCalls={setCalls} />
        <Wording />
        <Blind />
        <ClientNote calls={calls} />
        <SmallPrint />
      </main>
      <footer className="border-t border-border px-4 py-6 text-center text-xs text-muted-foreground">
        Demo project by Akshay Kumar, AI engineer, available for freelance agentic-AI work. Open source (MIT). All sample data is fictional and synthetic.
      </footer>
    </>
  );
}

/** The hero is the work itself: the job's requirements ruled against one applicant's own lines, ending in your call. */
function ReadingSheet({ calls, setCalls }: { calls: Record<string, Call>; setCalls: (c: Record<string, Call>) => void }) {
  const [s] = useState(() => ensureWorkspace(emptyState()));
  const r = s.roles["ro-1"];
  const reqs = r.run!.reqs;
  const list = ranked(s, r);
  const verdicts = (c: string) => reqs.map((q) => { const it = r.run!.items[c].find((i) => i.reqId === q.id)!; return { q, it, v: verdictOf(s, r, c, it) }; });
  // Open on a file with something met, something partial and something missing, so the three marks explain themselves.
  const [cid, setCid] = useState(() => [...list].reverse().find((c) => new Set(verdicts(c).map((x) => x.v)).size === 3) ?? list[0]);
  const rows = verdicts(cid);
  const weight = (kind: string) => (kind === "must" ? 2 : 1);
  const got = rows.reduce((n, x) => n + weight(x.q.kind) * POINTS[x.v], 0);
  const total = rows.reduce((n, x) => n + weight(x.q.kind), 0);
  const call = calls[cid];
  const choose = (c: Call) => { const next = { ...calls }; if (call === c) delete next[cid]; else next[cid] = c; setCalls(next); };

  return (
    <section aria-labelledby="hero-h" className="pt-4 sm:pt-10">
      <h1 id="hero-h" className={cn(COLS, "gap-x-10 text-[2.6rem] font-extrabold leading-[0.98] sm:text-6xl lg:text-[4.25rem]")}>
        <span className="block text-balance">What the job asks.</span>
        <span className="mt-2 block text-balance text-primary lg:mt-0">What the applicant wrote.</span>
      </h1>
      <div className={cn(COLS, "mt-6 items-end gap-x-10")}>
        <dl className="border-l-4 border-foreground pl-3 text-sm">
          <dt className="kicker">Sample vacancy</dt>
          <dd className="font-display text-lg font-bold leading-snug">{r.title}</dd>
          <dd className="text-muted-foreground">{r.company}, hired through {r.agency}. {list.length} applicants, names hidden.</dd>
        </dl>
        <div className="mt-5 lg:mt-0">
          <p className="max-w-xl">TalentLens rules every requirement against the exact line in each resume. A line that is not there does not count, and a person makes every call.</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/signin/" className={solid}>Open the sample workspace</Link>
            <span className="text-xs text-muted-foreground">No account or AI key needed</span>
          </div>
        </div>
      </div>

      <div className="mt-10">
        <p className="kicker mb-2" id="pile-l">The pile, strongest evidence first. Pick a file.</p>
        <div role="group" aria-labelledby="pile-l" className="grid grid-cols-4 items-end gap-1 lg:grid-cols-8">
          {list.map((c) => {
            const on = c === cid;
            return (
              <button key={c} type="button" onClick={() => setCid(c)} aria-pressed={on} aria-label={`Applicant ${c}, fit score ${scoreOf(s, r, c)}${calls[c] ? `, ${CALLS.find((x) => x[0] === calls[c])![2].toLowerCase()}` : ""}`}
                className={cn("file-tab min-h-14 rounded-t-lg border border-b-0 px-2 pb-1.5 pt-2 text-left", on ? "border-foreground bg-card" : "border-border bg-muted hover:bg-card")}>
                <span className="flex flex-col whitespace-nowrap sm:flex-row sm:items-baseline sm:justify-between sm:gap-1"><span className="font-mono text-xs">{c}</span><span className="font-mono text-base font-semibold tabular-nums">{scoreOf(s, r, c)}</span></span>
                <span aria-hidden className="mt-1 flex h-2 gap-px">{verdicts(c).map((x) => <span key={x.q.id} className={cn("rounded-[1px]", x.v === "met" ? "bg-primary" : x.v === "partial" ? "hatch" : "bg-border")} style={{ flex: weight(x.q.kind) }} />)}</span>
                <span aria-hidden className="mt-1 block h-3.5 truncate text-[10px] font-semibold uppercase leading-none tracking-wide">{calls[c] ? CALLS.find((x) => x[0] === calls[c])![2] : ""}</span>
              </button>
            );
          })}
        </div>

        <div className="sheet !rounded-t-none border-t-2 !border-foreground">
          <ol key={cid}>
            {rows.map(({ q, it, v }, i) => (
              <li key={q.id} className={cn(COLS, "border-b border-border")}>
                <div className="flex items-start gap-3 p-3 sm:px-4 lg:border-r lg:border-border">
                  <span role="img" aria-label={WORD[v]} className={`cell cell-${v} cell-in flex h-8 w-8 shrink-0 items-center justify-center`} style={{ "--i": i } as CSSProperties}>{GLYPH[v]}</span>
                  <div className="min-w-0">
                    <p className="font-display font-bold leading-snug">{q.label}</p>
                    <p className="text-xs text-muted-foreground">{q.kind === "must" ? "Must have, counts double" : "Nice to have"} · {weight(q.kind) * POINTS[v]} of {weight(q.kind)}</p>
                  </div>
                </div>
                <div className="px-3 pb-3 pl-14 sm:px-4 sm:pl-[4.25rem] lg:py-3 lg:pl-4">
                  {it.quote
                    ? <p className="rise break-words font-mono text-[13px] leading-relaxed" style={{ animationDelay: `${i * 30}ms` }}><mark className="ev">{redact(it.quote, s.people[cid].name)}</mark></p>
                    : <p className="rise rounded border border-dashed border-border px-3 py-1.5 text-sm text-muted-foreground" style={{ animationDelay: `${i * 30}ms` }}>{it.why.startsWith("States") ? it.why : "Nothing in the resume says this."}</p>}
                  {v === "partial" && <p className="mt-1 text-xs text-muted-foreground">{it.why}</p>}
                </div>
              </li>
            ))}
          </ol>
          <div className={cn(COLS, "items-center bg-muted/50")}>
            <p className="flex items-baseline gap-3 p-3 sm:px-4 lg:border-r lg:border-border">
              <span className="font-mono text-4xl font-semibold tabular-nums">{scoreOf(s, r, cid)}</span>
              <span className="text-sm text-muted-foreground">{got} of {total} points evidenced. A score for the paper, not the person.</span>
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3 pt-0 sm:px-4 lg:pt-3">
              <div role="group" aria-label={`Your call on ${cid}`} className="grid w-full grid-cols-[1fr_1fr_1.35fr] gap-1.5 sm:flex sm:w-auto sm:items-center sm:gap-2">
                <span aria-hidden className="kicker mr-1 hidden sm:inline">Your call</span>
                {CALLS.map(([k, label]) => <button key={k} type="button" aria-pressed={call === k} onClick={() => choose(k)} className={cn(cta, "whitespace-nowrap border border-foreground !px-1 !text-[13px] sm:!px-4 sm:!text-sm", call === k ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>{label}</button>)}
              </div>
              {call && <p key={`${cid}-${call}`} aria-hidden className="stamp mx-auto sm:mr-0">{CALLS.find((x) => x[0] === call)![2]}</p>}
            </div>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">{call ? `${cid} marked ${CALLS.find((x) => x[0] === call)![2].toLowerCase()}. It shows on the client note further down. ` : ""}Fictional people, read by a keyword matcher, not an AI model. Calls made on this page are not saved.</p>
      </div>
    </section>
  );
}

const AD = SAMPLE_JOB.text.slice(SAMPLE_JOB.text.indexOf("About the team"));
const FLAGS = findBias(AD);
// Applied from the end so the earlier positions still hold.
const FIXED = [...FLAGS].reverse().reduce(applyFix, AD);
const LEFT = findBias(FIXED);

/** The text with each flagged phrase under a proof-reader's mark, numbered as in the list beside it. */
const marked = (text: string, flags: typeof FLAGS) => {
  const out = flags.flatMap((f, i) => [
    <span key={`t${i}`}>{text.slice(i ? flags[i - 1].index + flags[i - 1].phrase.length : 0, f.index)}</span>,
    <span key={`f${i}`} className="proof">{f.phrase}<sup>{FLAGS.findIndex((x) => x.ruleId === f.ruleId) + 1}</sup></span>,
  ]);
  const last = flags.at(-1);
  return [...out, <span key="rest">{text.slice(last ? last.index + last.phrase.length : 0)}</span>];
};

/** The job ad is proof-read before anyone applies to it: the app's own wording rules on the sample ad. */
function Wording() {
  const [fixed, setFixed] = useState(false);
  return (
    <section aria-labelledby="ad-h" className="mt-24">
      <h2 id="ad-h" className="max-w-2xl text-3xl sm:text-4xl">The ad gets proof-read before the applicants do.</h2>
      <div className={cn(COLS, "mt-6 gap-x-10")}>
        <div className="sheet self-start p-5 sm:p-6">
          <p className="kicker mb-2">Closing paragraph of the sample job ad{fixed ? ", rewritten" : ""}</p>
          <p className="text-lg leading-loose">
            <span key={String(fixed)} className="sweep block">{fixed ? marked(FIXED, LEFT) : marked(AD, FLAGS)}</span>
          </p>
          <button type="button" aria-pressed={fixed} onClick={() => setFixed(!fixed)} className={cn(cta, "mt-4 border border-foreground bg-card hover:bg-muted")}>{fixed ? "Show the original" : "Apply the suggested rewrites"}</button>
          {fixed && LEFT.length > 0 && <p className="mt-2 text-sm text-muted-foreground">Still marked: {LEFT.map((f) => f.phrase).join(", ")}. There is no safe one-click rewrite, so that one is yours.</p>}
        </div>
        <ol className="mt-5 border-t-2 border-foreground lg:mt-0">
          {FLAGS.map((f, i) => (
            <li key={f.index} className="grid grid-cols-[1.75rem_minmax(0,1fr)] border-b border-border py-2.5 text-sm">
              <span className="font-mono font-semibold text-accent">{i + 1}</span>
              <p><b>{f.phrase}</b> <span className="kicker ml-1">{f.category}</span><span className="block text-muted-foreground">{f.why}</span></p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const NAME = "Jordan Avery Quill";
const RESUME = `${NAME}
jordan.quill@example.test · +44 20 7946 0958
Date of birth: 14 March 1991
Operations analyst. Built weekly SQL reporting for 6 freight depots and cut manual reconciliation from 2 days to 3 hours.`;

/** Before and after of blind review, produced by the same redaction rules the app uses. */
function Blind() {
  // Neighbouring name covers are drawn as one bar.
  const hidden = redact(RESUME, NAME).replace(/\[name\](?:[ \t]+\[name\])+/g, "[name]");
  const body = "whitespace-pre-wrap break-words font-mono text-[13px] leading-7";
  return (
    <section aria-labelledby="blind-h" className="mt-24">
      <h2 id="blind-h" className="max-w-2xl text-3xl sm:text-4xl">Names come off. The work stays on.</h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">Blind review covers names, contact details, addresses, birth, age and gender lines and education years. It runs on pattern rules, so it can miss things: check the text yourself.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <figure className="sheet p-5">
          <figcaption className="kicker mb-3">As it arrives · fictional</figcaption>
          <p className={body}>{RESUME}</p>
        </figure>
        <figure className="sheet border-t-4 !border-t-primary p-5">
          <figcaption className="kicker mb-3">What the reviewer reads</figcaption>
          <p className={body}>{hidden.split(/(\[[^\]]+\])/).map((part, i) => (/^\[[^\]]+\]$/.test(part) ? <span key={i} className="pii">{part.slice(1, -1)}</span> : <span key={i}>{part}</span>))}</p>
        </figure>
      </div>
    </section>
  );
}

const CHECKS = ["Every applicant has your decision", "Each shortlist and rejection has a written reason", "Each finding you changed says why", "The screen matches today’s ad and resumes", "At least one person is shortlisted", "A signed-in person ticks that they read the evidence"];

/** The end of the job: the note to the client, which stays unsigned until the app's sign-off checks pass. */
function ClientNote({ calls }: { calls: Record<string, Call> }) {
  const of = (k: Call) => Object.keys(calls).filter((c) => calls[c] === k).sort();
  return (
    <section aria-labelledby="note-h" className="mt-24">
      <h2 id="note-h" className="max-w-2xl text-3xl sm:text-4xl">Nothing reaches the client unsigned.</h2>
      <div className={cn(COLS, "mt-6 gap-x-10")}>
        <div className="memo p-5 sm:p-8">
          <p className="kicker">Harbourline Talent to Brightwell Freight Systems</p>
          <p className="mt-2 font-display text-2xl font-bold">Shortlist: {SAMPLE_JOB.title}</p>
          <dl className="mt-4 border-t border-border" aria-live="polite">
            {CALLS.map(([k, , done]) => (
              <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-border py-2">
                <dt className="text-sm font-semibold">{done}</dt>
                <dd className="font-mono text-sm">{of(k).length ? of(k).join(", ") : <span className="text-muted-foreground">nobody yet</span>}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 flex items-end gap-3 text-sm"><span>Signed</span><span aria-hidden className="mb-1 flex-1 border-b-2 border-foreground" /><span className="kicker">not yet</span></p>
          <p className="mt-2 text-xs text-muted-foreground">Your calls at the top of this page fill the list above. In the workspace the signature opens only when every line beside this note is true.</p>
        </div>
        <div className="mt-6 lg:mt-0">
          <ul className="border-t-2 border-foreground">
            {CHECKS.map((c) => <li key={c} className="flex items-center gap-3 border-b border-border py-3"><span aria-hidden className="h-4 w-4 shrink-0 rounded-[3px] border-2 border-muted-foreground" />{c}</li>)}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">Change a resume, requirement or finding afterwards and the signature is withdrawn. Then export CSV, print, or copy a share link with names removed.</p>
        </div>
      </div>
    </section>
  );
}

function SmallPrint() {
  return (
    <section aria-labelledby="print-h" className="mt-24 border-t-4 border-foreground pt-6">
      <h2 id="print-h" className="text-2xl">Before you rely on it</h2>
      <div className="mt-4 grid gap-6 text-sm text-muted-foreground md:grid-cols-3">
        <p><b className="block text-foreground">It does not hire or reject anyone.</b> It is not a claim of legal compliance or of unbiased hiring. The fairness panel compares shortlist rates on the fictional people with the four-fifths rule of thumb: a reason to look closer, not proof.</p>
        <p><b className="block text-foreground">The built-in screen is not AI.</b> It is a keyword matcher that checks whether your words appear. With your own AI key you see the exact text, can edit it, and confirm before it goes to the provider you pick.</p>
        <p><b className="block text-foreground">It lives in this browser.</b> No account server, no team sync, no applicant-tracking, email or calendar connection. Roles and sign-in are a demonstration.</p>
      </div>
      <Link href="/signin/" className={cn(solid, "mt-8")}>Read the eight sample files</Link>
    </section>
  );
}
