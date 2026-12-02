import { cutFrom, flatQuote, redact, redactQuote, redactSaved } from "./redact";
import { asConfidence } from "./types";
import { KEYWORDS, validateReqs } from "./score";
import type { Candidate, Decision, Gender, Override, Req, ReqResult, ReqRow, Role, Run, Signoff, Status, Verdict, WordRule } from "./types";
import { candPrint } from "./derive";

export type MemberRole = "admin" | "reviewer" | "contributor" | "viewer";
export const ROLE_LABEL: Record<MemberRole, string> = { admin: "Talent lead (admin)", reviewer: "Hiring manager", contributor: "Recruiter", viewer: "Viewer" };
export type Member = { id: string; name: string; email: string; role: MemberRole; status: "active" | "invited"; roleRev?: number };
export type AuditEntry = { id: number; at: string; role: string; type: string; detail: string; actor: string };
export type Notice = { id: number; at: string; title: string; body: string; href?: string; read?: boolean };
export type ApiKey = { id: string; name: string; prefix: string; createdAt: string };
export type Settings = { workspace: string; rev?: number };
export type Onboarding = { dismissed: boolean; steps: Record<string, boolean> };
export type Draft = { title: string; company: string; agency: string; location: string; jobText: string; reqs: ReqRow[] };
export type CandDraft = { name: string; text: string };
export type Integration = { on: boolean; rev?: number };
export type Edit = { on: string; text: string };
export type State = {
  v: 2; seeded: boolean; me: string | null;
  roles: Record<string, Role>; order: string[]; people: Record<string, Candidate>; peopleOrder: string[]; rules: WordRule[];
  draft: Draft; candDraft: CandDraft; audit: AuditEntry[]; notices: Notice[]; members: Member[]; apiKeys: ApiKey[];
  /** Messages a reviewer has edited before sending to their model, keyed "role|candidate|kind". */
  outbox: Record<string, Edit>;
  integrations: Record<string, Integration>; settings: Settings; onboarding: Onboarding; nextId: number; nextCand: number;
};

export const KEY = "talentlens:v2";
export const MAX = {
  roles: 40, people: 150, applicants: 40, reqs: 12, rules: 40, audit: 600, notices: 40,
  title: 120, company: 100, location: 80, job: 12000, resume: 20000, label: 100, kw: 400, years: 2, reason: 600, note: 600, notes: 4000,
  name: 80, email: 120, workspace: 80, keyName: 60, phrase: 60, category: 40, prose: 300, fix: 120, quote: 2000, why: 400, outgoing: 80000,
};
export const FALLBACK_TIME = "2026-12-02T09:00:00.000Z";
export const DAMAGED = "The saved evidence for this requirement was damaged, so it is not counted. Run the screen again.";

export const emptyRow = (id: string): ReqRow => ({ id, label: "", kind: "must", kw: "", minYears: "" });
export const emptyDraft = (): Draft => ({ title: "", company: "", agency: "", location: "", jobText: "", reqs: [emptyRow("r1")] });
export const emptyCandDraft = (): CandDraft => ({ name: "", text: "" });
export const DEFAULT_SETTINGS: Settings = { workspace: "Harbourline Talent · demo desk" };
export const emptyState = (): State => ({
  v: 2, seeded: false, me: null, roles: {}, order: [], people: {}, peopleOrder: [], rules: [], draft: emptyDraft(), candDraft: emptyCandDraft(),
  audit: [], notices: [], members: [], apiKeys: [], outbox: {}, integrations: {}, settings: { ...DEFAULT_SETTINGS }, onboarding: { dismissed: false, steps: {} }, nextId: 1, nextCand: 1,
});

type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const obj = (v: unknown): Obj => (isObj(v) ? v : {});
const str = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.slice(0, max) : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const own = (o: Obj, k: string) => (Object.hasOwn(o, k) ? o[k] : undefined);
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/;
export const optTime = (v: unknown): string | undefined => {
  const t = typeof v === "string" && ISO.test(v) ? Date.parse(v) : NaN;
  return t >= Date.UTC(2000, 0, 1) && t < Date.UTC(2100, 0, 1) ? new Date(t).toISOString() : undefined;
};
const time = (v: unknown) => optTime(v) ?? FALLBACK_TIME;
const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) < 1e12;
const rev = <K extends string>(k: K, v: unknown) => (count(v) ? ({ [k]: v } as Record<K, number>) : {});
export const safeId = (v: unknown): v is string => typeof v === "string" && /^[a-z]{1,3}-[a-z0-9-]{1,40}$/i.test(v);
export const candId = (v: unknown): v is string => typeof v === "string" && /^C-\d{2,6}$/.test(v);
export const reqId = (v: unknown): v is string => typeof v === "string" && /^r\d{1,8}$/.test(v);
export const safeName = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= MAX.name && !(v in Object.prototype) && v !== "__proto__";
export const VERDICTS: Verdict[] = ["met", "partial", "none"];
const isVerdict = (v: unknown): v is Verdict => VERDICTS.includes(v as Verdict);
export const STATUSES: Status[] = ["undecided", "shortlist", "hold", "declined"];
const GENDERS: Gender[] = ["Woman", "Man", "Non-binary"];
const unique = <T extends { id: string | number }>(list: T[]) => [...new Map(list.map((x) => [x.id, x])).values()];

