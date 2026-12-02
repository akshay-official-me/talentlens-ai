import { emptyState, FALLBACK_TIME, type Member, type State } from "./db";
import { SAMPLE_CANDIDATES, SAMPLE_JOB, SAMPLE_REQS, SUPPORT_JOB, SUPPORT_REQS, WAREHOUSE_CANDIDATES, WAREHOUSE_JOB, WAREHOUSE_REQS } from "./sample";
import { screenRules } from "./screen";
import { toRow } from "./score";
import { decisionBasis, fingerprint } from "./derive";
import type { Candidate, Decision, Req, Role, Status } from "./types";

/** The member the one-click demo signs in as. */
export const DEMO_USER = "u-1";
export const SAMPLE_MEMBERS: Member[] = [
  { id: "u-1", name: "Jordan Ellis", email: "jordan@harbourline.example", role: "admin", status: "active" },
  { id: "u-2", name: "Morgan Reyes", email: "morgan@harbourline.example", role: "reviewer", status: "active" },
  { id: "u-3", name: "Casey Nwosu", email: "casey@harbourline.example", role: "contributor", status: "active" },
  { id: "u-4", name: "Riley Shah", email: "riley@harbourline.example", role: "viewer", status: "active" },
];
const at = (day: number, hour = 9) => new Date(Date.UTC(2026, 10, day, hour)).toISOString();

type Spec = { id: string; job: { title: string; company: string; agency: string; text: string; location?: string }; reqs: Req[]; applicants: string[]; day: number };
function role(x: Spec): Role {
  return {
    id: x.id, title: x.job.title, company: x.job.company, agency: x.job.agency, location: x.job.location ?? "Leeds, UK (hybrid)", jobText: x.job.text, reqs: x.reqs.map(toRow),
    applicants: x.applicants, blind: true, overrides: {}, decisions: Object.fromEntries(x.applicants.map((c) => [c, { status: "undecided", reason: "" } as Decision])), notes: {},
    archived: false, starred: false, isSample: true, createdAt: at(x.day),
  };
}

/** The fictional demo workspace, built fresh when there is no saved one. It is deterministic. */
export function ensureWorkspace(s: State): State {
  if (s.seeded) return s;
  const people: Record<string, Candidate> = Object.fromEntries([...SAMPLE_CANDIDATES, ...WAREHOUSE_CANDIDATES].map((c) => [c.id, { ...c, isSample: true, createdAt: at(20) }]));
  const base: State = { ...emptyState(), seeded: true, members: SAMPLE_MEMBERS, people, peopleOrder: Object.keys(people), nextId: 100, nextCand: 13 };
  const screen = (r: Role, day: number): Role => ({ ...r, run: screenRules(base, r, at(day)) });
  const analyst = screen(role({ id: "ro-1", job: SAMPLE_JOB, reqs: SAMPLE_REQS, applicants: SAMPLE_CANDIDATES.map((c) => c.id), day: 30 }), 30);
  analyst.starred = true;
  let warehouse = screen(role({ id: "ro-2", job: WAREHOUSE_JOB, reqs: WAREHOUSE_REQS, applicants: WAREHOUSE_CANDIDATES.map((c) => c.id), day: 23 }), 24);
  const calls: [string, Status, string][] = [
    ["C-09", "shortlist", "Evidence for all three must-haves, including daily system use."],
    ["C-10", "shortlist", "Strong operations history; ask about stock system experience at interview."],
    ["C-11", "hold", "Under the two-year requirement today. Keep for the next intake."],
    ["C-12", "shortlist", "Long supervision record; confirm Excel use at interview."],
  ];
  for (const [cid, status, reason] of calls) warehouse = { ...warehouse, decisions: { ...warehouse.decisions, [cid]: { status, reason, on: decisionBasis(base, warehouse, cid) } } };
  warehouse = { ...warehouse, signoff: { by: "Morgan Reyes", byId: "u-2", at: at(25, 14), print: fingerprint(base, warehouse) } };
  const support = role({ id: "ro-3", job: SUPPORT_JOB, reqs: SUPPORT_REQS, applicants: [], day: 28 });
  const log = (id: number, day: number, r: string, type: string, detail: string, actor: string) => ({ id, at: at(day, 10), role: r, type, detail, actor });
  return {
    ...base, roles: { "ro-1": analyst, "ro-2": warehouse, "ro-3": support }, order: ["ro-1", "ro-3", "ro-2"],
    audit: [
      log(1, 23, "ro-2", "role created", `Sample role “${WAREHOUSE_JOB.title}” created`, "Casey Nwosu"),
      log(2, 24, "ro-2", "screened", "Sample screen: 4 candidates, keyword matcher", "Casey Nwosu"),
      log(3, 25, "ro-2", "signed off", `Sample sign-off of ${WAREHOUSE_JOB.title}: 3 shortlisted`, "Morgan Reyes"),
      log(4, 28, "ro-3", "role created", `Sample draft role “${SUPPORT_JOB.title}” created`, "Casey Nwosu"),
      log(5, 30, "ro-1", "screened", "Sample screen: 8 candidates, keyword matcher", "Jordan Ellis"),
    ],
    notices: [{ id: 6, at: FALLBACK_TIME, title: "Welcome to the demo desk", body: "Every company and person here is invented. Open the analyst role to review the evidence.", href: "/app/role/?id=ro-1", read: false }],
  };
}
