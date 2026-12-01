import type { Candidate, Decision, Req, ReqResult, Verdict } from "./types";
import { effectiveVerdict, fitScore } from "./score";
import { displayName, redact } from "./redact";

export const csvCell = (v: string | number) => {
  let s = String(v).replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
export const safeFileName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "shortlist";

export type ExportState = {
  cands: Candidate[]; reqs: Req[]; items: Record<string, ReqResult[]>; overrides: Record<string, Record<string, Verdict>>;
  decisions: Record<string, Decision>; blind: boolean; reviewer: string; method: string; when: string; jobTitle: string;
};

export function exportBlockers(s: Pick<ExportState, "cands" | "decisions" | "reviewer">): string[] {
  const out: string[] = [];
  const undecided = s.cands.filter((c) => (s.decisions[c.id]?.status ?? "undecided") === "undecided").length;
  if (undecided) out.push(`${undecided} candidate${undecided > 1 ? "s" : ""} still need your decision.`);
  const noReason = s.cands.filter((c) => { const d = s.decisions[c.id]; return d && (d.status === "shortlist" || d.status === "declined") && !d.reason.trim(); }).length;
  if (noReason) out.push(`${noReason} shortlist or not-shortlisted decision${noReason > 1 ? "s" : ""} need a written reason.`);
  if (!s.cands.some((c) => s.decisions[c.id]?.status === "shortlist")) out.push("Shortlist at least one candidate.");
  if (!s.reviewer.trim()) out.push("Enter your name as the reviewer.");
  return out;
}

export function shortlistCsv(s: ExportState): string {
  const head = ["rank", "candidate_id", "candidate_name", "fit_score", "reviewer_reason", "requirements_met", "requirements_not_evidenced", "evidence", "scoring_method", "blind_mode", "reviewed_by", "reviewed_at", "job"];
  const scored = s.cands.map((c) => ({ c, score: fitScore(s.items[c.id] ?? [], s.reqs, s.overrides[c.id]) })).sort((a, b) => b.score - a.score || a.c.id.localeCompare(b.c.id));
  const rows = scored.filter((x) => s.decisions[x.c.id]?.status === "shortlist").map((x, i) => {
    const its = s.items[x.c.id] ?? [], ov = s.overrides[x.c.id] ?? {};
    const label = (id: string) => s.reqs.find((r) => r.id === id)?.label ?? id;
    const met = its.filter((it) => effectiveVerdict(it, ov) === "met").map((it) => label(it.reqId)).join("; ");
    const none = its.filter((it) => effectiveVerdict(it, ov) === "none").map((it) => label(it.reqId)).join("; ");
    const ev = its.filter((it) => it.quote && effectiveVerdict(it, ov) !== "none").map((it) => `${label(it.reqId)}: "${s.blind ? redact(it.quote, x.c.name) : it.quote}"`).join(" | ");
    return [i + 1, x.c.id, displayName(x.c, s.blind), x.score, s.decisions[x.c.id].reason, met, none, ev, s.method, s.blind ? "on" : "off", s.reviewer.trim(), s.when, s.jobTitle].map(csvCell).join(",");
  });
  return [head.map(csvCell).join(","), ...rows].join("\r\n") + "\r\n";
}
