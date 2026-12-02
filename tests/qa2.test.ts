import { describe, expect, it } from "vitest";
import * as A from "../src/lib/actions";
import { DAMAGED, type State } from "../src/lib/db";
import { applyFix, findBias } from "../src/lib/bias";

const fresh = () => A.signIn(A.loadState(null), "u-1").s;
const reload = (s: State) => A.loadState(JSON.stringify(s));
const run = (s: State, f: (s: State) => A.Result) => { const r = f(s); expect(r.error).toBeUndefined(); return A.voidStale(r.s); };
const R = "ro-1";

describe("QA 3: long lines keep their evidence", () => {
  const filler = "and kept the weekly planning notes tidy for everyone involved ".repeat(50);
  for (const [what, text] of [
    ["one very long line", `Wrote SQL reports ${filler}`],
    ["long line with sentences", `${`Helped the team. `.repeat(200)}Wrote SQL reports for depots.`],
    ["match far inside a line without breaks", `${filler}then wrote SQL reports ${filler}`],
  ]) it(what, () => {
    let s = run(fresh(), (x) => A.addCandidate(x, { name: "Zed Quill", text }, R));
    s = run(s, (x) => A.screenRole(x, R));
    const id = s.roles[R].applicants.at(-1)!;
    const hit = s.roles[R].run!.items[id].find((i) => /sql/i.test(i.quote))!;
    expect(hit).toBeDefined();
    expect(hit.quote.length).toBeLessThanOrEqual(600);
    const back = reload(s).roles[R].run!.items[id];
    expect(back.some((i) => i.why === DAMAGED)).toBe(false);
    expect(back).toEqual(s.roles[R].run!.items[id]);
  });
});

/** Does something, does something later, then undoes only the first. */
function undoFirst(s: State, first: (s: State) => A.Result, later?: (s: State) => A.Result) {
  const after = run(s, first);
  const cur = later ? run(after, later) : after;
  return A.undoChange(cur, s, after);
}

describe("QA 4: undo on a draft", () => {
  it("brings a cleared role draft back", () => {
    const s = run(fresh(), (x) => A.setDraft(x, { title: "Planner", jobText: "Plan routes." }));
    expect(undoFirst(s, A.clearDraft).s.draft).toEqual(s.draft);
  });
  it("brings a half-typed resume back", () => {
    const s = run(fresh(), (x) => A.setCandDraft(x, { name: "Zed", text: "typed" }));
    expect(undoFirst(s, (x) => A.setCandDraft(x, { text: "replaced" })).s.candDraft).toEqual(s.candDraft);
  });
});

describe("QA 5: undo after a later change", () => {
  const withText = () => {
    let s = run(fresh(), (x) => A.setReason(x, R, "C-02", "My own reason"));
    s = run(s, (x) => A.setNotes(x, R, "C-02", "My interview notes"));
    return s;
  };
  const check = (u: ReturnType<typeof undoFirst>) => {
    const r = reload(u.s).roles[R];
    expect(r.applicants).toContain("C-02");
    expect(r.applicants).not.toContain("C-03");
    expect(r.decisions["C-02"].reason).toBe("My own reason");
    expect(r.notes["C-02"]).toBe("My interview notes");
    expect(r.run!.items["C-02"]).toBeDefined();
    expect(u.lost).toBe("");
  };
  it("restores a removed candidate and keeps a later removal", () => check(undoFirst(withText(), (x) => A.removeApplicant(x, R, "C-02"), (x) => A.removeApplicant(x, R, "C-03"))));
  it("restores a deleted candidate to the pool and the role", () => {
    const u = undoFirst(withText(), (x) => A.deleteCandidate(x, "C-02"), (x) => A.removeApplicant(x, R, "C-03"));
    expect(u.s.peopleOrder).toContain("C-02");
    check(u);
  });
  it("hands back the text when the role has gone since", () => {
    const u = undoFirst(withText(), (x) => A.removeApplicant(x, R, "C-02"), (x) => A.deleteRole(x, R));
    expect(u.lost).toContain("My own reason");
    expect(u.lost).toContain("My interview notes");
  });
  it("keeps a newer reason, restores the notes and hands back the older reason", () => {
    const u = undoFirst(withText(), (x) => A.removeApplicant(x, R, "C-02"), (x) => { const y = A.addApplicants(x, R, ["C-02"]).s; return A.setReason(y, R, "C-02", "A newer reason"); });
    expect(u.s.roles[R].decisions["C-02"].reason).toBe("A newer reason");
    expect(u.s.roles[R].notes["C-02"]).toBe("My interview notes");
    expect(u.lost).toContain("My own reason");
    expect(u.lost).not.toContain("My interview notes");
  });
});

const fixAll = (text: string) => {
  for (let i = 0; i < 20; i++) { const f = findBias(text).find((x) => x.fix); if (!f) return text; text = applyFix(text, f); }
  return text;
};
describe("QA 7: one-click wording fixes keep sentences whole", () => {
  for (const [before, after] of [
    ["We want an Excel guru. He will manage reports.", "We want an Excel guru. He will manage reports."],
    ["We need a young, energetic rockstar who ships.", "We need a collaborative rockstar who ships."],
    ["He is organised and his reports should be clear.", "He is organised and his reports should be clear."],
    ["Young and talented people welcome.", "Collaborative and talented people welcome."],
    ["We want an energetic planner.", "We want a motivated planner."],
    ["We hire digital natives.", "We hire people comfortable with modern data tools."],
    ["Digital natives, apply now.", "People comfortable with modern data tools, apply now."],
    ["We want a native speaker.", "We want someone fluent in English."],
    ["You must be a native English speaker.", "You must be fluent in English."],
    ["Our digital native culture suits you.", "Our digital native culture suits you."],
    ["Join our recent graduate scheme.", "Join our recent graduate scheme."],
    ["We want an able-bodied driver.", "We want an able-bodied driver."],
    ["Please attach a photo. Must be single with no children.", "Please attach a photo. Must be single with no children."],
    ["Culture fit matters.", "Alignment with our stated team values matters."],
  ]) it(before, () => expect(fixAll(before)).toBe(after));
  it("still flags advice-only phrases", () => {
    expect(findBias("We want a guru. He will help.").map((f) => [f.phrase, f.fix])).toEqual([["guru", ""], ["He", ""]]);
  });
});
