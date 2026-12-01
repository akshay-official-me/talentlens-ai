export type Verdict = "met" | "partial" | "none";
export type Req = { id: string; label: string; kind: "must" | "nice"; keywords: string[]; minYears?: number };
export type Candidate = { id: string; name: string; age: number; gender: "Woman" | "Man" | "Non-binary"; text: string };
export type ReqResult = { reqId: string; verdict: Verdict; quote: string; why: string; by: "heuristic" | "llm" | "reviewer" };
export type Status = "undecided" | "shortlist" | "hold" | "declined";
export type Decision = { status: Status; reason: string };
export type Job = { title: string; company: string; agency: string; text: string };
