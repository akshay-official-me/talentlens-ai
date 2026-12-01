import type { Candidate, Req, ReqResult } from "./types";
import { fitScore, screenHeuristic } from "./score";
import { redact } from "./redact";

export type GroupRow = { group: string; n: number; selected: number; rate: number; ratio: number; flag: boolean };
export const ageBand = (a: number) => (a >= 40 ? "40 and over" : "under 40");

/** Selection rates by group, with the four-fifths rule. Group fields are used only here, never for scoring. */
export function selectionTable(cands: Candidate[], selected: Set<string>, by: "gender" | "age"): GroupRow[] {
  const groups = [...new Set(cands.map((c) => (by === "gender" ? c.gender : ageBand(c.age))))];
  const rows = groups.map((g) => {
    const m = cands.filter((c) => (by === "gender" ? c.gender : ageBand(c.age)) === g);
    const s = m.filter((c) => selected.has(c.id)).length;
    return { group: g, n: m.length, selected: s, rate: m.length ? s / m.length : 0, ratio: 0, flag: false };
  });
  const top = Math.max(...rows.map((r) => r.rate), 0);
  return rows.map((r) => { const ratio = top ? r.rate / top : 1; return { ...r, ratio, flag: top > 0 && ratio < 0.8 }; });
}

/** Counterfactual check on the heuristic scorer: score with identity details, with them redacted, and with another
 *  candidate's name swapped in. Any difference would mean identity leaks into the score. */
export function identityLeak(cands: Candidate[], reqs: Req[]): { maxDelta: number; checked: number } {
  let maxDelta = 0;
  cands.forEach((c, i) => {
    const base = fitScore(screenHeuristic(c.text, reqs), reqs);
    const swapped = fitScore(screenHeuristic(c.text.split(c.name).join(cands[(i + 1) % cands.length].name), reqs), reqs);
    const blind = fitScore(screenHeuristic(redact(c.text, c.name), reqs), reqs);
    maxDelta = Math.max(maxDelta, Math.abs(base - swapped), Math.abs(base - blind));
  });
  return { maxDelta, checked: cands.length };
}

export const rankIds = (cands: Candidate[], score: (id: string) => number) =>
  [...cands].sort((a, b) => score(b.id) - score(a.id) || a.id.localeCompare(b.id)).map((c) => c.id);

export type Items = Record<string, ReqResult[]>;
