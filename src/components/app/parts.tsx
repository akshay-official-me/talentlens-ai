"use client";
import { useRouter } from "next/navigation";
import { Chip, Confirm, Note } from "@/components/kit/ui";
import { cn } from "@/lib/cn";
import { allowed, me, ROLE_LABEL, type Permission, type State } from "@/lib/db";
import type { RoleStatus } from "@/lib/derive";
import { safeText } from "@/lib/exporter";
import { displayName } from "@/lib/redact";
import type { Candidate, Role, Status, Verdict } from "@/lib/types";
import { resetWorkspace } from "@/lib/use-db";
import { useWorkspace } from "./workspace";

/** A role's title as it may be shown: in blind mode no applicant's name survives in it. */
export const roleName = (s: State, r: Role) => safeText(s, r, r.title) || "Untitled role";
export const nameOf = (c: Candidate, blind: boolean) => displayName(c, blind);

const TONE = { "signed off": "ok", "ready to sign": "plain", "needs decisions": "amber", "needs screening": "marker", archived: "plain" } as const;
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
export const StatusChip = ({ status }: { status: RoleStatus }) => <Chip tone={TONE[status]}>{cap(status)}</Chip>;
export const SampleChip = () => <Chip>Sample data</Chip>;

export const VERDICT_LABEL: Record<Verdict, string> = { met: "Met", partial: "Partly evidenced", none: "Not evidenced" };
const MARK: Record<Verdict, [string, string]> = { met: ["badge-ok", "✓"], partial: ["badge-warn", "◐"], none: ["badge-bad", "○"] };
export const VerdictBadge = ({ v }: { v: Verdict }) => <span className={`badge ${MARK[v][0]}`}><span aria-hidden>{MARK[v][1]}</span>{VERDICT_LABEL[v]}</span>;

export const DECISION_LABEL: Record<Status, string> = { undecided: "Undecided", shortlist: "Shortlist", hold: "Hold", declined: "Not shortlisted" };
export const DecisionChip = ({ d }: { d: Status }) => <Chip tone={d === "shortlist" ? "ok" : d === "undecided" ? "amber" : "plain"}>{DECISION_LABEL[d]}</Chip>;

/** The lens: a score ring. The number is always written out, never colour alone. */
export function Score({ value, size = 56, muted }: { value: number | null; size?: number; muted?: boolean }) {
  const c = 2 * Math.PI * 20;
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", muted && "opacity-55")} style={{ width: size, height: size }} role="img" aria-label={value === null ? "Not screened" : `Fit score ${value} of 100${muted ? ", out of date" : ""}`}>
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
        <circle cx="24" cy="24" r="20" fill="none" stroke="var(--muted)" strokeWidth="6" />
        {value !== null && value > 0 && <circle cx="24" cy="24" r="20" fill="none" stroke="var(--primary)" strokeWidth="6" strokeDasharray={`${(c * value) / 100} ${c}`} transform="rotate(-90 24 24)" />}
      </svg>
      <span aria-hidden className="absolute font-display text-base font-bold">{value ?? "–"}</span>
    </span>
  );
}

export function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  return (
    <Confirm open={open} onClose={onClose} title="Reset the demo workspace?" yes="Reset everything" onYes={() => { resetWorkspace(); router.replace("/signin/"); }}>
      <p>Every role and candidate you added, your reasons, interview notes, decisions, sign-offs, wording rules, team changes and settings in this browser are removed, and the sample workspace comes back. This cannot be undone.</p>
    </Confirm>
  );
}
const WHAT: Record<Permission, string> = { edit: "this workspace is read-only", decide: "verdicts, decisions, blind review and sign-off are not available", rules: "the wording rules are read-only", admin: "only the admin can change this" };
export function RoleNote({ need }: { need: Permission }) {
  const { s } = useWorkspace();
  if (allowed(s, need)) return null;
  const role = me(s)?.role;
  return <Note className="no-print mb-4">You are signed in as <b>{role ? ROLE_LABEL[role] : "a guest"}</b>, so {WHAT[need]}. Sign out and pick another sample person to try it.</Note>;
}
