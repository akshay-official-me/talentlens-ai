import { describe, expect, it } from "vitest";
import * as A from "../src/lib/actions";
import { DAMAGED, MAX, type State } from "../src/lib/db";
import { fingerprint, staleReason, statusOf, scoreOf, decisionBasis } from "../src/lib/derive";
import { shortlist, shortlistCsv } from "../src/lib/exporter";

const fresh = () => A.signIn(A.loadState(null), "u-1").s;
const reload = (s: State) => A.loadState(JSON.stringify(s));
/** What the screen does on every click: apply the action, then withdraw anything stale. */
const run = (s: State, f: (s: State) => A.Result) => { const r = f(s); expect(r.error).toBeUndefined(); return A.voidStale(r.s); };
const R = "ro-1";
const decided = (s: State, cid: string, status: "shortlist" | "hold" | "declined" = "shortlist", reason = "Clear evidence") =>
  run(run(s, (x) => A.setReason(x, R, cid, reason)), (x) => A.decide(x, R, cid, status));
const allDecided = () => fresh().roles[R].applicants.reduce((s, c) => decided(s, c), fresh());
const signed = () => { const s = allDecided(); return run(s, (x) => A.signOff(x, R, fingerprint(x, x.roles[R]))); };

describe("seeded demo", () => {
  it("survives a save and reload unchanged, with one valid sign-off", () => {
    const s = fresh();
    expect(reload(s)).toEqual(s);
    expect(s.roles["ro-2"].signoff).toBeTruthy();
    expect(statusOf(s, s.roles["ro-2"])).toBe("signed off");
    expect(A.releasable(s, "ro-2")).toBeTruthy();
    expect(A.releasable(A.signOut(s).s, "ro-2")).toBeNull();
  });
});

describe("a decision is tied to the exact content and score it was made on", () => {
  it("is withdrawn when a verdict changes, and stays withdrawn after changing back (A, B, A)", () => {
    let s = decided(fresh(), "C-02", "hold", "Needs a look");
    const before = scoreOf(s, s.roles[R], "C-02");
    s = run(s, (x) => A.setVerdict(x, R, "C-02", "r2", "none"));
    expect(s.roles[R].decisions["C-02"]).toMatchObject({ status: "undecided", reason: "Needs a look" });
    s = run(s, (x) => A.setVerdict(x, R, "C-02", "r2", undefined));
    expect(scoreOf(s, s.roles[R], "C-02")).toBe(before);
    expect(s.roles[R].decisions["C-02"].status).toBe("undecided");
  });
  it("is withdrawn when the resume changes and stays withdrawn when it changes back", () => {
    let s = decided(fresh(), "C-02");
    const was = s.people["C-02"];
    s = run(s, (x) => A.editCandidate(x, "C-02", { name: was.name, text: was.text + "\n- more" }));
    s = run(s, (x) => A.editCandidate(x, "C-02", { name: was.name, text: was.text }));
    expect(s.roles[R].decisions["C-02"].status).toBe("undecided");
  });
  it("blocks deciding while the screen is out of date", () => {
    const s = run(fresh(), (x) => A.setJob(x, R, x.roles[R].jobText + " More."));
    expect(staleReason(s, s.roles[R])).toMatch(/job ad changed/);
    expect(A.decide(s, R, "C-01", "shortlist").error).toMatch(/Run the screen again/);
  });
  it("drops a reviewer's changed verdict when a new screen finds something else, keeping the note", () => {
    let s = run(fresh(), (x) => A.setVerdict(x, R, "C-02", "r5", "met"));
    s = run(s, (x) => A.setVerdictNote(x, R, "C-02", "r5", "Saw it in the portfolio"));
    const was = s.people["C-02"];
    s = run(s, (x) => A.editCandidate(x, "C-02", { name: was.name, text: was.text + "\n- Built pandas pipelines in Python." }));
    s = run(s, (x) => A.screenRole(x, R));
    expect(s.roles[R].overrides["C-02"].r5.note).toBe("Saw it in the portfolio");
    expect(s.roles[R].decisions["C-02"].status).toBe("undecided");
    expect(decisionBasis(s, s.roles[R], "C-02")).toBeTruthy();
  });
});

