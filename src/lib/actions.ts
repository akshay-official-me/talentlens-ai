import { allowed, emptyCandDraft, emptyDraft, emptyRow, isObj, me, MAX, parseState, ROLE_LABEL, safeName, type CandDraft, type Draft, type Edit, type MemberRole, type Permission, type State } from "./db";
import { outKey, type Kind } from "./outgoing";
import { applied, blockersFor, decisionBasis, fingerprint, overrideBasis, rowReqs, screened, staleReason, untieDecisions } from "./derive";
import { ensureWorkspace } from "./seed";
import { screenRules } from "./screen";
import { KEYWORDS, validateReqs } from "./score";
import { applyFix, findBias, type BiasFlag } from "./bias";
import { headerName, redact, redactQuote, sharesName } from "./redact";
import type { Candidate, Decision, ReqRow, Role, Run, Status, Verdict, WordRule } from "./types";

export type Result = { s: State; error?: string };

const DENIED = "Your role cannot do this. Sign in as a role that can.";
const GONE = "That role is no longer here.";
const ARCHIVED = "This role is archived. Restore it to change it.";
const fail = (s: State, error: string): Result => ({ s, error });
const ok = (s: State): Result => ({ s });
const now = () => new Date().toISOString();
const n = (x: number) => x.toLocaleString("en-GB");
/** Over-long text is refused whole, never cut. */
const long = (what: string, v: string, max: number) => (v.length > max ? `${what} can be ${n(max)} characters at most; that was ${n(v.length)}. Nothing was changed.` : null);
const firstLong = (list: [string, string, number][]) => list.map(([w, v, m]) => long(w, v, m)).find(Boolean) ?? null;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function addAudit(s: State, role: string, type: string, detail: string): State {
  const entry = { id: s.nextId, at: now(), role, type, detail: detail.slice(0, 600), actor: me(s)?.name ?? "System" };
  return { ...s, nextId: s.nextId + 1, audit: [...s.audit, entry].slice(-MAX.audit) };
}
export function addNotice(s: State, title: string, body: string, href?: string): State {
  return { ...s, nextId: s.nextId + 1, notices: [{ id: s.nextId, at: now(), title, read: false, body: body.slice(0, MAX.why), ...(href ? { href } : {}) }, ...s.notices].slice(0, MAX.notices) };
}
export const roleHref = (id: string, tab?: string) => `/app/role/?id=${encodeURIComponent(id)}${tab ? `&tab=${tab}` : ""}`;
/** Roles are named by ID in the activity log and notices, so a name typed into a title can never surface there. */
const tag = (r: Role) => `role ${r.id}`;

/** True while a saved sign-off still covers exactly what is on screen and nothing blocks it. */
export const signoffHolds = (s: State, r: Role) => !!r.signoff && r.signoff.print === fingerprint(s, r) && blockersFor(s, r, r.signoff.by, true).length === 0;

const put = (s: State, r: Role): State => ({ ...s, roles: { ...s.roles, [r.id]: r } });
/**
 * Removes every decision and sign-off that no longer covers what it was made on. Runs after every change and on every
 * load, so restoring, reopening or undoing can never bring an old one back to life.
 */
export function voidStale(s: State): State {
  let out = s;
  for (const saved of Object.values(s.roles)) {
    const { r, dropped } = untieDecisions(out, saved);
    if (dropped.length) {
      out = put(out, r);
      for (const cid of dropped) out = addAudit(out, r.id, "decision withdrawn", `Candidate ${cid}: asked for again because the resume, requirements, evidence or score changed`);
    }
    if (!r.signoff || signoffHolds(out, r)) continue;
    const next = { ...r };
    delete next.signoff;
    out = put(out, next);
    out = addAudit(out, r.id, "sign-off withdrawn", `${r.signoff.by}'s sign-off of ${tag(r)} withdrawn because what was signed changed`);
    out = addNotice(out, "Sign-off withdrawn", `${tag(r)} changed and needs a fresh sign-off.`, roleHref(r.id, "shortlist"));
  }
  return out;
}
/** Every read of saved data goes through here, so damaged data can never show an old decision or sign-off as current. */
export const loadState = (raw: string | null): State => voidStale(ensureWorkspace(parseState(raw)));

function open(s: State, id: string, p: Permission = "edit"): { r: Role } | { error: string } {
  if (!allowed(s, p)) return { error: DENIED };
  if (!Object.hasOwn(s.roles, id)) return { error: GONE };
  const r = s.roles[id];
  return r.archived ? { error: ARCHIVED } : { r };
}
const step = (s: State, k: string): State => (s.onboarding.steps[k] ? s : { ...s, onboarding: { ...s.onboarding, steps: { ...s.onboarding.steps, [k]: true } } });

