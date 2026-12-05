"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Matrix } from "@/components/app/matrix";
import { roleName, StatusChip } from "@/components/app/parts";
import { TourPill } from "@/components/app/tour";
import { useWorkspace } from "@/components/app/workspace";
import { Empty, linkCls } from "@/components/kit/ui";
import { roleHref } from "@/lib/actions";
import { allowed } from "@/lib/db";
import { liveRoles, openCandidates, screened, statusOf } from "@/lib/derive";
import { safeText } from "@/lib/exporter";

/** The first screen is the work itself: one role's evidence matrix. Roles switch on the sheet tabs below. */
export default function Home() {
  const { s } = useWorkspace();
  const wanted = useSearchParams().get("role");
  const list = liveRoles(s);
  const r = list.find((x) => x.id === wanted) ?? list.find((x) => x.applicants.some((c) => screened(x, c)) && openCandidates(x).length) ?? list[0];
  if (!r) return (<><h1 className="text-2xl">Evidence matrix</h1><div className="mt-4"><Empty title="No roles yet" body="Paste a job ad, list what matters, and each resume is checked against it with the words quoted." action={allowed(s, "edit") ? <Link href="/app/new/" className={linkCls}>Create a role</Link> : undefined} /></div></>);
  const open = openCandidates(r).length;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="kicker">Evidence matrix</h1>
          <h2 className="break-words text-2xl font-bold">{roleName(s, r)}</h2>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><StatusChip status={statusOf(s, r)} />{[r.company, r.location].filter(Boolean).map((x) => safeText(s, r, x)).join(" · ")}<span className="basis-full sm:basis-auto">{r.applicants.length} candidates, {open} to decide, blind review {r.blind ? "on" : "off"}</span></p>
        </div>
        <TourPill />
        <Link href={roleHref(r.id, "shortlist")} className="flex min-h-11 items-center rounded-md border border-foreground/30 bg-card px-4 text-sm font-semibold hover:bg-muted">Shortlist</Link>
        <Link href={roleHref(r.id)} className="flex min-h-11 items-center rounded-md border border-foreground/30 bg-card px-4 text-sm font-semibold hover:bg-muted">Open role</Link>
      </div>
      <Matrix key={r.id} r={r} />
    </>
  );
}