describe("sign-off", () => {
  it("needs every decision, the tick on what is on screen, and a decide role", () => {
    const s = allDecided();
    expect(A.signOff(s, R, "old").error).toMatch(/changed after you ticked/);
    const recruiter = A.signIn(s, "u-3").s;
    expect(A.signOff(recruiter, R, fingerprint(recruiter, recruiter.roles[R])).error).toMatch(/role cannot/i);
  });
  it("is withdrawn by archive and does not return on restore", () => {
    let s = run(signed(), (x) => A.archiveRoles(x, [R], true));
    s = run(s, (x) => A.archiveRoles(x, [R], false));
    expect(s.roles[R].signoff).toBeUndefined();
  });
  it("never comes back through undo, of the change or of a reopen", () => {
    const s = signed();
    for (const f of [(x: State) => A.archiveRoles(x, [R], true), (x: State) => A.reopen(x, R), (x: State) => A.setReason(x, R, "C-01", "Other"), (x: State) => A.removeApplicant(x, R, "C-01")]) {
      const after = run(s, f);
      expect(after.roles[R].signoff).toBeUndefined();
      expect(A.undoChange(after, s, after).s.roles[R].signoff).toBeUndefined();
    }
  });
  it("only releases a shortlist while it holds, with names removed in blind mode", () => {
    const base = run(fresh(), (x) => A.setReason(x, R, "C-01", "Priya was strong; priya.raghunathan@example.test"));
    let s = base.roles[R].applicants.reduce((x, c) => decided(x, c, "shortlist", c === "C-01" ? x.roles[R].decisions[c].reason : "Good, better than Raghunathan"), base);
    s = run(s, (x) => A.editRole(x, R, { title: "Analyst (for Marcus Oyelaran)" }));
    expect(A.releasable(s, R)).toBeNull();
    s = run(s, (x) => A.signOff(x, R, fingerprint(x, x.roles[R])));
    const csv = shortlistCsv(s, A.releasable(s, R)!);
    for (const c of s.roles[R].applicants) for (const part of s.people[c].name.split(/[\s-]+/)) expect(csv.toLowerCase(), part).not.toMatch(new RegExp(`\\b${part.toLowerCase()}\\b`));
    expect(csv).not.toContain("@");
    expect(shortlist(s, s.roles[R], true)).toHaveLength(8);
  });
});

describe("undo reverts only its own change", () => {
  it("keeps later work on other fields and people", () => {
    const s0 = fresh();
    const s1 = decided(s0, "C-01");
    const s2 = run(s1, (x) => A.decide(x, R, "C-02", "hold"));
    const s3 = run(s2, (x) => A.setReason(x, R, "C-03", "Typed later"));
    const u = A.undoChange(s3, s1, s2);
    expect(u.s.roles[R].decisions["C-02"].status).toBe("undecided");
    expect(u.s.roles[R].decisions["C-01"].status).toBe("shortlist");
    expect(u.s.roles[R].decisions["C-03"].reason).toBe("Typed later");
  });
  it("restores a changed verdict together with the decision it withdrew", () => {
    const s1 = decided(fresh(), "C-02", "hold");
    const s2 = run(s1, (x) => A.setVerdict(x, R, "C-02", "r2", "none"));
    const u = A.undoChange(s2, s1, s2).s;
    expect(u.roles[R].overrides["C-02"]?.r2).toBeUndefined();
    expect(u.roles[R].decisions["C-02"].status).toBe("hold");
  });
  it("does not revert a value changed again since, even back and forth", () => {
    const s1 = run(fresh(), (x) => A.decide(x, R, "C-01", "hold"));
    const s2 = run(s1, (x) => A.decide(x, R, "C-01", "shortlist"));
    const s3 = run(s2, (x) => A.decide(x, R, "C-01", "declined"));
    const s4 = run(s3, (x) => A.decide(x, R, "C-01", "shortlist"));
    const u = A.undoChange(s4, s1, s2);
    expect(u.skipped).toBeGreaterThan(0);
    expect(u.s.roles[R].decisions["C-01"].status).toBe("shortlist");
  });
  it("brings back a removed applicant with their review", () => {
    const s1 = decided(fresh(), "C-01");
    const s2 = run(s1, (x) => A.removeApplicant(x, R, "C-01"));
    const u = A.undoChange(s2, s1, s2).s;
    expect(u.roles[R].applicants).toContain("C-01");
    expect(u.roles[R].decisions["C-01"]).toMatchObject({ status: "shortlist", reason: "Clear evidence" });
  });
  it("brings back a deleted candidate and role in place", () => {
    const s = fresh();
    const gone = run(s, (x) => A.deleteCandidate(x, "C-02"));
    const back = A.undoChange(gone, s, gone).s;
    expect(back.peopleOrder).toEqual(s.peopleOrder);
    expect(back.roles[R].applicants).toEqual(s.roles[R].applicants);
    const noRole = run(s, (x) => A.deleteRole(x, "ro-3"));
    expect(A.undoChange(noRole, s, noRole).s.order).toEqual(s.order);
  });
});