/* ---------- session ---------- */
export function signIn(s: State, id: string): Result {
  const who = s.members.find((m) => m.id === id && m.status === "active");
  if (!who) return fail(s, "That person cannot sign in.");
  return ok(addAudit({ ...s, me: id }, "", "signed in", `${who.name} signed in as ${ROLE_LABEL[who.role]} (demo, no password)`));
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function member(s: State, f: { name: string; email: string }): { name: string; email: string } | { error: string } {
  const name = f.name.trim(), email = f.email.trim();
  const l = firstLong([["The name", name, MAX.name], ["The email", email, MAX.email]]);
  if (l) return { error: l };
  if (!safeName(name)) return { error: "Enter a name." };
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };
  if (s.members.some((m) => m.email.toLowerCase() === email.toLowerCase())) return { error: "That email already has a profile here." };
  return { name, email };
}
/** A local demo profile: no password and no server. The person becomes admin of the copy in this browser. */
export function signUp(s: State, f: { name: string; email: string }): Result {
  const p = member(s, f); if ("error" in p) return fail(s, p.error);
  const id = `u-${s.nextId}`;
  const out: State = { ...s, me: id, nextId: s.nextId + 1, members: [...s.members, { id, ...p, role: "admin", status: "active" }], onboarding: { dismissed: false, steps: {} } };
  return ok(addAudit(out, "", "signed up", `${p.name} created a demo profile`));
}
export const signOut = (s: State): Result => ok({ ...s, me: null });

/* ---------- drafts: saved as typed, never trimmed or cut ---------- */
const DRAFT_MAX: [keyof Omit<Draft, "reqs">, string, number][] = [["title", "The title", MAX.title], ["company", "The company", MAX.company], ["agency", "The agency", MAX.company], ["location", "The location", MAX.location], ["jobText", "The job ad", MAX.job]];
function badRows(rows: ReqRow[]): string | null {
  if (rows.length > MAX.reqs) return `A role can have ${MAX.reqs} requirements at most.`;
  return firstLong(rows.flatMap((r): [string, string, number][] => [["A requirement name", r.label, MAX.label], ["A keyword list", r.kw, MAX.kw]]))
    ?? (rows.some((r) => !/^\d{0,2}$/.test(r.minYears)) ? "Minimum years must be a whole number from 0 to 99." : null);
}
export function setDraft(s: State, patch: Partial<Draft>): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const bad = firstLong(DRAFT_MAX.flatMap(([k, what, max]): [string, string, number][] => (patch[k] === undefined ? [] : [[what, patch[k], max]]))) ?? (patch.reqs ? badRows(patch.reqs) : null);
  return bad ? fail(s, bad) : ok({ ...s, draft: { ...s.draft, ...patch } });
}
export const clearDraft = (s: State): Result => (allowed(s, "edit") ? ok({ ...s, draft: emptyDraft() }) : fail(s, DENIED));
export function setCandDraft(s: State, patch: Partial<CandDraft>): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const bad = firstLong([["The name", patch.name ?? "", MAX.name], ["The resume", patch.text ?? "", MAX.resume]]);
  return bad ? fail(s, bad) : ok({ ...s, candDraft: { ...s.candDraft, ...patch } });
}
export const nextReqId = (rows: ReqRow[]) => `r${rows.reduce((m, r) => Math.max(m, Number(r.id.slice(1)) || 0), 0) + 1}`;
export const newRow = (rows: ReqRow[]) => emptyRow(nextReqId(rows));

