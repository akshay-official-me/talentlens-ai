// Read-only share links. The summary travels inside the link itself: no server. Names are always off, and there are no
// resume quotes, reasons, notes or contact details, whatever the role's blind setting.
import { optTime } from "./db";
import { shortlist, safeText } from "./exporter";
import type { State } from "./db";
import type { Role } from "./types";

export type SharedRow = [id: string, score: number, met: string[], missing: string[]];
export type Shared = { v: 1; title: string; company: string; by: string; at: string; method: string; sample: boolean; rows: SharedRow[] };
const MAX_LINK = 24_000;

export function summaryOf(s: Pick<State, "people">, r: Role): Shared {
  const blind = { ...r, blind: true };
  return {
    v: 1, title: safeText(s, blind, r.title), company: safeText(s, blind, r.company), by: r.signoff?.by ?? "", at: r.signoff?.at ?? "",
    method: r.run?.engine.label ?? "", sample: r.isSample, rows: shortlist(s, r, true).map((x): SharedRow => [x.id, x.score, x.met, x.missing]),
  };
}
const toB64 = (s: string) => { let b = ""; for (const x of new TextEncoder().encode(s)) b += String.fromCharCode(x); return btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const fromB64 = (s: string) => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
/** Returns null when the summary is too large to fit in a link. */
export const encodeShare = (x: Shared): string | null => { const out = toB64(JSON.stringify(x)); return out.length <= MAX_LINK ? out : null; };
const str = (v: unknown, n: number): v is string => typeof v === "string" && v.length <= n;
const list = (v: unknown) => Array.isArray(v) && v.length <= 12 && v.every((x) => str(x, 200));
/** The link is untrusted input: anything unexpected returns null. */
export function decodeShare(raw: string): Shared | null {
  if (!raw || raw.length > MAX_LINK) return null;
  try {
    const j = JSON.parse(fromB64(raw)) as Shared;
    const ok = j?.v === 1 && str(j.title, 200) && str(j.company, 200) && str(j.by, 80) && !!optTime(j.at) && str(j.method, 120) && typeof j.sample === "boolean" &&
      Array.isArray(j.rows) && j.rows.length <= 40 && j.rows.every((r) => Array.isArray(r) && r.length === 4 && /^C-\d{2,6}$/.test(String(r[0])) && Number.isInteger(r[1]) && r[1] >= 0 && r[1] <= 100 && list(r[2]) && list(r[3]));
    return ok ? j : null;
  } catch { return null; }
}
