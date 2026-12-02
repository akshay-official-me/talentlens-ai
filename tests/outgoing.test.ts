import { describe, expect, it } from "vitest";
import * as A from "../src/lib/actions";
import type { State } from "../src/lib/db";
import { fingerprint, rowReqs, statusOf } from "../src/lib/derive";
import { parseLive, sentResume } from "../src/lib/live";
import { confirmedOf, inputsOf, messagesOf, outKey, plan, plans } from "../src/lib/outgoing";
import { cutFrom, redact } from "../src/lib/redact";

const R = "ro-1", C = "C-01";
const fresh = () => A.signIn(A.loadState(null), "u-1").s;
const reload = (s: State) => A.loadState(JSON.stringify(s));
const run = (s: State, f: (s: State) => A.Result) => { const r = f(s); expect(r.error).toBeUndefined(); return A.voidStale(r.s); };
const at = (s: State, cid = C) => plan(s, s.roles[R], cid, "screen");
const edit = (s: State, change: (t: string) => string, cid = C) => run(s, (x) => A.setOutgoing(x, R, cid, "screen", { on: at(x, cid).on, text: change(at(x, cid).generated) }));
/** A resume line of C-01 that has a word which can be removed. */
const line = (s: State) => sentResume(at(s).generated)!.split("\n").find((l) => l.split(" ").length > 5)!;
const shorter = (l: string) => l.split(" ").filter((_, i) => i !== 2).join(" ");

describe("the message offered for sending", () => {
  it("is the generated one until it is edited, and then exactly the edited one", () => {
    let s = fresh();
    expect(at(s).text).toBe(at(s).generated);
    expect(at(s).edited).toBe(false);
    s = edit(s, (t) => `${t}\nExtra line`);
    expect(messagesOf(at(s))[1].content).toBe(`${at(s).generated}\nExtra line`);
    expect(messagesOf(at(reload(s)))).toEqual(messagesOf(at(s)));
  });
  it("sets an edit aside, without deleting it, when the resume changes", () => {
    let s = edit(fresh(), (t) => `${t}\nMine`);
    const who = s.people[C];
    s = run(s, (x) => A.editCandidate(x, C, { name: who.name, text: `${who.text}\nAlso wrote Python for 2 years.` }));
    const p = at(reload(s));
    expect(p.text).toBe(p.generated);
    expect(p.text).toContain("Also wrote Python");
    expect(p.stale).toContain("Mine");
    expect(p.problem).toMatch(/earlier edit/);
  });
  it.each([
    ["the job ad", (s: State) => run(s, (x) => A.setJob(x, R, `${x.roles[R].jobText}\nHybrid working.`))],
    ["the blind setting", (s: State) => run(s, (x) => A.setBlind(x, R, !x.roles[R].blind))],
  ])("also when %s changes, and a confirmation no longer covers it", (_, change) => {
    const s = edit(fresh(), (t) => `${t}\nMine`);
    const before = plans(s, s.roles[R], s.roles[R].applicants, "screen");
    const after = change(s);
    const now = plans(after, after.roles[R], after.roles[R].applicants, "screen");
    expect(at(after).stale).toContain("Mine");
    expect(inputsOf(now)).not.toBe(inputsOf(before));
    expect(confirmedOf(now)).not.toBe(confirmedOf(before));
  });
  it("covers every word in a confirmation", () => {
    const s = fresh(), t = edit(s, (x) => `${x}.`);
    expect(confirmedOf([at(t)])).not.toBe(confirmedOf([at(s)]));
    expect(inputsOf([at(t)])).toBe(inputsOf([at(s)]));
  });
  it("cannot be sent empty or without the lines that mark the resume", () => {
    expect(at(edit(fresh(), () => " ")).problem).toMatch(/empty/);
    expect(at(edit(fresh(), (t) => t.replaceAll('"""', ""))).problem).toMatch(/Resume/);
  });
  it("warns when an edit adds the candidate's name back", () => {
    const s = fresh();
    expect(at(edit(s, (t) => `${t}\n${s.people[C].name}`)).warning).toMatch(/name or a contact/);
  });
  it("forgets edits with their candidate", () => {
    const s = edit(fresh(), (t) => `${t}.`);
    expect(run(s, (x) => A.removeApplicant(x, R, C)).outbox).toEqual({});
    expect(run(s, (x) => A.deleteCandidate(x, C)).outbox).toEqual({});
    expect(run(s, (x) => A.deleteRole(x, R)).outbox).toEqual({});
  });
  it("drops damaged saved edits and keeps good ones", () => {
    const s = edit(fresh(), (t) => `${t}.`);
    const bad = { ...s, outbox: { ...s.outbox, [outKey("ro-1", "C-02", "screen")]: { on: 3 }, "nonsense": { on: "a", text: "b" } } };
    expect(A.loadState(JSON.stringify(bad)).outbox).toEqual(s.outbox);
  });
  it("can be undone, and the lost words are offered back when they cannot", () => {
    const s = fresh(), t = edit(s, (x) => `${x}\nMine`);
    expect(A.undoChange(t, s, t).s.outbox).toEqual({});
    const gone = run(t, (x) => A.setOutgoing(x, R, C, "screen", undefined));
    expect(A.undoChange(gone, t, gone).s.outbox).toEqual(t.outbox);
  });
});

