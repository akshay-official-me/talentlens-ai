import type { Req, ReqResult, Verdict } from "./types";

export type Question = { reqId: string; label: string; q: string; listen: string };
/** Rule-based interview questions for the requirements the resume did not fully evidence. */
export function interviewGuide(reqs: Req[], items: ReqResult[], verdict: (it: ReqResult) => Verdict): Question[] {
  return reqs.flatMap((r) => {
    const it = items.find((i) => i.reqId === r.id);
    const v = it ? verdict(it) : "none";
    if (v === "met") return [];
    const q = v === "partial"
      ? `Your resume touches on “${r.label}”. Walk me through the most demanding example: what was yours to do, and what happened?`
      : `The resume did not show “${r.label}”. Have you done this, or something close to it? Tell me about one example.`;
    return [{ reqId: r.id, label: r.label, q, listen: r.minYears ? `How long they have done it (the requirement is ${r.minYears}+ years), and their own part in it.` : "A specific example, their own part in it, and the result." }];
  });
}
