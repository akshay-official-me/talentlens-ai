/** What a reviewer is shown before anything goes to an AI provider, and the edits they have made to it. */
import type { State } from "./db";
import { candPrint, rowReqs, verdictOf } from "./derive";
import { hash } from "./hash";
import { buildMessages, guideMessages, sentResume, type Msg } from "./live";
import { redactNames } from "./redact";
import type { Role } from "./types";

export type Kind = "screen" | "ask";
export const outKey = (rid: string, cid: string, kind: Kind) => `${rid}|${cid}|${kind}`;
export type Plan = {
  cid: string; kind: Kind; system: string;
  /** The message as the app writes it from the current inputs. */
  generated: string;
  /** Fingerprint of everything that message was built from. An edit only applies while this is unchanged. */
  on: string;
  /** The message that will be sent. */
  text: string;
  edited: boolean;
  /** An edit made before the inputs changed. It is kept and shown, and never used without the reviewer choosing it. */
  stale?: string;
  /** Why this message cannot be sent as it is, or "". */
  problem: string;
  warning: string;
};

function built(s: State, r: Role, cid: string, kind: Kind): Msg[] {
  const who = s.people[cid];
  if (kind === "screen") return buildMessages(r.jobText, rowReqs(r), who);
  const items = (r.run?.items[cid] ?? []).map((i) => ({ ...i, verdict: verdictOf(s, r, cid, i) }));
  return guideMessages(r.run?.reqs ?? [], items, who);
}

export function plan(s: State, r: Role, cid: string, kind: Kind): Plan {
  const [system, user] = built(s, r, cid, kind);
  // a text box keeps line breaks as "\n", and the box has to show exactly what is sent
  const generated = user.content.replace(/\r\n?/g, "\n");
  const on = hash(JSON.stringify([candPrint(s.people[cid]), r.blind, system.content, generated]));
  const kept = s.outbox[outKey(r.id, cid, kind)];
  const current = kept?.on === on;
  const text = current ? kept.text : generated;
  const edited = text !== generated;
  const problem = kept && !current ? "Choose what to do with your earlier edit first."
    : !text.trim() ? "The message is empty."
    : kind === "screen" && sentResume(text) === null ? "Keep the “Resume:” line and the two lines of three quote marks around the resume, so quotes can be checked." : "";
  const who = [s.people[cid]];
  const warning = edited && redactNames(text, who) !== text && redactNames(generated, who) === generated ? "Your edit seems to add this candidate’s name or a contact detail. It will be sent if you leave it in." : "";
  return { cid, kind, system: system.content, generated, on, text, edited, ...(kept && !current ? { stale: kept.text } : {}), problem, warning };
}
export const plans = (s: State, r: Role, cids: string[], kind: Kind) => cids.filter((c) => s.people[c]).map((c) => plan(s, r, c, kind));
export const messagesOf = (p: Plan): Msg[] => [{ role: "system", content: p.system }, { role: "user", content: p.text }];
const sorted = (rows: string[]) => rows.sort().join("\n");
/** Changes when the inputs behind any message change. */
export const inputsOf = (list: Plan[]) => sorted(list.map((p) => `${p.cid}:${p.on}`));
/** Changes when the inputs or any word to be sent changes: what a confirmation covers. */
export const confirmedOf = (list: Plan[]) => sorted(list.map((p) => JSON.stringify([p.cid, p.on, p.text, p.stale ?? ""])));