describe("evidence from an edited message", () => {
  const answer = (quote: string) => JSON.stringify({ items: [{ reqId: "r1", verdict: "met", quote, why: "Stated." }] });
  const read = (s: State, quote: string, sent: string) => parseLive(answer(quote), rowReqs(s.roles[R]), redact(s.people[C].text, s.people[C].name), sent)[0];
  it("accepts a line with words removed, and rejects words the reviewer added", () => {
    const s = fresh(), l = line(s);
    const resume = sentResume(at(s).generated)!;
    expect(read(s, shorter(l), resume.replace(l, shorter(l)))).toMatchObject({ verdict: "met", edited: true });
    expect(read(s, "Ten years of astrophysics", `${resume}\nTen years of astrophysics`)).toMatchObject({ verdict: "none", quote: "" });
    expect(read(s, l, resume.replace(l, ""))).toMatchObject({ verdict: "none" });
  });
  it("does not join words from two lines or reorder them", () => {
    expect(cutFrom("alpha gamma", "alpha beta\ngamma delta")).toBe(false);
    expect(cutFrom("beta alpha", "alpha beta gamma")).toBe(false);
    expect(cutFrom("alpha [removed] gamma", "alpha beta gamma")).toBe(true);
    expect(cutFrom("[removed]", "alpha beta")).toBe(false);
  });
  it("is saved, survives a reload, and holds a decision and sign-off", () => {
    let s = fresh();
    const l = shorter(line(s));
    s = edit(s, (t) => t.replace(line(s), l));
    const st = A.startLive(s, R); if ("error" in st) throw new Error(st.error);
    const resume = sentResume(at(s).text)!;
    const items = Object.fromEntries(s.roles[R].applicants.map((c) => [c, c === C
      ? parseLive(answer(l), rowReqs(s.roles[R]), redact(s.people[c].text, s.people[c].name), resume)
      : parseLive('{"items":[]}', rowReqs(s.roles[R]), redact(s.people[c].text, s.people[c].name))]));
    s = run(s, (x) => A.saveLive(x, R, st.key, "AI model test", items));
    expect(s.roles[R].run!.engine.label).toContain("text edited before sending (1)");
    for (const c of s.roles[R].applicants) {
      s = run(s, (x) => A.setReason(x, R, c, "Clear evidence"));
      s = run(s, (x) => A.decide(x, R, c, "shortlist"));
    }
    s = run(s, (x) => A.signOff(x, R, fingerprint(x, x.roles[R])));
    const back = reload(s);
    expect(back.roles[R].run!.items[C][0]).toMatchObject({ verdict: "met", quote: l, edited: true });
    expect(back.roles[R].decisions).toEqual(s.roles[R].decisions);
    expect(statusOf(back, back.roles[R])).toBe("signed off");
  });
});