/* ---------- roles ---------- */
export function createRole(s: State): Result & { id?: string } {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const d = s.draft;
  if (Object.keys(s.roles).length >= MAX.roles) return fail(s, `This demo holds ${MAX.roles} roles. Delete one first.`);
  if (!d.title.trim()) return fail(s, "Give the role a title.");
  if (!d.jobText.trim()) return fail(s, "Paste or write the job ad.");
  const errors = validateReqs(rowReqs(d));
  if (errors.length) return fail(s, errors[0]);
  const id = `ro-${s.nextId}`;
  const r: Role = { id, title: d.title.trim(), company: d.company.trim(), agency: d.agency.trim(), location: d.location.trim(), jobText: d.jobText, reqs: d.reqs, applicants: [], blind: true, overrides: {}, decisions: {}, notes: {}, archived: false, starred: false, isSample: false, createdAt: now() };
  const out: State = { ...s, nextId: s.nextId + 1, roles: { ...s.roles, [id]: r }, order: [id, ...s.order], draft: emptyDraft() };
  return { s: step(addAudit(out, id, "role created", `Created ${tag(r)} with ${r.reqs.length} requirements`), "role"), id };
}
export type Details = Partial<Pick<Role, "title" | "company" | "agency" | "location">>;
export function editRole(s: State, id: string, patch: Details): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  const bad = firstLong([["The title", patch.title ?? "", MAX.title], ["The company", patch.company ?? "", MAX.company], ["The agency", patch.agency ?? "", MAX.company], ["The location", patch.location ?? "", MAX.location]]);
  if (bad) return fail(s, bad);
  const next = { ...o.r, ...patch };
  return same(next, o.r) ? ok(s) : ok(put(s, { ...next, detailsRev: s.nextId }));
}
export function setJob(s: State, id: string, jobText: string): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  const bad = long("The job ad", jobText, MAX.job);
  if (bad) return fail(s, bad);
  return jobText === o.r.jobText ? ok(s) : ok(put(s, { ...o.r, jobText, jobRev: s.nextId }));
}
export function setReqs(s: State, id: string, reqs: ReqRow[]): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  const bad = badRows(reqs);
  if (bad) return fail(s, bad);
  return same(reqs, o.r.reqs) ? ok(s) : ok(put(s, { ...o.r, reqs, reqsRev: s.nextId }));
}
/** Rewrites one flagged phrase, in the draft ("") or in a saved role. */
export function fixWording(s: State, id: string, flag: BiasFlag): Result {
  const text = id ? s.roles[id]?.jobText : s.draft.jobText;
  if (text === undefined) return fail(s, GONE);
  if (!findBias(text, s.rules).some((f) => f.ruleId === flag.ruleId && f.index === flag.index && f.phrase === flag.phrase)) return fail(s, "The text moved since that flag was shown. Check the list again.");
  const next = applyFix(text, flag);
  const res = id ? setJob(s, id, next) : setDraft(s, { jobText: next });
  return res.error || !id ? res : ok(addAudit(res.s, id, "wording changed", `Rewrote a flagged phrase (${flag.category.toLowerCase()}) in role ${id}`));
}
export function setBlind(s: State, id: string, blind: boolean): Result {
  const o = open(s, id, "decide"); if ("error" in o) return fail(s, o.error);
  if (o.r.blind === blind) return ok(s);
  return ok(addAudit(put(s, { ...o.r, blind, blindRev: s.nextId }), id, "blind review", `Blind review turned ${blind ? "on" : "off"} for ${tag(o.r)}`));
}
export function starRole(s: State, id: string, starred: boolean): Result {
  if (!allowed(s, "edit") || !Object.hasOwn(s.roles, id)) return fail(s, DENIED);
  return ok({ ...put(s, { ...s.roles[id], starred, starredRev: s.nextId }), nextId: s.nextId + 1 });
}
export function archiveRoles(s: State, ids: string[], archived: boolean): Result {
  if (!allowed(s, "decide")) return fail(s, DENIED);
  const list = ids.filter((i) => Object.hasOwn(s.roles, i) && s.roles[i].archived !== archived);
  if (!list.length) return fail(s, "Nothing to change.");
  let out = s;
  for (const id of list) {
    const next: Role = { ...out.roles[id], archived, archivedRev: out.nextId };
    // Archiving withdraws a sign-off for good; restoring needs a fresh one.
    const had = !!next.signoff;
    delete next.signoff;
    out = addAudit(put(out, next), id, archived ? "archived" : "restored", `${archived ? "Archived" : "Restored"} ${tag(next)}${had ? "; its sign-off was withdrawn" : ""}`);
  }
  return ok(out);
}
export function deleteRole(s: State, id: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can delete a role.");
  const r = s.roles[id];
  if (!r) return fail(s, GONE);
  const roles = { ...s.roles };
  delete roles[id];
  return ok(addAudit({ ...s, roles, order: s.order.filter((i) => i !== id), outbox: forget(s.outbox, (rid) => rid === id) }, "", "role deleted", `Deleted ${tag(r)}`));
}

