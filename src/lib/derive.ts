import { hash } from "./hash";
import { fitScore, toReq, validateReqs } from "./score";
import type { Candidate, Override, Req, ReqResult, Role, Status, Verdict } from "./types";
import type { State } from "./db";

export const candPrint = (c: Pick<Candidate, "name" | "text">) => hash(JSON.stringify([c.name, c.text]));
export const rowReqs = (r: Pick<Role, "reqs">): Req[] => r.reqs.map(toReq);
export const reqErrors = (r: Pick<Role, "reqs">) => validateReqs(rowReqs(r));

/** Why the saved screen no longer matches the role, or "" when it is current. */
export function staleReason(s: Pick<State, "people">, r: Role): string {
  const run = r.run;
  if (!run) return "This role has not been screened yet.";
  if (run.jobText !== r.jobText) return "The job ad changed since the last screen.";
  if (JSON.stringify(run.reqs) !== JSON.stringify(rowReqs(r))) return "The requirements changed since the last screen.";
  for (const cid of r.applicants) {
    if (!run.items[cid]) return `Candidate ${cid} was added since the last screen.`;
    if (run.prints[cid] !== candPrint(s.people[cid])) return `The resume of candidate ${cid} changed since the last screen.`;
  }
  return "";
}
export const screened = (r: Role, cid: string) => !!r.run?.items[cid];
const reqOf = (r: Role, rid: string) => r.run?.reqs.find((q) => q.id === rid);
const itemOf = (r: Role, cid: string, rid: string) => r.run?.items[cid]?.find((i) => i.reqId === rid);
/** What a reviewer's changed verdict answers: this resume, this requirement and the tool's own finding on it. */
export function overrideBasis(s: Pick<State, "people">, r: Role, cid: string, rid: string): string {
  const q = reqOf(r, rid), it = itemOf(r, cid, rid);
  return q && it ? hash(JSON.stringify([candPrint(s.people[cid]), q, it.verdict, it.quote])) : "";
}
export const overrideOf = (r: Role, cid: string, rid: string): Override | undefined => r.overrides[cid]?.[rid];
export const overrideApplies = (s: Pick<State, "people">, r: Role, cid: string, rid: string) => {
  const o = overrideOf(r, cid, rid);
  return !!o?.v && o.on !== "" && o.on === overrideBasis(s, r, cid, rid);
};
export function applied(s: Pick<State, "people">, r: Role, cid: string): Record<string, Verdict> {
  return Object.fromEntries((r.run?.reqs ?? []).flatMap((q) => (overrideApplies(s, r, cid, q.id) ? [[q.id, r.overrides[cid][q.id].v!]] : [])));
}
export const verdictOf = (s: Pick<State, "people">, r: Role, cid: string, it: ReqResult): Verdict => applied(s, r, cid)[it.reqId] ?? it.verdict;
export const scoreOf = (s: Pick<State, "people">, r: Role, cid: string) => (r.run?.items[cid] ? fitScore(r.run.items[cid], r.run.reqs, applied(s, r, cid)) : 0);
/** Applicants by score, then ID: never by name, so ordering carries no identity. */
export const ranked = (s: Pick<State, "people">, r: Role) => [...r.applicants].sort((a, b) => scoreOf(s, r, b) - scoreOf(s, r, a) || a.localeCompare(b, "en", { numeric: true }));

