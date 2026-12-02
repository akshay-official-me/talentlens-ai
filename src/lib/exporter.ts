import type { Role } from "./types";
import type { State } from "./db";
import { displayName, redact, redactNames } from "./redact";
import { ranked, scoreOf, verdictOf } from "./derive";

export const csvCell = (v: string | number) => {
  let s = String(v).replace(/\r?\n/g, " ");
  if (/^\s*[=+\-@]|^[\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

/** Free text as it may be shown: in blind mode every applicant's name and contact detail is removed. */
export const safeText = (s: Pick<State, "people">, r: Role, text: string) => (r.blind ? redactNames(text, r.applicants.map((c) => s.people[c])) : text);

export type ShortRow = { rank: number; id: string; name: string; score: number; reason: string; met: string[]; missing: string[]; evidence: { label: string; quote: string; verdict: "met" | "partial" }[] };
export const evidenceNote = (v: "met" | "partial") => (v === "met" ? "met" : "partly evidenced");
/** The shortlist as exported, printed and shared. `blind` can force names off regardless of the role setting. */
export function shortlist(s: Pick<State, "people">, r: Role, blind = r.blind): ShortRow[] {
  const view = { ...r, blind };
  return ranked(s, r).filter((c) => r.decisions[c]?.status === "shortlist").map((cid, i) => {
    const who = s.people[cid], items = r.run?.items[cid] ?? [];
    const label = (id: string) => safeText(s, view, r.run?.reqs.find((q) => q.id === id)?.label ?? id);
    return {
      rank: i + 1, id: cid, name: displayName(who, blind), score: scoreOf(s, r, cid), reason: safeText(s, view, r.decisions[cid].reason),
      met: items.filter((it) => verdictOf(s, r, cid, it) === "met").map((it) => label(it.reqId)),
      missing: items.filter((it) => verdictOf(s, r, cid, it) === "none").map((it) => label(it.reqId)),
      evidence: items.flatMap((it) => { const v = verdictOf(s, r, cid, it); return it.quote && v !== "none" ? [{ label: label(it.reqId), quote: redact(it.quote, who.name), verdict: v }] : []; }),
    };
  });
}

export function shortlistCsv(s: Pick<State, "people">, r: Role): string {
  const head = ["rank", "candidate_id", "candidate_name", "fit_score", "reviewer_reason", "requirements_met", "requirements_not_evidenced", "evidence", "scoring_method", "blind_mode", "reviewed_by", "reviewed_at", "job"];
  const rows = shortlist(s, r).map((x) => [
    x.rank, x.id, x.name, x.score, x.reason, x.met.join("; "), x.missing.join("; "), x.evidence.map((e) => `${e.label} (${evidenceNote(e.verdict)}): "${e.quote}"`).join(" | "),
    r.run?.engine.label ?? "", r.blind ? "on" : "off", r.signoff?.by ?? "", r.signoff?.at ?? "", safeText(s, r, r.title),
  ].map(csvCell).join(","));
  return "﻿" + [head.map(csvCell).join(","), ...rows].join("\r\n") + "\r\n";
}