/* ---------- people ---------- */
function checkPerson(f: CandDraft): { name: string; text: string } | { error: string } {
  const name = f.name.trim(), text = f.text;
  const l = firstLong([["The name", name, MAX.name], ["The resume", text, MAX.resume]]);
  if (l) return { error: l };
  if (!safeName(name) || name.length < 2) return { error: "Enter the candidate's name. It is needed to remove it from the blind view." };
  if (text.trim().length < 40) return { error: "Paste the resume text (at least 40 characters)." };
  const header = headerName(text);
  if (header && !sharesName(header, name)) return { error: `The resume starts with “${header}”, which shares no part with the name entered. Check the name, or that line could stay visible in blind review.` };
  return { name, text };
}
export function addCandidate(s: State, f: CandDraft, roleId?: string): Result & { id?: string } {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  if (Object.keys(s.people).length >= MAX.people) return fail(s, `This demo holds ${MAX.people} candidates. Remove one first.`);
  const p = checkPerson(f); if ("error" in p) return fail(s, p.error);
  const id = `C-${String(s.nextCand).padStart(2, "0")}`;
  const who: Candidate = { id, ...p, isSample: false, createdAt: now() };
  let out: State = { ...s, nextCand: s.nextCand + 1, people: { ...s.people, [id]: who }, peopleOrder: [...s.peopleOrder, id], candDraft: emptyCandDraft() };
  out = step(addAudit(out, "", "candidate added", `Added candidate ${id} to the pool`), "candidate");
  if (!roleId) return { s: out, id };
  const joined = addApplicants(out, roleId, [id]);
  return joined.error ? fail(s, joined.error) : { s: joined.s, id };
}
export function editCandidate(s: State, id: string, f: CandDraft): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const who = s.people[id];
  if (!who) return fail(s, "That candidate is no longer here.");
  const p = checkPerson(f); if ("error" in p) return fail(s, p.error);
  if (p.name === who.name && p.text === who.text) return ok(s);
  return ok(addAudit({ ...s, people: { ...s.people, [id]: { ...who, ...p, rev: s.nextId } } }, "", "candidate edited", `Edited candidate ${id}; decisions made on the old resume are asked for again`));
}
export function deleteCandidate(s: State, id: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can delete a candidate.");
  if (!s.people[id]) return fail(s, "That candidate is already gone.");
  const people = { ...s.people };
  delete people[id];
  const roles = Object.fromEntries(Object.entries(s.roles).map(([k, r]) => [k, r.applicants.includes(id) ? without(r, id) : r]));
  return ok(addAudit({ ...s, people, roles, peopleOrder: s.peopleOrder.filter((i) => i !== id), outbox: forget(s.outbox, (_, cid) => cid === id) }, "", "candidate deleted", `Deleted candidate ${id} from this browser`));
}
const forget = (box: State["outbox"], gone: (rid: string, cid: string) => boolean) => Object.fromEntries(Object.entries(box).filter(([k]) => { const [rid, cid] = k.split("|"); return !gone(rid, cid); }));
/** Keeps (or drops) a reviewer's edit of a message before it is sent. It changes no finding, decision or sign-off. */
export function setOutgoing(s: State, id: string, cid: string, kind: Kind, edit: Edit | undefined): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  if (!o.r.applicants.includes(cid)) return fail(s, "That candidate is not on this role.");
  const l = edit && long("The message", edit.text, MAX.outgoing); if (l) return fail(s, l);
  const outbox = { ...s.outbox };
  if (edit) outbox[outKey(id, cid, kind)] = edit; else delete outbox[outKey(id, cid, kind)];
  return ok({ ...s, outbox });
}
function without(r: Role, cid: string): Role {
  const drop = <T,>(m: Record<string, T>) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== cid));
  const run = r.run ? { ...r.run, items: drop(r.run.items), prints: drop(r.run.prints) } : undefined;
  return { ...r, applicants: r.applicants.filter((c) => c !== cid), decisions: drop(r.decisions), overrides: drop(r.overrides), notes: drop(r.notes), ...(run ? { run } : {}) };
}
export function addApplicants(s: State, id: string, cids: string[]): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  const add = [...new Set(cids)].filter((c) => s.people[c] && !o.r.applicants.includes(c));
  if (!add.length) return fail(s, "Those candidates are already on this role.");
  if (o.r.applicants.length + add.length > MAX.applicants) return fail(s, `A role can hold ${MAX.applicants} candidates; adding these would make ${o.r.applicants.length + add.length}. Nothing was added.`);
  const r: Role = { ...o.r, applicants: [...o.r.applicants, ...add], decisions: { ...o.r.decisions, ...Object.fromEntries(add.map((c) => [c, { status: "undecided", reason: "" } as Decision])) } };
  return ok(addAudit(put(s, r), id, "applicants added", `Added ${add.join(", ")} to ${tag(r)}`));
}
export function removeApplicant(s: State, id: string, cid: string): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  if (!o.r.applicants.includes(cid)) return fail(s, "That candidate is not on this role.");
  return ok(addAudit({ ...put(s, without(o.r, cid)), outbox: forget(s.outbox, (rid, c) => rid === id && c === cid) }, id, "applicant removed", `Removed candidate ${cid} from ${tag(o.r)}`));
}

/* ---------- screening ---------- */
function screenable(s: State, r: Role): string | null {
  if (!r.applicants.length) return "Add at least one candidate first.";
  const errors = validateReqs(rowReqs(r));
  if (errors.length) return errors[0];
  return rowReqs(r).some((q) => q.keywords.length > KEYWORDS) ? "Too many keywords." : null;
}
function saved(s: State, r: Role, run: Run): State {
  const out = put(s, { ...r, run });
  return step(addAudit(out, r.id, "screened", `Screened ${r.applicants.length} candidates for ${tag(r)}: ${run.engine.label}`), "screen");
}
export function screenRole(s: State, id: string): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  const bad = screenable(s, o.r);
  return bad ? fail(s, bad) : ok(saved(s, o.r, screenRules(s, o.r, now())));
}
/** What a live screen reads. If any of it changes while the model is answering, the result is thrown away. */
export const screenKey = (s: State, r: Role) => JSON.stringify([r.jobText, rowReqs(r), r.applicants.map((c) => [c, s.people[c]?.name, s.people[c]?.text])]);
export function startLive(s: State, id: string): { error: string } | { key: string; role: Role } {
  const o = open(s, id); if ("error" in o) return o;
  const bad = screenable(s, o.r);
  return bad ? { error: bad } : { key: screenKey(s, o.r), role: o.r };
}
export function saveLive(s: State, id: string, key: string, engine: string, items: Run["items"]): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  if (screenKey(s, o.r) !== key) return fail(s, "The role or a resume changed while the model was answering, so nothing was saved. Run it again.");
  if (o.r.applicants.some((c) => !items[c])) return fail(s, "The model did not answer for every candidate, so nothing was saved.");
  const edited = o.r.applicants.filter((c) => items[c].some((i) => i.edited)).length;
  const label = edited ? `${engine.slice(0, 80)}; text edited before sending (${edited})` : engine.slice(0, 120);
  const run: Run = { ...screenRules(s, o.r, now()), engine: { mode: "llm", label } };
  run.items = Object.fromEntries(o.r.applicants.map((c) => [c, items[c].map((i) => ({ ...i, quote: redactQuote(i.quote, s.people[c].text, s.people[c].name), why: redact(i.why, s.people[c].name) }))]));
  return ok(saved(s, o.r, run));
}

