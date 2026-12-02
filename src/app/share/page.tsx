"use client";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { SiteShell } from "@/components/kit/site-shell";
import { Button, Card, Empty, linkCls, Note, Skeleton } from "@/components/kit/ui";
import { formatTime } from "@/lib/dates";
import { decodeShare } from "@/lib/share";

const subscribe = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };
export default function SharePage() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => null);
  const x = useMemo(() => (hash ? decodeShare(hash.replace(/^#d=/, "")) : null), [hash]);
  return (
    <SiteShell name="TalentLens AI" tagline="Shared read-only shortlist" repo="https://github.com/akshay-official-me/talentlens-ai">
      <div className="mx-auto max-w-3xl">
        {hash === null ? <Skeleton className="h-64" /> : !x ? <><h1 className="mb-4 text-3xl">Shared shortlist</h1><Empty title="This link cannot be read" body="It may be incomplete or changed. Ask the sender for a new one." action={<Link href="/" className={linkCls}>About TalentLens</Link>} /></> : (
          <>
            <p className="eyebrow">Read-only snapshot · names off{x.sample ? " · fictional sample data" : ""}</p>
            <h1 className="mt-2 break-words text-3xl">{x.title}</h1>
            <p className="mt-1 break-words text-muted-foreground">{x.company || "Company not stated"}</p>
            <p className="mt-1 break-words text-sm">The link says it was signed off by <b>{x.by}</b> on {formatTime(x.at)}. {x.method}.</p>
            <Note tone="amber" className="mt-3">Anyone can make or edit a link like this, and it does not change if the sign-off is later withdrawn. Check with the sender. A score is a reading aid, not a hiring decision.</Note>
            <Button variant="outline" className="no-print mt-3" onClick={() => window.print()}>Print or PDF</Button>
            <h2 className="mb-2 mt-6 text-2xl">Shortlisted</h2>
            <ol className="space-y-2">{x.rows.map(([id, score, met, missing]) => <li key={id}><Card bar="var(--primary)"><p className="font-semibold">Candidate {id} · fit score {score} of 100</p><p className="mt-1 break-words text-sm">Met: {met.join("; ") || "none"}</p><p className="break-words text-sm text-muted-foreground">Not evidenced: {missing.join("; ") || "none"}</p></Card></li>)}</ol>
          </>
        )}
      </div>
    </SiteShell>
  );
}