/** Everything a decision answers: the resume, the requirements, the evidence, the verdicts in force and the score. */
export function decisionBasis(s: Pick<State, "people">, r: Role, cid: string): string {
  if (!r.run?.items[cid]) return "";
  return hash(JSON.stringify([candPrint(s.people[cid]), r.run.prints[cid], r.run.engine.label, r.run.reqs, r.run.items[cid].map((i) => [i.reqId, i.verdict, i.quote]), applied(s, r, cid), scoreOf(s, r, cid)]));
}
/** Returns every decision that no longer matches what it was made on to "undecided". The written reason stays. */
export function untieDecisions(s: Pick<State, "people">, r: Role): { r: Role; dropped: string[] } {
  const dropped: string[] = [], decisions = { ...r.decisions };
  for (const cid of r.applicants) {
    const d = decisions[cid];
    if (!d || d.status === "undecided" || (d.on && d.on === decisionBasis(s, r, cid))) continue;
    const next = { ...d, status: "undecided" as Status };
    delete next.on; delete next.rev;
    decisions[cid] = next;
    dropped.push(cid);
  }
  return { r: dropped.length ? { ...r, decisions } : r, dropped };
}
/** Fingerprint of everything a sign-off covers. */
export function fingerprint(s: Pick<State, "people">, r: Role): string {
  return hash(JSON.stringify([
    r.title, r.company, r.agency, r.location, r.jobText, r.blind, rowReqs(r), r.run?.engine.label, r.run?.reqs,
    r.applicants.map((cid) => [cid, candPrint(s.people[cid]), r.run?.items[cid]?.map((i) => [i.reqId, i.verdict, i.quote, i.why]), (r.run?.reqs ?? []).map((q) => (overrideApplies(s, r, cid, q.id) ? [r.overrides[cid][q.id].v, r.overrides[cid][q.id].note] : 0)), r.decisions[cid]?.status, r.decisions[cid]?.reason]),
  ]));
}
export function blockersFor(s: Pick<State, "people">, r: Role, reviewer: string, confirmed: boolean): string[] {
  const out: string[] = [];
  if (r.archived) out.push("This role is archived. Restore it first.");
  if (!r.applicants.length) out.push("Add at least one candidate to the role.");
  const stale = staleReason(s, r);
  if (stale) out.push(`${stale} Run the screen again.`);
  const open = r.applicants.filter((c) => (r.decisions[c]?.status ?? "undecided") === "undecided").length;
  if (open) out.push(`${open} candidate${open > 1 ? "s" : ""} still need your decision.`);
  const noReason = r.applicants.filter((c) => { const d = r.decisions[c]; return d && (d.status === "shortlist" || d.status === "declined") && !d.reason.trim(); }).length;
  if (noReason) out.push(`${noReason} shortlisted or not-shortlisted decision${noReason > 1 ? "s" : ""} need a written reason.`);
  const noNote = r.applicants.reduce((n, c) => n + (r.run?.reqs ?? []).filter((q) => { const o = overrideOf(r, c, q.id); return o && overrideApplies(s, r, c, q.id) && o.v !== itemOf(r, c, q.id)?.verdict && !o.note.trim(); }).length, 0);
  if (noNote) out.push(`${noNote} changed verdict${noNote > 1 ? "s" : ""} need a note saying why.`);
  if (!r.applicants.some((c) => r.decisions[c]?.status === "shortlist")) out.push("Shortlist at least one candidate.");
  if (!reviewer.trim()) out.push("Sign in so the sign-off carries a name.");
  if (!confirmed) out.push("Tick the box to confirm a person reviewed the evidence.");
  return out;
}
export type RoleStatus = "signed off" | "ready to sign" | "needs decisions" | "needs screening" | "archived";
export function statusOf(s: Pick<State, "people">, r: Role): RoleStatus {
  if (r.archived) return "archived";
  if (r.signoff) return "signed off";
  if (staleReason(s, r)) return "needs screening";
  return blockersFor(s, r, "x", true).length ? "needs decisions" : "ready to sign";
}
export const liveRoles = (s: State) => s.order.map((id) => s.roles[id]).filter((r) => r && !r.archived);
export const openCandidates = (r: Role) => r.applicants.filter((c) => (r.decisions[c]?.status ?? "undecided") === "undecided");
export type QueueRow = { r: Role; cid: string; score: number };
/** Every screened, undecided candidate across live roles, strongest evidence first. */
export const queue = (s: State): QueueRow[] => liveRoles(s).filter((r) => !staleReason(s, r))
  .flatMap((r) => openCandidates(r).map((cid) => ({ r, cid, score: scoreOf(s, r, cid) })))
  .sort((a, b) => b.score - a.score || a.cid.localeCompare(b.cid, "en", { numeric: true }));