/* ---------- review ---------- */
function reviewable(s: State, id: string, cid: string, p: Permission): { r: Role } | { error: string } {
  const o = open(s, id, p); if ("error" in o) return o;
  if (!o.r.applicants.includes(cid)) return { error: "That candidate is not on this role." };
  if (!screened(o.r, cid)) return { error: "Screen the role first." };
  const stale = staleReason(s, o.r);
  return stale ? { error: `${stale} Run the screen again before changing the review.` } : o;
}
const overrideAt = (r: Role, cid: string, rid: string) => r.overrides[cid]?.[rid] ?? { note: "", on: "" };
const withOverride = (r: Role, cid: string, rid: string, o: Role["overrides"][string][string]): Role => ({ ...r, overrides: { ...r.overrides, [cid]: { ...r.overrides[cid], [rid]: o } } });
/** A reviewer's own verdict for one requirement; undefined goes back to the tool's finding. */
export function setVerdict(s: State, id: string, cid: string, rid: string, v: Verdict | undefined): Result {
  const o = reviewable(s, id, cid, "decide"); if ("error" in o) return fail(s, o.error);
  const basis = overrideBasis(s, o.r, cid, rid);
  if (!basis) return fail(s, "That requirement is not part of the last screen.");
  const was = overrideAt(o.r, cid, rid);
  const next = { ...was, on: basis, rev: s.nextId };
  if (v) next.v = v; else delete next.v;
  if ((applied(s, o.r, cid)[rid] ?? "") === (v ?? "")) return ok(s);
  return ok(addAudit(put(s, withOverride(o.r, cid, rid, next)), id, "verdict changed", `Candidate ${cid}, requirement ${rid}: ${v ? `reviewer set “${v}”` : "back to the tool's finding"}`));
}
export function setVerdictNote(s: State, id: string, cid: string, rid: string, note: string): Result {
  const o = reviewable(s, id, cid, "decide"); if ("error" in o) return fail(s, o.error);
  const bad = long("A note", note, MAX.note);
  if (bad) return fail(s, bad);
  const was = overrideAt(o.r, cid, rid);
  return note === was.note ? ok(s) : ok(put(s, withOverride(o.r, cid, rid, { ...was, note, noteRev: s.nextId })));
}
const decisionAt = (r: Role, cid: string): Decision => r.decisions[cid] ?? { status: "undecided", reason: "" };
export function decide(s: State, id: string, cid: string, status: Status): Result {
  const o = reviewable(s, id, cid, "decide"); if ("error" in o) return fail(s, o.error);
  const was = decisionAt(o.r, cid);
  if (was.status === status) return ok(s);
  const next: Decision = { ...was, status, rev: s.nextId };
  if (status === "undecided") delete next.on; else next.on = decisionBasis(s, o.r, cid);
  const out = put(s, { ...o.r, decisions: { ...o.r.decisions, [cid]: next } });
  return ok(step(addAudit(out, id, "decision", `Candidate ${cid}: ${status === "declined" ? "not shortlisted" : status}`), "decide"));
}
export function setReason(s: State, id: string, cid: string, reason: string): Result {
  const o = open(s, id, "decide"); if ("error" in o) return fail(s, o.error);
  if (!o.r.applicants.includes(cid)) return fail(s, "That candidate is not on this role.");
  const bad = long("A reason", reason, MAX.reason);
  if (bad) return fail(s, bad);
  const was = decisionAt(o.r, cid);
  return reason === was.reason ? ok(s) : ok(put(s, { ...o.r, decisions: { ...o.r.decisions, [cid]: { ...was, reason, reasonRev: s.nextId } } }));
}
/** Interview notes belong to the person writing them: not exported and not part of the sign-off. */
export function setNotes(s: State, id: string, cid: string, text: string): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  if (!o.r.applicants.includes(cid)) return fail(s, "That candidate is not on this role.");
  const bad = long("Interview notes", text, MAX.notes);
  return bad ? fail(s, bad) : ok(put(s, { ...o.r, notes: { ...o.r.notes, [cid]: text } }));
}
export const appendNotes = (s: State, id: string, cid: string, extra: string): Result => {
  const was = s.roles[id]?.notes[cid] ?? "";
  return setNotes(s, id, cid, was.trim() ? `${was}\n\n${extra}` : extra);
};
/** `seen` is the fingerprint of what was on screen when the box was ticked. */
export function signOff(s: State, id: string, seen: string): Result {
  const o = open(s, id, "decide"); if ("error" in o) return fail(s, o.error);
  const who = me(s)!;
  if (seen !== fingerprint(s, o.r)) return fail(s, "Something changed after you ticked the box. Read it again, then confirm.");
  const blockers = blockersFor(s, o.r, who.name, true);
  if (blockers.length) return fail(s, blockers[0]);
  const out = put(s, { ...o.r, signoff: { by: who.name, byId: who.id, at: now(), print: seen } });
  const picked = o.r.applicants.filter((c) => o.r.decisions[c]?.status === "shortlist").length;
  return ok(step(addAudit(out, id, "signed off", `Signed off ${tag(o.r)}: ${picked} shortlisted`), "signoff"));
}
export function reopen(s: State, id: string): Result {
  const o = open(s, id, "decide"); if ("error" in o) return fail(s, o.error);
  if (!o.r.signoff) return fail(s, "This role is not signed off.");
  const next = { ...o.r };
  delete next.signoff;
  return ok(addAudit(put(s, next), id, "reopened", `Reopened ${tag(o.r)}; it needs a fresh sign-off`));
}
/** The role, only if its sign-off still holds right now. Export, print and share all go through this. */
export function releasable(s: State, id: string): Role | null {
  const r = s.roles[id];
  return s.me && r && !r.archived && signoffHolds(s, r) ? r : null;
}
export const logExport = (s: State, id: string, kind: string): Result => ok(step(addAudit(s, id, "export", `${kind} of role ${id}`), "export"));