function person(raw: unknown): Candidate | null {
  if (!isObj(raw) || !candId(raw.id) || typeof raw.text !== "string") return null;
  const sample = raw.isSample === true;
  return {
    id: raw.id, name: str(raw.name, MAX.name) || "Name missing", text: raw.text.slice(0, MAX.resume), isSample: sample, createdAt: time(raw.createdAt),
    // sample audit labels exist only on the fictional people
    ...(sample && count(raw.age) && raw.age >= 16 && raw.age <= 100 ? { age: raw.age } : {}),
    ...(sample && GENDERS.includes(raw.gender as Gender) ? { gender: raw.gender as Gender } : {}),
    ...rev("rev", raw.rev),
  };
}
const row = (raw: unknown): ReqRow | null => (isObj(raw) && reqId(raw.id)
  ? { id: raw.id, label: str(raw.label, MAX.label), kind: raw.kind === "nice" ? "nice" : "must", kw: str(raw.kw, MAX.kw), minYears: typeof raw.minYears === "string" && /^\d{0,2}$/.test(raw.minYears) ? raw.minYears : "" }
  : null);
const rows = (v: unknown) => unique(arr(v).map(row).filter((x): x is ReqRow => !!x)).slice(0, MAX.reqs);

function runReq(raw: unknown): Req | null {
  if (!isObj(raw) || !reqId(raw.id) || typeof raw.label !== "string" || (raw.kind !== "must" && raw.kind !== "nice")) return null;
  const kw = arr(raw.keywords);
  if (!kw.length || kw.length > KEYWORDS || kw.some((k) => typeof k !== "string" || !k || k.length > MAX.kw)) return null;
  const y = raw.minYears;
  return { id: raw.id, label: raw.label.slice(0, MAX.label), kind: raw.kind, keywords: kw as string[], ...(count(y) && y > 0 && y < 100 ? { minYears: y } : {}) };
}
/** Evidence is only believed when its quote really is in the redacted resume it was taken from. */
function result(raw: unknown, req: Req, who: Candidate, current: boolean): ReqResult {
  const r = obj(raw), by = r.by === "llm" ? "llm" as const : "heuristic" as const;
  const quote = typeof r.quote === "string" && r.quote.length <= MAX.quote ? redactQuote(r.quote, who.text, who.name) : null;
  const flat = (s: string) => flatQuote(s).toLowerCase();
  const ok = r.reqId === req.id && isVerdict(r.verdict) && quote !== null && typeof r.why === "string"
    && (r.verdict === "none" || (quote.trim() !== "" && (!current || flat(redact(who.text, who.name)).includes(flat(quote)) || (r.edited === true && cutFrom(quote, redact(who.text, who.name))))));
  if (!ok) return { reqId: req.id, verdict: "none", quote: "", why: DAMAGED, by };
  return { reqId: req.id, verdict: r.verdict as Verdict, quote: r.verdict === "none" ? "" : quote, why: redactSaved((r.why as string).slice(0, MAX.why), who.name), by, ...(r.verdict !== "none" && asConfidence(r.confidence) ? { confidence: asConfidence(r.confidence) } : {}), ...(r.edited === true && by === "llm" ? { edited: true as const } : {}) };
}
function run(raw: unknown, people: Record<string, Candidate>): Run | undefined {
  if (!isObj(raw) || typeof raw.jobText !== "string" || !optTime(raw.at)) return undefined;
  const list = arr(raw.reqs), reqs = list.map(runReq).filter((x): x is Req => !!x);
  if (reqs.length !== list.length || reqs.length > MAX.reqs || validateReqs(reqs).length || unique(reqs).length !== reqs.length) return undefined;
  const items: Run["items"] = {}, prints: Run["prints"] = {};
  const savedP = obj(raw.prints);
  for (const [cid, v] of Object.entries(obj(raw.items))) {
    if (!candId(cid) || !Object.hasOwn(people, cid) || !Array.isArray(v)) continue;
    const print = str(own(savedP, cid), 60);
    items[cid] = reqs.map((q) => result(v.find((x) => isObj(x) && x.reqId === q.id), q, people[cid], print === candPrint(people[cid])));
    prints[cid] = print;
  }
  const e = obj(raw.engine);
  return { at: optTime(raw.at)!, jobText: raw.jobText.slice(0, MAX.job), reqs, items, prints, engine: { mode: e.mode === "llm" ? "llm" : "rules", label: str(e.label, 120, "Keyword matcher, no AI model") } };
}
function decision(raw: unknown): Decision {
  const d = obj(raw);
  return {
    status: STATUSES.includes(d.status as Status) ? (d.status as Status) : "undecided", reason: str(d.reason, MAX.reason),
    ...(typeof d.on === "string" ? { on: d.on.slice(0, 60) } : {}), ...rev("rev", d.rev), ...rev("reasonRev", d.reasonRev),
  };
}
function override(raw: unknown): Override | null {
  if (!isObj(raw)) return null;
  return { ...(isVerdict(raw.v) ? { v: raw.v } : {}), note: str(raw.note, MAX.note), on: str(raw.on, 60), ...rev("rev", raw.rev), ...rev("noteRev", raw.noteRev) };
}
function signoff(raw: unknown): Signoff | undefined {
  if (!isObj(raw) || typeof raw.by !== "string" || !safeId(raw.byId) || typeof raw.print !== "string") return undefined;
  const at = optTime(raw.at);
  return at ? { by: raw.by.slice(0, MAX.name), byId: raw.byId, at, print: raw.print.slice(0, 60) } : undefined;
}
function role(raw: unknown, people: Record<string, Candidate>): Role | null {
  if (!isObj(raw) || !safeId(raw.id) || typeof raw.jobText !== "string") return null;
  const applicants = [...new Set(arr(raw.applicants).filter((i): i is string => candId(i) && Object.hasOwn(people, i)))].slice(0, MAX.applicants);
  const dec = obj(raw.decisions), ov = obj(raw.overrides), notes = obj(raw.notes);
  const overrides: Role["overrides"] = {};
  for (const cid of applicants) {
    const list = Object.entries(obj(own(ov, cid))).flatMap(([k, v]) => { const o = reqId(k) ? override(v) : null; return o ? [[k, o] as const] : []; });
    if (list.length) overrides[cid] = Object.fromEntries(list);
  }
  const r = run(raw.run, people), s = signoff(raw.signoff);
  return {
    id: raw.id, title: str(raw.title, MAX.title), company: str(raw.company, MAX.company), agency: str(raw.agency, MAX.company), location: str(raw.location, MAX.location),
    jobText: raw.jobText.slice(0, MAX.job), reqs: rows(raw.reqs), applicants, blind: raw.blind !== false,
    ...(r ? { run: r } : {}), overrides,
    decisions: Object.fromEntries(applicants.map((c) => [c, decision(own(dec, c))])),
    notes: Object.fromEntries(applicants.flatMap((c) => { const n = str(own(notes, c), MAX.notes); return n ? [[c, n]] : []; })),
    ...(s ? { signoff: s } : {}),
    archived: raw.archived === true, starred: raw.starred === true, isSample: raw.isSample === true, createdAt: time(raw.createdAt),
    ...rev("detailsRev", raw.detailsRev), ...rev("jobRev", raw.jobRev), ...rev("reqsRev", raw.reqsRev), ...rev("blindRev", raw.blindRev), ...rev("archivedRev", raw.archivedRev), ...rev("starredRev", raw.starredRev),
  };
}
const wordRule = (raw: unknown): WordRule | null => (isObj(raw) && safeId(raw.id)
  ? { id: raw.id, phrase: str(raw.phrase, MAX.phrase), category: str(raw.category, MAX.category), why: str(raw.why, MAX.prose), fix: str(raw.fix, MAX.fix), enabled: raw.enabled === true, ...rev("rev", raw.rev) }
  : null);
