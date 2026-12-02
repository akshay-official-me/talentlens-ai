export type Verdict = "met" | "partial" | "none";
export type Req = { id: string; label: string; kind: "must" | "nice"; keywords: string[]; minYears?: number };
/** A requirement as it is typed: nothing is trimmed or cut until a screen runs. */
export type ReqRow = { id: string; label: string; kind: "must" | "nice"; kw: string; minYears: string };
export type Gender = "Woman" | "Man" | "Non-binary";
/** age and gender exist only on fictional sample people, for the fairness panel. They are never used for scoring. */
export type Candidate = { id: string; name: string; text: string; age?: number; gender?: Gender; isSample: boolean; createdAt: string; rev?: number };
/** For a model it is the model's own claim; for the keyword matcher, how much matched. Neither is a measured accuracy. */
export type Confidence = "high" | "medium" | "low";
export const asConfidence = (v: unknown): Confidence | undefined => (v === "high" || v === "medium" || v === "low" ? v : undefined);
export type ReqResult = { reqId: string; verdict: Verdict; quote: string; why: string; by: "heuristic" | "llm"; confidence?: Confidence; /** The reviewer changed the message before it was sent. */ edited?: true };
export function confidenceLabel(it: ReqResult): string {
  if (it.by === "llm") return it.confidence ? `Model’s own confidence: ${it.confidence} (not a measured accuracy)` : "Model gave no confidence";
  return it.confidence ? `Match strength: ${{ high: "strong", medium: "moderate", low: "weak" }[it.confidence]} (keyword count, not accuracy)` : "";
}
export type Status = "undecided" | "shortlist" | "hold" | "declined";
/** `on` ties a decision to the exact resume, requirements, evidence and score it was made on. */
export type Decision = { status: Status; reason: string; on?: string; rev?: number; reasonRev?: number };
export type Override = { v?: Verdict; note: string; on: string; rev?: number; noteRev?: number };
export type EngineInfo = { mode: "rules" | "llm"; label: string };
export type Run = { at: string; engine: EngineInfo; reqs: Req[]; jobText: string; items: Record<string, ReqResult[]>; prints: Record<string, string> };
export type Signoff = { by: string; byId: string; at: string; print: string };
export type Role = {
  id: string; title: string; company: string; agency: string; location: string; jobText: string; reqs: ReqRow[]; applicants: string[]; blind: boolean;
  run?: Run; overrides: Record<string, Record<string, Override>>; decisions: Record<string, Decision>; notes: Record<string, string>; signoff?: Signoff;
  archived: boolean; starred: boolean; isSample: boolean; createdAt: string;
  detailsRev?: number; jobRev?: number; reqsRev?: number; blindRev?: number; archivedRev?: number; starredRev?: number;
};
export type WordRule = { id: string; phrase: string; category: string; why: string; fix: string; enabled: boolean; rev?: number };