/* ---------- wording rules ---------- */
export function addRule(s: State, f: { phrase: string; category: string; why: string; fix: string }): Result {
  if (!allowed(s, "rules")) return fail(s, DENIED);
  const bad = firstLong([["The phrase", f.phrase, MAX.phrase], ["The category", f.category, MAX.category], ["The explanation", f.why, MAX.prose], ["The replacement", f.fix, MAX.fix]]);
  if (bad) return fail(s, bad);
  if (!f.phrase.trim()) return fail(s, "Enter the word or phrase to flag.");
  if (s.rules.length >= MAX.rules) return fail(s, `Keep to ${MAX.rules} team rules.`);
  if (s.rules.some((r) => r.phrase.trim().toLowerCase() === f.phrase.trim().toLowerCase())) return fail(s, "That phrase already has a rule.");
  const rule: WordRule = { id: `wr-${s.nextId}`, ...f, enabled: true };
  return ok(addAudit({ ...s, nextId: s.nextId + 1, rules: [...s.rules, rule] }, "", "rule added", `Added a team wording rule (${rule.id})`));
}
export function updateRule(s: State, id: string, patch: Partial<Omit<WordRule, "id" | "rev">>): Result {
  if (!allowed(s, "rules")) return fail(s, DENIED);
  const was = s.rules.find((r) => r.id === id);
  if (!was) return fail(s, "That rule is gone.");
  const bad = firstLong([["The phrase", patch.phrase ?? "", MAX.phrase], ["The category", patch.category ?? "", MAX.category], ["The explanation", patch.why ?? "", MAX.prose], ["The replacement", patch.fix ?? "", MAX.fix]]);
  if (bad) return fail(s, bad);
  const next = { ...was, ...patch };
  return same(next, was) ? ok(s) : ok({ ...s, nextId: s.nextId + 1, rules: s.rules.map((r) => (r.id === id ? { ...next, rev: s.nextId } : r)) });
}
export function removeRule(s: State, id: string): Result {
  if (!allowed(s, "rules")) return fail(s, DENIED);
  if (!s.rules.some((r) => r.id === id)) return fail(s, "That rule is already gone.");
  return ok(addAudit({ ...s, rules: s.rules.filter((r) => r.id !== id) }, "", "rule removed", `Removed team wording rule ${id}`));
}