describe("typed text is saved whole or refused whole", () => {
  it("refuses over-long values and changes nothing", () => {
    const s = fresh();
    for (const r of [A.setReason(s, R, "C-01", "x".repeat(MAX.reason + 1)), A.setNotes(s, R, "C-01", "x".repeat(MAX.notes + 1)), A.setJob(s, R, "x".repeat(MAX.job + 1)), A.setCandDraft(s, { text: "x".repeat(MAX.resume + 1) }), A.setDraft(s, { title: "x".repeat(MAX.title + 1) })]) {
      expect(r.error).toMatch(/Nothing was changed/);
      expect(r.s).toBe(s);
    }
  });
  it("keeps spaces and line breaks while typing, across reload", () => {
    let s = run(fresh(), (x) => A.setReason(x, R, "C-01", "Two words "));
    s = run(s, (x) => A.setNotes(x, R, "C-01", "line\n\n"));
    s = run(s, (x) => A.setDraft(x, { title: " Draft ", jobText: "ad\n", reqs: [{ id: "r1", label: "SQL ", kind: "must", kw: "sql, ", minYears: "" }] }));
    s = run(s, (x) => A.setCandDraft(x, { name: "Jo ", text: "t " }));
    const back = reload(s);
    expect(back.roles[R].decisions["C-01"].reason).toBe("Two words ");
    expect(back.roles[R].notes["C-01"]).toBe("line\n\n");
    expect(back.draft).toEqual(s.draft);
    expect(back.candDraft).toEqual(s.candDraft);
  });
  it("refuses a resume headed by a different name", () => {
    const text = "Jane Doe\nExperience\n- Five years of analytics work in a freight team.";
    expect(A.addCandidate(fresh(), { name: "John Smith", text }).error).toMatch(/shares no part/);
    expect(A.addCandidate(fresh(), { name: "Jane Doe", text }).id).toBe("C-13");
  });
});

describe("damaged saved data", () => {
  const base = () => { const s = signed(); return { ...s, rules: [{ id: "wr-1", phrase: "x", category: "c", why: "w", fix: "f", enabled: true }], apiKeys: [{ id: "k-1", name: "n", prefix: "p", createdAt: s.roles[R].createdAt }] } as State; };
  type Path = (string | number)[];
  const paths = (v: unknown, at: Path = []): Path[] => (v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => [[...at, k], ...paths(x, [...at, k])]) : []);
  it("never throws, whichever single field is wrecked, and a wrecked sign-off input never stays signed", () => {
    const s = base(), text = JSON.stringify(s);
    const wrecks: unknown[] = [null, 7, "zzz", [], {}, true];
    let tried = 0;
    // every field of one signed role, one person and the workspace
    const all = paths(s).filter((p) => !(p[0] === "audit" && Number(p[1]) > 1) && !(p[0] === "roles" && p[1] === "ro-2") && !(p[0] === "people" && p[1] !== "C-01")
      && !(p[2] === "run" && (p[3] === "items" || p[3] === "prints") && p.length > 4 && p[4] !== "C-01"));
    for (const p of all) for (const w of wrecks) {
      const j = JSON.parse(text);
      let o = j; for (const k of p.slice(0, -1)) o = o[k];
      const key = p[p.length - 1];
      if (JSON.stringify(o[key]) === JSON.stringify(w)) continue;
      o[key] = w; tried++;
      const out = A.loadState(JSON.stringify(j));
      for (const r of Object.values(out.roles)) {
        statusOf(out, r); if (r.signoff) shortlistCsv(out, r);
        for (const c of r.applicants) scoreOf(out, r, c);
        if (r.signoff) expect(A.signoffHolds(out, r), p.join(".")).toBe(true);
      }
      const covered = p[0] === "roles" && p[1] === R && ["jobText", "title", "applicants", "run", "decisions"].includes(String(p[2]));
      const inRun = p[3] === "items" ? ["verdict", "quote", "why", "reqId"].includes(String(p[p.length - 1])) : ["jobText", "reqs"].includes(String(p[3])) && p.length === 4;
      if (covered && (p[2] !== "run" || inRun) && p[p.length - 1] !== "rev" && !String(p[p.length - 1]).endsWith("Rev") && p[p.length - 1] !== "on") expect(out.roles[R]?.signoff, `${p.join(".")}=${JSON.stringify(w)}`).toBeUndefined();
    }
    expect(tried).toBeGreaterThan(1000);
  }, 90000);
  it("does not count evidence whose quote is not in the resume, or that names the person", () => {
    const s = fresh(), j = JSON.parse(JSON.stringify(s));
    j.roles[R].run.items["C-01"][0].quote = "I invented this";
    j.roles[R].run.items["C-01"][1].quote = "Priya Raghunathan";
    const out = A.loadState(JSON.stringify(j)).roles[R].run!.items["C-01"];
    expect(out[0]).toMatchObject({ verdict: "none", why: DAMAGED });
    expect(JSON.stringify(out)).not.toMatch(/Priya|invented/);
  });
  it("starts the demo again from unreadable text", () => {
    for (const raw of ["", "{", "null", "[]", '{"v":1}', '{"v":2,"members":"x"}']) expect(A.loadState(raw).order.length).toBe(3);
  });
});

describe("exported evidence", () => {
  it("says whether each quoted line met the requirement or only partly", () => {
    const s = fresh(), role = s.roles["ro-2"];
    const all = shortlist(s, role).flatMap((x) => x.evidence);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((e) => e.verdict === "met" || e.verdict === "partial")).toBe(true);
    expect(shortlistCsv(s, role)).toContain("(met):");
  });
});