const mapOf = <T extends { id: string }>(v: unknown, f: (x: unknown) => T | null) => {
  const out: Record<string, T> = {};
  for (const [k, x] of Object.entries(obj(v))) { const y = f(x); if (y && y.id === k) out[k] = y; }
  return out;
};
const ordering = (v: unknown, have: object) => [...new Set([...arr(v).filter((i): i is string => typeof i === "string" && Object.hasOwn(have, i)), ...Object.keys(have)])];

/** Reads saved state defensively: each damaged field is replaced and each unreadable row dropped, so no screen can crash on it. */
export function parseState(raw: string | null): State {
  const base = emptyState();
  if (!raw) return base;
  try {
    const j: unknown = JSON.parse(raw);
    if (!isObj(j) || j.v !== 2) return base;
    const members = unique(arr(j.members).flatMap((m): Member[] => (isObj(m) && safeId(m.id) && typeof m.name === "string" && m.name.trim() && typeof m.role === "string" && Object.hasOwn(ROLE_LABEL, m.role)
      ? [{ id: m.id, name: m.name.slice(0, MAX.name), email: str(m.email, MAX.email), role: m.role as MemberRole, status: m.status === "invited" ? "invited" : "active", ...rev("roleRev", m.roleRev) }] : [])));
    if (!members.some((m) => m.role === "admin" && m.status === "active")) return base;
    const people = mapOf(j.people, person);
    const roles = mapOf(j.roles, (x) => role(x, people));
    const d = obj(j.draft), cd = obj(j.candDraft), s = obj(j.settings), o = obj(j.onboarding);
    const audit = unique(arr(j.audit).flatMap((a) => (isObj(a) && count(a.id) && typeof a.detail === "string"
      ? [{ id: a.id, at: time(a.at), role: str(a.role, 50), type: str(a.type, 30, "note"), detail: a.detail.slice(0, 600), actor: str(a.actor, MAX.name, "Unknown") }] : []))).slice(-MAX.audit);
    const notices = unique(arr(j.notices).flatMap((n) => (isObj(n) && count(n.id) && typeof n.title === "string"
      ? [{ id: n.id, at: time(n.at), title: n.title.slice(0, 120), body: str(n.body, MAX.why), ...(typeof n.href === "string" && n.href.startsWith("/app/") ? { href: n.href.slice(0, 300) } : {}), read: n.read === true }] : []))).slice(0, MAX.notices);
    const apiKeys = unique(arr(j.apiKeys).flatMap((k) => (isObj(k) && safeId(k.id) && typeof k.name === "string" ? [{ id: k.id, name: k.name.slice(0, MAX.keyName), prefix: str(k.prefix, 20), createdAt: time(k.createdAt) }] : [])));
    const rules = unique(arr(j.rules).map(wordRule).filter((x): x is WordRule => !!x)).slice(0, MAX.rules);
    const num = (id: string) => Number(/^[a-z]{1,3}-(\d{1,11})$/i.exec(id)?.[1] ?? 0);
    // The next ids must be above every id already in use, whatever the saved counters say.
    const used = [...audit, ...notices].map((x) => x.id).concat([...Object.keys(roles), ...rules.map((x) => x.id), ...members.map((x) => x.id), ...apiKeys.map((x) => x.id)].map(num));
    const next = (ids: number[], saved: unknown) => ids.reduce((n, id) => Math.max(n, id + 1), count(saved) && saved >= 1 ? saved : 1);
    const draftReqs = rows(d.reqs);
    return {
      v: 2, seeded: true,
      me: typeof j.me === "string" && members.some((m) => m.id === j.me && m.status === "active") ? j.me : null,
      roles, order: ordering(j.order, roles), people, peopleOrder: ordering(j.peopleOrder, people), rules,
      draft: { title: str(d.title, MAX.title), company: str(d.company, MAX.company), agency: str(d.agency, MAX.company), location: str(d.location, MAX.location), jobText: str(d.jobText, MAX.job), reqs: draftReqs.length ? draftReqs : emptyDraft().reqs },
      candDraft: { name: str(cd.name, MAX.name), text: str(cd.text, MAX.resume) },
      audit, notices, members, apiKeys,
      outbox: Object.fromEntries(Object.entries(obj(j.outbox)).flatMap(([k, v]): [string, Edit][] => {
        const [rid, cid, kind] = k.split("|");
        const known = Object.hasOwn(roles, rid) && roles[rid].applicants.includes(cid) && (kind === "screen" || kind === "ask");
        return known && isObj(v) && typeof v.on === "string" && typeof v.text === "string" && v.text.length <= MAX.outgoing ? [[k, { on: v.on.slice(0, 60), text: v.text }]] : [];
      })),
      integrations: Object.fromEntries(Object.entries(obj(j.integrations)).filter(([k, v]) => safeName(k) && isObj(v)).map(([k, v]) => [k, { on: (v as Obj).on === true, ...rev("rev", (v as Obj).rev) }])),
      settings: { workspace: str(s.workspace, MAX.workspace, base.settings.workspace), ...rev("rev", s.rev) },
      onboarding: { dismissed: o.dismissed === true, steps: Object.fromEntries(Object.entries(obj(o.steps)).filter(([, v]) => v === true)) as Record<string, boolean> },
      nextId: next(used, j.nextId), nextCand: next(Object.keys(people).map(num), j.nextCand),
    };
  } catch { return base; }
}

export const me = (s: State) => s.members.find((m) => m.id === s.me) ?? null;
export type Permission = "edit" | "decide" | "rules" | "admin";
/** Mock role permissions, enforced in the browser only. A real product would also enforce them on a server. */
export function can(r: MemberRole | undefined, p: Permission): boolean {
  if (r === "admin") return true;
  if (r === "reviewer") return p !== "admin";
  return r === "contributor" && p === "edit";
}
export const allowed = (s: State, p: Permission) => can(me(s)?.role, p);