/* ---------- workspace ---------- */
export function invite(s: State, f: { name: string; email: string; role: MemberRole }): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can invite people.");
  const p = member(s, f); if ("error" in p) return fail(s, p.error);
  const out: State = { ...s, nextId: s.nextId + 1, members: [...s.members, { id: `u-${s.nextId}`, ...p, role: f.role, status: "invited" }] };
  return ok(addAudit(out, "", "invited", `${p.name} added as ${ROLE_LABEL[f.role]} (simulated; no email is sent)`));
}
const lastAdmin = (s: State, id: string) => !s.members.some((m) => m.id !== id && m.role === "admin" && m.status === "active");
export function setMemberRole(s: State, id: string, role: MemberRole): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can change roles.");
  const m = s.members.find((x) => x.id === id);
  if (!m) return fail(s, "That person is gone.");
  if (role !== "admin" && lastAdmin(s, id)) return fail(s, "Keep at least one active admin.");
  return ok(addAudit({ ...s, members: s.members.map((x) => (x.id === id ? { ...x, role, roleRev: s.nextId } : x)) }, "", "role changed", `${m.name} is now ${ROLE_LABEL[role]}`));
}
export function removeMember(s: State, id: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can remove people.");
  const m = s.members.find((x) => x.id === id);
  if (!m) return fail(s, "That person is already gone.");
  if (id === s.me) return fail(s, "You cannot remove yourself.");
  if (lastAdmin(s, id)) return fail(s, "Keep at least one active admin.");
  return ok(addAudit({ ...s, members: s.members.filter((x) => x.id !== id) }, "", "removed", `${m.name} removed from the workspace`));
}
export function updateSettings(s: State, workspace: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can change the workspace.");
  const bad = long("The workspace name", workspace, MAX.workspace);
  if (bad) return fail(s, bad);
  return workspace === s.settings.workspace ? ok(s) : ok({ ...s, nextId: s.nextId + 1, settings: { workspace, rev: s.nextId } });
}
export function createApiKey(s: State, name: string, secret: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can manage keys.");
  const bad = long("The key name", name, MAX.keyName);
  if (bad) return fail(s, bad);
  if (!name.trim()) return fail(s, "Name the key.");
  // Only a short prefix is kept; the full demo key is shown once and then forgotten.
  const key = { id: `k-${s.nextId}`, name: name.trim(), prefix: secret.slice(0, 10), createdAt: now() };
  return ok(addAudit({ ...s, nextId: s.nextId + 1, apiKeys: [...s.apiKeys, key] }, "", "key created", `Demo key “${key.name}” created`));
}
export function revokeApiKey(s: State, id: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can manage keys.");
  const k = s.apiKeys.find((x) => x.id === id);
  if (!k) return fail(s, "That key is already gone.");
  return ok(addAudit({ ...s, apiKeys: s.apiKeys.filter((x) => x.id !== id) }, "", "key revoked", `Demo key “${k.name}” revoked`));
}
export function setIntegration(s: State, id: string, on: boolean): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can change integrations.");
  return ok(addAudit({ ...s, integrations: { ...s.integrations, [id]: { on, rev: s.nextId } } }, "", "integration", `${id}: simulated connection turned ${on ? "on" : "off"}`));
}
export const markStep = (s: State, k: string): Result => ok(step(s, k));
export const dismissOnboarding = (s: State): Result => ok({ ...s, onboarding: { ...s.onboarding, dismissed: true } });
export const readNotices = (s: State): Result => ok({ ...s, notices: s.notices.map((x) => ({ ...x, read: true })) });

