import type { Candidate, Req } from "./types";
import { fitScore, screenHeuristic } from "./score";
import { redact } from "./redact";

export type GroupRow = { group: string; n: number; selected: number; rate: number; ratio: number; flag: boolean };
export const ageBand = (a: number) => (a >= 40 ? "40 and over" : "under 40");
export type Axis = "gender" | "age";
const groupOf = (c: Candidate, by: Axis) => (by === "gender" ? c.gender : c.age === undefined ? undefined : ageBand(c.age));

/** Selection rates by group, with the four-fifths rule. Group labels exist only on fictional sample people, are used only
 *  here and never for scoring. People without a label are left out and counted. */
export function selectionTable(cands: Candidate[], selected: Set<string>, by: Axis): { rows: GroupRow[]; leftOut: number } {
  const known = cands.filter((c) => groupOf(c, by) !== undefined);
  const rows = [...new Set(known.map((c) => groupOf(c, by)!))].map((g) => {
    const m = known.filter((c) => groupOf(c, by) === g);
    const s = m.filter((c) => selected.has(c.id)).length;
    return { group: g as string, n: m.length, selected: s, rate: s / m.length, ratio: 0, flag: false };
  });
  const top = Math.max(...rows.map((r) => r.rate), 0);
  return { rows: rows.map((r) => { const ratio = top ? r.rate / top : 1; return { ...r, ratio, flag: top > 0 && ratio < 0.8 }; }), leftOut: cands.length - known.length };
}

/** Counterfactual check on the keyword scorer: score with identity details, with them redacted, and with another
 *  candidate's name swapped in. Any difference would mean identity leaks into the score. */
export function identityLeak(cands: Candidate[], reqs: Req[]): { maxDelta: number; checked: number } {
  let maxDelta = 0;
  cands.forEach((c, i) => {
    const score = (text: string) => fitScore(screenHeuristic(text, reqs), reqs);
    const base = score(c.text);
    const swapped = score(c.text.split(c.name).join(cands[(i + 1) % cands.length].name));
    maxDelta = Math.max(maxDelta, Math.abs(base - swapped), Math.abs(base - score(redact(c.text, c.name))));
  });
  return { maxDelta, checked: cands.length };
}
