import type { Role, Run } from "./types";
import type { State } from "./db";
import { redact } from "./redact";
import { screenHeuristic } from "./score";
import { candPrint, rowReqs } from "./derive";

export const RULES_ENGINE = { mode: "rules" as const, label: "Keyword matcher, no AI model" };
/** The built-in screen. It only ever reads redacted text, so its evidence and scores cannot depend on identity details. */
export function screenRules(s: Pick<State, "people">, r: Role, at: string): Run {
  const reqs = rowReqs(r);
  return {
    at, engine: RULES_ENGINE, reqs, jobText: r.jobText,
    items: Object.fromEntries(r.applicants.map((c) => [c, screenHeuristic(redact(s.people[c].text, s.people[c].name), reqs)])),
    prints: Object.fromEntries(r.applicants.map((c) => [c, candPrint(s.people[c])])),
  };
}
