import { afterEach, describe, expect, it, vi } from "vitest";
import { readChat, type Provider } from "../src/lib/llm";
import { parseLive } from "../src/lib/live";
import { screenHeuristic } from "../src/lib/score";
import { confidenceLabel } from "../src/lib/types";
import * as A from "../src/lib/actions";
import { DAMAGED, type State } from "../src/lib/db";
import { applyFix, findBias } from "../src/lib/bias";
import { redactSaved } from "../src/lib/redact";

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

describe("upgrading from the previous version", () => {
  it("results saved with long dashes and an ellipsis keep their decision and sign-off facts after loading", () => {
    let s = run(fresh(), (x) => A.addCandidate(x, { name: "Zed Quill", text: "Wrote SQL reports 2018–2021 across depots…\nUsed Excel daily" }, R));
    s = run(s, (x) => A.screenRole(x, R));
    const id = s.roles[R].applicants.at(-1)!;
    // the previous version kept the dash style and ellipsis exactly as typed
    const hit = s.roles[R].run!.items[id].find((i) => /sql/i.test(i.quote))!;
    hit.quote = "Wrote SQL reports 2018–2021 across depots…";
    hit.why = "SQL reporting shown — 2018–2021.";
    s = run(s, (x) => A.setReason(x, R, id, "Clear SQL evidence"));
    s = run(s, (x) => A.decide(x, R, id, "shortlist"));
    const back = reload(s);
    expect(back.roles[R].decisions[id].status).toBe("shortlist");
    expect(back.roles[R].run!.items[id].find((i) => i.reqId === hit.reqId)).toMatchObject({ quote: hit.quote, why: hit.why });
  });
  it("saved text that now needs hiding is still redacted", () => {
    expect(redactSaved("Phone 020 7946 0958 — listed.", "Zed Quill")).not.toContain("7946");
  });
});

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

const stub = (events: object[]) => vi.stubGlobal("fetch", async () => new Response(events.map((e) => `data: ${JSON.stringify(e)}`).join("\n\n")));
const openai = (content: string, finish_reason: string | null = null) => ({ choices: [{ delta: { content }, finish_reason }] });
describe("QA 9: streamed replies and confidence", () => {
  afterEach(() => vi.unstubAllGlobals());
  const ask = (provider: Provider, seen: string[] = []) => readChat({ provider, apiKey: "k" }, [{ role: "user", content: "hi" }], (t) => seen.push(t));
  it("reports text as it arrives, including a last event with no blank line after it", async () => {
    stub([openai("Hel"), openai("lo", "stop")]);
    const seen: string[] = [];
    expect(await ask("openai", seen)).toBe("Hello");
    expect(seen).toEqual(["Hel", "Hello"]);
  });
  for (const [what, provider, events, message] of [
    ["openai length limit", "openai", [openai("half", "length")], /stopped before finishing/],
    ["openai dropped connection", "openai", [openai("half")], /connection ended/],
    ["anthropic token limit", "anthropic", [{ type: "content_block_delta", delta: { text: "half" } }, { type: "message_delta", delta: { stop_reason: "max_tokens" } }], /stopped before finishing/],
    ["anthropic error event", "anthropic", [{ type: "error", error: { message: "Overloaded" } }], /Overloaded/],
    ["gemini safety stop", "gemini", [{ candidates: [{ content: { parts: [{ text: "half" }] }, finishReason: "SAFETY" }] }], /stopped before finishing/],
  ] as const) it(`refuses a partial answer: ${what}`, async () => { stub([...events]); await expect(ask(provider)).rejects.toThrow(message); });
  for (const [provider, events] of [
    ["anthropic", [{ type: "content_block_delta", delta: { text: "ok" } }, { type: "message_delta", delta: { stop_reason: "end_turn" } }]],
    ["gemini", [{ candidates: [{ content: { parts: [{ text: "ok" }] }, finishReason: "STOP" }] }]],
  ] as const) it(`accepts a finished ${provider} answer`, async () => { stub([...events]); expect(await ask(provider)).toBe("ok"); });
  const reqs = [{ id: "r1", label: "SQL", kind: "must" as const, keywords: ["sql", "report"] }, { id: "r2", label: "Excel", kind: "nice" as const, keywords: ["excel"] }];
  it("keeps only a confidence the model actually gave for a quote that holds", () => {
    const reply = (q: string, confidence: unknown) => JSON.stringify({ items: [{ reqId: "r1", verdict: "met", quote: q, why: "x", confidence }] });
    expect(parseLive(reply("Wrote SQL", "high"), reqs, "Wrote SQL daily")[0].confidence).toBe("high");
    expect(parseLive(reply("Wrote SQL", 0.97), reqs, "Wrote SQL daily")[0].confidence).toBeUndefined();
    expect(parseLive(reply("Invented", "high"), reqs, "Wrote SQL daily")[0].confidence).toBeUndefined();
  });
  it("labels keyword matches by strength, not accuracy", () => {
    const got = screenHeuristic("Wrote SQL report packs\nCurrently learning Excel", reqs);
    expect(got.map(confidenceLabel)).toEqual(["Match strength: strong (keyword count, not accuracy)", "Match strength: weak (keyword count, not accuracy)"]);
  });
});