/* ---------- undo ---------- */
const keyed = (v: unknown): v is { id: unknown }[] => Array.isArray(v) && v.length > 0 && v.every((x) => isObj(x) && "id" in x) && !v.some((x) => "kw" in (x as object));
/** Fields that only make sense together, each with the stamp of its last change. */
function unitsOf(v: Record<string, unknown>): string[][] {
  if ("applicants" in v) return [["title", "company", "agency", "location", "detailsRev"], ["jobText", "jobRev"], ["reqs", "reqsRev"], ["blind", "blindRev"], ["archived", "archivedRev"], ["starred", "starredRev"]];
  if ("status" in v && "reason" in v) return [["status", "rev", "on"], ["reason", "reasonRev"]];
  if ("note" in v && "on" in v) return [["v", "rev", "on"], ["note", "noteRev"]];
  if ("isSample" in v && "text" in v) return [["name", "text", "rev"]];
  if ("phrase" in v) return [["phrase", "category", "why", "fix", "enabled", "rev"]];
  if ("email" in v && "role" in v) return [["role", "roleRev"]];
  if ("workspace" in v) return [["workspace", "rev"]];
  if (typeof v.on === "boolean") return [["on", "rev"]];
  return [];
}
/** Candidates come and go one by one: undo puts back those the change removed and takes out those it added. */
function revertList(before: string[], after: string[], current: string[], skipped: { n: number }): string[] {
  const out = current.filter((c) => before.includes(c) || !after.includes(c));
  for (const c of before.filter((c) => !after.includes(c) && !out.includes(c))) {
    if (out.length >= MAX.applicants) skipped.n++;
    else out.splice(Math.min(before.indexOf(c), out.length), 0, c);
  }
  return out;
}
/** A screen is restored whole, or candidate by candidate while it is still the same screen. */
function revertRun(before: Run | undefined, after: Run | undefined, current: Run | undefined, skipped: { n: number }): Run | undefined {
  if (same(before ?? null, after ?? null)) return current;
  if (same(current ?? null, after ?? null)) return before;
  if (!before || !after || !current || current.at !== after.at) { skipped.n++; return current; }
  return { ...current, items: revert(before.items, after.items, current.items, skipped) as Run["items"], prints: revert(before.prints, after.prints, current.prints, skipped) as Run["prints"] };
}
/** Reverts only what one change altered, and only where nothing newer has altered it since. */
function revert(before: unknown, after: unknown, current: unknown, skipped: { n: number }): unknown {
  if (same(before, after)) return current;
  if (same(current, after)) return before;
  if (keyed(before) && keyed(after) && keyed(current)) {
    const map = (l: { id: unknown }[]) => Object.fromEntries(l.map((x) => [String(x.id), x]));
    const merged = revert(map(before), map(after), map(current), skipped) as Record<string, { id: unknown } | undefined>;
    const order = [...new Set([...before, ...current].map((x) => String(x.id)))];
    return order.flatMap((k) => (merged[k] ? [merged[k]] : []));
  }
  if (isObj(before) && isObj(after) && isObj(current)) {
    const out: Record<string, unknown> = {};
    const grouped = new Set<string>();
    for (const unit of unitsOf(current)) {
      const pick = (o: Record<string, unknown>) => unit.map((k) => o[k] ?? null);
      let from = current;
      if (!same(pick(before), pick(after))) { if (same(pick(current), pick(after))) from = before; else skipped.n++; }
      for (const k of unit) { grouped.add(k); if (from[k] !== undefined) out[k] = from[k]; }
    }
    if ("applicants" in current) {
      const [b, a, c] = [before, after, current] as unknown as Role[];
      grouped.add("applicants").add("run");
      out.applicants = revertList(b.applicants, a.applicants, c.applicants, skipped);
      const run = revertRun(b.run, a.run, c.run, skipped);
      if (run) out.run = run;
    }
    for (const k of new Set([...Object.keys(before), ...Object.keys(after), ...Object.keys(current)])) {
      if (grouped.has(k)) continue;
      const v = revert(before[k], after[k], current[k], skipped);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  skipped.n++;
  return current;
}
/** Everything a person typed that an undo might have to hand back, keyed by where it lives. */
function typed(s: State): Map<string, string> {
  const out = new Map<string, string>();
  const add = (where: string, text: string | undefined) => { if (text?.trim()) out.set(where, text); };
  for (const [id, r] of Object.entries(s.roles)) {
    const at = (what: string, cid: string) => `${what} for candidate ${cid}, role “${r.title}” (${id})`;
    for (const [c, d] of Object.entries(r.decisions)) add(at("Decision reason", c), d.reason);
    for (const [c, n] of Object.entries(r.notes)) add(at("Interview notes", c), n);
    for (const [c, m] of Object.entries(r.overrides)) for (const [q, o] of Object.entries(m)) add(at(`Reviewer note on ${q}`, c), o.note);
  }
  for (const [k, e] of Object.entries(s.outbox)) add(`Edited outgoing message (${k.split("|").join(", ")})`, e.text);
  add("New role draft: title", s.draft.title);
  add("New role draft: job ad", s.draft.jobText);
  add("New candidate draft: name", s.candDraft.name);
  add("New candidate draft: resume", s.candDraft.text);
  return out;
}
/** Text the change removed that is still missing after the undo. */
function missing(before: State, after: State, result: State): string {
  const gone = typed(after), back = typed(result);
  return [...typed(before)].filter(([k, v]) => gone.get(k) !== v && back.get(k) !== v).map(([k, v]) => `${k}\n${v}`).join("\n\n");
}
export function undoChange(current: State, before: State, after: State): Result & { skipped: number; lost: string } {
  if (!current.me || current.me !== after.me || !allowed(current, "edit")) return { s: current, error: "Sign in as the same person to undo this.", skipped: 0, lost: "" };
  const strip = (s: State) => ({ roles: s.roles, people: s.people, rules: s.rules, members: s.members, apiKeys: s.apiKeys, integrations: s.integrations, settings: s.settings, draft: s.draft, candDraft: s.candDraft, outbox: s.outbox });
  const skipped = { n: 0 };
  const r = revert(strip(before), strip(after), strip(current), skipped) as ReturnType<typeof strip>;
  const roles = Object.fromEntries(Object.entries(r.roles).map(([id, x]) => {
    // Undo can take a sign-off away but never hand one back: that takes a fresh look.
    const next = { ...x, applicants: x.applicants.filter((c) => Object.hasOwn(r.people, c)) };
    const live = current.roles[id]?.signoff;
    if (live) next.signoff = live; else delete next.signoff;
    return [id, next];
  }));
  const reorder = (now: string[], was: string[], have: object) => {
    const out = [...new Set([...now, ...Object.keys(have)])].filter((i) => Object.hasOwn(have, i));
    for (const id of was.filter((i) => Object.hasOwn(have, i) && !now.includes(i))) { out.splice(out.indexOf(id), 1); out.splice(Math.min(was.indexOf(id), out.length), 0, id); }
    return out;
  };
  const out: State = { ...current, ...r, roles, order: reorder(current.order, before.order, roles), peopleOrder: reorder(current.peopleOrder, before.peopleOrder, r.people) };
  const done = voidStale(addAudit(out, "", "undo", "Last change undone"));
  return { s: done, skipped: skipped.n, lost: missing(before, after, done) };
}
