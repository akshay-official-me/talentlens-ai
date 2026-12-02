import type { Confidence, Req, ReqResult, ReqRow, Verdict } from "./types";

const WEAK = /(coursework|course\b|courses\b|familiar with|exposure to|learning|studying|certificate in|beginner|self-taught|currently)/i;
const NEG = (kw: string) => new RegExp(`\\b(no|not|without|lack of|never)\\b[^.;]{0,25}${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const clean = (l: string) => l.replace(/^[\s\-*•·]+/, "").trim();

export const keywordList = (raw: string): string[] => [...new Set(raw.split(/[,;\n]/).map((k) => k.trim().toLowerCase()).filter(Boolean))];
export const KEYWORDS = 12;
export const toReq = (e: ReqRow): Req => ({ id: e.id, label: e.label.trim(), kind: e.kind, keywords: keywordList(e.kw), ...(e.minYears ? { minYears: Number(e.minYears) } : {}) });
export const toRow = (r: Req): ReqRow => ({ id: r.id, label: r.label, kind: r.kind, kw: r.keywords.join(", "), minYears: r.minYears ? String(r.minYears) : "" });

/** Longest piece of a resume quoted as evidence. */
export const QUOTE = 600;
/** A very long line is read sentence by sentence, or in overlapping runs of whole words, so every quote is a real piece of it. */
function pieces(line: string): string[] {
  if (line.length <= QUOTE) return [line];
  return line.split(/(?<=[.!?])\s+(?=\p{Lu})/u).flatMap((s) => {
    const out: string[] = [];
    for (let from = 0; from < s.length; ) {
      if (s.length - from <= QUOTE) { out.push(s.slice(from).trim()); break; }
      const cut = s.lastIndexOf(" ", from + QUOTE);
      const to = cut > from ? cut : from + QUOTE;
      out.push(s.slice(from, to).trim());
      const back = s.indexOf(" ", Math.max(from + 1, to - 100));
      from = back > from && back < to ? back + 1 : to;
    }
    return out;
  });
}

/** Deterministic, explainable matcher. Not an AI model: it finds resume lines that mention a requirement's keywords. */
export function screenHeuristic(text: string, reqs: Req[]): ReqResult[] {
  const lines = text.split("\n").map(clean).flatMap(pieces).filter((l) => l.length > 3);
  return reqs.map((r) => {
    let best: { line: string; hits: string[]; weak: boolean; years: number } | null = null;
    for (const line of lines) {
      const hits = r.keywords.filter((k) => new RegExp(`\\b${esc(k)}`, "i").test(line) && !NEG(k).test(line));
      if (!hits.length) continue;
      const ym = [...line.matchAll(/(\d{1,2})\+?\s*(?:years|yrs)/gi)].map((m) => Number(m[1]));
      const years = ym.length ? Math.max(...ym) : 0;
      if (r.minYears && !years) continue;
      const weak = WEAK.test(line);
      const better = !best || (best.weak && !weak) || (best.weak === weak && (hits.length > best.hits.length || (r.minYears && years > best.years)));
      if (better) best = { line, hits, weak, years };
    }
    if (!best) return { reqId: r.id, verdict: "none" as Verdict, quote: "", why: `No line mentions ${r.keywords.slice(0, 4).join(", ")}.`, by: "heuristic" as const };
    let verdict: Verdict = best.weak ? "partial" : "met";
    let why = `Matched ${best.hits.map((h) => `"${h}"`).join(", ")}${best.weak ? ", but the wording is about learning or exposure" : ""}.`;
    if (r.minYears) {
      if (best.years >= r.minYears) why = `States ${best.years} years; the requirement is ${r.minYears}+.`;
      else { verdict = best.years * 2 < r.minYears ? "none" : "partial"; why = `States ${best.years} years; the requirement is ${r.minYears}+.`; }
    }
    const strength: Confidence = verdict === "partial" ? "low" : r.minYears || best.hits.length > 1 ? "high" : "medium";
    return { reqId: r.id, verdict, quote: verdict === "none" ? "" : best.line, why, by: "heuristic" as const, ...(verdict === "none" ? {} : { confidence: strength }) };
  });
}

const pts = (v: Verdict) => (v === "met" ? 1 : v === "partial" ? 0.5 : 0);
export function fitScore(items: ReqResult[], reqs: Req[], overrides: Record<string, Verdict> = {}): number {
  let got = 0, total = 0;
  for (const r of reqs) {
    const w = r.kind === "must" ? 2 : 1;
    const it = items.find((i) => i.reqId === r.id);
    total += w;
    got += w * pts(overrides[r.id] ?? it?.verdict ?? "none");
  }
  return total ? Math.round((got / total) * 100) : 0;
}
export const effectiveVerdict = (it: ReqResult, o: Record<string, Verdict>): Verdict => o[it.reqId] ?? it.verdict;

export function validateReqs(reqs: Req[]): string[] {
  const e: string[] = [];
  if (!reqs.length) e.push("Add at least one requirement.");
  if (reqs.length > 12) e.push("Use at most 12 requirements.");
  reqs.forEach((r, i) => {
    if (!r.label.trim()) e.push(`Requirement ${i + 1} needs a name.`);
    if (r.keywords.length > KEYWORDS) e.push(`Requirement "${r.label || i + 1}" has ${r.keywords.length} keywords; use at most ${KEYWORDS}.`);
    if (!r.keywords.length) e.push(`Requirement "${r.label || i + 1}" needs at least one keyword.`);
  });
  return e;
}
